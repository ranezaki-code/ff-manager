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
    amPreAuth:(_,fn)=>fn(),AM_PRE_PAIR_ITEMS:[],AM_PRE_PAIR_LANG:['ja','en','ne'],
    amPreLabel:x=>x,AM_PRE_PAIR_TITLE:['項目'],amPrePairEditVersion:()=>({items:'[]'}),
    amPrePairItems:()=>[],amPrePairEditRows(){},crewRoster:()=>({names:[]}),amTr2:()=>'',
    amFT:()=>0,AM_HOLD_MS:0,setTimeout(){},escapeHtml:String,amNxAv:()=>'',
    _amSheet:html=>{c.html=html;},amNxOn:()=>false,amTagUse:()=>({}),amTagAll:()=>[],
    AM_TAG_MAX:20,AM_TAG_PAL:[],_tg:{},wsk:{page:4},wskRender(){},amTagInfo:()=>({known:true,n:'種類A'})});
  vm.runInContext(src.match(/const AM_BANDS = \[[\s\S]*?\n\];/)[0],c);
  for(const name of ('wskBandTime wskBandText amMhNum amMhPrune amMhSave amMhNumberInput amMhOpen amNamesSheet amNamesAdd amPrePairEditOpen amPrePairItemsError amPreSetPairItems amTagEditor amTagsRaw amTagOk amTagRec amTagId amTagPut amTagName amTagTr amTagPanelIf amTagSame amTagNm').split(' ')){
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
