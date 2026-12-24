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
