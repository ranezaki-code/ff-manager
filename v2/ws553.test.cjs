'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/../ws/index.html','utf8');
function setup(){
  const nodes={}, state={}, day='2026-12-22';
  const c=vm.createContext({state,day,nodes,isAdmin:true,currentView:'dashboard',window:{},
    document:{getElementById:id=>nodes[id]},localStorage:{getItem:()=>'{}'},STORAGE_KEY:'sample',
    writes:0,saveState:()=>c.writes++,amSave:()=>c.writes++,amLogDay:()=>day,AM_LOG_DAYS:35,
    amMhPlan:()=>null,amSnack(){},renderMapView(){},amMhSummary:()=>'',staffList:()=>state.staff||[],
    amPreAuth:(_,fn)=>fn(),AM_PRE_PAIR_ITEMS:[],AM_PRE_PAIR_MAX:30,AM_PRE_PAIR_LANG:['ja','en','ne'],
    amPreLabel:x=>x,AM_PRE_PAIR_TITLE:['項目'],amPrePairEditVersion:()=>({items:'[]'}),
    amPrePairItems:()=>[],amPrePairEditRows(){},crewRoster:()=>({names:[]}),amTr2:()=>'',
    amFT:()=>0,AM_HOLD_MS:0,setTimeout(){},escapeHtml:String,amNxAv:()=>'',
    _amSheet:html=>{c.html=html;},amNxOn:()=>false,amTagUse:()=>({}),amTagAll:()=>[],
    AM_TAG_MAX:20,AM_TAG_PAL:[],_tg:{},wsk:{page:4},wskRender(){},amTagInfo:()=>({known:true,n:'種類A'})});
  vm.runInContext(src.match(/const AM_BANDS = \[[\s\S]*?\n\];/)[0],c);
  for(const name of ('wskPending wskCanLeave amNamesAllowed wskBandTime wskBandText amMhNum amMhPrune amMhSave amMhNumberInput amMhOpen amOrdGrip amOrdStop amOrdPlace amNamesMove amPrePairEditChange amNamesSheet amNamesAdd amPrePairEditOpen amPrePairItemsError amPreSetPairItems amTagEditor amTagsRaw amTagOk amTagRec amTagId amTagPut amTagName amTagTr amTagPanelIf amTagSame amTagNm').split(' ')){
    const start=src.indexOf('function '+name+'(');
    assert.ok(start>=0,name);
    const line=src.slice(start,src.indexOf('\n',start));
    const end=line.split('//')[0].trimEnd().endsWith('}')?start+line.length:src.indexOf('\n}',start)+2;
    vm.runInContext((name==='amMhSave'?'async ':'')+src.slice(start,end),c);
  }
  return c;
}
const plain=x=>JSON.parse(JSON.stringify(x));
test('時間帯は時刻から始まり、深夜は0時から',()=>{
  const c=setup();
  const labels=vm.runInContext('AM_BANDS.map(b=>wskBandText(b))',c);
  assert.equal(labels[2],'9〜12時（昼前）');
  assert.equal(labels[6],'0〜3時（深夜）');
  assert.equal(labels.length,7);
  assert.ok(labels.every(s=>/^\d+〜\d+時（.+）$/.test(s)));
});
test('編集欄を開くだけでは保存しない',()=>{
  const c=setup();
  c.amMhOpen();assert.equal((c.html.match(/scope="row"/g)||[]).length,7);
  assert.match(c.html,/<details><summary>登録表 CSV/);
  c.amNamesSheet();c.amPrePairEditOpen();c.amTagEditor({k:'a',n:'種類A'},0);
  assert.equal(c.writes,0);assert.deepEqual(c.state,{});
});
test('名前はstaff配列。名前の中の空白を残す',()=>{
  const c=setup();c.nodes['nm-in']={value:'例 A'};c.amNamesAdd();
  assert.deepEqual(plain(c.state),{staff:['例 A']});assert.equal(c.writes,1);
});
test('身だしなみは3言語の配列',()=>{
  const c=setup(),items=[{ja:'例 A',en:'Sample A',ne:'नमुना'}];
  assert.equal(c.amPreSetPairItems(items),true);
  assert.deepEqual(plain(c.state),{amPrePairItems:items});assert.equal(c.writes,1);
});
test('MHは日付別、比と人数は7つの配列。未入力はnull',async()=>{
  const c=setup(),field=value=>({value,validity:{valid:true}});
  c.nodes['am-mh-day']=field('14');
  for(let i=0;i<7;i++){
    c.nodes['am-mh-r'+i]=field(String(i+1));
    c.nodes['am-mh-c'+i]=field(i?'':'2');
  }
  await c.amMhSave({dataset:{day:c.day},isConnected:true});
  assert.deepEqual(plain(c.state),{amMh:{days:{[c.day]:{mh:14}},ratio:[1,2,3,4,5,6,7],register:[2,null,null,null,null,null,null]}});
  assert.equal(c.writes,1);
});
test('種類名と英語の更新は同じ鍵の色と順番を残す',()=>{
  const c=setup();c.state.amTags={a:{c:'#abcdef',o:3}};
  c.amTagName('a','例 B');c.amTagTr('a','en','Sample B');
  assert.deepEqual(plain(c.state),{amTags:{a:{c:'#abcdef',o:3,n:'例 B',en:'Sample B'}}});
  assert.equal(c.writes,2);
});

function order(list){
  const c=setup(), names=['A','B','C'];
  c.wsk.page=list==='names'?7:9;
  c.staffList=()=>c.state.staffOrder||names;
  c.amSheetName=()=>'';
  c.amSnack=(_,u,label,fn)=>{assert.equal(label,'元に戻す');c.undo=fn;};
  c.cancelAnimationFrame=c.amOrdRefresh=()=>{};
  c.nodes['mi-edit-rows']={isConnected:true};
  c.items=names.map(ja=>({ja,en:ja+' en',ne:''}));
  c.amPrePairEditRead=()=>plain(c.items);
  c.amPrePairEditRows=items=>{c.items=plain(items);c.nodes['mi-edit-rows'].firstElementChild={};};
  c.finish=commit=>{
    const ids=list==='names'?['A','B','C']:['0','1','2'];
    c._ordDrag={list,id:ids[0],ids,pos:2,events:new AbortController(),rows:[],
      b:{isConnected:true,hasPointerCapture:()=>false,getClientRects:()=>[{}]}};
    c.amOrdStop(commit);c.amOrdStop(commit);
  };
  return c;
}
test('名前は中止で書かず、確定と元に戻すで各1回だけ保存',()=>{
  const c=order('names');
  c.finish(false);assert.equal(c.writes,0);
  c.finish(true);assert.equal(c.writes,1);
  assert.deepEqual(plain(c.state),{staffOrder:['B','C','A']});
  c.undo();assert.equal(c.writes,2);
  assert.deepEqual(plain(c.state.staffOrder),['A','B','C']);
});
test('別端末で移動元・移動先が消えたら保存しない。元に戻すでも復活させない',()=>{
  for(const missing of ['A','C']){
    const c=order('names'),latest=['A','B','C'].filter(x=>x!==missing);
    c.staffList=()=>latest;c.finish(true);assert.equal(c.writes,0);
    const d=order('names');d.finish(true);d.staffList=()=>latest;d.undo();assert.equal(d.writes,1);
  }
});
test('身だしなみは中止・移動・元に戻すで書かず、保存時だけ1回',()=>{
  const c=order('items'),original=plain(c.items);
  c.finish(false);assert.deepEqual(c.items,original);
  c.finish(true);assert.deepEqual(c.items,[original[1],original[2],original[0]]);
  c.items[2].en='edited';c.undo();original[0].en='edited';assert.deepEqual(c.items,original);
  c.finish(true);assert.equal(c.writes,0);
  assert.equal(c.amPreSetPairItems(c.items),true);assert.equal(c.writes,1);
  assert.deepEqual(plain(c.state.amPrePairItems),[original[1],original[2],original[0]]);
});

test('元の字に戻すと確認なし、並べかえだけでも確認は1回',()=>{
  const c=setup(),field={value:'7',defaultValue:''};
  c.nodes['wsk-body']={querySelectorAll:()=>[field],querySelector:()=>true};
  let calls=0;
  c.confirm=m=>{assert.equal(m,'入力を取り消しますか？');calls++;return false;};
  for(const page of [4,6,7,10]){
    c.wsk.page=page;field.value='7';assert.equal(c.wskCanLeave(),false);
    field.value='';assert.equal(c.wskCanLeave(),true);
  }
  c.wsk.page=9;c.amPrePairEditBase={items:'[1,2]'};
  c.amPrePairEditRead=()=>[2,1];assert.equal(c.wskCanLeave(),false);
  c.amPrePairEditRead=()=>[1,2];assert.equal(c.wskCanLeave(),true);
  assert.equal(calls,5);
});
test('合言葉の有効中は名前の窓だけで移動と元に戻すができる',()=>{
  const c=order('names');c.isAdmin=false;c._namesOkUntil=Date.now()+60000;
  c.finish(true);assert.equal(c.writes,0);
  c.amSheetName=()=>'names';c.finish(true);assert.equal(c.writes,1);
  c.undo();assert.equal(c.writes,2);
  c.amOrdPlace('A',null,'C');assert.equal(c.writes,2);
  c._namesOkUntil=0;c.finish(true);assert.equal(c.writes,2);
});
test('種類の移動を中止するとたたんだ作業が開き直る',()=>{
  const c=order('items'),row={style:{display:'none'}};
  c._ordDrag={folded:[row],events:new AbortController(),rows:[],b:{hasPointerCapture:()=>false}};
  c.amOrdStop();assert.equal(row.style.display,'');assert.equal(c.writes,0);
});
