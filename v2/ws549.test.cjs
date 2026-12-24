'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/../ws/index.html','utf8'), day='2026-12-29';
function context(works=[]){
  const c=vm.createContext({state:{amWorks:works,amMh:{days:{[day]:{mh:40}}}},isAdmin:true,
    amWorks:()=>works,amWorksEdit:()=>works,amSave:()=>{},renderMapView:()=>{},amMhOpen:()=>{},confirm:()=>true,
    wskWeek:()=>'2026-12-22',AM_LOG_PRE:'log_',amLogKeys:()=>[],amRunActive:()=>[],amNxLongRuns:()=>[],
    amTagRank:()=>({}),amNxOrdered:()=>works,amOccCtx:()=>({works}),amDayOcc:()=>works.map(w=>({w,bi:0,s:1,e:2})),
    amMhSettings:()=>[{left:100,must:0,add:0,used:0}]});
  vm.runInContext('let wskMemo;'+src.slice(src.indexOf('const AM_BANDS ='),src.indexOf('function amSch(')),c);
  for(const name of ('amMhCsv amMhCsvRead amMhExport wskApply amMhNum amMhHint amMhRead amMhSync amMhText amMhWorkFields amGoalOf amIsOff amMhPutWork amMhValues amMhImportRows amMhRestore amMhPlan amMhKey amSch amTimes amTimeKey amIsTimed amIsRep amRepOf amRepOcc amRepDay amRepMonthDay amLogDay amLogDayMs wskAt wskMhCount wskMhTotals wskMhFooter wskPut wskResolve wskRestore wskLayer wskDelta wskKeys amApplyPatch').split(' ')){
    const start=src.indexOf('function '+name+'(');
    assert.ok(start>=0,name);
    for(let i=src.indexOf('}',start);i>=0;i=src.indexOf('}',i+1)){
      try{vm.runInContext(src.slice(start,i+1),c);break;}catch(e){if(e.name!=='SyntaxError') throw e;}
    }
    assert.equal(typeof c[name],'function',name);
  }
  return c;
}
function form(c,w){
  const html=c.amMhWorkFields(w), fields=Array.from(html.matchAll(/data-key="\w+" value="([^"]*)"/g),m=>({value:m[1],defaultValue:m[1],validity:{},closest:()=>box}));
  const box={dataset:{total:html.match(/data-total="([^"]*)"/)[1],cls:w.mhCls||''},querySelectorAll:()=>fields,querySelector:()=>({value:w.mhCls||''}),closest:()=>null};
  return {box,fields,read:()=>c.amMhRead(box),edit(i,v){fields[i].value=String(v); c.amMhSync(fields[i]);return this.read();}};
}
test('旧データを読み変えない・優先順・売場以外',()=>{
  const c=context(), w=Object.freeze({goal:10});
  assert.equal(c.amGoalOf(w),10); assert.equal(c.amMhText(c.amMhOne(w).mh),'0.17');
  assert.equal(c.amMhOne(w).n,1); assert.equal(c.amGoalOf({goal:10,mhMin:22.5}),23);
  assert.equal(c.amGoalOf({place:'off',mhMin:45}),0);
  assert.equal(c.amGoalOf({mhMin:200}),180); assert.equal(c.amMhOne({}).mh,null);
  assert.equal(form(c,w).read().changed,false);
});
test('MH・人数だけ変更・分の精度・空にする',()=>{
  const c=context(), f=form(c,{});
  assert.equal(f.edit(0,.75).values.goal,45); assert.equal(+f.fields[1].value,45);
  const v=f.edit(2,2).values;
  assert.equal(v.mhMin,22.5); assert.equal(v.goal,23); assert.equal(c.amMhOne(v).mh,.75);
  assert.equal(form(c,{goal:10}).edit(2,2).values.mhMin,5);
  f.edit(2,1); assert.equal(f.edit(1,10).values.mhMin,10); assert.equal(+f.fields[0].value,.17);
  c.amMhPutWork(v,f.edit(0,'').values); assert.ok(!('goal' in v||'mhMin' in v));
});
test('入力の上下限',()=>{
  const c=context(), f=form(c,{});
  for(const n of [0,-1,1.2]) assert.match(f.edit(2,n).err,/人数/);
  f.edit(2,''); for(const n of [0,-1]) assert.match(f.edit(0,n).err,/MH/);
  assert.match(f.edit(1,180.5).err,/181分/); assert.match(f.edit(1,.4).err,/0分/);
  assert.equal(f.edit(1,180).values.goal,180);
});
test('先の週の設定・この週だけ削除・次週に戻る',()=>{
  const c=context(), w={id:'a',goal:10}, a={...w,...form(c,w).edit(0,.75).values};
  assert.equal(c.wskPut(day,w,w,false),false); assert.equal(c.state.wsWeeks,undefined);
  c.wskPut(day,w,a,false);
  const b={...a}; c.amMhPutWork(b,form(c,a).edit(1,'').values); c.wskPut(day,a,b,true);
  const weeks=c.state.wsWeeks, set=weeks[day].temp.set.a;
  assert.equal(set.goal,null);assert.equal(set.mhMin,null);
  const goal=d=>c.amGoalOf(c.wskResolve([w],weeks,d)[0]);
  assert.deepEqual(['2026-12-22',day,'2027-01-05'].map(goal),[10,0,45]);
});
test('曜日・時刻の幅・時間帯・週と月の締切・休み・なくす・未入力',()=>{
  const c=context(), works=[{id:'a',how:'time',times:['10:00','12:00'],win:{'10:00':'11:00'},days:[2],mhMin:22.5,mhN:2},
    {id:'b',sch7:[2,3,0,0,0,0,0],goal:10},{id:'c',rep:{k:'w',d:2,to:4},goal:60},
    {id:'d',rep:{k:'m',d:1},goal:30},{id:'e'},{id:'f',sch7:[1,0,0,0,0,0,0]},{id:'g',goal:60,sch7:[1,0,0,0,0,0,0]}];
  const list=c.wskResolve(works,{[day]:{off:{g:1},temp:{set:{b:{days:[1]}}}}},day);
  const r=c.wskMhTotals(list,day);
  assert.deepEqual(Array.from(r.days,x=>+x.total.toFixed(3)),[1.5,0,1,.5,0,0,.833]);
  assert.equal(r.missing,1); assert.match(c.wskMhFooter(list,day),/入れたMH 40/);
});
test('CSVの分・消す・戻す・旧控え',()=>{
  const w={id:'a',goal:10}, c=context([w]);
  const put=v=>c.amMhImportRows([['作業ID','人数','分','必須／追加'],['a','2',v,'必須']]);
  put('22.5');assert.equal(w.goal,23); c.amMhRestore();assert.deepEqual(w,{id:'a',goal:10});
  put('-');assert.ok(!('goal' in w));c.amMhRestore();assert.equal(w.goal,10);
  c.state.amMh.backup={works:[['a',{mhMin:5}]]};c.amMhRestore();assert.equal(w.mhMin,5);
});
test('配分は未丸め・未登録を除く',()=>{
  const c=context([{id:'a',mhCls:'must',goal:10},{id:'b',mhCls:'add',mhMin:22.55,mhN:2},{id:'c',goal:40}]);
  const b=c.amMhPlan(day,0).bands[0]; assert.equal(b.must,10); assert.equal(b.add,45.1);
});

test('小さい入力で決定・何も変えずに決定',()=>{
  const w={id:'a',goal:10},c=context([w]),f=form(c,w);
  let saves=0;
  Object.assign(c,{isAdmin:true,wsk:{rows:[w],day},document:{getElementById:()=>f.box},
    wskChangeScope:()=>false,wskOnly:()=>true,wskRender:()=>{},amSave:()=>saves++});
  f.box.querySelector=key=>key==='.mh-entry'?f.box:{value:''};
  c.wskApply(0,'goal');assert.equal(saves,0);assert.equal(c.state.wsWeeks,undefined);
  f.edit(1,'');c.wskApply(0,'goal');assert.equal(saves,1);
  const set=c.state.wsWeeks[day].temp.set.a;
  assert.equal(set.mhMin,null);assert.equal(set.goal,null);
});
test('古い入口の差分保存・コピー・新規・見本',()=>{
  const c=context(), base={id:'a',goal:10,sch7:[1,0,0,0,0,0,0]}, w={...base};
  const apply=(mh,b)=>c.amApplyPatch(w,{},base.sch7,{set:{},del:[],mh},b);
  assert.equal(apply(undefined,base),0);assert.deepEqual(w,base);
  apply(form(c,base).edit(2,2).values,base);assert.equal(w.goal,5);assert.equal(w.mhMin,5);
  apply(form(c,w).edit(1,'').values,{...w});assert.ok(!('goal' in w||'mhMin' in w));
  for(const source of [base,{mhMin:22.5,mhN:2},{}]){
    const f=form(c,source), rec={};
    if(!Object.keys(source).length) f.edit(0,.75);
    c.amMhPutWork(rec,f.read().values);assert.equal(rec.goal,Math.round(rec.mhMin));
    apply(f.read().values,null);assert.equal(w.goal,rec.goal);
  }
});
test('CSVの列順と1回のMH・人数だけの取り込み',()=>{
  const w={id:'a',goal:10},c=context([w]);let csv;
  Object.assign(c,{amKindName:()=>'',amNxPlace:()=>'',URL:{createObjectURL:()=>''},setTimeout:()=>{},
    document:{createElement:()=>({click(){}})},Blob:class{constructor(parts){csv=parts.join('');}}});
  c.amMhExport(false);
  const [head,row]=c.amMhCsvRead(csv);
  assert.equal(head.join(','),'作業ID,作業名,タグ,場所,帯の回数,時刻,曜日・くり返し,目標分,人数,分,必須／追加,1回のMH');
  assert.equal(+row.at(-1),10/60);
  c.amMhImportRows([['作業ID','人数','分','必須／追加'],['a','2','','']]);
  assert.equal(w.mhMin,5);assert.equal(w.goal,5);
});

function fireContext(source=src){
  const c=vm.createContext({state:{},AM_LOG_PRE:'amLog_',AM_LOG_DAYS:7,AM_OFF_LEAD:30,AM_OFF_GRACE:60,AM_RE_MAX:1,AM_RE_CAP:5,
    amKindName:k=>k,amNxOn:()=>true,amWorkSince:()=>0,amWorks:()=>c.works,_amChecksRead:()=>c.checks,
    amRunActive:()=>c.runs,amNxLongRuns:()=>[],runs:[],checks:{},works:[]});
  vm.runInContext(source.slice(source.indexOf('const AM_BANDS ='),source.indexOf('function amSch(')),c);
  for(const n of ('amMhNum amAfterList amAfterOf amAfRecs amLogDay amLogDayMs amTimeKey amTimes amOffLead amOffGrace amOffSlots amIsTimed amIsOff amIsRep amRepOf amNext3am amOffCut amOffStatus am5391Enabled am5391Since am5391Keep amIsFreshLegacy am5391Slots am5391Rounds am5391TimeSince am5391Cut am5391Forgot am5391Missed am5391Settle am5392SlotsMemo am5392DayMemo am5393Plan amRecheckMin amReMax amRecDf amReSlots amOffRecsOf amLogRange amLogKeys amDayOcc amBandIdx amSch amSlots wskWidth wskWeekSlots wskWeek wskAt wskShift amRepSlot amRepEntry amRepOcc amRepDay amRepMonthDay').split(' ')){
    const i=source.indexOf('function '+n+'(');assert.ok(i>=0,n);
    for(let j=source.indexOf('}',i);j>=0;j=source.indexOf('}',j+1)){
      try{vm.runInContext(source.slice(i,j+1),c);break;}catch(e){if(e.name!=='SyntaxError')throw e;}
    }
    assert.equal(typeof c[n],'function',n);
  }
  return c;
}
const point={id:'fixture',how:'time',times:['20:00'],lead:30,grace:60,gap:15,mhMin:10};
const time=s=>new Date('2026-12-'+s.replace(' ','T')).getTime(), minute=60000;
test('時刻・開始と取消・だれでも・導入前・めやすを外す・売場内外',()=>{
  const c=fireContext(),s=time('25 20:00');
  for(const place of ['floor','off']){
    const w={...point,place},before=JSON.stringify(w);c.works=[w];
    const status=m=>c.amOffStatus(w,s+m*minute);
    assert.equal(status(-31).lock,true);assert.equal(status(-30).lock,false);
    assert.equal(status(10).st,'soon');assert.equal(status(10.01).st,'fire');
    assert.equal(status(12-1440).st,'soon');
    c.runs=[{w:w.id,s:s+5*minute}];assert.equal(status(15).st,'soon');assert.equal(status(15.01).st,'fire');
    c.runs=[];assert.equal(status(12).st,'fire');
    c.runs=[{w:w.id,s:s+11*minute}];assert.equal(status(12).st,'fire');c.runs=[];
    assert.equal(JSON.stringify(w),before);delete w.mhMin;
    assert.equal(status(60).st,'soon');assert.equal(status(61).st,'fire');
  }
});
test('終了の遅れ・幅と時刻の混在・DF・時間帯・週1と月1',()=>{
  const c=fireContext(),s=time('29 20:00'), d=time('29 00:00');
  const w={...point,place:'off',win:{'18:00':'19:00'},times:['18:00','20:00'],pointGrace:60,recheck:30};
  const read=rs=>c.amDayOcc(d,{now:s+90*minute,works:[w],recsBy:{fixture:rs},since:0});
  for(const [start,st] of [[5,'on'],[11,'late'],[null,'late']]){
    const rec={t:s+25*minute,df:1}; if(start)rec.s=new Date(s+start*minute).toISOString();
    const rows=read([rec]);assert.equal(rows[0].e,s-60*minute);assert.equal(rows[1].st,st);
    assert.equal(rows[2].e,s+115*minute);
  }
  const band={id:'fixture',mhMin:10,sch7:[1,0,0,0,0,0,0]};
  assert.equal(c.amDayOcc(d,{now:s,works:[band],recsBy:{},since:0})[0].e,d+360*minute);
  for(const rep of [{k:'w',d:[2]},{k:'m',d:29}]){
    const a={...point,rep};assert.equal(c.amRepEntry(a,c.amRepOcc(a,s),s+11*minute,[],0).st,'miss');
  }
});
test('3時の境と火曜の週替わりは予定時刻で判定',()=>{
  const c=fireContext();c.state.wsWeeks={};
  const w={...point,times:['02:55','03:30'],lead:0};c.works=[w];
  for(const [date,m] of [['25 02:55',60],['25 03:30',10],['29 02:55',10],['29 03:30',10]]){
    const s=time(date), x=c.amOffStatus(w,s);assert.equal(x.slot.e,s+m*minute);
  }
});
test('afterは元の作業のめやすを使わない。次の回が押せても予定前は前の火を保つ',()=>{
  const c=fireContext(),s=time('29 20:00');
  const w={...point,times:['20:00','20:45'],after:{name:'見本',min:5,grace:35}};
  c.works=[w];c.state.wsOverdueSince=s-60*minute;
  assert.equal(c.amOffStatus(w,s+20*minute).slot.s,s);
  assert.equal(c.amOffStatus(w,s+20*minute).st,'fire');
  assert.equal(c.amOffStatus(w,s+45*minute).slot.s,s+45*minute);
  c.checks.fixture=[{at:new Date(s).toISOString()}];
  assert.equal(c.amAfterList(s+40*minute)[0].k,'soon');
  assert.equal(c.amAfterList(s+41*minute)[0].k,'fire');
});
test('週替わり直後に押せる次の回は新しい週のめやすで表示する',()=>{
  const c=fireContext(),at=time('29 03:00');
  const before={...point,times:['03:10'],days:[2],lead:30},after={...before,mhMin:25};
  c.state.wsWeeks={}; c.amWorks=t=>[t>=at?after:before];
  const x=c.amOffStatus(before,at-minute);
  assert.equal(x.slot.e,at+35*minute);
});
test('200店の締めを変更前と照合。日跨ぎ・開始済み・締めの再実行',()=>{
  const old=require('node:child_process').execFileSync('git',['show','51ad3ec1e329c28d08377041943f838adaa0a062:ws/index.html'],{cwd:__dirname,encoding:'utf8',maxBuffer:8e6});
  const pair=[fireContext(old),fireContext()]; let seed=549, total=0;
  const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<200;i++){
    const s=time('24 03:00')+rand(720)*minute;
    const works=Array.from({length:3},(_,j)=>({...point,id:'w'+j,times:['06:00','06:45','20:00','02:55'],lead:rand(46),grace:1+rand(150),mhMin:1+rand(180),wsOverdueKeep:rand(10)===0,...(j===1?{place:'off'}:j===2?{win:{'20:00':'21:00'}}:{})}));
    const done=new Date(s+rand(4320)*minute).toISOString();
    for(const c of pair){c.works=structuredClone(works);c.state={wsOverdueSince:s};c.checks={w0:[{at:done}]};c.runs=[{w:'w1',s:s+360*minute}];c.am5393Plan.memo=null;}
    for(const offset of [1,2,4,4]){
      const now=s+offset*86400000;
      const counts=pair.map(c=>c.am5391Settle(now));assert.equal(counts[0],counts[1]);total+=counts[1];
      assert.equal(JSON.stringify(pair[1].state),JSON.stringify(pair[0].state),'店'+i);
    }
    assert.equal(pair[1].am5391Settle(s+4*86400000),0);
  }
  assert.ok(total>1000);
});

// WS549_SHOOT=1 の時だけ、隣の撮影用の架空店で、保存直前の差分を検証する。
function settingsProbe(){
  let err=[],count=0,saved,warning;const g=s=>document.querySelector(s);
const w={id:wsk.rows[0].id,name:'見本',zone:'blue',kind:'点検',icon:'〇',how:'time',times:['20:00'],days:[2,3],lead:30,grace:60,gap:15,mhMin:22.5,mhN:2,mhCls:'must',goal:23,items:[['確認','戻す']],ck:1,start:{t:'開始',en:'A',ne:'B'},after:{name:'続き',min:10,grace:30,en:'C',ne:'D'},en:'E',ne:'F',sub:'対象',ctr:'in',kc:1,seq:8,wsTraining:true,wsPermission:{members:['s1'],ranks:[],duties:[]},vals:[{k:'a',label:'数',unit:'個',min:1,max:8}],vq:{a:{lo:0,hi:10,dz:1}},qz:[{k:'a',t:'確認',f:'pick',o:['上','下'],ev:1}]};
wsk.rows[0]=w;
  wskPut=(d,b,a)=>{saved=a;return false};wskClose=()=>{};window.alert=t=>warning=t;
  for(const [sel,val,key] of [['','', ''],
    ['#amw-kind','清掃','kind'],
    ['#amw-af-grace','60','after'],
    ['#amw-qo-0','中・下','qz'],
    ['#amw-qe-0','0','qz'],
    ['#amw-name','別名','name'],
    ['#amw-icon','△','icon'],
    ['#amw-zone','red','zone'],
    ['#amw-sub','変更','sub'],
    ['#amw-en','G','en'],
    ['#amw-ne','H','ne'],
    ['#amw-start','次','start'],
    ['#amw-start-en','I','start'],
    ['#amw-start-ne','J','start'],
    ['#amw-af-name','次','after'],
    ['#amw-af-min','20','after'],
    ['#amw-af-en','K','after'],
    ['#amw-af-ne','L','after'],
    ['#amw-ctr','out','ctr'],
    ['#amw-kc',false,'kc'],
    ['#amw-qt-0','別','qz'],
    ['.amw-it','別','items'],
    ['.amw-ng','別','items'],
    ['.amw-v-min','2','vals'],
    ['.amw-v-max','7','vals'],
    ['.amw-v-u','本','vals'],
    ['.amw-v-l','本数','vals'],
    ['.amw-v-dz',false,'vq'],
    ['.amw-v-hi','12','vq'],
    ['.amw-v-lo','-1','vq'],
    ['#wsk-training',false,'wsTraining'],
    ['#wsk-seq','9','seq'],
    ['#amw-gap','0','gap'],
    ['.amw-day',true,'days'],
    ['[data-key=n]','3','mhN'],
    ['[data-key=min]','10','goal,mhMin'],
    ['#amw-mhcls','add','mhCls']]){
wskEdit(0);saved=null;warning='';if(sel){const e=g(sel);if(typeof val==='boolean')e.checked=val;else e.value=val;e.dispatchEvent(new Event('input',{bubbles:true}));}
  for(const b of document.querySelectorAll('.ws-grid>button')){b.click();b.click()}
amSaveWork(w.id);
const keys=saved?[...new Set([...Object.keys(saved),...Object.keys(w)])].filter(k=>JSON.stringify(saved[k])!==JSON.stringify(w[k])).sort().join(','):'';
if(keys!==key||warning||(!sel&&saved))err.push([sel,keys,warning]);count++;}
return {err,count};
}
test('設定の開閉・未変更・各入力の保存差分（作り物の店）',{skip:process.env.WS549_SHOOT!=='1'},()=>{
  const path=require('node:path'), root=path.resolve(__dirname,'..'), parent=path.dirname(root);
  const dir=fs.mkdtempSync(path.join(root,'shots2','form-'));
  const result=require('node:child_process').execFileSync(process.execPath,[path.join(parent,'shoot.mjs'),path.relative(parent,dir),'1180x820','M1'],{
    cwd:parent,encoding:'utf8',timeout:45000,env:{...process.env,REPO:path.basename(root),TMP:dir,TEMP:dir,EV:'JSON.stringify(('+settingsProbe.toString()+')())'}
  });
  const report=JSON.parse(result.split(/\r?\n/).find(s=>s.startsWith('{"err"')));
  assert.equal(report.count,37);assert.deepEqual(report.err,[]);
});
