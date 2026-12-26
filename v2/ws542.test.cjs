
'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const cp=require('node:child_process'), assert=require('node:assert/strict'), {test}=require('node:test');
const root=path.resolve(__dirname,'..'), source=fs.readFileSync(path.join(root,'ws/index.html'),'utf8');
const old=()=>cp.execFileSync('git',['show','f35585a:ws/index.html'],{cwd:root,encoding:'utf8',maxBuffer:8e6});
function fn(name,s){
  const offset=s.indexOf('function '+name+'(');
  const start=s.slice(offset-6,offset)==='async '?offset-6:offset;
  assert.ok(start>=0,name);
  for(let end=s.indexOf('}',start);end>=0;end=s.indexOf('}',end+1)){
    const code=s.slice(start,end+1);
    try{new vm.Script(code);return code;}catch(e){if(!(e instanceof SyntaxError)) throw e;}
  }
  throw Error(name);
}
const run=(c,s)=>vm.runInContext(s,c), at=(h,m=0,sec=0,d=13)=>new Date(2026,10,d,h,m,sec).getTime();
const iso=t=>new Date(t).toISOString(), day='2026-11-13', key='amLog_'+day;
const job=(id,min,cls='add',band=1,extras={})=>({
  id,name:'作業'+id,mhCls:cls,mhN:1,mhMin:min,kind:'a',sch7:Array.from({length:7},(_,i)=>i===band?1:0),...extras
});
const fixtures=()=>[job('A',120,'must'),job('B',80),job('C',40),job('D',50),job('E','', 'must')];
const bands=(ratio=[1,2,2,2,2,1.5,1],register=[.5,1,1,1,1,1,.5])=>({ratio,register,days:{}});
function setup(s=source,works=fixtures()){
  const state={amWorks:works,areaChecks:{},amRun:{},wsOverdueSince:at(3,0,0,12)};
  const c=vm.createContext({
    isAdmin:true,
    state, clock:at(7), AM_LOG_PRE:'amLog_',AM_LOG_DAYS:35,AM_OFF_LEAD:30,AM_OFF_GRACE:60,
    AM_NX_IDLE:15,AM_RUN_MIN:15,AM_RUN_MAX:60,AM_LATE_BAND:30,
    amNxOn:()=>true,amCkOn:()=>false,amIsOff:w=>!!w.off,amIsRep:w=>!!w.rep,amRecheckMin:()=>0,
    amKindName:k=>k,amTr2:()=>'',escapeHtml:String,amTagRank:()=>({a:0,b:1}),
    amSeqOf:w=>w.seq??null,amPri:()=>0,amWorks:()=>c.state.amWorks,
    amWorksEdit:()=>c.state.amWorks,amWork:id=>c.state.amWorks.find(w=>w.id===id),
    amDevId:()=> 'fixture',amRunEdit:()=>c.state.amRun,
    amSave:()=>{c.saved=JSON.stringify(c.state);},renderMapView:()=>{}
  });
  c.Date=class extends Date{static now(){return c.clock;}};
  const helpers=['amRepOf','amRepOcc','amRepDay','amRepMonthDay','amRepEntry','amRepSince','amRepSlot','amRepCtxRecs','amSch','amBandIdx','amSlots','amStatus','amLast','_amChecks','_amChecksRead',
    'amLogDay','amLogDayMs','amLogKeys','amLogRange','amLogSince','amWorkSince','amOccCtx','amDayOcc',
    'amTimeKey','amTimes','amFloorTm','amFloorTmStatus','amIsTimed','amGoalOf',
    'amOffLead','amOffGrace','amNext3am','amOffCut','amOffSlots','amOffRecsOf','amOffStatus',
    'amIsFreshLegacy','am5391Enabled','am5391Since','am5391TimeSince','am5391Forgot','am5391Keep',
    'am5391Cut','am5391Slots','am5391Rounds','am5391Missed','am5391Settle','am5391Html',
    'amNxOrdered','amRunMap','amRunOk','amRunClose','amRunActive','amNxLongRuns','amNxRunPast',
    'amNxClose','amNxLastAct','amNxRid','amNxDayRecs','amRunSettle','amRunForget'];
  const mh=['amMhNum','amMhSettings','amMhKey','amMhPlan','amMhSkipped','amMhMissRows','amMhSummary',
    'amMhPrune','amMhCsv','amMhCsvRead','amMhImportRows','amMhPutWork','amMhValues'];
  const start=s.indexOf('const AM_BANDS = '), end=s.indexOf('const AM_NB',start);
  run(c,s.slice(start,end)+'\nconst AM_NB=AM_BANDS.length;\n'+helpers.concat(s.includes('function amMhPlan(')?mh:[],s.includes('function amAnyOne(')?['amAnyOne']:[]).map(n=>fn(n,s)).join('\n'));
  return c;
}
function setMh(c,mh,d=day){
  c.state.amMh ||= bands();
  c.state.amMh.days[d]={mh};
}
const plan=(c,d=day)=>run(c,'amMhPlan('+JSON.stringify(d)+',clock)');
const history=c=>run(c,'JSON.stringify(amDayOcc(amLogDayMs(amLogDay(clock)),amOccCtx(clock,clock,clock)))');
const visible=c=>JSON.parse(history(c)).map(o=>o.w.id);
const statuses=c=>run(c,'JSON.stringify(amWorks().map(w=>amStatus(w,clock)))');

test('低・標準・高、タグ順、入らない回の次も試す、工数がない必須',()=>{
  const c=setup();
  for(const [mh,level,ids] of [[31.2,'低',['A','E']],[39,'標準',['A','C','E']],[52,'高',['A','B','C','D','E']]]){
    setMh(c,mh);
    assert.equal(plan(c).bands[1].level,level);
    assert.deepEqual(visible(c),ids);
    assert.equal(plan(c).missing,1);
    assert.equal(history(c),history(c));
  }
  setMh(c,31.2);
  assert.match(run(c,'amMhSummary(clock)'),/朝 低・12分 足りない/);
  assert.match(run(c,'amMhSummary(clock)'),/工数が無い必須 1件/);
  c.state.amWorks=[job('B',30,'add',1,{kind:'b',seq:1}),job('C',30,'add',1,{kind:'a',seq:2})];
  c.state.amMh=bands([0,1,0,0,0,0,0],[0,0,0,0,0,0,0]);setMh(c,.5);
  assert.deepEqual(visible(c),['C']);
});

test('同じ MH で比だけ変えると不足の帯が変わる。レジ分を先に引く',()=>{
  const c=setup(source,[job('A',90,'must'),job('B',90,'must',5)]);
  c.state.amMh=bands([0,1,0,0,0,0,0],[0,0,0,0,0,.5,0]);setMh(c,4);
  const a=plan(c);
  assert.equal(a.bands[5].register,180);
  assert.equal(a.bands[5].left,0);
  assert.equal(a.bands[5].short,90);
  assert.equal(a.daily.short,0);
  assert.deepEqual(visible(c),['A','B']);
  c.state.amMh.ratio=[0,0,0,0,0,1,0];
  assert.equal(plan(c).bands[1].short,90);
  assert.equal(plan(c).bands[5].left,60);
  c.state.amMh.ratio=[0,1,0,0,0,1,0];
  setMh(c,9);
  assert.equal(plan(c).bands[1].allocated,180);
  assert.equal(plan(c).bands[5].allocated,360);
});

test('低 → 高 → 低で開始・長い印・完了 ID・引き継ぎ・回数を保つ',()=>{
  const c=setup();
  // Dのめやす50分の2倍で長い印。7時に100分経過させる。
  c.state.amRun={active:{w:'B',s:iso(at(6,58))},long:{w:'D',s:iso(at(5,20))}};
  c.state[key]={done:{w:'C',at:iso(at(6,35))}, h1:{w:'B',h:1,t:iso(at(6,40))}};
  const read=()=>run(c,'JSON.stringify([state.amRun,state["'+key+'"],amRunActive(clock),amNxLongRuns(clock),amLogRange(clock-3600000,clock)])');
  const before=read();
  assert.equal(JSON.parse(before)[2].length,1);
  assert.equal(JSON.parse(before)[3].length,1);
  assert.equal(JSON.parse(before)[4].length,1);
  for(const mh of [31.2,52,31.2]){
    setMh(c,mh);
    assert.deepEqual(visible(c),['A','B','C','D','E']);
    assert.equal(plan(c).bands[1].used,170);
    assert.equal(read(),before);
  }
});

test('朝3時の30秒前後。締めで見送りを記録せず、必須は1回だけ記録',()=>{
  const c=setup(source,[job('A',10,'must',6,{times:['01:00'],off:true,grace:30}),job('B',10,'add',6,{times:['01:00'],off:true,grace:30})]);
  c.state.wsOverdueSince=at(3);
  setMh(c,0);setMh(c,80,'2026-11-14');
  c.clock=at(2,59,30,14);
  assert.equal(run(c,'amLogDay(clock)'),day);
  assert.equal(run(c,'am5391Settle(clock)'),0);
  assert.equal(run(c,'am5391Rounds(amWork("B"),clock).some(x=>x.day==="2026-11-13")'),false);
  c.clock=at(3,0,30,14);
  assert.equal(run(c,'amLogDay(clock)'),'2026-11-14');
  assert.equal(run(c,'am5391Settle(clock)'),1);
  assert.equal(run(c,'am5391Settle(clock)'),0);
  assert.deepEqual(Object.values(c.state[key]).map(r=>r.w),['A']);
});

test('開始・完了の取り消しと引き継ぎ u／ou で使った分を二重に数えない',()=>{
  const c=setup(source,[job('A',50)]);
  setMh(c,0);
  c.state.amRun={r1:{w:'A',s:iso(at(6,55))},r2:{w:'A',s:iso(at(6,57))}};
  c.state[key]={done:{w:'A',at:iso(at(6,59))},h1:{w:'A',h:1,u:iso(at(7)),ou:iso(at(7))}};
  c.state.areaChecks.A=[{at:iso(at(6,59))}];
  assert.equal(plan(c).bands[1].used,50);
  delete c.state.amRun.r1;delete c.state.amRun.r2;
  assert.equal(plan(c).bands[1].used,50);
  c.state[key].done.u=iso(at(7));c.state.areaChecks.A[0].u=iso(at(7));
  assert.equal(plan(c).bands[1].used,0);
  assert.deepEqual(visible(c),[]);
  assert.ok(c.state[key].h1.u&&c.state[key].h1.ou);
});


test('同じ日・同じ作業 ID でも v2 の店別保存・同期で混ざらない',async()=>{
  const v=vm.createContext({window:{},console,setTimeout,clearTimeout,TextEncoder,crypto:require('node:crypto').webcrypto});
  for(const file of ['core.js','wsspec.js']) run(v,fs.readFileSync(path.join(__dirname,file),'utf8'));
  const {Store,MemKV,MemoryCloud}=v.window.V2, cloud=new MemoryCloud();
  const stores=['fixture-a','fixture-b'].map(device=>new Store({backend:cloud.device(),space:'mh',device,kv:new MemKV(),snapshot:false}));
  try{
    const [left,right,mirror]=await Promise.all([stores[0].open('ws~fixture-a','ws'),stores[0].open('ws~fixture-b','ws'),stores[1].open('ws~fixture-a','ws')]);
    const a=setup(), b=setup();
    setMh(a,31.2);setMh(b,52);a.state[key]={r1:{w:'B',at:iso(at(6,20))}};
    left.setState(a.state);right.setState(b.state);
    await Promise.all(stores.map(s=>s.settle()));
    a.state=JSON.parse(JSON.stringify(mirror.getState()));b.state=JSON.parse(JSON.stringify(right.getState()));
    assert.equal(plan(a).bands[1].level,'低');
    assert.equal(plan(b).bands[1].level,'高');
    assert.ok(a.state[key].r1);assert.equal(b.state[key],undefined);
    assert.ok(Object.keys(left.view()).includes('s:amMh'));
  }finally{for(const store of stores) clearTimeout(store.flushT);}
});

test('日の MH が無い・比が全て 0 の日は 5.41.0 と回・状態・保存が同じ字',()=>{
  const a=setup(old()),b=setup();
  assert.equal(history(a),history(b));assert.equal(statuses(a),statuses(b));
  assert.equal(run(a,'am5391Html(amLogDay(clock),clock)'),run(b,'am5391Html(amLogDay(clock),clock)'));
  assert.equal(JSON.stringify(a.state),JSON.stringify(b.state));
  setMh(b,0);b.state.amMh.ratio.fill(0);
  assert.equal(history(a),history(b));assert.equal(statuses(a),statuses(b));
  assert.equal(run(b,'amMhSummary(clock)'),'');
});

test('CSV の BOM・引用符・不正 ID／工数・控え、日付を外す2条件',()=>{
  const c=setup();
  const before=JSON.stringify(c.state.amWorks[0]);
  const r=run(c,'amMhImportRows(amMhCsvRead(amMhCsv([["作業ID","人数","分","必須／追加"],["A",2,3,"追加"],["B",-1,3,"必須"],["未登録",1,2,"追加"]])))');
  assert.equal(r.count,1);
  assert.deepEqual(Array.from(r.rejected),['B','未登録']);
  const a=c.state.amWorks[0], expected=JSON.parse(before);
  assert.deepEqual(a,{...expected,mhN:2,mhMin:3,mhCls:'add',goal:3});
  assert.equal(c.state.amMh.backup.works[0][1].mhMin,120);
  assert.equal(run(c,'amMhCsv([["あ,\\"い\\nう"]]).charCodeAt(0)'),0xfeff);
  assert.equal(run(c,'amMhCsvRead(amMhCsv([["あ,\\"い\\nう"]]))[0][0]'),'あ,"い\nう');
  c.dates=Object.fromEntries(Array.from({length:36},(_,i)=>[new Date(Date.UTC(2026,9,9+i)).toISOString().slice(0,10),{}]));
  c.dates['2026-01-01']={};
  run(c,'amMhPrune(dates,clock)');
  assert.equal(c.dates['2026-01-01'],undefined);
  assert.equal(Object.keys(c.dates).length,36);
});

test('必須を消す版、開始済みを見送る版、レジを引かない版はそれぞれ検出する',()=>{
  const checks=[
    ['if(cls===\'must\') b.must+=cost;','if(cls===\'must\'){ b.must+=cost; skipped.add(amMhKey(o.w,o.s,o.re)); }',c=>assert.ok(visible(c).includes('A'))],
    ['const used=active.has(o)||(rec&&!completed.has(recKey));','const used=rec&&!completed.has(recKey);',c=>{c.state.amRun.r={w:'B',s:iso(at(6,59))};assert.ok(visible(c).includes('B'));}],
    ['Math.max(0,allocated-register)','Math.max(0,allocated)',c=>assert.equal(plan(c).bands[1].left,0)]
  ];
  for(const [from,to,verify] of checks){
    assert.ok(source.includes(from));
    const good=setup(),bad=setup(source.replace(from,to));
    setMh(good,0);setMh(bad,0);
    if(from.includes('allocated')){setMh(good,1);setMh(bad,1);}
    verify(good);
    assert.throws(()=>verify(bad),assert.AssertionError);
  }
});

test('1日枠の必須は帯に入れず、日の残りだけで不足を判定する',()=>{
  const w=job('A',100,'must',-1,{rep:{k:'w',d:5}});
  const c=setup(source,[w,job('B',20,'must')]);
  c.state.amMh=bands([0,1,0,0,0,0,0],[0,0,0,0,0,0,0]);
  setMh(c,1);
  const p=plan(c);
  assert.equal(p.bands[0].must,0);
  assert.equal(p.bands[1].must,20);
  assert.equal(p.bands[1].short,0);
  assert.equal(p.daily.must,120);
  assert.equal(p.daily.short,60);
  assert.deepEqual(visible(c),['A','B']);
});

test('見送りの時刻枠を売場の列と過去の未実施表示に出さない',()=>{
  const w=job('A',20,'add',1,{how:'time',times:['06:00'],grace:15});
  const c=setup(source,[w]);
  setMh(c,0);
  c.state[key]={miss:{w:'A',wsMissed:1,scheduled:iso(at(6)),hiddenAt:iso(at(6,30))}};
  assert.equal(run(c,'amStatus(amWork("A"),clock).st'),'none');
  assert.equal(run(c,'am5391Html(amLogDay(clock),clock)'),'');
  assert.equal(JSON.stringify(visible(c)),'[]');
  assert.ok(c.state[key].miss);
});

test('日の MH 保存直前に、別端末で始めた回を読み直す',async()=>{
  const v=vm.createContext({window:{},console,setTimeout,clearTimeout,TextEncoder,crypto:require('node:crypto').webcrypto});
  for(const file of ['core.js','wsspec.js']) run(v,fs.readFileSync(path.join(__dirname,file),'utf8'));
  const {Store,MemKV,MemoryCloud}=v.window.V2, cloud=new MemoryCloud();
  const stores=['fixture-a','fixture-b'].map(device=>new Store({backend:cloud.device(),space:'mh-run',device,kv:new MemKV(),snapshot:false}));
  try{
    const [remote,coll]=await Promise.all(stores.map(s=>s.open('ws~fixture','ws')));
    const c=setup(source,[job('A',25)]);
    remote.setState({...c.state,amRun:{other:{w:'A',s:iso(at(6,59))}}});
    await stores[0].settle();
    Object.assign(c,{
      window:{__v2:{store:stores[1],coll}},isAdmin:true,amMhOpen:()=>{},amSnack:()=>{},
      button:{dataset:{day},isConnected:true},
      document:{getElementById:id=>({value:id==='am-mh-r1'?'1':'0',validity:{valid:true}})}
    });
    run(c,fn('amMhSave',source));
    await run(c,'amMhSave(button)');
    assert.equal(c.state.amMh.days[day].mh,0);
    assert.deepEqual(Array.from(c.state.amMh.days[day].plan.skipped),[]);
    assert.equal(plan(c).bands[1].used,25);
    assert.equal(c.state.amRun.other,undefined);
  }finally{for(const store of stores) clearTimeout(store.flushT);}
});

test('登録表①の書き出しと再取り込みで工数が変わらない',()=>{
  const c=setup(source,[job('A',30,'add',1,{mhN:0}),job('B',15,'must',1,{mhN:2}),
    {id:'C',name:'工数なし',kind:'a',sch7:[0,1,0,0,0,0,0]}]);
  let csv='';
  Object.assign(c,{
    isAdmin:true,amNxPlace:()=>'',setTimeout:()=>{},
    Blob:class{constructor(parts){csv=parts.join('');}},
    URL:{createObjectURL:()=>'',revokeObjectURL:()=>{}},
    document:{createElement:()=>({click(){}})}
  });
  run(c,fn('amMhExport',source)+'\namMhExport(false)');
  c.csv=csv;
  const before=JSON.stringify(c.state.amWorks);
  const rows=run(c,'amMhCsvRead(csv)');
  assert.deepEqual(Array.from(rows.slice(1),r=>Array.from(r.slice(-4))),[['0','30','追加','0.5'],['2','15','必須','0.5'],['','','','']]);
  const result=run(c,'amMhImportRows(amMhCsvRead(csv))');
  // 人数0の旧行は書き出したまま保持し、再取り込みでは拒否。正常な行だけgoalを補う。
  assert.equal(result.count,2);
  assert.deepEqual(Array.from(result.rejected),['A']);
  const expected=JSON.parse(before); expected[1].goal=15;
  assert.equal(JSON.stringify(c.state.amWorks),JSON.stringify(expected));
});

test('登録表①の空欄は工数を残し、半角ハイフンはその欄だけ消す',()=>{
  const c=setup(source,[job('A',30),job('B',15,'must'),job('C',20)]);
  const result=run(c,'amMhImportRows([["作業ID","人数","分","必須／追加"],["A","","-"," "],["B","-","","-"],["C","","",""]])');
  assert.equal(result.count,3);
  assert.equal(result.rejected.length,0);
  assert.deepEqual(c.state.amWorks.map(w=>[w.mhN,w.mhMin,w.mhCls]),[[1,undefined,'add'],[undefined,15,undefined],[1,20,'add']]);
  assert.equal(c.state.amMh.backup.works[0][1].mhMin,30);
});

test('同じ日と状態の配分を使い回し、作業・MH・記録・開始の変更で作り直す',()=>{
  const c=setup(source,[job('A',20),job('B',20)]);
  setMh(c,0);
  run(c,'let builds=0; const settings=amMhSettings; amMhSettings=d=>{ builds++; return settings(d); };');
  statuses(c);
  assert.equal(run(c,'builds'),1);
  const initial=plan(c);
  assert.strictEqual(plan(c),initial);
  assert.deepEqual(Array.from(initial.skipped).map(k=>JSON.parse(k)[0]),['A','B']);
  c.state.amWorks[0].mhMin=0;
  const works=plan(c);
  assert.notStrictEqual(works,initial);
  assert.equal(works.skipped.size,1);
  c.state.amMh.days[day].mh=1000;
  const mh=plan(c);
  assert.equal(mh.skipped.size,0);
  c.state[key]={};
  const empty=plan(c);
  c.state[key].done={w:'B',at:iso(at(6,59))};
  const record=plan(c);
  assert.notStrictEqual(record,empty);
  assert.equal(record.bands[1].used,20);
  delete c.state[key].done;
  c.state.amRun.active={w:'B',s:iso(at(6,59))};
  const active=plan(c);
  assert.notStrictEqual(active,record);
  assert.equal(active.bands[1].used,20);
  assert.strictEqual(plan(c),active);
  assert.equal(run(c,'builds'),6);
});

test('MH の保存で朝の見送りを残し、20時より後の回を出す',async()=>{
  const c=setup(source,[job('A',60,'must'),job('B',60),job('C',60,'add',6)]);
  const save=mh=>{
    c.document={getElementById:id=>({value:id==='am-mh-day'?String(mh):/am-mh-r[16]$/.test(id)?'1':'0',validity:{valid:true}})};
    return run(c,'amMhSave(button)');
  };
  Object.assign(c,{window:{},button:{dataset:{day},isConnected:true},amMhOpen:()=>{},amSnack:()=>{}});
  run(c,fn('amMhSave',source));
  await save(1);
  assert.equal(run(c,'amStatus(amWork("B"),clock).st'),'none');
  c.state=JSON.parse(c.saved);
  c.clock=at(20);
  await save(6);
  assert.equal(run(c,'amStatus(amWork("B"),clock).st'),'none');
  assert.deepEqual(visible(c),['A','C']);
  assert.ok(JSON.parse(c.saved).amMh.days[day].plan.skipped.includes(JSON.stringify(['B',at(6),0])));
});

test('MH を下げても過ぎた表示は残り、まだ来ていない回は見送る',()=>{
  const c=setup(source,[job('A',60),job('B',60,'add',6)]);
  c.state.amMh=bands([0,1,0,0,0,0,1],[0,0,0,0,0,0,0]);
  setMh(c,6);
  assert.deepEqual(visible(c),['A','B']);
  c.clock=at(20);
  c.state.amMh.days[day].mh=0;
  assert.deepEqual(visible(c),['A']);
  assert.equal(run(c,'amStatus(amWork("A"),clock).st'),'fire');
});

test('時刻を過ぎた見送りは MH を上げても朝3時の前後30秒で未実施にならない',()=>{
  const c=setup(source,[job('A',60,'must',1,{off:true,times:['07:30'],grace:30}),
    job('B',60,'add',1,{off:true,times:['07:00'],grace:30})]);
  c.state.wsOverdueSince=at(3);
  c.state.amMh=bands([0,1,0,0,0,0,0],[0,0,0,0,0,0,0]);
  setMh(c,1);
  run(c,fn('am5393Plan',source));
  assert.deepEqual(visible(c),['A']);
  c.state=JSON.parse(JSON.stringify(c.state));
  c.clock=at(7,0,30);
  c.state.amMh.days[day].mh=3;
  assert.equal(run(c,'amOffStatus(amWork("B"),clock).mhSkipped'),true);
  c.clock=at(2,59,30,14);
  assert.equal(run(c,'am5391Settle(clock)'),0);
  c.clock=at(3,0,30,14);
  assert.equal(run(c,'am5391Settle(clock)'),1);
  assert.deepEqual(Object.values(c.state[key]).map(r=>r.w),['A']);
  assert.equal(run(c,'am5391Settle(clock)'),0);
});

test('帯の札、不足分、工数の無い必須の作業名は管理者だけに表示する',()=>{
  const c=setup(source,[job('A',60,'must'),...['B','C','D','E'].map(id=>job(id,'','must')),job('F',60)]);
  c.state.amMh=bands([0,1,0,0,0,0,0],[0,0,0,0,0,0,0]);
  setMh(c,0);
  const summary=()=>run(c,'amMhSummary(clock)');
  assert.match(summary(),/朝 低・60分 足りない/);
  assert.match(summary(),/工数が無い必須 4件（作業B、作業C、作業D、ほか1件）/);
  const admin=history(c);
  c.isAdmin=false;
  assert.match(summary(),/MH 0人時/);
  assert.doesNotMatch(summary(),/低|標準|高|足りない|工数が無い必須|作業[B-E]/);
  assert.equal(history(c),admin);
  assert.equal(run(c,'amStatus(amWork("F"),clock).st'),'none');
});

test('旧い見送りの印を読み、印の無い過ぎた回は今の MH で判定する',()=>{
  const c=setup(source,[job('A',60),job('B',60)]);
  setMh(c,100);
  c.state.amMh.days[day].plan={skipped:[JSON.stringify(['A',at(6),0])]};
  c.clock=at(20);
  assert.deepEqual(visible(c),['B']);
  c.state.amMh.days[day].mh=0;
  assert.deepEqual(visible(c),[]);
  assert.deepEqual(c.state.amMh.days[day].plan,{skipped:[JSON.stringify(['A',at(6),0])]});
});

function mhSaveFixture(c){
  Object.assign(c,{window:{},button:{dataset:{day},isConnected:true},amMhOpen:()=>{},amSnack:()=>{}});
  run(c,fn('amMhSave',source)+'\n'+fn('amSave',source));
  c.saveState=()=>{c.saved=JSON.stringify(c.state);};
  c.am5391Enabled=()=>false;
  return mh=>{
    c.document={getElementById:id=>({value:id==='am-mh-day'?String(mh):id==='am-mh-r1'?'1':'0',validity:{valid:true}})};
    return run(c,'amMhSave(button)');
  };
}

test('blank MH survives an offline plan update in both merge orders',async()=>{
  const c=setup(source,[job('A',60)]);
  const save=mhSaveFixture(c);
  await save(0);
  const base=JSON.parse(c.saved).amMh;
  const offline=setup(source,[job('A',60),job('B',60)]);
  offline.state.amMh=JSON.parse(JSON.stringify(base));
  await save('');
  const cleared=JSON.parse(c.saved).amMh;
  assert.equal(cleared.days[day].mh,null);
  assert.deepEqual(cleared.days[day].plan,base.days[day].plan);
  mhSaveFixture(offline);
  run(offline,'amSave()');
  const crew=offline.state.amMh;
  assert.equal(crew.days[day].mh,0);
  assert.equal(crew.days[day].plan.skipped.length,2);
  const v=vm.createContext({window:{}});
  run(v,fs.readFileSync(path.join(__dirname,'core.js'),'utf8'));
  for(const [mine,theirs] of [[crew,cleared],[cleared,crew]]){
    for(const mineWins of [false,true]){
      c.state.amMh=v.window.V2.merge3(base,mine,theirs,mineWins,9,'',[],false);
      assert.equal(c.state.amMh.days[day].mh,null);
      assert.deepEqual(c.state.amMh.days[day].plan,crew.days[day].plan);
      assert.equal(plan(c),null);
    }
  }
});

test('clearing and re-entering MH preserves past marks and no-MH output',async()=>{
  const c=setup(source,[job('A',60),job('B',60,'add',6)]);
  const save=mhSaveFixture(c);
  await save(0);
  const mark=JSON.stringify(['A',at(6),0]);
  assert.ok(c.state.amMh.days[day].plan.skipped.includes(mark));
  c.clock=at(20);
  await save('');
  const legacy=setup(old(),c.state.amWorks);
  legacy.clock=c.clock;
  assert.equal(history(c),history(legacy));
  assert.equal(statuses(c),statuses(legacy));
  assert.equal(run(c,'amMhSummary(clock)'),'');
  c.state=JSON.parse(c.saved);
  await save(100);
  assert.ok(plan(c).skipped.has(mark));
  assert.ok(c.state.amMh.days[day].plan.skipped.includes(mark));
});

test('amSave accepts non-array skipped and shown marks',()=>{
  const c=setup(source,[job('A',60)]);
  setMh(c,0);
  mhSaveFixture(c);
  for(const malformed of [12,{bad:true},'bad']){
    c.state.amMh.days[day].plan={skipped:malformed,shown:malformed};
    c.saved=undefined;
    run(c,'amSave()');
    const saved=JSON.parse(c.saved).amMh.days[day].plan;
    assert.equal(saved.skipped.length,1);
    assert.deepEqual(saved.shown,[]);
  }
});

test('200 records keep cache hits and invalidate on log, plan and MH changes',()=>{
  const c=setup(source,[job('A',60),job('B',60)]);
  setMh(c,0);
  c.state[key]=Object.fromEntries(Array.from({length:200},(_,i)=>['r'+i,{w:'other',at:iso(at(6,0,i))}]));
  const a=plan(c);
  assert.strictEqual(plan(c),a);
  c.state[key].r0.w='A';
  const b=plan(c);
  assert.notStrictEqual(b,a);
  assert.equal(b.bands[1].used,60);
  c.clock=at(20);
  const past=plan(c);
  c.state.amMh.days[day].plan.skipped.length=0;
  c.state.amMh.days[day].plan.shown.push(JSON.stringify(['B',at(6),0]));
  const shown=plan(c);
  assert.notStrictEqual(shown,past);
  assert.equal(shown.skipped.size,0);
  c.state.amMh.days[day].mh=80;
  assert.notStrictEqual(plan(c),shown);
});
