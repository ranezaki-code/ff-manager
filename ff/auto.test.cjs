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
  const PM=Array.from({length:ri(4,12)},(_,i)=>{const cost=ri(30,200),c=pick(CATS);return {id:'p'+i,name:c+'の試験'+i,category:c+(R()<.2?'新商品':''),cost,stdPrice:cost*2,shopPrice:Math.round(cost*(1.3+R()*1.5)),disc:20,minCount:1,batchUnit:pick([1,1,1,2,3,5]),tags:'',order:i,enabled:R()<.95,isNew:false,isInvest:R()<.15,noStockout:R()<.2,...(R()<.1?{startDate:add(WS,ri(-10,5))}:{}),...(R()<.1?{slotOff:{}}:{})}});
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
  const E={a:[],hand:[],log:[],undo:[],late:[],grp:[],free:[],other:[],sum:[],warn:0};let pins=0,locks=0,changed=0,imports=0,held=0;
  for(let k=0;k<N;k++){
    seed=50000+k;const s=store();let day=ri(-1,6),hour=R()*24;now.ctx.warns.length=0;
    const at=()=>{now.ctx.window._dateTodayOverride=add(WS,day);now.ctx.window._soNowOverride=hour;};at();
    // 記録：始まった枠に「作った」「在庫欠品」「余り」「完売」
    for(const p of s.PM)for(let d=0;d<7;d++)for(const h of s.catCfg[p.category].slots)if((d<day||(d===day&&h<=hour))&&R()<.4){const q=d+'_'+h+'_'+p.id;pick([()=>s.checks[q]=true,()=>s.skipped[q]=true,()=>s.leftovers[q]=true,()=>s.soldOuts[q]=[{added:1}]])();}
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
        if(R()<.7){now.call('put',keep);hour=h0;day=d0;at();}
      }
      if(R()<.5){hour+=ri(1,10);if(hour>=24){hour-=24;day++;}at();}   // 次の版までに時間が進む（0時をまたぐ時も）
    }
    // 今週の数が、次の週に入れたセールで動かない
    if(day>=0&&day<7){const nx=key(add(WS,7)),n0=now.json('all()'),f0=now.json(`(()=>{const f=_gbFrozen(),o={};for(const p of S.PM)for(let d=0;d<7;d++)for(const h of _slotsD(p.category,d))o[d+'|'+h+'|'+p.id]=f(d,mainCatOf(p.category),h);return o})()`);
      const ids=now.json('((_gbCur()||{}).sales||[]).map(a=>a.id)'),j=mill(add(WS,7),{sales:[{id:ids[0]||'s1',label:'x',kind:'会員',cat:pick(CATS),names:[],from:add(WS,ri(-3,6)),to:add(WS,12),store:'共通'}]});
      now.run(`_gbIn(${J(nx)},()=>gaibuImport(${J(j)},'box',{n:9,t:9,sha:'n'}))`);const n1=now.json('all()');for(const q in n0)if(f0[q]&&J(n0[q])!==J(n1[q]))E.other.push({k,q,前:n0[q],後:n1[q]});}
    // まだ来ていない週：今までのボタンと同じ結果
    {const s2=store();s2.budget.millAuto=true;now.ctx.window._dateTodayOverride=add(WS,-3);const j=mill(),go=(via,on)=>{s2.budget.millAuto=on;now.call('put',J(s2));now.run(`gaibuImport(${J(j)},${J(via)},{n:1,t:1,sha:'a'})`);return now.json('[all(),_gbCur().val,_gbCur().sug,_gbCur().why]')};if(!eq(go('box',true),go('box',false)))E.free.push(k);}
  }
  const bad=(n,x)=>check(n,!x.length,{数:x.length,例:x[0]});
  console.log(`　でたらめな店 ${N}・入れた回 ${imports}・数が変わった商品のマス ${changed}・止めた数 ${pins}・組み方の守り ${locks}・元に戻す ${held*2}`);
  check('試験が空回りしていない（変わったマス・止めた数・組み方の守りが、どれも出ている）',changed>100&&pins>5&&locks>50&&held>50,{changed,pins,locks,held});
  bad('守り a：過ぎた日・始まった時間・記録のある時間は、作る数も％も変わらない',E.a);
  bad('守り a：もう作った分の組み方を守る（まとめて作った時間に、もう一度作らない・空けない）',E.grp);
  bad('守り a：次の週にセールが入っても、今週の始まった時間の数は動かない',E.other);
  bad('守り b：手で直したマス・0 にしたマスは、3つの版が続けて来ても残る',E.hand);
  bad('守り c：画面に出す「前の数→新しい数」が、本当の作る数の差と全部同じ',E.log);
  bad('守り c：種類ごとの合計の差も、商品の差の合計と同じ',E.sum);
  bad('守り d：すぐ元に戻すと、作る数も③の中身も入る前と同じ',E.undo);
  bad('守り d：時間が進んでから元に戻しても、もう始まった時間の数は動かない',E.late);
  bad('まだ始まっていない週では、今までのボタンと同じ結果になる',E.free);
  // 3) 失敗した時・版の番号
  seed=7;now.ctx.window._dateTodayOverride=add(WS,1);now.ctx.window._soNowOverride=11;now.call('put',J(store()));now.run(`gaibuImport(${J(mill())},'box',{n:1,t:1,sha:'a'})`);const b0=now.json('[S.gaibu,all()]');
  const r=now.json(`(()=>{const k=_gbSig;let r;try{_gbSig=()=>{throw Error('途中で失敗')};r=gaibuImport(${J(mill())},'box',{n:2,t:2,sha:'b'})}finally{_gbSig=k}return r})()`);check('入れている途中で失敗したら、全部が元のまま',r.ok===false&&eq(b0,now.json('[S.gaibu,all()]')),r);
  // 手で直したマス：ミルの行が消える・手の値と同じ％になる → その後また別の％が来る
  {now.ctx.window._dateTodayOverride=add(WS,-1);seed=11;const s=store();s.catOn[CATS[0]]=true;s.catCfg[CATS[0]]={ah:6,slots:[6,10,14]};s.PM[0]={...s.PM[0],category:CATS[0],enabled:true};now.call('put',J(s));const v=(n,pct)=>now.run(`gaibuImport(${J({week:{start:WS},days:[],ff:pct?[{date:add(WS,3),cat:CATS[0],pct}]:[]})},'box',{n:${n},t:${n},sha:'h${n}',auto:true})`),at=()=>now.json(`[6,10,14].map(h=>_gbGet(_gbCur().val,3,'ホットFF',h))`),out=[];
    v(1,20);now.run(`_gbCat='ホットFF';_gbSel=['3|6'];gbStep(-20);_gbSel=['3|10'];gbStep(15)`);out.push(at());for(const [n,p] of [[2,0],[3,30],[4,35],[5,-10]]){v(n,p);out.push(at())}
    check('守り b：ミルの行が消えても・手の値と同じ％になっても、その後の版で手の値は変わらない',eq(out,[[0,35,20],[0,35,0],[0,35,30],[0,35,35],[0,35,-10]]),out);now.run(`_gbCat='ホットFF';gbResetToSug()`);v(6,40);check('　「ミルの提案に戻す」を押した後は、またミルの％に付いていく',eq(at(),[40,40,40]),at());}
  check('戻した版と、それより古い版は入れない・新しい版は入れる',now.json(`[['a',3,5],['x',2,9],['x',3,5],['x',3,6],['x',4,1]].map(([sha,n,t])=>_gbHeld({sha,n,t},{sha:'a',n:3,t:5}))`).join()==='true,true,true,false,false');
}
console.log(`${count-ng}/${count} ○`);process.exit(ng?1:0);
