'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const src=require('node:fs').readFileSync(__dirname+'/../ws/index.html','utf8');
const vm=require('node:vm');
function setup(){
  const c=vm.createContext({AM_NB:7,isAdmin:true,amIsTimed:w=>w.how==='time',amIsOff:()=>false,
    wskChangeScope:()=>false,wskOnly:()=>false,wskRender(){},wskWeek:()=>1,wskValidate:()=>'',wskCompat(){},
    amFormSeg(k,v){c._amForm[k]=v;},amTimeKey:t=>+t.slice(0,2)*60+ +t.slice(3),amTimes:w=>w.times||[],
    amTimeBands:()=>[0,0,0,1,0,0,0]});
  const names=['amSch','amSchFold','wskApply','wskMode','amSlots'];
  const fn=n=>{
    const i=src.indexOf('function '+n+'('), e=src.indexOf('\n',i);
    return src.slice(i,src.slice(i,e).split('//')[0].trimEnd().endsWith('}')?e:src.indexOf('\n}',i)+2);
  };
  vm.runInContext([src.match(/const AM_BANDS = \[[\s\S]*?\n\];/)[0],
    ...['AM_SCH_GROUP','AM_SCH_OLD_MAX'].map(k=>src.match(new RegExp('const '+k+'[^;]+;'))[0]),
    src.slice(src.indexOf('function wskBandTime('),src.indexOf('function wskQuickNote(')),...names.map(fn)].join('\n'),c);
  return c;
}
const zero=[0,0,0,0,0,0,0], two=[0,0,1,0,0,1,0];
test('7つの時間と読み上げ、数字入力なし',()=>{
  const c=setup(), html=c.wskBands(two,true);
  const times=['3〜6時','6〜9時','9〜12時','12〜15時','15〜18時','18〜24時','0〜3時'];
  assert.deepEqual([...html.matchAll(/<b>(.*?)<\/b>/g)].map(m=>m[1]),times);
  assert.match(html,/aria-label="9〜12時 昼前 1回 増やす"/);
  assert.doesNotMatch(html,/type="number"/);
  assert.equal((html.match(/id="amw-sch-/g)||[]).length,7);
});
test('押す、上限、以前の値',()=>{
  const c=setup(); let n=0;
  assert.deepEqual([1,1,-1,-1].map(d=>n=c.wskNextCount(n,d)),[1,2,1,0]);
  assert.equal(c.wskNextCount(6,1),6);
  assert.match(c.wskBandCard(6,1,false),/disabled/);
  assert.equal(c.wskCounts({sch7:[8,...zero.slice(1)]})[0],8);
});
test('まとめと実際の枠の終わり',()=>{
  const c=setup();
  assert.equal(c.wskBandSummary(zero),'時間帯を1つ以上選んでください');
  assert.equal(c.wskBandSummary(two),'1日2回：9〜12時に1回・18〜24時に1回。その時間を過ぎたら 🔥');
  assert.match(c.wskBandSummary([0,0,2,0,0,0,0]),/9〜12時に2回（10:30・12:00 まで）/);
  for(let i=0;i<7;i++) for(let n=2;n<=6;n++){
    const a=zero.slice();a[i]=n;
    const ends=Array.from(c.amSlots({sch7:a},new Date(2026,11,22)).slice(0,n),x=>{
      const t=new Date(x.e);return (t.getHours()===0&&t.getMinutes()===0?24:t.getHours())+':'+String(t.getMinutes()).padStart(2,'0');
    });
    assert.ok(c.wskBandSummary(a).includes(ends.join('・')));
  }
});
test('一覧の連続、離れた時間、回数違い、休み',()=>{
  const c=setup();
  assert.equal(c.wskBandLabel(two),'9〜12時・18〜24時 1回ずつ');
  assert.equal(c.wskBandLabel([0,3,3,3,3,3,0]),'6〜24時 15回');
  assert.equal(c.wskBandLabel([0,1,2,0,0,0,0]),'6〜9時 1回・9〜12時 2回');
  assert.equal(c.wskBandLabel(zero),'休み');
});
test('決め方を戻すと終了と追加途中の入力が残る',()=>{
  const c=setup(), start={value:'12:00',parentNode:{style:{display:'flex'}}},end={value:'14:00'};
  c.document={getElementById:id=>id==='wsk-end'?end:start};
  c._amForm={range:true,times:['06:00'],win:{'06:00':'18:00'},singleTimes:[]};
  c.wskMode(false);c._amForm.times[0]='08:00';c.wskMode(true);
  assert.equal(c._amForm.win['06:00'],'18:00');
  assert.equal(start.value,'12:00');assert.equal(end.value,'14:00');
  c.wskMode(false);assert.equal(c._amForm.times[0],'08:00');
});
test('未変更は保存せず、別の札の変更でも以前の値を保持、時刻と幅の保存形式',()=>{
  const c=setup(), a=[8,...zero.slice(1)], w={id:'x',sch7:a,sch:c.amSchFold(a)};
  let writes=0,saved,values=a;
  c.wsk={mode:2,rows:[w],day:2};
  c.document={getElementById:()=>({querySelectorAll:()=>values.map(value=>({value,reportValidity:()=>true}))})};
  c.wskPut=(d,b,v)=>{saved=JSON.parse(JSON.stringify(v));return true;};c.amSave=()=>writes++;
  c.wskApply(0,'time');assert.equal(writes,0);
  values=[8,0,2,0,0,1,0];c.wskApply(0,'time');
  assert.equal(writes,1);assert.deepEqual(saved,{id:'x',sch7:values,sch:[4,2,0,1]});
  c.wsk.mode=1;values=['12:00','18:00'];c.wskApply(0,'time');
  assert.deepEqual(saved,{id:'x',times:['12:00'],win:{'12:00':'18:00'},how:'time',sch7:[0,0,0,1,0,0,0],sch:[0,1,0,0]});
});

function browserProbe(){
  const a=[0,0,1,0,0,1,0], w={id:'sample',name:'見本',how:'band',sch7:a,sch:amSchFold(a)};
  state.amWorks=[w];delete state.wsWeeks;wskGo(3);
  let writes=0;amSave=()=>writes++;
  const q=s=>document.querySelector(s),check=(ok,n)=>{if(!ok)throw Error(n);};
  wskQuick(0,'time');wskApply(0,'time');check(!writes,'その場で未変更');
  wskEdit(0,1);amSaveWork('sample');check(!writes,'設定で未変更');
  wskQuick(0,'time');q('.wsk-quick').scrollIntoView({block:'center'});
  const r=q('.ws-slot b').getBoundingClientRect();
  document.elementFromPoint(r.left+r.width/2,r.top+6).click();
  const value=()=>+q('.ws-slot input').value;
  check(value()===1,'札の上部');
  q('.ws-slot button:last-child').click();check(value()===2,'＋');
  for(const n of [1,0]){q('.ws-slot button').click();check(value()===n,'−');}
  for(let j=0;j<7;j++)q('.ws-slot button:last-child').click();
  check(value()===6&&q('.ws-slot button:last-child').disabled,'上限');
  const mode=i=>q('.ws-modes').children[i].click();
  mode(1);q('.wsk-range input').value='06:00';q('.wsk-range input:last-of-type').value='18:00';
  mode(0);q('.wsk-range input').value='12:00';mode(1);
  check(q('.wsk-range input:last-of-type').value==='18:00','終了');
  mode(0);check(q('.wsk-range input').value==='12:00','時刻');
  mode(2);check(value()===6,'時間帯');
  wskApply(0,'time');check(writes===1&&amWorks()[0].sch7[0]===6,'決定');
  wskEdit(0,1);q('.ws-slot button').click();amSaveWork('sample');
  check(amWorks()[0].sch7[0]===5,'設定の保存');
  return 'WS552 OK';
}
test('見本画面で札を押す・切り替え・未変更・両画面の保存',{skip:process.env.WS552_SHOOT!=='1'},()=>{
  const path=require('node:path'),root=path.resolve(__dirname,'..');
  const out=require('node:child_process').execFileSync(process.execPath,
    [path.resolve(root,'../shoot.mjs'),'shots/ws552_test_'+Date.now(),'1180x820','10_'],
    {cwd:root,timeout:45000,encoding:'utf8',env:{...process.env,EV:'('+browserProbe.toString()+')()'}});
  assert.match(out,/WS552 OK/);
});
