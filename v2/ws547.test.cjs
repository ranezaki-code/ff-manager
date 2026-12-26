'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(root,'ws/index.html'),'utf8');
function body(n){
  const i=src.indexOf('function '+n+'(');
  assert.ok(i>=0,n);
  return src.slice(i,src.indexOf('\n}',i)+2);
}
test('5.47 完了と取消の記録処理は 8b94aa9 と同一',()=>{
  for(const [n,h] of Object.entries({amRunDoEnd:'d5560e48949aff70c1f2d8213142d35fa4b14768',amNxEnd:'2ceb38515ee4b1c309d5d6ba02029dfc6da7c76d',amRunEnd:'1608edbc19792e5dad792102d7baf7feaed118e8',amNxDoneUndo:'f8fb15b1e5fc3e3af6b5853c1cc1b9c332ffe6e7'}))
    assert.equal(require('node:crypto').createHash('sha1').update(body(n)).digest('hex'),h,n);
});
test('5.47 行の状態と翻訳',()=>{
  const row=vm.runInNewContext('('+body('amNxRowHtml')+')',{
    amCtrSide:()=>'',amNxDormOfId:()=>[],amCkOn:()=>false,am539Restricted:()=>false,amNxStamp:()=>'',escapeHtml:String,
    amNxTimeFig:()=>'',amNxScheduleParts:()=>({start:'開始 12:30',end:'しめきり 12:00',count:'3回中2回目'}),amNxDuration:vm.runInNewContext('('+body('amNxDuration')+')'),amNxWhen2:x=>({t:x.lock?'12:30から':'11:00',s:''}),amNxSetAt:()=>0,amNxSlot:()=>null,amHM:()=>'12:30'
  });
  for(const [k,m,t] of [['fire',-20,'20分おくれ'],['fire',-80,'1時間20分おくれ'],['soon',40,'あと40分'],['todo',90,'🔒 開始 12:30']]){
    const h=row({w:{en:'Work',ne:'काम'},k,due:m*60000,lock:k==='todo',name:'見本'},1,0,false,false);
    for(const label of [t,'Work','काम','しめきり 12:00','3回中2回目'])assert.ok(h.includes(label),label);
  }
});
test('5.47 直接完了・入力窓・複数人・連打',()=>{
  let done=0,open=0,stop=0,t=1,w={};
  const tap=vm.runInNewContext('('+body('amNxFinTap')+')',{
    amFT:()=>t,_amNx:{},AM_HOLD_MS:500,amRunMap:()=>({k:{w:'a'}}),amRunOk:Boolean,amWork:()=>w,
    am539People:()=>Array(w.team||1),amNxRunPast:()=>false,amCkOn:()=>false,amVals:()=>w.vals||[],amQz:()=>w.q||[],amIsFresh:()=>w.fresh,amIsFreshLegacy:()=>false,amRecheckMin:()=>w.re,
    amNxCkOpen:()=>open++,amRunEnd:()=>done++,amShMine:()=>!!w.sh,amShStop:()=>stop++
  });
  tap('k',true);t+=499;tap('k',true);assert.equal(done,1);
  for(w of [{items:['a']},{vals:[1]},{q:[1]},{fresh:true},{re:1},{team:2},{mhN:2}]){t+=501;tap('k',true);}
  assert.deepEqual([done,open],[1,7]);
  w={sh:1};t+=501;tap('k',true);assert.deepEqual([done,open,stop],[1,7,1]);   // 5.92：棚の途中は 記録せず 一覧に戻す
});
const shoot=path.resolve(root,'../shoot.mjs');
function capture(size,scenes,EV){
  const out=path.relative(path.dirname(shoot),fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ws547-')));
  return cp.execFileSync(process.execPath,[shoot,out,size,scenes],{
    cwd:root,env:{...process.env,EV},timeout:60000,encoding:'utf8'
  });
}
test('5.47 直接完了を連打しても日別記録と履歴は HEAD と同じ1件、取消あり',{skip:!fs.existsSync(shoot)},()=>{
  const output=capture('1180x820','01',`(()=>{
    const t=Date.parse('2026-12-22T03:20:00.000Z');
    Date.now=()=>t; amDevId=()=>'demo';
    const r=state.amRun.k1,w=r.w;
    r.s=new Date(t-240000).toISOString();r.by='test-a';
    const a=state.areaChecks[w].length,log=state['amLog_'+amLogDay(t)],n=Object.keys(log).length;
    renderMapView();
    const button=document.querySelector('.nx547-end');
    button.click();button.click();
    return JSON.stringify([log.xk1,state.areaChecks[w].at(-1),!!_amUndo,!state.amRun.k1,
      Object.keys(log).length-n,state.areaChecks[w].length-a]);
  })()`);
  const at='2026-12-22T03:20:00.000Z',by='test-a';
  assert.equal(output.trim().split('\n').at(-1),JSON.stringify([
    {w:'w_u10',at,by,d:'demo',s:'2026-12-22T03:16:00.000Z'},{at,by},true,true,1,1
  ]));
});
for(const size of ['1180x820','768x1024','390x844'])test('5.47 横幅・44px・名前8人・見える件数 '+size,{skip:!fs.existsSync(shoot)},()=>{
  const EV='(()=>{const all=s=>[...document.querySelectorAll(s)],names=all(".nxa-who"),c=document.querySelector("#nxa-col")?.getBoundingClientRect();const rows=all("#nxa-col .nxa-it"),visible=rows.filter(b=>b.getBoundingClientRect().top>=c.top&&b.getBoundingClientRect().bottom<=c.bottom).length;return JSON.stringify([document.documentElement.scrollWidth<=innerWidth&&(!rows.length||names.length>0||visible>=(innerWidth===1180?4:innerWidth===768?2:3))&&!document.querySelector(".nxa-gvrow-btn"),all(".nxa-it,.nxa-who,#view-tabs button,.nxa-cl,.nxa-fin,.nx547-end").filter(b=>b.offsetWidth).every(b=>b.offsetHeight>=44&&b.getBoundingClientRect().right<=innerWidth+1),!document.querySelector(".nxa-open")||names.filter(b=>b.offsetHeight>=48&&b.getBoundingClientRect().bottom<=c.bottom&&b.getBoundingClientRect().top>=c.top).length>=8])})()';
  const output=capture(size,'01,02,03',EV);
  assert.equal(output.split('[true,true,true]').length,4,output);
});

test('5.47 きょうの予定は記録が複数ある回も1件、記録開始前は除外',()=>{
  const slots=[{rec:{},records:[{},{}]},{rec:null},{rec:{},pre:true},{rec:{}}];
  const count=vm.runInNewContext('('+body('amDayDone')+')',{amLogDayMs:Number,amLogDay:Number,amOccCtx:()=>({}),amAnyOne:L=>L,amDayOcc:()=>slots});
  assert.deepEqual({...count(1)},{done:2,total:3});
});
