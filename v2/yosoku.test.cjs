// ホームの「予測」（時間のつまみで動く地図）の試験（2026-12-29）。データは全部作り物。ネットにはつながない。
// 本物の Chrome で 入口（v2/index.html）を開き、PC の道具（tools/mill-send.cjs → yosoku-send.cjs）は作り物の Firestore REST で動かす。
//   node v2/yosoku.test.cjs             SHOTS=<フォルダ> を付けると画面も撮る
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process'),{webcrypto}=require('node:crypto');
const mill=require('../tools/mill-send.cjs'),yo=require('../tools/yosoku-send.cjs'),mi=require('../tools/yosoku-mise.cjs');
const root=path.resolve(__dirname,'..'),tmp=path.join(os.tmpdir(),'ff-yosoku-test'),profile=path.join(tmp,'chrome'),run0=path.join(tmp,'run-'+Date.now()),data=path.join(run0,'data'),home=path.join(run0,'home'),kiban=path.join(run0,'keiei','計画基盤');
for(const d of [profile,data,home,path.join(run0,'keiei','data'),...['予測','外部','時間','地図','傾向'].map(x=>path.join(kiban,x))])fs.mkdirSync(d,{recursive:true});

// ---------- 作り物：今日は 2030-01-03（木）14:20。今週は 1/1 から ----------
const NOW=Date.parse('2030-01-03T14:20:00+09:00'),W0='2029-12-25',W1='2030-01-01',W2='2030-01-08',W3='2030-01-15';
const add=(s,n)=>new Date(Date.parse(s)+n*864e5).toISOString().slice(0,10),md=s=>Number(s.slice(5,7))+'/'+Number(s.slice(8,10));
const EVIL='<img src=x onerror="window.top.__evil=1">の催し';
const put=(rel,j)=>fs.writeFileSync(path.join(kiban,rel),typeof j==='string'?j:JSON.stringify(j));
// 計画基盤の kiban.js の、要る行と同じ頭を持つ小さい物（計算の中身は試験用）
put('kiban.js',`(function () {
  const YO = () => ((window.KIBAN_YOSOKU || {})[week] || {}).stores, GA = () => ((window.KIBAN_GAIBU || {})[week] || {}).stores;
  const NZ = () => ({}), nz = () => null;
  const hiD = t => t;
  const yoso = () => YO()[sid], gai = d => { const g = GA()[sid].days.find(q => q.date === d); return { ...g, factors: g.factors.map(q => ({ ...q, time: hiD(q.time) })) }; };
  const dow = s => '日月火水木金土'[new Date(s + 'T00:00:00Z').getUTCDay()];
  const AR = {}, ADJ = n => n;
  const jikan = () => { const w = A.week[sid], k = Object.keys(w).sort().reverse().find(x => w[x].hourly); return w[k].hourly; };
  const waru = (v, sum) => { const a = v.map(Math.floor), n = Math.round(sum) - a.reduce((p, q) => p + q, 0); v.map((x, i) => [x - a[i], i]).sort((p, q) => q[0] - p[0] || p[1] - q[1]).slice(0, n).forEach(q => a[q[1]]++); return a; };
  const urusai = 'この行は取り出さない'; document.title = urusai;
  function hours(d) { const r = jikan().rows.filter(x => x.dow === dow(d.date)), t = r.reduce((p, q) => p + q.kyaku, 0);
    const sh = d.jk ? d.jk.sh : r.map(x => x.kyaku / t), ki = waru(sh.map(q => q * d.kyaku), d.kyaku), bi = waru(r.map(x => x.kyaku / t * d.base.kyaku), d.base.kyaku), ss = waru(sh.map(q => q * d.sales), d.sales), bb = waru(r.map(x => x.kyaku / t * d.base.sales), d.base.sales);
    return r.map((x, i) => ({ h: x.h, ki: ki[i], bi: bi[i], si: ss[i], bs: bb[i], k: sh[i] * d.kyaku, b: x.kyaku / t * d.base.kyaku, sh: sh[i] })); }
  const add = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
  const goalOf = d => { const G = K.MK.weekGoal(A, sid, K.MK.weekOf(d), m => ctxOf(sid, m).tg).days.find(q => q.date === d); return G.t0; };
  const JK = {};
  function setJK(x, z) { JK[x] = z ? { avg: z.jikyu, min: z.ninzu.reduce((p, q) => p + q, 0), nin: z.ninzu } : null; }
  function mh(d, D7) {
    const t = ctxOf(sid, add(d.date, 0).slice(0, 7)).tg, j = JK[sid]; if (!t) return { why: 'x' };
    return j ? { yen: t['行'].part / 30, v: t['行'].part / 30 / j.avg, min: j.min, nin: j.nin } : { yen: t['行'].part / 30, why: '時給が未入力' };
  }
    const nagare = (d, H, M) => {
      const mt = M.v != null && H ? waru(H.map(q => M.v * 10 * q.k / d.kyaku), M.v * 10).map(x => x / 10) : null, f1 = v => v;
      return mt; };
  const JT = (h, m) => Number(h);
  const jikoku1 = x => { const m = /(\\d+)時〜(\\d+)時/.exec(x.time); return m ? [[JT(m[1]), JT(m[2])]] : [[0, 24]]; };
  const tjM = t => { const a = t.split(':'); return Number(a[0]) + Number(a[1]) / 60; };
  const aki = hr => { if (!hr) return null; if (/休み/.test(hr)) return []; const m = /(\\d+)〜(\\d+)時/.exec(hr); return [Number(m[1]), Number(m[2])]; };
})();`);
const rows='日月火水木金土'.split('').flatMap(dow=>Array.from({length:24},(_,h)=>({dow,h,kyaku:h<6?2:h===12?40:20,salesK:987654})));
const keiei=x=>fs.writeFileSync(path.join(run0,'keiei','data','keiei_data.js'),'// 作り物\nwindow.KEIEI_DATA = '+JSON.stringify({made:x,mokuhyo:987654,week:Object.fromEntries(['niimura','omachi'].map(s=>[s,{'2029-12-18':{hourly:{rows}}}]))})+';');
keiei('1回目');
// 目標の計算と、月の目標（作り物）。人件費の目標 1500000・時給 1234 は、どの束にも出てはいけない数
const kei=(n,t)=>fs.writeFileSync(path.join(run0,'keiei',n),t),hozon=(s,m,uri,rev)=>({[s]:{[m]:{rev,savedAt:'2029-12-2'+rev+'T00:00:00Z',mokuhyo:{gyo:{shohin:uri,part:1500000}}}}});
kei('keisan.js',"(function(g){const add=(s,n)=>new Date(Date.parse(s)+n*864e5).toISOString().slice(0,10),weekOf=s=>add(s,-((new Date(s+'T00:00:00Z').getUTCDay()+5)%7));g.KEISAN={MK:{weekOf,weekGoal:(A,sid,w,tg)=>({days:[0,1,2,3,4,5,6].map(i=>{const d=add(w,i),t=tg(d.slice(0,7));return {date:d,t0:t?t['行'].shohin/31:null}})})}}})(typeof window!=='undefined'?window:globalThis);");
kei('mokuhyo_awase.js',"(function(g){g.MOKUHYO_AWASE={hitotsu:(MK,HO,IMA,s,m)=>{const L=[(HO[s]||{})[m],(IMA[s]||{})[m]].filter(Boolean).sort((a,b)=>b.rev-a.rev)[0];return L?{'行':L.mokuhyo.gyo}:(MK[s]||{})[m]||null}}})(typeof window!=='undefined'?window:globalThis);");
kei('data/mokuhyo.js',"window.KEIEI_MOKUHYO = {};");kei('data/mokuhyo_hozon.js','window.KEIEI_MOKUHYO_HOZON = '+JSON.stringify({...hozon('niimura','2030-01',31e6,1),...hozon('omachi','2030-01',31e6,1)})+';');
const NIN=Array.from({length:24},(_,h)=>h>=7&&h<21?2:1);let office={on:true,rev:3,ima:{},n:0};
const officeRes=u=>{office.n++;if(!office.on)throw Error('ECONNREFUSED');const [s,,m]=u.split('/');return res(200,{result:'ok',data:m?{tsuki:(office.ima[s]||{})[m]||null}:{rev:s==='niimura'?office.rev:0,savedAt:s==='niimura'?'x':null,saitei:s==='niimura'?{ninzu:NIN,jikyu:1234,shinya:1.25}:null}});};
const yosoku=(week,k,x)=>({week,stores:Object.fromEntries(['niimura','omachi'].map((s,n)=>[s,{days:Array.from({length:7},(_,i)=>({date:add(week,i),sales:987654,salesLo:900123,salesHi:1050321,tanka:987654,kyaku:k+n*100+i,base:{sales:876543,kyaku:400,from:[7,14,21,28].map(q=>add(week,i-q))},adj:[{name:'客単価のならし',kyaku:0,sales:5,note:'客単価 987654円'},{id:'toukei',name:'統計（見本）',kyaku:-6,sales:1,n:4,note:'見本高原の観光客：400→300人/日（1,000人/日で+20.0人）＝ -2.0人。気温：4.0→2.4℃（10℃で+25.0人）＝ -4.0人。統計は去年の同じ月の数。'},{id:'toku',name:'年末の倍率',kyaku:k+n*100+i-394,sales:1,n:18,note:'前の18日の実績から、客単価を 1.076倍、客数を 1.1倍にした。'}],pop:80,mm:null}))}])),...x});
const gaibu=week=>({week,updated:'x',nin:{x:987654},
  hoursTable:{niimura:[{shop:'見本マート',...Object.fromEntries(Array.from({length:7},(_,i)=>[md(add(week,i)),i===2?'休み':'9〜21時']))}],omachi:[]},
  trafficTable:{rows:[{store:'niimura',road:'見本街道',day24:9000,byHour:{12:500,14:600,17:900}}]},dia:{niimura:[['14:20','見本列車 着',null],['18:00','見本列車 発',[add(week,2)]]],omachi:[]},
  stores:Object.fromEntries(['niimura','omachi'].map(s=>[s,{days:Array.from({length:7},(_,i)=>({date:add(week,i),one:'見本の1日。昼から雪',
    weather:{sky:'くもり',pop:80,sun:['7:00','16:44'],byTime:[{sky:'くもり',pop:20,rainMm:0,snowCm:0},{sky:'晴れ',pop:10,rainMm:0,snowCm:0},{sky:'雪',pop:80,rainMm:2,snowCm:5},{sky:'雨',pop:60,rainMm:3,snowCm:0}]},
    factors:[{name:'見本神社の催し',dir:'up',kind:'行事',conf:3,time:'10時〜16時',why:'見本の人出がある',people:20761,peopleNote:'10か所の1日の平均',src:'見本市 催しの案内'},{name:'見本マートの大売り出し',dir:'down',kind:'競合',conf:2,time:'9時〜21時',people:500,peopleNote:'1日の台数',src:'見本大学 学年暦マスタ（手順\\データ\\見本.md）'},{name:EVIL,dir:'mix',kind:'行事',conf:1,time:'終日'},{name:'売上の目標まで あと少し',dir:'up',kind:'行事',conf:3,time:'終日'},...['見本の客が計画より多い','日商','予算','人員','シフト','パート代','原価','ＡＩＣＯ','aico','ｍｈ'].map(w=>({name:'言葉の試験 '+w,dir:'up',kind:'行事',conf:1,time:'終日'})),{name:'夜の見本中継',dir:'mix',kind:'テレビ',conf:1,time:'19時〜23時',why:'売上の目標 SECRET',src:'お店づくり冊子 SECRET'}]}))}]))});
for(const s of ['niimura','omachi'])put('地図/'+s+'.json',{w:1200,h:720,credit:'地図：作り物',lines:{river:'M0 600L500 500L1200 650',main:'M0 300L600 360L1200 200',rail:'M700 0L620 720',hw:'',sub:'M300 0L350 720'},labels:[['見本川',150,560,'river'],['見本街道',250,320,'main']],
  places:[{id:'self',name:'うちの店',km:0,x:600,y:360,match:null},{id:'jinja',name:'見本神社',km:1.8,far:true,x:700,y:60,match:'神社'},{id:'mart',name:'見本マート',shop:'見本マート',km:.4,x:250,y:480,px:380,py:430,match:'マート'},{id:'eki',name:'見本駅',km:.3,x:950,y:430,px:640,py:400,match:'駅'},{id:'gakko',name:'見本高校',km:.9,x:200,y:130,match:'高校'}]});
put('予測/'+W0+'.json',yosoku(W0,300));put('外部/'+W0+'.json',gaibu(W0));put('予測/'+W1+'.json',yosoku(W1,440));put('外部/'+W1+'.json',gaibu(W1));put('予測/'+W2+'.json',yosoku(W2,420));put('外部/'+W2+'.json',gaibu(W2));put('予測/'+W3+'.json',yosoku(W3,410));
put('時間/'+W1+'.json',{week:W1,stores:{niimura:{'2030-01-03':{sh:Array.from({length:24},(_,h)=>h===14?.08:.04),moto:'去年'}}}});
fs.writeFileSync(path.join(data,'外部要因_2030-01-01週.json'),JSON.stringify({week:{start:W1},days:[],ff:[]}));

// ---------- 入口の画面：Firebase の代わりに、メモリの中の保存先 ----------
const CLOCK=`<script>{const D=Date,off=${NOW}-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off+(top.__shift||0))}static now(){return D.now()+off+(top.__shift||0)}};}</script>`;
const MEM=`<script>window.__cloud=new V2.MemoryCloud();localStorage.setItem('v2_pass','試験');localStorage.setItem('global_stores',JSON.stringify([{id:'t1',name:'試験の新村店'},{id:'t2',name:'試験の大町駅前店'},{id:'t3',name:'試験の木崎湖店'}]));
V2.connect=async()=>{window.__be=__cloud.device();return new V2.Store({backend:__be,space:'T',device:'x',kv:new V2.MemKV(),snapshot:false})};</script>`;
const server=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).slice(1);r.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self'");r.setHeader('Cache-Control','no-store');r.setHeader('Content-Type',u.endsWith('.js')?'text/javascript':u.endsWith('.css')?'text/css':'text/html; charset=utf-8');
  try{const f=path.resolve(root,u);if(!f.startsWith(root+path.sep))throw 0;let b=fs.readFileSync(f);
    if(u==='v2/index.html')b=b.toString('utf8').replace(/<script src="https:\/\/www\.gstatic[^>]*><\/script>/g,'').replace('<head>','<head>'+CLOCK).replace(/(<script id="core-script"[^>]*><\/script>)/,(m)=>m+MEM);
    if(u==='v2/yosoku/index.html')b=b.toString('utf8').replace('<head>','<head>'+CLOCK);
    r.end(b);}catch(_){r.statusCode=404;r.end();}});
let browser,ws,sid,seq=0,ng=0,count=0;const pend=new Map(),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cmd=(method,params={},s=sid)=>new Promise((res,rej)=>{const id=++seq;pend.set(id,{res,rej});ws.send(JSON.stringify(s?{id,method,params,sessionId:s}:{id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(x.slice(0,90)+' → '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
const check=(name,ok,d)=>{count++;if(!ok)ng++;console.log((ok?'○ ':'× ')+name+(ok?'':'　'+JSON.stringify(d)))};
const until=async(x,ms=6000)=>{for(let t=0;t<ms;t+=60){if(await ev(x).catch(()=>false))return true;await sleep(60);}return false;};
const size=async(w,h)=>{await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await sleep(250);};
const shot=async(name,w,h)=>{if(!process.env.SHOTS)return;await size(w,h);fs.writeFileSync(path.join(process.env.SHOTS,`${name}_${w}x${h}.png`),Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).data,'base64'));};
const Y=`frames.yosoku.contentWindow.document`,q=s=>`${Y}.querySelector(${JSON.stringify(s)})`,text=s=>ev(`(${q(s)}||{}).textContent||''`),tap=s=>ev(`${q(s)}.click();1`);
const slide=v=>ev(`(()=>{const r=${q('#y-r')};r.value=${v};r.dispatchEvent(new frames.yosoku.contentWindow.Event('input',{bubbles:true}));return ${q('.n1 strong')}.textContent})()`);

// ---------- 作り物の Firestore REST ----------
let sent=[],logs=[];const res=(status,body)=>({ok:status<300,status,json:async()=>body});
async function fakeFetch(url,o={}){
  if(url.startsWith('http://localhost:4185/api/rooms/nb/keiei-save/')){if(o.method||o.body)throw Error('書こうとした');return officeRes(url.slice(url.indexOf('keiei-save/')+11));}
  if(url.includes(':signUp'))return res(200,{idToken:'tok',refreshToken:'ref'});if(url.includes('securetoken'))return res(200,{id_token:'tok'});
  if(url.endsWith(':commit')){const w=JSON.parse(o.body).writes[0],id=w.update.name.split('/').pop(),d=w.update.fields.d.stringValue;sent.push({id,d});await ev(`__cloud.docs[${JSON.stringify(id)}]={n:1,d:${JSON.stringify(d)}};1`);return res(200,{});}
  const d=await ev(`(__cloud.docs[${JSON.stringify(decodeURIComponent(url.split('/').pop()))}]||{}).d||null`);return d===null?res(404,{}):res(200,{fields:{d:{stringValue:d}}});
}
const run=async(now=NOW,...a)=>{sent=[];logs=[];try{return await mill.main(a,{fetch:fakeFetch,home,now,log:s=>logs.push(s)});}catch(e){logs.push(e.message);return 'err';}};
const kinds=()=>sent.map(s=>s.id.slice(64)).join();

(async()=>{try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const t0=Date.now(),pf=path.join(profile,'DevToolsActivePort');
  browser=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-background-networking','--disable-component-update','--disable-sync','--disable-renderer-backgrounding','--disable-background-timer-throttling','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore',windowsHide:true});
  for(let i=0;i<150&&!(fs.existsSync(pf)&&fs.statSync(pf).mtimeMs>=t0-1000);i++)await sleep(100);await sleep(300);
  const [port,ep]=fs.readFileSync(pf,'utf8').trim().split(/\r?\n/);ws=new WebSocket('ws://127.0.0.1:'+port+ep);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b});
  const errs=[];ws.onmessage=e=>{const m=JSON.parse(e.data),p=pend.get(m.id);if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(p){pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}};
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank'},null);sid=(await cmd('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;await cmd('Page.enable');await cmd('Runtime.enable');await size(1143,787);
  await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/v2/index.html`});
  check('ホームが出る',await until(`document.querySelectorAll('.hm-ic').length>0`),await ev('document.body.innerText.slice(0,200)').catch(e=>e.message));

  // --- ホーム ---
  const row=()=>ev(`JSON.stringify([...document.querySelectorAll('.hm-ic')].map(e=>{const r=e.getBoundingClientRect();return [e.dataset.hm,Math.round(r.top),r.left>=0&&r.right<=innerWidth]}))`).then(JSON.parse);
  const r1=await row();
  check('厨房は外れ、予定は「カレンダー」に・ほかの並びはそのまま（2026-12-31 れんさん）',r1.map(x=>x[0]).join()==='ws,ff,cal,crew,yosoku,shomo'&&await ev(`document.querySelector('[data-hm=cal]').textContent.trim()`)==='カレンダー'&&await ev(`document.querySelector('[data-hm=yosoku]').textContent.trim()`)==='予測',r1);
  const fits=[];for(const [w,h] of [[1100,800],[1143,787],[1407,898]]){await size(w,h);const r=await row();fits.push(r.every(x=>x[1]===r[0][1]&&x[2]));}
  check('横の画面では、7つが横1列に収まる',fits.every(Boolean),fits);
  // 2026-12-31 れんさん「ここにアイコンが欲しい在庫の」「予測はタブにも欲しい」
  const nara=[];for(const boss of [0,1])for(const [w,h] of [[390,844],[744,1133],[820,1180],[970,1335],[1024,768],[1143,787],[1407,898]]){await ev(`_hmBossUntil=${boss?'Date.now()+600e3':0};hmRender();{const u=document.getElementById('uriba-tab');u.hidden=false;u.style.display='';}1`);await size(w,h);if(!boss)await shot('0b_8つのタブ',w,h);
    nara.push([boss,w,...await ev(`JSON.stringify((()=>{const R=[...document.querySelectorAll('.hm-ic')].map(e=>e.getBoundingClientRect()),n=document.getElementById('tabs'),N=n.getBoundingClientRect(),T=[...n.querySelectorAll('.tab')].filter(t=>t.offsetWidth).map(t=>t.getBoundingClientRect());let kasanari=0;R.forEach((a,i)=>R.forEach((b,k)=>{if(k>i&&a.right>b.left+1&&b.right>a.left+1&&a.bottom>b.top+1&&b.bottom>a.top+1)kasanari++;}));return [R.length,R.every(r=>r.left>=0&&r.right<=innerWidth),kasanari,T.length,T.every(r=>r.left>=N.left-1&&r.right<=N.right+1),document.documentElement.scrollWidth<=innerWidth]})())`).then(JSON.parse)]);}
  await ev('_hmBossUntil=0;hmRender();1');await size(1143,787);
  check('ホームのアイコン（クルー6・店長8）が、7つの大きさで重ならず・はみ出さない',nara.every(x=>x[2]===(x[0]?8:6)&&x[3]&&x[4]===0&&x[7]),nara);
  check('上の並びが、744 の幅から全部見える',nara.filter(x=>x[1]>=744).every(x=>x[5]===8&&x[6]),nara);
  check('ホームの「在庫」で在庫が開き、上の並びも「在庫」が選ばれる',await ev(`document.querySelector('[data-hm=shomo]').click();1`)&&await until(`activeSys==='shomo'&&frames.shomo.classList.contains('active')&&document.querySelector('.tab.active').id==='shomo-tab'`));
  check('上の並びの「予測」で予測が開く。ホームに戻れる',await ev(`document.querySelector('.tab[data-sys=yosoku]').click();1`)&&await until(`activeSys==='yosoku'&&frames.yosoku.classList.contains('active')&&!frames.shomo.classList.contains('active')&&document.querySelector('.tab.active').dataset.sys==='yosoku'`)&&await ev(`document.querySelector('.tab[data-sys=home]').click();activeSys==='home'`));
  await shot('0_ホーム',1143,787);await shot('0_ホーム',985,1290);await shot('0_ホーム',1407,898);await shot('0_ホーム',390,844);await size(1143,787);

  // --- まだ届いていない ---
  await ev(`document.querySelector('[data-hm=yosoku]').click();1`);
  check('FF の受け箱の鍵が無くても、壊れずに「まだ届いていません」と、いつ届くかが出る',await until(`/まだ届いていません/.test(${Y}.body.textContent)&&/10分ごと/.test(${Y}.body.textContent)`),await text('body'));
  check('この画面は、保存先に何も書かない（鍵も作らない）',await ev(`!Object.keys(__cloud.docs).some(k=>/millbox|~y|pub$/.test(k))`));
  await shot('1_まだ',1143,787);

  // --- PC から送る（つなぐ番号と鍵は、FF で作った今までの物のまま） ---
  const kp=await webcrypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']),b64=b=>Buffer.from(b).toString('base64');
  const pub=b64(await webcrypto.subtle.exportKey('spki',kp.publicKey)),priv=b64(await webcrypto.subtle.exportKey('pkcs8',kp.privateKey)),code=mill.codeOf(pub),box=mill.boxOf(code);
  await ev(`__cloud.docs['T~x~millbox']={n:1,d:${JSON.stringify(JSON.stringify({priv,pub}))}};__cloud.docs[${JSON.stringify(box+'~pub')}]={n:1,d:${JSON.stringify(pub)}};1`);
  check('予測を使う前の PC は、今までどおり FF の分だけ送る',await run(NOW,'connect',code,data)===0&&kinds()==='~w~2030-01-01,~pc',[logs,kinds()]);
  check('予測のフォルダを覚える（番号を入れ直さない）',yo.main(['connect',kiban],{home,now:NOW,log:()=>{}})===0);
  check('FF の後に、予測の2週ぶんを送る（終わった週・外部要因の無い週は送らない）',await run()===0&&kinds()===`~pc,~y~${W1},~y~${W2},~m~${W1},~m~${W2},~ypc`,[logs,kinds()]);
  const y1=sent.find(s=>s.id.endsWith('~y~'+W1)).d;
  check('送る中身は暗号だけ・記録に数が出ない',!sent.some(s=>/見本|人|客/.test(s.d))&&!/987654|1234|4\d\d/.test(logs.join()),logs);
  // --- 束の中身 ---
  const B=yo.taba(kiban,W1,yo.yomu(kiban)),S=JSON.stringify(B),names=new Set();JSON.stringify(B,(k,v)=>{if(k&&isNaN(k))names.add(k);return v;});
  check('売上・客単価・目標などの数（987654）と、出さない言葉のある理由・元が入っていない',!/987654|876543|900123|1050321|1500000|1234|SECRET/.test(S)&&!yo.NG.test(S)&&!/言葉の試験/.test(S)&&!/sales|tanka|adj|people|why|src|note/.test([...names].join()),[...names]);
  const ud=B.stores.niimura.days[2].uc,F2=B.stores.niimura.days[2].f;
  check('客数の計算の元：ふだん＋足し引き＝予測。時間ごとも同じ。統計は1つずつ・元の名前つき。客単価の文は出さない',B.stores.omachi.days.concat(B.stores.niimura.days).every(d=>d.uc&&d.uc.b+d.uc.L.reduce((a,q)=>a+q.v,0)===d.k&&d.H.every((h,i)=>d.uc.L.reduce((a,q)=>a+q.h[i],0)===h[0]-h[1]))&&JSON.stringify(ud.L.map(q=>[q.n,q.v]))===JSON.stringify([['見本高原の観光客',-2],['気温',-4],['年末',48],['時間ごとの割合の直し',0]])&&/長野県/.test(ud.L[0].m)&&/気象庁/.test(ud.L[1].m)&&/客数を 1.1倍/.test(ud.L[2].c)&&!/客単価|1\.076/.test(JSON.stringify(ud))&&ud.f.length===4,ud);
  check('調べた事：情報の元と理由が付く。冊子・売上の言葉がある時は、その欄だけ空',F2[0].m==='見本市 催しの案内'&&F2[0].y==='見本の人出がある'&&F2[0].s==='20,761人（10か所の1日の平均）'&&F2[1].s==='500台（1日の台数）'&&F2[1].m==='見本大学 学年暦'&&F2.find(x=>x.name==='夜の見本中継').m===''&&F2.find(x=>x.name==='夜の見本中継').y==='',F2);
  {const Y=yosoku(W1,440);Y.stores.omachi.days[1].adj[2].kyaku++;put('予測/'+W1+'.json',Y);const m=[],b=yo.taba(kiban,W1,yo.yomu(kiban),t=>m.push(t));put('予測/'+W1+'.json',yosoku(W1,440));check('足しても合わない日は、計算の元だけ抜いて、予測は今までどおり送る',!b.stores.omachi.days[1].uc&&!!b.stores.omachi.days[0].uc&&b.stores.omachi.days[1].k===541&&/計算の元だけ抜いて/.test(m.join())&&!/541/.test(m.join()),m);}
  check('入れてよい項目のほかが混ざると止まる',[['sales',b=>{b.stores.omachi.days[0].sales=1}],['MH',b=>{b.mh=1}]].every(([,f])=>{const b=JSON.parse(S);f(b);try{yo.tashikame(b,yo.KATA);return false;}catch(e){return /入れてはいけない項目/.test(e.message);}}));
  check('出さない言葉のある要因だけ抜く',B.stores.niimura.days[0].f.length===4&&logs.some(l=>/抜きました/.test(l)),[B.stores.niimura.days[0].f,logs]);
  // --- 店長だけの束（売上と MH） ---
  const G0=yo.tsukuru(kiban,NOW,()=>{}),oya=await mi.yomuOya(fakeFetch,G0.W,NOW),MM=mi.tsukuru(kiban,G0,oya,()=>{}).good.find(v=>v.week===W1).j,MS=JSON.stringify(MM),m3=MM.stores.niimura.days[2],m3o=MM.stores.omachi.days[2];
  check('店長だけの束：1日の売上・幅・計画・24時間の足し算が合う',m3.u===987654&&m3.lo===900123&&m3.hi===1050321&&m3.p===1e6&&m3.U.length===24&&m3.U.reduce((a,x)=>a+x[0],0)===987654&&m3.U.reduce((a,x)=>a+x[1],0)===876543,m3);
  check('店長だけの束：計画MH（人件費の目標÷日数÷時給）・必要なMH・時間ごとの足し算が合う',m3.mv===Math.round(1500000/30/1234*10)/10&&m3.mn===38&&m3.M[14][1]===2&&Math.abs(m3.M.reduce((a,x)=>a+x[0],0)-m3.mv)<.06,m3);
  check('時給が入っていない店は、MH だけ空で、売上は出る',m3o.mv===null&&m3o.mn===null&&!m3o.M&&m3o.u===987654&&m3o.p===1e6,m3o);
  check('店長だけの束にも、人件費の金額・時給・字の説明が入っていない',!/1500000|50000|1234|why|yen|jikyu|時給|人件費/.test(MS)&&!/[ぁ-んァ-ヶ一-龠]/.test(MS),MS.slice(0,300));
  check('店長だけの束も、入れてよい項目のほかが混ざると止まる',[b=>{b.stores.niimura.days[0].jikyu=1},b=>{b.stores.niimura.days[0].yen=1},b=>{b.stores.omachi.days[0].name='x'}].every(f=>{const b=JSON.parse(MS);f(b);try{yo.tashikame(b,mi.KATA_M);return false;}catch(e){return /入れてはいけない項目/.test(e.message);}}));
  check('店長だけの束の項目を、だれでも見る束に入れると止まる',['u','lo','hi','p','U','mv','mn','M'].every(k=>{const b=JSON.parse(S);b.stores.niimura.days[0][k]=m3[k];try{yo.tashikame(b,yo.KATA);return k==='p';}catch(e){return true;}})&&!('u' in B.stores.niimura.days[0])&&Array.isArray(B.stores.niimura.days[0].p));
  check('控えにも、数は残らない',!/987654|1234|1500000|31000000/.test(fs.readFileSync(path.join(home,'yosoku.json'),'utf8')));
  const D=B.stores.niimura.days[2];check('時間別の客数は足すと1日の客数・祝日の形も入る',D.k===442&&D.H.reduce((a,x)=>a+x[0],0)===442&&D.H.reduce((a,x)=>a+x[1],0)===400&&D.H[14][0]>30,D.H);
  // --- くり返し ---
  await run();check('変わっていなければ、見た時刻だけ書く',kinds()==='~pc,~ypc',kinds());
  keiei('2回目');await run();check('元のファイルが作り直されても、中身が同じなら送らない',kinds()==='~pc,~ypc'&&/中身は前と同じ/.test(logs.join()),[kinds(),logs]);

  office.on=false;await run();check('オフィスが読めない回は、前に読めた時の MH を消さない',kinds()==='~pc,~ypc',[kinds(),logs]);
  office.on=true;office.rev=4;await run();check('オフィスの数が保存し直されたら、計算し直す（中身が同じなら送らない）',kinds()==='~pc,~ypc'&&/中身は前と同じ/.test(logs.join()),[kinds(),logs]);
  office.ima=hozon('niimura','2030-01',62e6,2);await run();check('画面で目標を直すと、店長だけの束だけを送る',kinds()===`~pc,~m~${W1},~m~${W2},~ypc`,[kinds(),logs]);office.ima={};await run();

  // --- 画面 ---
  const writes=await ev('__cloud.writes');
  await tap('[data-go]');
  check('「今すぐ更新」で地図が出る',await until(`!!${q('.map')}`),await text('body'));
  check('今日（1/3）・今の時刻（14:15）から始まる',/1\/3/.test(await text('.dsel [aria-pressed=true]'))&&await text('#y-t')==='14:15'&&/今週/.test(await text('.wk [aria-pressed=true]')),[await text('#y-t'),await text('.dsel')]);
  const bi14=D.H[14][1];
  check('右に、その時間の客数・ふだんとの差・天気・起きている事',await ev(`${q('.n1 strong')}.textContent`)===D.H[14][0]+'人'&&(await text('.n1')).includes('ふだんの木曜より +'+(D.H[14][0]-bi14)+'人')&&/雪 5cm（12〜18時）/.test(await text('.n2'))&&/見本神社の催し/.test(await text('.side ul'))&&/見本街道 600台/.test(await text('.side')),await text('.side'));
  check('地図に、休みの店・列車・うちの店の客数',/見本マート休みClosed/.test(await text('#y-pin'))&&/14:20 見本列車 着/.test(await text('.dia.now'))&&new RegExp('うちの店Our store'+D.H[14][0]+'人').test(await text('#y-pin')),await text('#y-pin'));
  check('届いた字は、そのまま字として出る（HTML にしない）',(await text('.side ul')).includes(EVIL)&&await ev(`!window.__evil&&!${q('.side img,.pin img')}`));
  check('更新した時刻と、PC が確かめた時刻が出る',/更新した時刻 今日 14:20/.test(await text('.st')),await text('.st'));
  check('売上・計画・目標・人件費の字が画面に無い',!/円|売上|計画|目標|人件費|MH|AICO|987,?654/.test(await text('#app')),await text('#app'));
  await shot('2_今',1143,787);await shot('2_今',985,1290);await shot('2_今',1407,898);await shot('2_今',390,844);await size(1143,787);
  await tap('[data-d="2030-01-05"]');const D5=B.stores.niimura.days[4];
  // --- 日付が変わった時・受け取っている間 ---
  const vis=()=>ev(`${Y}.dispatchEvent(new frames.yosoku.contentWindow.Event('visibilitychange'));1`),fuda=()=>ev(`${q('.dsel em')}?.parentNode.textContent||''`);
  await tap('[data-d="2030-01-03"]');await ev('window.__shift=17*3600e3;1');await vis();
  check('日を押して開いたまま翌朝になると、「今日」が 1/4 に移り、1/4 の今の時刻になる',await until(`/^1\\/4/.test(${q('.dsel em')}?.parentNode.textContent||'')`,2500)&&/1\/4/.test(await text('h1'))&&await text('#y-t')==='7:15',[await fuda(),await text('h1'),await text('#y-t')]);
  await ev(`window.__shift=0;showSystem('home');showSystem('yosoku');1`);await sleep(300);await tap('[data-d="2030-01-03"]');await ev('__be.setOnline(false);window.__shift=17*3600e3;1');await vis();await sleep(500);
  check('電波が無いまま翌朝でも同じ',/^1\/4/.test(await fuda())&&await text('#y-t')==='7:15',[await fuda(),await text('.st')]);
  await ev('__be.setOnline(true);window.__shift=14*864e5;1');await tap('[data-go]');await sleep(400);check('次の週が無いまま終わった週には「この週は終わりました。次の週はまだ届いていません」',/この週は終わりました。次の週はまだ届いていません/.test(await text('.st')),await text('.st'));
  await ev(`window.__shift=7*864e5;showSystem('home');showSystem('yosoku');1`);await sleep(300);await tap(`[data-w="${W1}"]`);await sleep(300);check('次の週が届いていれば「この週は終わりました」だけ',/この週は終わりました/.test(await text('.st'))&&!/次の週は/.test(await text('.st')),await text('.st'));
  await ev(`window.__shift=0;frames.yosoku.remove();delete frames.yosoku;window.__get0=__be.get;__be.get=async id=>{if(/~y~/.test(id))await new Promise(r=>setTimeout(r,700));return __get0.call(__be,id)};showSystem('yosoku');1`);
  await until(`${Y}.querySelectorAll('.wk button').length===2||/受け取っています/.test(${Y}.body.textContent)`);await sleep(350);await ev('__be.get=async id=>{if(/~y~/.test(id))await new Promise(r=>setTimeout(r,700));return __get0.call(__be,id)};1');await until(`!!${q('.map')}`);
  await ev(`__cloud.docs[${JSON.stringify(box+'~ypc')}].d=JSON.stringify({...JSON.parse(__cloud.docs[${JSON.stringify(box+'~ypc')}].d),w:{'${W1}':1,'${W2}':${NOW}}});1`);
  await tap('[data-go]');await sleep(250);await tap(`[data-w="${W2}"]`);check('今週を受け取っている間に来週を押しても、続けて来週が出る',await until(`/1\\/8/.test(${q('h1')}?.textContent||'')&&!!${q('.map')}`)&&!/受け取れません/.test(await text('#app')),await text('#app'));
  await ev('__be.get=__get0;1');await run();await ev(`showSystem('home');showSystem('yosoku');1`);await tap('[data-go]');await sleep(400);await tap(`[data-w="${W1}"]`);await until(`/1\\/1/.test(${q('.dsel')}?.textContent||'')`);await sleep(200);

  // --- 店長モード ---
  const nokori=()=>ev(`/円|売上|MH|計画|987,?654/.test(${q('#app')}.textContent)`);
  check('店長でない時は、店長だけの文書を読みにいかない',await ev(`(async()=>{window.__yomi=[];const g=__be.get;__be.get=id=>{__yomi.push(id.slice(64));return g.call(__be,id)};${q('[data-go]')}.click();await new Promise(r=>setTimeout(r,500));return __yomi.join()})()`)==='~ypc'&&!await nokori(),await ev('__yomi'));
  await ev(`_hmBossUntil=Date.now()+600e3;showSystem('home');document.querySelector('[data-hm=yosoku]').click();1`);
  check('店長の時は、日のボタンに売上と計画との差',await until(`!!${q('.n3')}`)&&/987,654円/.test(await text('[data-d="2030-01-03"]'))&&/計画差 −12,346/.test(await text('[data-d="2030-01-03"]')),await text('.dsel'));
  const h14=m3.U[14],q14=m3.M[14],sg=v=>(v<0?'−':'+')+Math.abs(v).toLocaleString('ja-JP');
  check('右に、その時間の売上・ふだんとの差・計画MH／必要なMH／過不足',(await text('.n3')).includes(h14[0].toLocaleString('ja-JP')+'円')&&(await text('.n3')).includes('ふだんの木曜より '+sg(h14[0]-h14[1])+'円')&&(await text('.n3')).includes('計画MH'+q14[0].toFixed(1)+'必要なMH2.0過不足'),await text('.n3'));
  check('下に、オフィスと同じ順の表（客数・売上・MH）と、1日の合計',await ev(`[...${Y}.querySelectorAll('#y-hyo table:first-of-type th')].map(e=>e.textContent).join()`)==='時台,客数の予測,ふだんの客数,ふだんとの差,売上の予測,ふだんの売上,ふだんとの差,計画MH,必要なMH,MHの過不足'&&/売上の予測987,654円900,123〜1,050,321円計画1,000,000円/.test(await text('.d1')),await text('#y-hyo'));
  const cell=(n)=>ev(`[...${Y}.querySelectorAll('#y-hyo table')].flatMap(t=>[...t.rows[${n}].cells].slice(1).map(c=>c.textContent)).join('|')`);
  check('表の24時間が、束と同じ',await cell(4)===m3.U.map(x=>x[0].toLocaleString('ja-JP')).join('|')&&await cell(7)===m3.M.map(x=>x[0].toFixed(1)).join('|')&&await cell(8)===NIN.map(x=>x.toFixed(1)).join('|'),await cell(7));
  await slide(20);check('つまみに合わせて、売上と、表の印が動く',(await text('.n3')).includes('20時台の売上')&&await ev(`[...${Y}.querySelectorAll('#y-hyo td.on')].every(e=>e.dataset.h==='20')&&${Y}.querySelectorAll('#y-hyo td.on').length===10`),await text('.n3'));await slide(14.25);
  check('店長の画面にも、人件費の金額と時給は出ない',!/人件費|1,?500,?000|50,000|1,?234(?!\d)/.test(await ev(`${q('#app')}.innerText`)));
  for(const [w,h] of [[1143,787],[985,1290],[1407,898],[390,844]]){await size(w,h);await sleep(250);check('店長の画面が横にはみ出さない '+w,await ev(`(()=>{const d=${Y},W=frames.yosoku.contentWindow.innerWidth;return d.documentElement.scrollWidth<=W&&[...d.querySelectorAll('#y-hyo td,#y-hyo th,#y-hyo dd,.dsel u,.mh dd')].every(e=>e.scrollWidth<=e.clientWidth+1||getComputedStyle(e).display==='inline')})()`),await ev(`[...${Y}.querySelectorAll('#y-hyo td,#y-hyo th,#y-hyo dd,.dsel u,.mh dd')].filter(e=>e.scrollWidth>e.clientWidth+1).slice(0,5).map(e=>e.textContent)`));await shot('3_店長',w,h);
    if(process.env.SHOTS){await ev(`${q('#y-hyo')}.scrollIntoView();1`);await shot('4_店長の表',w,h);await ev('frames.yosoku.contentWindow.scrollTo(0,0);1');}}
  await size(1143,787);
  await ev(`showSystem('home');document.querySelector('[data-hm=role]').click();1`);check('「店長（押すと戻る）」を押すと、隠れている画面からも すぐ消える',!await nokori()&&await ev(`!${q('#y-hyo')}`),await text('#app'));
  await ev(`_hmBossUntil=Date.now()+2500;document.querySelector('[data-hm=yosoku]').click();1`);const deta=await until(`!!${q('.n3')}`,2000);check('10分たつと、開いたままでも消える',deta&&await until(`!${q('.n3')}&&!${q('#y-hyo')}`,5000)&&!await nokori(),[deta,await text('#app')]);
  // 受け取っている途中で店長が終わった時
  await ev(`window.__g1=__be.get;__be.get=async id=>{const r=await __g1.call(__be,id);if(/~m~/.test(id))await new Promise(r=>setTimeout(r,900));return r};_hmBossUntil=Date.now()+600e3;showSystem('home');document.querySelector('[data-hm=yosoku]').click();1`);await sleep(400);await ev(`showSystem('home');document.querySelector('[data-hm=role]').click();document.querySelector('[data-hm=yosoku]').click();1`);await sleep(1300);check('受け取っている途中で店長が終わったら、届いても出さない',!await nokori());await ev('__be.get=__g1;1');
  // だれでも見る束と、組がちがう時
  const mid=box+'~m~'+W1,mj=await ev(`__cloud.docs[${JSON.stringify(mid)}].d`);await ev(`__cloud.docs[${JSON.stringify(mid)}].d=__cloud.docs[${JSON.stringify(box+'~m~'+W2)}].d;_hmBossUntil=Date.now()+600e3;showSystem('home');document.querySelector('[data-hm=yosoku]').click();1`);await sleep(600);
  check('店長だけの束が別の物にすり替わった時は、売上を出さず、ほかは出す',await ev(`!${q('.n3')}&&!!${q('.map')}`)&&/受け取れませんでした/.test(await text('#y-hyo'))&&/売上 —/.test(await text('.dsel')),await text('#y-hyo'));
  await ev(`__cloud.docs[${JSON.stringify(mid)}].d=${JSON.stringify(mj)};1`);await tap('[data-go]');check('直れば出る（店長）',await until(`!!${q('.n3')}`));
  await ev(`_hmBossUntil=0;showSystem('home');showSystem('yosoku');1`);await sleep(300);await tap('[data-d="2030-01-05"]');
  // 数の所に字が来た時
  {const x=JSON.parse(S),h='<img src=x onerror="window.top.__evil=2">';for(const d of x.stores.niimura.days){d.H=d.H.map(a=>[h,a[1]]);d.by.forEach(b=>{b.pop=b.rain=b.snow=h});d.k=h;}x.stores.niimura.road.h['14']=h;x.stores.niimura.places.forEach(p=>{p.km=h});
    const key=box+'~y~'+W1,moto=await ev(`__cloud.docs[${JSON.stringify(key)}].d`),d2=await mill.seal({week:'y|'+W1,n:1,t:NOW+1,sha:'x',j:x},pub,code);
    await ev(`__cloud.docs[${JSON.stringify(key)}].d=${JSON.stringify(d2)};frames.yosoku.remove();delete frames.yosoku;showSystem('yosoku');1`);const deta=await until(`!!${q('.map')}`);await sleep(500);
    check('数の所に HTML の字が来ても、HTML にならない',deta&&await ev(`!window.__evil&&!${q('#app img')}`),await ev('window.__evil'));
    await ev(`__cloud.docs[${JSON.stringify(key)}].d=${JSON.stringify(moto)};frames.yosoku.remove();delete frames.yosoku;showSystem('yosoku');1`);await until(`!!${q('.map')}`);await tap('[data-d="2030-01-05"]');}
  check('別の日を押すと、時刻はそのまま その日になる',await text('#y-t')==='14:15'&&(await text('.n1')).includes(D5.H[14][0]+'人')&&/開いている（21:00まで）/.test(await text('#y-pin')),await text('.n1'));
  const n20=await slide(20.5);
  check('つまみで時刻・客数・天気・起きている事が変わる',n20===D5.H[20][0]+'人'&&await text('#y-t')==='20:30'&&/夜の見本中継/.test(await text('.side ul'))&&!/見本神社の催し/.test(await text('.side ul'))&&await ev(`${q('#y-fr')}.className`)==='fr ame',[n20,await text('.side')]);
  check('24時間ぶん全部、PC が送った数と同じ',await ev(`(()=>{const r=${q('#y-r')},H=${JSON.stringify(D5.H)};return H.every((x,h)=>{r.value=h;r.dispatchEvent(new frames.yosoku.contentWindow.Event('input',{bubbles:true}));return ${q('.n1 strong')}.textContent===x[0]+'人'&&${q('.pin.me strong')}.textContent===x[0]+'人'&&${Y}.querySelectorAll('.kd.on').length===x[0]})})()`));
  await slide(22.5);await tap('[data-pl]');const go=await until(`${q('#y-t')}.textContent==='23:45'&&${q('[data-pl]')}.getAttribute('aria-pressed')==='false'`,5000);
  check('再生すると進み、終わりで止まる',go,await text('#y-t'));
  await slide(3);await tap('[data-pl]');await sleep(600);await tap('[data-pl]');const s1=await text('#y-t');await sleep(600);check('もう一度押すと止まる',s1!=='3:00'&&s1===await text('#y-t'),s1);
  await tap(`[data-w="${W2}"]`);check('週を切りかえると、その週の分が届く',await until(`/1\\/8/.test(${q('h1')}.textContent)&&/420人/.test(${q('.dsel')}.textContent)`)&&/来週/.test(await text('.wk')),await text('#app'));
  check('届いている週だけ、ボタンが出る',await ev(`${Y}.querySelectorAll('.wk button').length`)===2);
  check('ホームのアイコンから開き直すと、今日の今に戻る',await ev(`showSystem('home');document.querySelector('[data-hm=yosoku]').click();1`)&&await until(`/1\\/3/.test(${q('h1')}.textContent)&&${q('#y-t')}.textContent==='14:15'`));

  // --- 直しが届く ---
  put('予測/'+W1+'.json',yosoku(W1,450));await run(NOW+600e3);check('直した週だけ送る',kinds()===`~pc,~y~${W1},~m~${W1},~ypc`,kinds());
  await ev(`${q('#y-r')}.id&&(window.__r=${q('#y-r')});1`);
  await tap('[data-go]');check('「今すぐ更新」で新しい予測に替わる',await until(`/新しい予測に替えました/.test(${q('.st')}.textContent)&&/452人/.test(${q('.n1')}.textContent)`),await text('.st'));
  await ev(`window.__r=${q('#y-r')};1`);await tap('[data-go]');check('同じ時は「もう新しい物です」。つまみは作り直さない（動かしている途中で切れない）',await until(`/もう新しい物です/.test(${q('.st')}.textContent)`)&&await ev(`window.__r===${q('#y-r')}`),await text('.st'));
  await ev('__be.setOnline(false);1');await tap('[data-go]');check('ネットが無い時は、前の予測を出したまま知らせる',await until(`/ネットにつながらず/.test(${q('.st')}.textContent)`)&&await ev(`!!${q('.map')}`),await text('.st'));await ev('__be.setOnline(true);1');

  // --- 届かない時 ---
  put('予測/'+W1+'.json','{"week":');check('書きかけのファイルは送らない・FF の分は送る・× で終わる',await run(NOW+1200e3)===1&&kinds()==='~pc,~ypc',[kinds(),logs]);
  await tap('[data-go]');check('その時は「この後の直しは、まだ届いていません」',await until(`/まだ届いていません/.test(${q('.st')}.textContent)`)&&await ev(`!!${q('.map')}`),await text('.st'));
  const bad=yosoku(W1,460);bad.stores.omachi.days[1].pop=10;put('予測/'+W1+'.json',bad);check('計算と天気がずれている週は送らない',await run(NOW+1800e3)===1&&!/~[ym]~/.test(kinds())&&/流し直し待ち/.test(logs.join()),logs);
  put('予測/'+W1+'.json',yosoku(W1,450));
  const kjs=fs.readFileSync(path.join(kiban,'kiban.js'),'utf8');put('kiban.js',kjs.replace('function hours(','function hours2('));check('計画基盤の計算が見つからない時は送らない・FF の分は送る',await run(NOW+2400e3)===1&&kinds()==='~pc,~ypc'&&/見つからない/.test(logs.join()),[kinds(),logs]);put('kiban.js',kjs);
  const yj=path.join(home,'yosoku.json'),keep=fs.readFileSync(yj,'utf8');fs.writeFileSync(yj,'{こわれた');check('予測の控えが壊れても、FF の分は送る',await run(NOW+2400e3)===1&&kinds()==='~pc',[kinds(),logs]);
  check('控えが壊れていても、connect で直せる',yo.main(['connect',kiban],{home,now:NOW,log:()=>{}})===0&&JSON.parse(fs.readFileSync(yj,'utf8')).dir===path.resolve(kiban));fs.writeFileSync(yj,keep);
  put('kiban.js',kjs.replace("const r = jikan()","for(;;);const r = jikan()"));process.env.YOSOKU_MATSU='1500';const t1=Date.now();check('計算が終わらない時は、止めて × で終わる・FF の分は送る',await run(NOW+2400e3)===1&&kinds()==='~pc,~ypc'&&/時間内に終わらない/.test(logs.join())&&Date.now()-t1<8000,[kinds(),logs]);delete process.env.YOSOKU_MATSU;put('kiban.js',kjs);
  kei('keisan.js.x','');const kk=fs.readFileSync(path.join(run0,'keiei','keisan.js'),'utf8');kei('keisan.js','こわれた(');put('予測/'+W1+'.json',yosoku(W1,455));check('店長だけの束が作れない時も、だれでも見る束は送る',await run(NOW+2400e3)===1&&kinds()===`~pc,~y~${W1},~ypc`,[kinds(),logs]);kei('keisan.js',kk);put('予測/'+W1+'.json',yosoku(W1,450));
  check('直ると、また送れる',await run(NOW+3000e3)===0,logs);
  await run(NOW+6*864e5);check('終わった週は計算し直さず、選べるまま残す',Object.keys(JSON.parse(sent.find(s=>/~ypc$/.test(s.id)).d).w).join()===[W1,W2].join()&&!kinds().includes('~y~'),kinds());
  await run(NOW+3000e3);
  const did=box+'~y~'+W1,dj=await ev(`__cloud.docs[${JSON.stringify(did)}].d`);
  await ev(`__cloud.docs[${JSON.stringify(did)}].d=__cloud.docs[${JSON.stringify(box+'~y~'+W2)}].d;frames.yosoku.remove();delete frames.yosoku;showSystem('yosoku');1`);
  check('別の週の中身にすり替わった時は出さない',await until(`/受け取れませんでした/.test(${Y}.body.textContent)`)&&await ev(`!${q('.map')}`),await text('body'));
  await ev(`__cloud.docs[${JSON.stringify(did)}].d=${JSON.stringify(dj)};1`);await tap('[data-go]');check('直れば出る',await until(`!!${q('.map')}`));

  // --- 店の切りかえ ---
  await ev(`setCurrent('t2');1`);check('大町に切りかえると、大町の分',await until(`frames.yosoku&&${q('.dsel')}&&/550人/.test(${q('.dsel')}.textContent)`),await text('body'));
  await ev(`setCurrent('t3');1`);check('予測の無い店では、ほかの店の分を出さない',await until(`/この店の予測は、ありません/.test(${Y}.body.textContent)`)&&await ev(`!${q('.map')}`));
  await ev(`setCurrent('t1');1`);await until(`!!${q('.map')}`);
  check('この画面からは、受け箱に何も書いていない',await ev(`Object.keys(__cloud.docs).filter(k=>/^[0-9a-f]{64}~/.test(k)).length`)===8&&await ev(`__cloud.docs[${JSON.stringify(did)}].d`)===dj,[writes,await ev(`Object.keys(__cloud.docs).map(k=>k.slice(-14))`)]);
  check('控えの書き出し・履歴は、今までの画面だけが対象',await ev(`Object.keys(SYSTEMS).join()==='ff,ws,cal,uriba'&&dataSys()==='ws'`));

  // --- 売れやすい傾向 ---
  check('傾向のファイルが無い週は、束にも画面にも傾向の欄が無い（地図の大きさも前のまま）',!/"kei"/.test(S)&&await ev(`!${q('#y-kei')}&&!${Y}.body.classList.contains('kei-on')`));
  const kt=(up,time,x)=>({up,why:'見本の理由',who:'見本の客',time,kara:'見本神社の催し',kon:'調査の数字あり',src:'SECRET-SRC https://example.invalid/x',...x});
  const keiF=(f=()=>{},week=W1)=>{const j={week,made:'x',stores:Object.fromEntries(['niimura','omachi'].map(s=>[s,{days:Array.from({length:7},(_,i)=>({date:add(week,i),top:[kt(['カップ麺','ホット飲料'],[14,21]),kt(['弁当'],[6,14],{kon:'考え方だけ',why:'7日の朝に、見本の'+(i+1)+'日目'}),kt(['見本の種類'],[15,24])],down:[{c:['アイス','氷'],why:'見本の寒さ',kara:null,time:[6,13]}],hoka:i===6?[]:[kt(['傘'],[14,15])]}))}]))};f(j.stores.niimura.days[2],j);return j;};
  const kt1=(f)=>{const L=[];put('傾向/'+W1+'.json',typeof f==='string'?f:keiF(f));const b=yo.taba(kiban,W1,yo.yomu(kiban),x=>L.push(x));return [b.stores.niimura.days[2].kei,L.join(),JSON.stringify(b)];};
  const [k0,,KS]=kt1();check('束に、種類・理由・来そうな人・時間・考え方の印だけが入る（出どころ・元の出来事の欄は入れない）',JSON.stringify(k0.top[1])===JSON.stringify({u:['弁当'],w:'7日の朝に、見本の3日目',d:'見本の客',t:[6,14],k:true,g:''})&&k0.top[0].k===false&&JSON.stringify(k0.down)===JSON.stringify([{u:['アイス','氷'],w:'見本の寒さ',t:[6,13]}])&&k0.hoka.length===1&&!/SECRET|example|https/.test(KS),k0);
  const nuku=[...['１０コ','10こ','10ケ','三本','数本','百円','10パック','5箱','2ダース','10人来る','3分の1','半分','過半数','example.com を見る'].map(t=>['数の言葉 '+t,d=>{d.top[0].why='見本は'+t}]),['個数',d=>{d.top[0].why='１０個は売れる'}],['漢数字の個数',d=>{d.top[0].why='数個は売れる'}],['割合',d=>{d.hoka[0].who='客の5割'}],['％',d=>{d.top[1].why='30％増える'}],['倍',d=>{d.down[0].why='ふだんの半分か2倍'}],['種類に個数',d=>{d.top[0].up=['水 3本']}],['HTML',d=>{d.top[0].why=EVIL}],['URL',d=>{d.top[0].who='https://example.invalid'}],['改行',d=>{d.top[0].why='あ\nい'}],['売上の言葉',d=>{d.top[0].why='売上が増える'}],['空の理由',d=>{d.top[0].why=''}],['長すぎ',d=>{d.top[0].why='あ'.repeat(61)}],['種類が無い',d=>{d.top[0].up=[]}],['時間の逆',d=>{d.top[0].time=[20,6]}],['時間が字',d=>{d.top[0].time=['6',9]}],['25時',d=>{d.down[0].time=[6,25]}],['4つ',d=>{d.top.push(d.top[0])}],['根拠の強さ',d=>{d.top[0].kon='x'}],['並びでない',d=>{d.hoka={}}],['日付',d=>{d.date='2030-01-09'}],['6日',(d,j)=>{j.stores.omachi.days.pop()}],['店が無い',(d,j)=>{delete j.stores.omachi}],['週',(d,j)=>{j.week=W2}],['書きかけ','{"week":'],['null','null']].map(([n,f])=>{const [k,L,s]=kt1(f);return [n,k===undefined&&s===JSON.stringify(yoNashi())&&/傾向だけ抜いて/.test(L)&&!/example|onerror/.test(L)];});
  function yoNashi(){const b=JSON.parse(KS);for(const s of ['niimura','omachi'])b.stores[s].days.forEach(d=>{delete d.kei});return b;}
  check('個数・割合が混じる・形がおかしい時は、傾向だけ抜いて、ほかは同じ束（'+nuku.length+'通り）',nuku.every(x=>x[1]),nuku.filter(x=>!x[1]));
  check('個数ではない言い方は、抜かずに出す（一人ぐらし・一日じゅう・二十歳・7日の朝・一度は）',['一人ぐらしの人','一日じゅう寒い','二十歳の人','7日の朝に食べる','一度は見に行く','近くのここの人'].every(t=>!!kt1(d=>{d.top[0].why=t})[0]));
  check('きっかけ：この店のまわりの何で出たかが入る。出せない字（個数・URL・売上）の時は、きっかけだけ空にする',(()=>{const G=v=>kt1(d=>{d.top[0].kik=v})[0]?.top[0].g;return G('あすの大雪の予報')==='あすの大雪の予報'&&G('10個のおまけ')===''&&G('https://x.invalid')===''&&G('売上の日')===''&&G(undefined)===''})());
  check('束の形の点検は、傾向の中の知らない項目も止める',[k=>{k.src='x'},k=>{k.top[0].kosu=1},k=>{k.top[0].t=['x']}].every(f=>{const b=JSON.parse(KS);f(b.stores.niimura.days[0].kei);try{yo.tashikame(b,yo.KATA);return false;}catch(e){return true;}}));
  put('傾向/'+W1+'.json',keiF(d=>{d.top[0].why='10個売れる'}));check('抜いた週も送れて、× で終わらない（予測が止まらない）',await run(NOW+3600e3)===0&&/傾向だけ抜いて/.test(logs.join())&&/~ypc$/.test(kinds()),[kinds(),logs]);
  put('傾向/'+W1+'.json',keiF());check('傾向のファイルが変わると、その週を送り直す',await run(NOW+3700e3)===0&&kinds()==='~pc,~y~'+W1+',~m~'+W1+',~ypc',[kinds(),logs]);
  await tap('[data-go]');const KE=()=>text('#y-kei');
  check('画面に「売れやすい傾向」：種類と英語・理由・来そうな人・時間・考え方の印・注意書き',await until(`!!${q('#y-kei')}`)&&/カップ麺cup noodlesホット飲料hot drinks/.test(await KE())&&/14〜21時/.test(await KE())&&/見本の理由/.test(await KE())&&/来そうな人Who：見本の客/.test(await KE())&&/見本の3日目/.test(await KE())&&/売れにくいSlowerアイスice cream氷ice6〜13時。見本の寒さ/.test(await KE())&&/この店の実績ではまだ確かめていません。個数は在庫といつもの売れ方で決めてください/.test(await KE())&&await ev(`${Y}.querySelectorAll('.kei .kg').length`)===1,await KE());
  check('傾向の欄に、個数・割合が無い',!/\d\s*(個|割|倍|%|％)/.test(await KE()),await KE());
  check('種類に絵が付く（知らない種類には付かない）・絵は1枚の決まった場所を指す・絵のファイルがある',await ev(`(()=>{const B=[...${Y}.querySelectorAll('#y-kei .u b')],g=n=>B.find(b=>b.textContent.startsWith(n)),p=n=>{const e=g(n)&&g(n).querySelector('.se');return e?e.style.backgroundPosition:''};return p('カップ麺')==='100% 0%'&&p('弁当')==='0% 0%'&&!g('見本の種類').querySelector('.se')&&${Y}.querySelectorAll('.ku .se').length===2})()`)&&fs.statSync(path.join(root,'v2/yosoku/shurui.jpg')).size<250000);
  const on=()=>ev(`[...${Y}.querySelectorAll('.kei li')].map(e=>e.classList.contains('on')&&frames.yosoku.contentWindow.getComputedStyle(e.querySelector('.im')).display!=='none'?1:0).join('')`);
  const jk=[];for(const v of [5.75,6,13.75,14,15,20.75,21,23.75]){await slide(v);jk.push(await on());}check('「この時間」の印は、始まりの時刻から、終わりの時刻の前まで',jk.join()==='0000,0100,0100,1001,1010,1010,0010,0010',jk);await slide(14.25);
  const hk=()=>ev(`[${q('[data-hk]')}.getAttribute('aria-expanded'),${q('#y-hoka')}.hidden,${q('[data-hk]')}.getBoundingClientRect().height>=44].join()`);
  const h0=await hk();await tap('[data-hk]');const h1=await hk();await slide(16);const h2=await hk();await tap('[data-go]');await sleep(400);const h3=await hk();await tap('[data-hk]');const h4=await hk();
  check('「ほかの傾向を見る」は初めは閉じていて、押すと開き、もう一度で閉じる（つまみ・更新では閉じない）',[h0,h1,h2,h3,h4].join('/')==='false,true,true/true,false,true/true,false,true/true,false,true/false,true,true',[h0,h1,h2,h3,h4]);
  await tap('[data-hk]');await tap('[data-d="2030-01-04"]');check('日を変えると、その日の傾向になり、「ほか」は閉じる',/見本の4日目/.test(await KE())&&!/見本の3日目/.test(await KE())&&/^false,true/.test(await hk()),await KE());
  await tap('[data-d="2030-01-07"]');check('ほかの傾向が無い日は、ボタンも無い',await ev(`!${q('[data-hk]')}&&!!${q('#y-kei')}`));
  await tap(`[data-w="${W2}"]`);await until(`/1\\/8/.test(${q('h1')}.textContent)`);check('傾向の無い週に変えると、欄が消える',await ev(`!${q('#y-kei')}&&!${Y}.body.classList.contains('kei-on')&&!!${q('.map')}`));
  {const x=JSON.parse(KS),h='<img src=x onerror="window.top.__evil=3">',D=x.stores.niimura.days;D[2].kei={top:[{u:[h,'__proto__'],w:h,d:h,t:[h,9],k:h},{u:[h,'constructor'],w:h,d:h,t:[0,24],k:h},null,{u:'x'}],down:[{u:[h],w:h,t:[0,24]}],hoka:h};D[3].kei='x';D[4].kei={top:5,down:{},hoka:null};
    const ids=[box+'~y~'+W1,box+'~ypc'],moto=[];for(const i of ids)moto.push(await ev(`__cloud.docs[${JSON.stringify(i)}].d`));const pcx=JSON.parse(moto[1]);pcx.w[W1]=NOW+9e6;
    await ev(`__cloud.docs[${JSON.stringify(ids[0])}].d=${JSON.stringify(await mill.seal({week:'y|'+W1,n:1,t:NOW+9e6,sha:'x',j:x},pub,code))};__cloud.docs[${JSON.stringify(ids[1])}].d=${JSON.stringify(JSON.stringify(pcx))};frames.yosoku.remove();delete frames.yosoku;showSystem('yosoku');1`);await until(`!!${q('#y-kei')}`);await sleep(300);
    check('届いた傾向に変な字・変な形が来ても、字のまま出るか、出さない（画面は止まらない）',await ev(`!window.__evil&&!${q('.kei img')}&&${Y}.querySelectorAll('.kei li').length===1&&!${q('[data-hk]')}`)&&!/function|object/i.test((await KE()).replaceAll(h,'')),await KE());
    const kowa=[];for(const d of ['2030-01-04','2030-01-05']){await tap(`[data-d="${d}"]`);kowa.push(await ev(`!${q('#y-kei')}&&!!${q('.n1')}`));}check('傾向の形が全部こわれていても、欄が出ないだけ',kowa.every(Boolean),kowa);
    await ev(`__cloud.docs[${JSON.stringify(ids[0])}].d=${JSON.stringify(moto[0])};__cloud.docs[${JSON.stringify(ids[1])}].d=${JSON.stringify(moto[1])};frames.yosoku.remove();delete frames.yosoku;showSystem('yosoku');1`);await until(`!!${q('[data-hk]')}`);await tap('[data-hk]');}
  await shot('5_傾向',1143,787);await shot('5_傾向',970,1335);await shot('5_傾向',1407,898);await shot('5_傾向',390,844);

  // --- 大きさ・動きを減らす設定（傾向を開いたまま） ---
  const fit=[];for(const [w,h] of [[1143,787],[985,1290],[1407,898],[1024,768],[820,1180],[970,1335],[390,844]]){await size(w,h);fit.push(await ev(`(()=>{const d=${Y},W=frames.yosoku.contentWindow.innerWidth;return [W,d.documentElement.scrollWidth<=W,[...d.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.width>=44&&r.right<=W+1}),${q('#y-r')}.getBoundingClientRect().height>=44].join()})()`));}
  check('7つの大きさで、横にはみ出さない・押す所は44px 以上',fit.every(f=>/^\d+,true,true,true$/.test(f)),fit);
  await size(1143,787);await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await ev(`frames.yosoku.remove();delete frames.yosoku;showSystem('yosoku');1`);await until(`!!${q('.map')}`);await slide(8);await tap('[data-pl]');await sleep(700);
  check('動きを減らす設定では、自動で動かず、押すと1時間すすむ',await text('#y-t')==='9:00'&&await ev(`frames.yosoku.contentWindow.getComputedStyle(${q('.fr')}).animationName`)==='none',await text('#y-t'));
  check('画面の中のエラーは0',!errs.length,errs);
}catch(e){ng++;console.error('×',e);}
finally{
  if(ws)await Promise.race([cmd('Browser.close',{},null).catch(()=>{}),sleep(3000)]);
  server.close();
  console.log(`${count-ng}/${count} ○`);process.exit(ng?1:0);
}})();
