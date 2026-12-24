'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../ws/index.html'),'utf8');
function source(name){
  const start=html.indexOf('function '+name+'(');
  assert.ok(start>=0,name);
  const line=html.slice(start,html.indexOf('\n',start)).trimEnd();
  return line.endsWith('}')?line:html.slice(start,html.indexOf('\n}',start)+2);
}
function fixture(){
  const noop=()=>{}, state={amTags:{a:{o:1},b:{o:2},c:{o:3}},amWorks:
    [...'abcd'].map((id,i)=>({id,kind:i===3?'b':'a',seq:1000*(i+1)}))};
  const c={state,isAdmin:true,saves:0,_nxo:{},_amSeqUndo:null,amWorks:()=>state.amWorks,
    amWorksEdit:()=>state.amWorks,amTagsRaw:()=>state.amTags,amTagRec:k=>state.amTags[k],
    amTagAll:()=>Object.keys(state.amTags).map(k=>({k,n:k,del:state.amTags[k].del})),
    amSave:()=>c.saves++,amBaseName:w=>w.id,amIsOff:()=>false,amSheetName:()=>'',
    amSnack:(msg,u,label,fn)=>{c.undo=fn;},amTagPanelIf:noop,renderMapView:noop,
    cancelAnimationFrame:noop,amPri:()=>0};
  vm.runInNewContext(('amOrdPlace amOrdStop amOrdRefresh amTagMove amTagRank amTagSorted amNxWPlace '+
    'amNxOrdered amSeqOf amSeqSnap amSeqRestore amSeqInsert amSeqRenumber amSeqUndoRun')
    .split(' ').map(source).join('\n'),c);
  c.tags=()=>c.amTagSorted().map(t=>t.k).join('');
  c.works=()=>c.amNxOrdered().map(w=>w.id).join('');
  return c;
}
for(const [from,to,order] of [['c','a','cab'],['a','c','bca'],['b','c','acb'],['b','b','abc']]){
  for(const kind of [undefined,'a']) test((kind?'作業':'種類')+' '+from+' → '+to,()=>{
    const c=fixture(), before=JSON.stringify(c.state), read=kind?c.works:c.tags;
    c.amOrdPlace(from,kind,to);
    assert.equal(read(),order+(kind?'d':''));
    assert.equal(c.saves,from===to?0:1);
    if(from!==to){
      c.undo(); assert.equal(c.saves,2); assert.equal(c.undo,undefined);
    }
    assert.equal(JSON.stringify(c.state),before);
  });
}
test('中断・行が画面から消えた場合は保存しない',()=>{
  const c=fixture();
  for(const commit of [false,true]){
    c._ordDrag={events:new AbortController(),rows:[],b:{isConnected:!commit,hasPointerCapture:()=>false},
      id:'a',ids:['a','b'],pos:1};
    c.amOrdStop(commit);
    assert.equal(c._ordDrag,null); assert.equal(c.saves,0);
  }
});
test('消えた種類・作業・別の種類・権限なし',()=>{
  const c=fixture();
  c.state.amTags.b.del=1; c.state.amWorks.splice(1,1);
  for(const kind of [undefined,'a']){
    c.amOrdPlace('a',kind,'b'); c.amOrdPlace('b',kind,'a');
  }
  c.amOrdPlace('a','a','d'); c.isAdmin=false;
  c.amOrdPlace('a',undefined,'c'); c.amOrdPlace('a','a','c');
  c.isAdmin=true; c.state.amTags.a.del=1; c.amOrdPlace('a','a','c');
  assert.equal(c.saves,0);
});
test('別端末が先頭に追加しても id で動かし、変わった欄だけ戻す',()=>{
  const c=fixture(), list=c.state.amWorks;
  list.unshift({id:'x',kind:'a',seq:500});
  c.amOrdPlace('a','a','c');
  assert.equal(c.works(),'xbcad'); assert.equal(c.saves,1);
  assert.deepEqual(list.map(w=>w.seq),[500,3500,2000,3000,4000]);
  list[2].seq=2100; c.undo(); assert.equal(list[2].seq,2100);
  const last=c.state.amTags.c;
  c.amOrdPlace('a',undefined,'b'); assert.equal(c.state.amTags.c,last);
  c.state.amTags.a.n='更新'; c.undo(); assert.equal(c.state.amTags.a.n,'更新');
});
test('同じ番号の組を分けずに移動・元に戻す',()=>{
  const c=fixture(), list=c.state.amWorks;
  list[2].seq=2000; c.amOrdPlace('a','a','b');
  assert.equal(c.works(),'bcad'); assert.equal(list[1].seq,list[2].seq);
  assert.equal(c.saves,1); c.undo(); assert.equal(c.works(),'abcd');
});
