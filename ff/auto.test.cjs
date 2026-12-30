// FF③ ミルのデータの自動の反映：計算と守りの試験（2026-12-29）。データは全部作り物。ネットにもファイルにもつながない。
//   node ff/auto.test.cjs            N=<店の数>（既定 150）
// 1) 自動を切った店・データが来ない店で、作る数が前の版（26d8c69）と1つも変わらない事
// 2) 自動で入れた時の守り a〜d を、でたらめな店・時刻・版で確かめる
const fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process'),path=require('node:path');
const root=path.resolve(__dirname,'..'),N=+process.env.N||150,BASE='26d8c69';let ng=0,count=0;
const check=(name,ok,d)=>{count++;if(!ok)ng++;console.log((ok?'○ ':'× ')+name+(ok?'':'　'+JSON.stringify(d).slice(0,900)))};
const base=f=>cp.execFileSync('git',['show',BASE+':'+f],{cwd:root,encoding:'utf8',maxBuffer:1e8});
function app(html){
  const noop=()=>{},ctx=vm.createContext({V2FF:{MEM:true},document:{addEventListener:noop,getElementById:()=>null,querySelectorAll:()=>[],documentElement:{style:{},classList:{add:noop}}},window:{addEventListener:noop},location:{search:'',protocol:'file:'},navigator:{},localStorage:{getItem:()=>null,setItem:noop},URLSearchParams,console:{log:noop,warn:(...a)=>{ctx.warns.push(a.map(String).join(' '))},error:noop},setTimeout:noop,setInterval:noop,clearTimeout:noop,warns:[]});
  const run=x=>vm.runInContext(x,ctx);run([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1]);
  run(`confirm=()=>true;showToast=()=>{};renderGaibuTab=()=>{};
  function put(s){for(const k of Object.keys(S))delete S[k];Object.assign(S,JSON.parse(s));_gbSel=[];clearAllocCache();clearRiceCache();clearCustFillCache();clearZeroMemo();}
  function all(){const o={};for(const p of S.PM)for(let d=0;d<7;d++)for(const h of _slotsD(p.category,d)){const a=getProdCntDetail(p.id,d,h);o[d+'|'+h+'|'+p.id]=[a.total,a.natural,a.forced,getInvestExtra(p.id,d,h)]}return o}
  function deep(){return JSON.stringify([all(),S.PM.map(p=>[0,1,2,3,4,5,6].map(d=>_slotsD(p.category,d).map(h=>{const m=millInfo(p.id,d,h),q=probUse(p,d,h)&&getSlotMake(p,h)&&probCell(p,d,h);return [m&&m.base,m&&m.diff,m&&m.hand,saleBase(p.id,d,h),q&&q.n,q&&q.group]}))),S.gaibu[S.activeWeek]&&[S.gaibu[S.activeWeek].val,S.gaibu[S.activeWeek].sug,S.gaibu[S.activeWeek].why]])}`);
  return {run,json:x=>JSON.parse(run('JSON.stringify('+x+')')),call:(f,...a)=>run(f+'('+a.map(x=>JSON.stringify(x)).join(',')+')'),ctx};
}
let seed=1;const R=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff},ri=(a,b)=>a+Math.floor(R()*(b-a+1)),pick=a=>a[ri(0,a.length-1)],CATS=['ホットFF','常温FF','中華まん','まちかど厨房'];
const add=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10),key=d=>d.split('-').map(Number).join('.');
const WS='2027-01-12';
function store(){   // 時間帯・商品・客数・実績・設定がばらばらの店
  const catCfg={},catOn={};for(const c of CATS){const s=[...new Set(Array.from({length:ri(2,R()<.1?10:6)},()=>ri(0,22)))].sort((a,b)=>a-b);for(const x of [c,c+'新商品']){catCfg[x]={ah:ri(3,10),slots:R()<.9?s:s.slice(0,-1).length?s.slice(0,-1):s};catOn[x]=R()<.92;}if(R()<.15)catCfg[c].hist=[{to:add(WS,ri(-1,4))+' 1'+ri(0,9)+':30',slots:[6,12,18],ah:6}];}
  const PM=Array.from({length:ri(4,12)},(_,i)=>{const cost=R()<.06?0:ri(30,200),c=pick(CATS);return {id:'p'+i,name:(c===CATS[3]?'弁当':c)+'の試験'+i,category:c+(R()<.2?'新商品':''),cost,stdPrice:cost*2,shopPrice:cost?Math.round(cost*(1.3+R()*1.5)):150,disc:20,minCount:1,batchUnit:pick([1,1,1,2,3,5]),tags:'',order:i,enabled:R()<.95,isNew:false,isInvest:R()<.15,noStockout:R()<.2,...(R()<.1?{startDate:add(WS,ri(-10,5))}:{}),...(R()<.1?{slotOff:{}}:{})}});
  if(PM.length>5&&R()<.3){PM[1].packOf='p0';PM[1].packSize=2;PM[1].packShare=50;PM[0].category=PM[1].category=CATS[1];}
  const cust=()=>Array.from({length:7},()=>Array.from({length:24},(_,h)=>h<5?ri(0,6):ri(8,45))),rate=PM.map(()=>ri(1,70)),weeks={},w=(i,ws)=>({weekStart:ws,cust:cust(),checks:{},skipped:{},soldOuts:{},leftovers:{},orderChecks:{},ji:Object.fromEntries(PM.filter(()=>R()<.93).map((p,j)=>[p.id,{teika:Math.round(rate[j]*(.6+R()*.8)),nebiki:ri(0,4),haiki:ri(0,12)}]))});
  for(let i=ri(0,9);i>=-1;i--)weeks[key(add(WS,-7*i))]=w(i,add(WS,-7*i));
  const a=weeks[key(WS)],S={storeName:'試験の新村',chainName:'',PM,catOn,catCfg,ji:a.ji,prevJi:{},cust:a.cust,ext:Array.from({length:7},()=>({weather:'',temp:5,event:'',correction:R()<.1?10:0})),rules:[],checks:{},skipped:{},soldOuts:{},leftovers:{},orderChecks:{},budget:{target:0,wasteTarget:0,newProductBudgets:{},investBudgets:{},newProductCounts:R()<.3?{p2:3}:{},investCounts:R()<.3?{p3:4}:{},investDays:{}},discHist:[],discountSchedule:{},施策:[],gaibu:{},weekStart:WS,activeWeek:key(WS),weeks};
  return S;
}
function mill(ws=WS,o={}){   // 作り物の外部要因データ。項目が無い古い形も混ぜる
  const ff=Array.from({length:ri(0,14)},()=>{const f=ri(0,20);return {date:add(ws,ri(0,6)),store:pick(['新村','大町','共通',undefined]),cat:pick([...CATS,'全部',undefined]),from:pick([f,undefined]),to:pick([f+ri(1,8),undefined]),pct:pick([-40,-20,-10,-5,5,10,20,35,60]),reason:pick(['雨<b>の日','お祭り',undefined])}});
  const j={week:{start:ws},updatedAt:'2027-01-1'+ri(0,9),days:Array.from({length:ri(0,7)},(_,i)=>({date:add(ws,i),weather:{新村:{sky:'晴',hi:3,lo:-4,pop:10}},labels:{共通:['印']}})),ff,items:[],sales:R()<.35?[{id:'s'+ri(1,2),label:'試験のセール',kind:'会員',cat:pick(CATS),names:[],from:add(ws,ri(-14,3)),to:add(ws,ri(4,9)),store:'共通'}]:[],...o};
  if(R()<.15)delete j.sales;if(R()<.1)delete j.items;if(R()<.05)delete j.ff;return j;
}
const J=JSON.stringify,eq=(a,b)=>{const s=o=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,s(o[k])])):o;return J(s(a))===J(s(b))};

for(const file of ['ff/index.html','v2/ff/index.html']){
  console.log('--- '+file);
  const old=app(base(file)),now=app(fs.readFileSync(path.join(root,file),'utf8'));
  // 1) 前の版と同じか
  {let bad=0,first=null,cells=0,n=file[0]==='v'?Math.ceil(N/3):N;for(let k=0;k<n;k++){seed=1000+k;const s=store(),mode=k%3;if(mode===1)s.budget.millAuto=false;   // 0＝データが来ない店（自動は入のまま） 1＝自動を切って、前からの入れ方を使う店 2＝自動は入・手の調整だけ
      const steps=[];if(mode===1)for(let i=0;i<ri(1,4);i++)steps.push(['imp',mill(),pick(['box','file'])],...(R()<.6?[['step',ri(0,6),pick([5,-5,10])]]:[]),...(R()<.3?[['zero']]:[]),...(R()<.2?[['reset']]:[]));
      if(mode===2)steps.push(['step',ri(0,6),20],['step',ri(0,6),-15]);
      const t=[add(WS,ri(-2,7)),R()*24],go=a=>{a.ctx.window._dateTodayOverride=t[0];a.ctx.window._soNowOverride=t[1];a.call('put',J(s));const out=[a.run('deep()')];for(const [f,x,y] of steps){a.run(f==='imp'?`gaibuImport(${J(x)},${J(y)},{n:1,t:1,sha:'a'})`:`_gbCat=_gbCatsShown()[0]||null;if(_gbCat){${f==='step'?`_gbSel=_gbSlots(_gbCat,true).map(h=>${x}+'|'+h);gbStep(${y})`:f==='zero'?'gbZeroCat()':'gbResetToSug()'}}`);out.push(a.run('deep()'));}return out};
      const a=go(old),b=go(now);cells+=a.length*s.PM.length;if(J(a)!==J(b)){bad++;const i=a.findIndex((x,i)=>x!==b[i]);first=first||{k,mode,i,step:steps[i-1],a:a[i].slice(0,200),b:b[i].slice(0,200)};}}
    check(`自動を切った店・データが来ない店・手の調整だけの店 ${n}店：作る数・見込み・印・③の値が前の版と1つも変わらない（比べた回 ${cells}）`,!bad,{bad,first});}
  if(file[0]==='v')continue;

  // 2) 守り
  const E={a:[],hand:[],log:[],undo:[],late:[],grp:[],free:[],other:[],sum:[],back:[],nb:[],ended:[],mix:[],warn:0};let pins=0,locks=0,changed=0,imports=0,held=0,rice=0,nbN=0,endN=0,mixN=0;
  for(let k=0;k<N;k++){
    seed=50000+k;const s=store();let day=ri(-1,6),hour=R()*24;now.ctx.warns.length=0;
    const at=()=>{now.ctx.window._dateTodayOverride=add(WS,day);now.ctx.window._soNowOverride=hour;};at();
    // 記録：始まった枠に「作った」「在庫欠品」「余り」「完売」
    for(const p of s.PM)for(let d=0;d<7;d++)for(const h of s.catCfg[p.category].slots)if((d<day||(d===day&&h<=hour))&&R()<.4){const q=d+'_'+h+'_'+p.id;pick([()=>s.checks[q]=true,()=>s.skipped[q]=true,()=>s.leftovers[q]=true,()=>s.soldOuts[q]=[{added:1}]])();}
    for(let d=0;d<=Math.min(day,6);d++)for(const h of s.catCfg[CATS[3]].slots)if((d<day||h<=hour)&&R()<.5){const w=s.weeks[s.activeWeek];w.rice=w.rice||{};(w.rice[d]=w.rice[d]||{})[h]={level:pick(['more','less'])};rice++;}   // ごはんの残り
    now.call('put',J(s));
    if(R()<.5)now.run(`gaibuImport(${J(mill())},'file',{n:1})`);if(R()<.4)now.run(`_gbCat=_gbCatsShown()[0]||null;if(_gbCat){_gbSel=[${ri(0,6)}+'|'+_gbSlots(_gbCat,true)[0]];gbStep(15)}`);
    let handAll=null;   // 手で直した値は、はじめに1回だけ数えて、3つの版の後まで追う
    for(let v=2;v<5;v++){
      const st=()=>now.json('S.gaibu[S.activeWeek]||{}'),nums=()=>now.json('all()'),fro=()=>now.json(`(()=>{const f=_gbFrozen(),o={};for(const p of S.PM)for(let d=0;d<7;d++)for(const h of _slotsD(p.category,d))o[d+'|'+h+'|'+p.id]=f(d,mainCatOf(p.category),h);return o})()`);
      const used=()=>now.json(`(()=>{const o={};for(const p of S.PM)if(p.enabled&&S.catOn[p.category])for(let d=0;d<7;d++)o[d+'|'+p.id]=_slotsD(p.category,d).filter(h=>probUse(p,d,h)&&getSlotMake(p,h)&&prodOnDay(p,d)&&(q=>q&&q.used)(probCell(p,d,h)));return o})()`);
      const w0=st(),n0=nums(),f0=fro(),u0=used(),hand0=handAll=handAll||now.json(`(()=>{const w=_gbCur()||{},o={...(w.hand||{})};for(const c of GB_CATS)for(const [d,h] of w.val?_gbCells(w,c):[])if(_gbGet(w.val,d,c,h)!==_gbGet(w.sug,d,c,h))o[d+'|'+c+'|'+h]=_gbGet(w.val,d,c,h);return o})()`);
      const j=mill(),r=now.json(`gaibuImport(${J(j)},'box',{n:${v},t:${v},sha:'v${v}',auto:true})`),w1=st(),n1=nums(),u1=used();imports++;if(!r.ok){E.a.push({k,v,r,w:now.ctx.warns});continue;}
      pins+=Object.keys(w1.fix||{}).length;locks+=Object.keys(w1.lock||{}).length;
      for(const q in n0)if(f0[q]&&J(n0[q])!==J(n1[q]))E.a.push({k,v,q,前:n0[q],後:n1[q],fix:(w1.fix||{})[q]});
      for(const d in w0.val||{})for(const c in w0.val[d])for(const h in w0.val[d][c])if(now.run(`!_ffSlotLock(${d},${h})`)&&w0.val[d][c][h]!==((w1.val[d]||{})[c]||{})[h])E.a.push({k,v,pct:[d,c,h]});
      for(const q in hand0){const [d,c,h]=q.split('|'),x=((w1.val[d]||{})[c]||{})[h]||0;if(x!==hand0[q]||w1.hand[q]!==hand0[q])E.hand.push({k,v,q,want:hand0[q],got:x});}
      const diff=Object.keys(n0).filter(q=>J(n0[q])!==J(n1[q])&&n0[q][0]!==n1[q][0]).sort(),L=w1.log&&JSON.parse(w1.log[Object.keys(w1.log).sort((a,b)=>b-a)[0]]),items=J(w1.log)===J(w0.log)?[]:L.items;changed+=diff.length;
      if(J(items.map(i=>i[0]+'|'+i[1]+'|'+i[2]).sort())!==J(diff)||items.some(i=>i[3]!==n0[i[0]+'|'+i[1]+'|'+i[2]][0]||i[4]!==n1[i[0]+'|'+i[1]+'|'+i[2]][0])||items.length&&L.n!==items.length)E.log.push({k,v,diff,items});
      if(items.length&&L.ch.some(c=>c[4]-c[3]!==items.filter(i=>i[0]===c[0]&&i[1]===c[1]&&s.PM.find(p=>p.id===i[2]).category.startsWith(c[2])).reduce((t,i)=>t+i[4]-i[3],0)))E.sum.push({k,v});
      // もう作った分の組み方：始まった時間と「次に作る時間」までは、作る時間の組が前と同じ
      for(const q in w1.lock||{}){const to=+w1.lock[q].split(',')[0],cut=a=>J((a||[]).filter(h=>h<=to));if(!eq(cut(u0[q]),cut(u1[q])))E.grp.push({k,v,q,lock:w1.lock[q],u0:u0[q],u1:u1[q]});}
      // 元に戻す（すぐ）
      if(w1.undo!==undefined&&w1.undo!==w0.undo){const keep=J(now.json('S'));now.run('gbAutoUndo()');const w2=st(),n2=nums();held++;if(!eq(n2,n0)||!eq(w2.sug,w0.sug||{})||!eq(w2.val,w0.val||{})||!eq(w2.why,w0.why||{})||!eq(w2.sales||[],w0.sales||[])||!eq(w2.src,w0.src||null)||w2.hold.sha!=='v'+v||w2.undo!==undefined)E.undo.push({k,v,q:Object.keys(n0).filter(q=>J(n0[q])!==J(n2[q])).slice(0,3).map(q=>[q,n0[q],n1[q],n2[q],f0[q]]),day,hour,same:[eq(w2.sug,w0.sug||{}),eq(w2.val,w0.val||{}),eq(w2.why,w0.why||{})]});now.call('put',keep);
        // 時間が進んでから元に戻す：その間に始まった時間の数は動かない
        const h0=hour,d0=day;hour+=ri(1,9);if(hour>=24){hour-=24;day++;}at();const f3=fro(),n3=nums();now.run('gbAutoUndo()');const n4=nums();for(const q in n3)if(f3[q]&&J(n3[q])!==J(n4[q]))E.late.push({k,v,q,前:n3[q],後:n4[q]});
        // まだの時間は、入る前の数に戻る。戻らない所は、数とわけが記録に全部ある（ほかの入力は変えていないので、わけは「始まった時間」か「もう作った分」だけ）
        const w4=st(),lg=JSON.parse(w4.log[Object.keys(w4.log).sort((a,b)=>b-a)[0]]),nb=lg.nb||[],df=Object.keys(n0).filter(q=>n0[q][0]!==n4[q][0]).sort();nbN+=nb.length;
        if(J(nb.map(i=>i.slice(0,3).join('|')).sort())!==J(df)||(lg.nbn||0)!==df.length||nb.some(i=>{const q=i.slice(0,3).join('|');return i[3]!==n0[q][0]||i[4]!==n4[q][0]||(i[5]==='ga.nbTime')!==f3[q]||i[5]==='ga.nbIn'||(i[5]==='ga.nbPlan'&&i[0]!==day)}))E.nb.push({k,v,df,nb});
        if(!eq(w4.sug,w0.sug||{})||!eq(w4.val,w0.val||{})||!eq(w4.why,w0.why||{}))E.back.push({k,v,中身:1});
        for(const q in n0)if(!f3[q]&&+q.split('|')[0]!==day&&J(n0[q])!==J(n4[q]))E.back.push({k,v,q,前:n0[q],後:n4[q]});
        if(R()<.7){now.call('put',keep);hour=h0;day=d0;at();}
      }
      if(R()<.5){hour+=ri(1,10);if(hour>=24){hour-=24;day++;}at();}   // 次の版までに時間が進む（0時をまたぐ時も）
    }
    // 今週の数が、次の週に入れたセールで動かない
    if(day>=0&&day<7){const nx=key(add(WS,7)),n0=now.json('all()'),f0=now.json(`(()=>{const f=_gbFrozen(),o={};for(const p of S.PM)for(let d=0;d<7;d++)for(const h of _slotsD(p.category,d))o[d+'|'+h+'|'+p.id]=f(d,mainCatOf(p.category),h);return o})()`);
      const ids=now.json('((_gbCur()||{}).sales||[]).map(a=>a.id)'),j=mill(add(WS,7),{sales:[{id:ids[0]||'s1',label:'x',kind:'会員',cat:pick(CATS),names:[],from:add(WS,ri(-3,6)),to:add(WS,12),store:'共通'}]});
      now.run(`_gbIn(${J(nx)},()=>gaibuImport(${J(j)},'box',{n:9,t:9,sha:'n'}))`);const n1=now.json('all()');for(const q in n0)if(f0[q]&&J(n0[q])!==J(n1[q]))E.other.push({k,q,前:n0[q],後:n1[q]});}
    // 週が終わった後、次の週に、終わった週と重なるセールが入っても、終わった週の数は動かない
    {const nx=key(add(WS,7)),t0=[day,hour],n=()=>now.json('[S.activeWeek,...Object.keys(S.weeks).filter(k=>k!=='+J(nx)+')].map(k=>_gbIn(k,all))');day=7+ri(0,3);at();const n0=n();
      now.run(`_gbIn(${J(nx)},()=>gaibuImport(${J(mill(add(WS,7),{sales:[{id:pick(['s1','s9']),label:'y',kind:'会員',cat:pick(CATS),names:[],from:add(WS,ri(-9,6)),to:add(WS,ri(7,12)),store:'共通'}]}))},'box',{n:10,t:10,sha:'e'}))`);const n1=n();endN++;if(!eq(n0,n1))E.ended.push({k,週:n0.findIndex((x,i)=>!eq(x,n1[i]))});[day,hour]=t0;at();}
    // 前の版（26d8c69）の端末で直した値が、新しい版で開いた後も、次の版が来た後も残る
    {const s3=store(),c=CATS[0];s3.catOn[c]=true;now.ctx.window._dateTodayOverride=old.ctx.window._dateTodayOverride=add(WS,-1);now.call('put',J(s3));const hs=s3.catCfg[c].slots,sl=[[1,hs[0]],[2,hs[0]],[3,hs.at(-1)],[4,hs[0]]],imp=(a,n)=>a.run(`gaibuImport(${J(mill(WS,{ff:Array.from({length:7},(_,d)=>({date:add(WS,d),cat:c,pct:pick([-30,-15,10,25,40])}))}))},'box',{n:${n},t:${n},sha:'m${n}',auto:true})`),step=(a,[d,h],x)=>a.run(`_gbCat=${J(c)};_gbSel=['${d}|${h}'];gbStep(${x})`),val=()=>now.json(J(sl)+`.map(([d,h])=>_gbGet(_gbCur().val,d,${J(c)},h))`);
      imp(now,1);step(now,sl[0],5);step(now,sl[1],10);if(R()<.5)imp(now,2);old.call('put',J(now.json('S')));step(old,sl[0],pick([20,-20,5]));step(old,sl[2],15);const back=R()<.5;if(back)imp(old,3);
      const want=old.json(J(sl)+`.map(([d,h])=>_gbGet(_gbCur().val,d,${J(c)},h))`),sug=old.json(J(sl)+`.map(([d,h])=>_gbGet(_gbCur().sug,d,${J(c)},h))`);now.call('put',J(old.json('S')));now.run('_gbHandFix()');const g1=val();imp(now,4);const g2=val();mixN++;
      // ミルの提案と同じ値になったマスは「手で直した」ではないので、数えない
      if(!eq(g1,want)&&want.some((x,i)=>x!==sug[i]&&x!==g1[i])||[0,1,2].some(i=>want[i]!==sug[i]&&g2[i]!==want[i]))E.mix.push({k,want,sug,g1,g2,back});}
    // まだ来ていない週：今までのボタンと同じ結果
    {const s2=store();s2.budget.millAuto=true;now.ctx.window._dateTodayOverride=add(WS,-3);const j=mill(),go=(via,on)=>{s2.budget.millAuto=on;now.call('put',J(s2));now.run(`gaibuImport(${J(j)},${J(via)},{n:1,t:1,sha:'a'})`);return now.json('[all(),_gbCur().val,_gbCur().sug,_gbCur().why]')};if(!eq(go('box',true),go('box',false)))E.free.push(k);}
  }
  const bad=(n,x)=>check(n,!x.length,{数:x.length,例:x[0]});
  console.log(`　でたらめな店 ${N}・入れた回 ${imports}・数が変わった商品のマス ${changed}・止めた数 ${pins}・組み方の守り ${locks}・元に戻す ${held*2}・ごはんの残り ${rice}・戻せなかった所 ${nbN}・終わった週 ${endN}・前の版と混ぜた ${mixN}`);
  check('試験が空回りしていない（変わったマス・止めた数・組み方の守りが、どれも出ている）',changed>100&&pins>5&&locks>50&&held>50&&rice>50&&nbN>20,{changed,pins,locks,held,rice,nbN});
  bad('守り a：過ぎた日・始まった時間・記録のある時間は、作る数も％も変わらない',E.a);
  bad('守り a：もう作った分の組み方を守る（まとめて作った時間に、もう一度作らない・空けない）',E.grp);
  bad('守り a：次の週にセールが入っても、今週の始まった時間の数は動かない',E.other);
  bad('守り b：手で直したマス・0 にしたマスは、3つの版が続けて来ても残る',E.hand);
  bad('守り c：画面に出す「前の数→新しい数」が、本当の作る数の差と全部同じ',E.log);
  bad('守り c：種類ごとの合計の差も、商品の差の合計と同じ',E.sum);
  bad('守り d：すぐ元に戻すと、作る数も③の中身も入る前と同じ',E.undo);
  bad('守り d：時間が進んでから元に戻しても、もう始まった時間の数は動かない',E.late);
  bad('守り d：時間が進んでから元に戻すと、まだの日の数と③の％は、入る前と全部同じ（原価0の商品も）',E.back);
  bad('守り d：入る前の数に戻せなかった所は、数とわけが全部記録に出る',E.nb);
  bad('終わった週の数は、次の週に重なるセールが入っても動かない',E.ended);
  bad('前の版の端末で直した値（新しい版で直した事のあるマスも）が、新しい版で開いても・次の版が来ても残る',E.mix);
  bad('まだ始まっていない週では、今までのボタンと同じ結果になる',E.free);
  // 3) 失敗した時・版の番号
  seed=7;now.ctx.window._dateTodayOverride=add(WS,1);now.ctx.window._soNowOverride=11;now.call('put',J(store()));now.run(`gaibuImport(${J(mill())},'box',{n:1,t:1,sha:'a'})`);const b0=now.json('[S.gaibu,all()]');
  const r=now.json(`(()=>{const k=_gbSig;let r;try{_gbSig=()=>{throw Error('途中で失敗')};r=gaibuImport(${J(mill())},'box',{n:2,t:2,sha:'b'})}finally{_gbSig=k}return r})()`);check('入れている途中で失敗したら、全部が元のまま',r.ok===false&&eq(b0,now.json('[S.gaibu,all()]')),r);
  // 手で直したマス：ミルの行が消える・手の値と同じ％になる → その後また別の％が来る
  {now.ctx.window._dateTodayOverride=add(WS,-1);seed=11;const s=store();s.catOn[CATS[0]]=true;s.catCfg[CATS[0]]={ah:6,slots:[6,10,14]};s.PM[0]={...s.PM[0],category:CATS[0],enabled:true};now.call('put',J(s));const v=(n,pct)=>now.run(`gaibuImport(${J({week:{start:WS},days:[],ff:pct?[{date:add(WS,3),cat:CATS[0],pct}]:[]})},'box',{n:${n},t:${n},sha:'h${n}',auto:true})`),at=()=>now.json(`[6,10,14].map(h=>_gbGet(_gbCur().val,3,'ホットFF',h))`),out=[];
    v(1,20);now.run(`_gbCat='ホットFF';_gbSel=['3|6'];gbStep(-20);_gbSel=['3|10'];gbStep(15)`);out.push(at());for(const [n,p] of [[2,0],[3,30],[4,35],[5,-10]]){v(n,p);out.push(at())}
    check('守り b：ミルの行が消えても・手の値と同じ％になっても、その後の版で手の値は変わらない',eq(out,[[0,35,20],[0,35,0],[0,35,30],[0,35,35],[0,35,-10]]),out);now.run(`_gbCat='ホットFF';gbResetToSug()`);v(6,40);check('　「ミルの提案に戻す」を押した後は、またミルの％に付いていく',eq(at(),[40,40,40]),at());}
  // 手の印と値がちがう時の見分け：[値, 手, 印の時の提案, いまの提案] → [値, 手]
  {const T=[[[55,35,30,30],[55,55]],[[40,35,30,40],[35,35]],[[30,35,30,30],[30,null]],[[0,35,30,30],[0,0]],[[35,35,30,40],[35,35]],[[40,35,undefined,40],[35,35]]],o=T.map(([[v,n,hs,g]])=>now.json(`(()=>{S.gaibu[S.activeWeek]={val:{3:{ホットFF:{6:${v}}}},sug:{3:{ホットFF:{6:${g}}}},why:{},hand:{'3|ホットFF|6':${n}},hs:${J(hs===undefined?{}:{'3|ホットFF|6':hs})}};_gbHandFix();const w=_gbCur(),again=_gbHandFix();return [_gbGet(w.val,3,'ホットFF',6),w.hand['3|ホットFF|6']??null,again]})()`));
    check('手の印と値がちがう時：前の版の直し・すれちがい・前の版の「提案に戻す」・0 を見分ける・2回目は何もしない',eq(o,T.map(x=>[...x[1],false])),o);}
  // 前の版の端末の保存で、値だけが前のミルの版に戻った時（混ざった形）：手の印を付けずに直す。人が直した1マスと、電波の無い間に2つ進んだ時も
  for(const gap of [1,2]){now.ctx.window._dateTodayOverride=add(WS,-1);seed=11;const s=store(),c=CATS[0];s.catOn[c]=true;s.catCfg[c]={ah:6,slots:[6,10,14]};s.PM[0]={...s.PM[0],category:c,enabled:true};now.call('put',J(s));const v=(n,pct)=>now.run(`gaibuImport(${J({week:{start:WS},days:[],ff:[2,3,4].map(d=>({date:add(WS,d),cat:c,pct}))})},'box',{n:${n},t:${n},sha:'h${n}',auto:true})`);
    v(1,-20);now.run(`_gbCat='ホットFF';_gbSel=['2|6'];gbStep(15)`);const b=now.json('S.gaibu');v(2,30);if(gap===2)v(3,40);const r=now.json('S.gaibu'),l=JSON.parse(J(b));l[key(WS)].val[4][c][14]=-15;const m=old.json(`_merge3({gaibu:${J(l)}},{gaibu:${J(r)}},{gaibu:${J(b)}},3,'',[])`).gaibu;
    now.run(`S.gaibu=${J(m)};_gbHandFix()`);const o=now.json('[_gbCur().val,_gbCur().hand]'),want=JSON.parse(J(r[key(WS)].val));want[2][c][6]=-5;want[4][c][14]=-15;v(5,10);const h=now.json('_gbCur().hand');
    check('前の版の端末の保存で値だけ前の版に戻っても（'+gap+'つ前）、提案の値に直る・人が直したマスは残る',m[key(WS)].val[3][c][10]===-20&&eq(o,[want,{'2|ホットFF|6':-5}])&&eq(h,{'2|ホットFF|6':-5,'4|ホットFF|14':-15}),{o,h});}
  // 400か所をこえる時：今日と明日の名前は全部出る
  {seed=21;const s=store(),P=s.PM.find(p=>p.cost&&!p.packOf&&p.id!=='p0')||s.PM[2];for(const c of CATS){s.catOn[c]=true;s.catCfg[c]={ah:4,slots:[0,3,6,9,12,15,18,21]};}s.PM=Array.from({length:70},(_,i)=>({...P,id:'m'+i,name:'多い'+i,category:CATS[i%4],cost:60,shopPrice:160,enabled:true,startDate:undefined,endDate:undefined,batchUnit:1,isInvest:false}));for(const w of Object.values(s.weeks))w.ji=Object.fromEntries(s.PM.map((p,i)=>[p.id,{teika:90+i*3,nebiki:3,haiki:5}]));s.ji=s.weeks[s.activeWeek].ji;
    now.ctx.window._dateTodayOverride=add(WS,2);now.ctx.window._soNowOverride=1;now.call('put',J(s));const n0=now.json('all()'),r=now.json(`gaibuImport(${J(mill(WS,{ff:Array.from({length:7},(_,d)=>({date:add(WS,d),cat:'全部',pct:d<4?30:90}))}))},'box',{n:1,t:1,sha:'q'})`),n1=now.json('all()'),L=JSON.parse(Object.values(now.json('_gbCur().log'))[0]),df=Object.keys(n0).filter(q=>n0[q][0]!==n1[q][0]),have=new Set(L.items.map(i=>i.slice(0,3).join('|'))),soon=df.filter(q=>/^[23]\|/.test(q));
    check(`変わった所が400をこえる時（${df.length}か所）も、今日と明日の商品（${soon.length}か所）は全部名前が出る`,df.length>450&&soon.length>50&&soon.every(q=>have.has(q))&&L.n===df.length&&r.changed===df.length&&L.items.length===Math.max(400,soon.length),[df.length,soon.length,L.items.length]);}
  // 入った後にほかの入力が変わってから戻す：わけは「入った後の入力」
  {seed=31;const s=store();s.catOn[CATS[0]]=true;s.catCfg[CATS[0]]={ah:6,slots:[6,10,14]};s.PM=[{...s.PM[0],category:CATS[0],enabled:true,cost:60,shopPrice:160,batchUnit:1,isInvest:false,startDate:undefined,endDate:undefined}];for(const w of Object.values(s.weeks))w.ji={p0:{teika:90,nebiki:3,haiki:5}};s.ji=s.weeks[s.activeWeek].ji;now.ctx.window._dateTodayOverride=add(WS,-1);now.call('put',J(s));
    now.run(`gaibuImport(${J(mill(WS,{ff:[{date:add(WS,3),cat:CATS[0],pct:50}]}))},'box',{n:1,t:1,sha:'q'})`);now.run('_gbCat="ホットFF";_gbSel=["5|10"];gbStep(100);gbAutoUndo()');const L=JSON.parse(now.json('Object.entries(_gbCur().log).sort((a,b)=>b[0]-a[0])[0][1]'));
    check('入った後に手で直したマスは、元に戻しても手の値のまま・わけに「入った後の入力」と出る',now.json('_gbCur().val[5].ホットFF[10]')===100&&L.nb&&L.nb.some(i=>i[0]===5&&i[1]===10&&i[5]==='ga.nbIn'),L.nb||0);}
  check('戻した版と、それより古い版は入れない・新しい版は入れる',now.json(`[['a',3,5],['x',2,9],['x',3,5],['x',3,6],['x',4,1]].map(([sha,n,t])=>_gbHeld({sha,n,t},{sha:'a',n:3,t:5}))`).join()==='true,true,true,false,false');
}
console.log(`${count-ng}/${count} ○`);process.exit(ng?1:0);
