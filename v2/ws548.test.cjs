'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('fs'),vm=require('vm');
const read=p=>fs.readFileSync(__dirname+'/'+p,'utf8'), src=read('../ws/index.html');
function context(){
  const c=vm.createContext({state:{amWorks:[{id:'a',name:'元'}]},AM_OFF_LEAD:30,AM_OFF_GRACE:30,amRecheckMin:()=>0});
  for(const n of ['amLogDay','amLogDayMs','amTimeKey','amOffSlots','amOffLead','amOffGrace','amTimes','amIsOff','amWorks']){
    const start=src.indexOf('function '+n+'(');
    for(let i=src.indexOf('}',start);i>=0;i=src.indexOf('}',i+1)){
      try{vm.runInContext(src.slice(start,i+1),c);break;}catch{}
    }
  }
  vm.runInContext(src.split('/* WS548 */')[1]?.split('/* /WS548 */')[0]||'',c);
  return c;
}
const at=(h,m)=>+new Date(2026,11,29,h,m);
test('夜またぎ・混在・売場と売場以外・旧版',()=>{
  const c=context();
  for(const place of ['floor','off']){
    const w={place,how:'time',times:['10:30','23:30'],win:{'23:30':'01:15'},lead:20,grace:15};
    assert.equal(c.wskValidate(w),'');
    const [a,b]=c.amOffSlots(w,at(12,0),[]).slice(4,6);
    assert.equal(a.o,at(10,10));assert.equal(a.e,at(10,45));assert.equal(b.o,b.s);assert.equal(b.e,at(25,15));
    c.wskCompat(w);assert.equal(w.grace,105);assert.equal(w.lead,20);
    w.times.shift();c.wskCompat(w);assert.equal(w.lead,0);
  }
});
test('同時刻・12時間超・重なり・隣接',()=>{
  const c=context(),check=end=>c.wskValidate({times:['10:30','13:45'],win:{'10:30':end}});
  for(const t of ['10:30','23:00','13:46'])assert.ok(check(t));
  assert.equal(check('13:45'),'');
});
test('開いたまま火曜2:59→3:00・過去・追加・終了・今週と来週',()=>{
  const c=context();c.state.wsWeeks={'2026-12-22':{set:{a:{name:'今',kind:'x'}}},'2026-12-29':{set:{a:{name:'次'}},add:{b:{id:'b'}}},'2027-01-05':{off:{a:1}}};
  assert.equal(c.amWorks(at(2,59))[0].name,'今');assert.equal(c.amWorks(at(3,0))[0].name,'次');
  assert.equal(c.amWorks(at(3,0))[0].kind,'x');assert.equal(c.amWorks(at(3,0)).length,2);
  assert.equal(c.amWorks(at(171,0))[0].id,'b');assert.equal(c.amWorks(at(2,59)).length,1);
});
test('この週だけ・変更なし',()=>{
  const c=context();c.state.wsWeeks={'2026-12-29':{only:{a:1},set:{a:{name:'週'}}}};
  const s=JSON.stringify(c.state),w=c.amWorks(at(3,0))[0];assert.equal(w.name,'週');
  c.wskPut('2026-12-29',w,{...w},true);assert.equal(JSON.stringify(c.state),s);assert.equal(c.amWorks(at(171,0))[0].name,'元');
});
test('s:wsWeeks 2台',()=>{
  const c=vm.createContext({});c.window=c;
  vm.runInContext(read('core.js')+'\n'+read('wsspec.js'),c);
  const part=id=>JSON.parse(c.V2.SPECS.ws.split({wsWeeks:{d:{set:{[id]:{name:id}}}}})['s:wsWeeks']);
  assert.deepEqual(Object.keys(c.V2.merge3({},part('a'),part('b'),true,8,'',[],[]).d.set).sort(),['a','b']);
});
test('管理の入口',()=>{for(const t of ['きょうの様子','ふりかえり','かかった時間','作業の表','種類と 順番','地図','MH（人の時間）','クルーの名前','担当','身だしなみの項目','画面と 音','保存と 復元'])assert.ok(src.includes(t),t);});
test('3時をまたぐ幅・12時間ちょうど・翌日の最初と重なる',()=>{
  const c=context(), w={times:['02:30'],win:{'02:30':'04:30'},how:'time'};
  const x=c.amOffSlots(w,at(2,59),[])[2];
  assert.equal(x.o,at(2,30));assert.equal(x.e,at(4,30));
  w.times.push('04:00');assert.ok(c.wskValidate(w));
  assert.equal(c.wskValidate({times:['15:00'],win:{'15:00':'03:00'}}),'');
  assert.equal(c.wskValidate({times:['03:00'],win:{'03:00':'02:00'}}),'');   // 5.71：12時間より長くてよい
});
test('別の欄を今週直しても来週に残る・取り消し・元の配列を保持',()=>{
  const c=context(), base=c.state.amWorks[0], s=JSON.stringify(base);
  c.wskPut('2026-12-29',base,{...base,name:'次'},false);
  c.wskPut('2026-12-22',base,{...base,name:'今',goal:8},false);
  const w=c.amWorks(at(3,0))[0];assert.equal(w.name,'次');assert.equal(w.goal,8);
  c.wskPut('2026-12-29',w,{...w,goal:undefined},false);
  assert.equal(c.amWorks(at(3,0))[0].goal,undefined);assert.equal(JSON.stringify(base),s);
});
test('開きっぱなしの火曜の更新は一度だけ',()=>{
  const c=context();let n=0,t=at(2,59);
  c.currentView='map';c.renderMapView=()=>n++;c.clock=()=>t;
  vm.runInContext('Date.now=clock',c);
  c.wskTick();t=at(3,0);c.wskTick();c.wskTick();assert.equal(n,1);
});
const path=require('node:path'), cp=require('node:child_process'), root=path.resolve(__dirname,'..');
const shoot=path.resolve(root,'../shoot.mjs');
function tempShots(){
  return path.relative(path.dirname(shoot),fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ws548-')));
}
test('済んだは予定の回単位で時間帯の合計と一致',()=>{
  const c=context(), slots=[{bi:0,rec:{}},{bi:1,rec:{}},{bi:1}];
  Object.assign(c,{amAnyOne:L=>L,amDayOcc:()=>slots,amOccCtx:()=>({}),amNxQueue:()=>[],amRunActive:()=>[],amNxHere:()=>[],AM_BANDS:[{s:3,e:6},{s:6,e:9}]});
  vm.runInContext(src.slice(src.indexOf('function amDayDone('),src.indexOf('function amNxDoneN(')),c);
  const html=c.wskToday(at(12,0),[]);
  assert.match(html,/2 \/ 3/);
  assert.equal([...html.matchAll(/<progress .*?value="(\d+)"/g)].reduce((n,m)=>n+Number(m[1]),0),2);
  assert.doesNotMatch(src,/終わった（'\+rows.length|終わった \$\{A.length\}件|・済\$\{recs.length/);
});
test('ふりかえりの4回と1回・詳細の回数',()=>{
  for(const [total,n,label,color] of [[4,1,'1/4','warn'],[4,0,'0/4','red'],[4,4,'✓','green'],[1,0,'抜け','red'],[1,1,'遅れ','warn']]){
    const c=context(),w={id:'t',name:'例'};
    Object.assign(c,{AM_LOG_DAYS:35,escapeHtml:String,amOccCtx:()=>({}),amOccLabel:()=>'',amDayOcc:()=>Array.from({length:total},(_,i)=>({w,s:1,e:2,rec:i<n?{}:null,st:i<n?'late':'miss'}))});
    const html=c.wskReview(at(12,0));
    assert.ok(html.includes('class="wsk-'+color+'" onclick="wskDetail(0)">'+label+'</button>'));
    assert.equal(vm.runInContext('wsk.cells[0].length',c),total);
  }
});
test('22時から翌2時まで',()=>{
  const c=context(),f={how:'time',times:['22:00'],win:{'22:00':'02:00'}};
  const x=c.amOffSlots(f,at(23,0),[]).find(x=>x.s===at(22,0));
  assert.equal(x.e,at(26,0));assert.equal(x.o,x.s);
});
function browserProbe(){
  const day=wskShift(wskWeek(),1), errors=[];
  const tabs=document.getElementById('view-tabs'), header=document.getElementById('header');
  if(innerWidth===390&&(tabs.offsetHeight!==56||tabs.scrollWidth>tabs.clientWidth||
    [...tabs.children].some(b=>b.offsetWidth&&b.getBoundingClientRect().right>header.getBoundingClientRect().left))) errors.push('タブの重なり');
  function check(k){
    if(document.documentElement.scrollWidth>innerWidth) errors.push(k);
    for(const e of document.querySelectorAll('.wsk-content,.wsk-row,.wsk-week,.wsk-editor.show .rg-body')){
      if(e.clientWidth&&e.scrollWidth>e.clientWidth+1) errors.push(k+e.className);
    }
  }
  for(let j=0;j<12;j++){ wskGo(j);check(j); }
  wskGo(3);
  const idx=wsk.rows.findIndex(amIsTimed), beforeSave=JSON.stringify(state.amWorks);
  { let said='';const alert0=window.alert;window.alert=v=>said=v;
    wskEdit(idx,1);const start=document.querySelector('#amw-times .wsk-range input');start.value='';start.dispatchEvent(new Event('input',{bubbles:true}));amSaveWork(wsk.rows[idx].id);window.alert=alert0;
    if(!wsk.edit||!said.includes('始まりを入れてください')||JSON.stringify(state.amWorks)!==beforeSave) errors.push('始まり未入力'); }
  window.confirm=()=>true;wskClose();wskGo(3);
  const visible=[...document.querySelectorAll('[data-wsk]')].filter(r=>r.getBoundingClientRect().bottom<=innerHeight);
  if(innerWidth===1180&&visible.length<9) errors.push('作業が9行未満');
  const top=[...document.querySelectorAll('.wsk-weeks button')].map(b=>b.offsetTop);
  if(new Set(top).size!==1) errors.push('週が2段');
  if(document.querySelector('#wsk-body').innerText.includes('変わる所 0件')) errors.push('0件');
  wskGo(11);
  const settings=document.getElementById('wsk-body').innerText;
  if(/従業員管理|プリセット管理|身だしなみの 項目/.test(settings)) errors.push('設定の混入');
  wskGo(3,day);
  const i=wsk.rows.findIndex(amIsTimed),w=wsk.rows[i],before=JSON.stringify(state.amWorks);
  wskQuick(i,'time');check('その場');
  const fields=document.querySelectorAll('.wsk-quick input');
  fields[1].value='12:30';wskApply(i,'time');
  if(before!==JSON.stringify(state.amWorks)||!amWorks(wskAt(day)).find(a=>a.id===w.id)?.win) errors.push('混入');
  if(document.querySelector('.wsk-quick')) errors.push('決定');
  if(!document.querySelector('.wsk-weeks')) errors.push('週');
  const saved=JSON.stringify(state.wsWeeks);
  wskEdit(i,1);
  for(let j=0;j<4;j++){wskTab(j);check('編集'+j);}
  amSaveWork(w.id);
  if(wsk.edit||saved!==JSON.stringify(state.wsWeeks)) errors.push('再保存');
  return 'WS548 '+JSON.stringify(errors);
}
function weekProbe(){
  const d='2026-12-29', t=wskAt(d), out=[];
  const check=(ok,key)=>{if(!ok) out.push(key);};
  wskGo(3,d);
  const x=wsk.rows.findIndex(w=>amTimes(w).includes('11:00')),a=wsk.rows[x],b=wsk.rows.find(w=>w.id!==a.id&&!w.items?.length&&!w.vals?.length);
  wskQuick(x,'time',0);
  document.querySelector('.wsk-quick input').value='10:30';
  document.querySelector('#wsk-scope button:last-child').click();wskApply(x,'time');
  wskEdit(-1);document.getElementById('amw-name').value='追加の 見本';
  _amForm.times=['03:05'];amFormSync();amSaveWork('');
  check(!wsk.edit,'add');
  const added=amWorks(t).find(w=>w.name==='追加の 見本');
  check(added,'added');
  wskEdit(wsk.rows.findIndex(w=>w.id===b.id));window.confirm=()=>true;wskRemove();
  const changes=document.getElementById('wsk-body').innerText;
  check(['直す','増える','なくなる','今週は 11:00・17:00'].every(s=>changes.includes(s)),'tags');
  setView('map');check(!document.getElementById('map-view').innerText.includes('追加の 見本')&&!!amWork(b.id),'today');
  let clock=t-60000;Date.now=()=>clock;
  state.amRun={demo:{w:b.id,by:'見本',s:new Date(clock).toISOString()}};
  wskTick();renderMapView();check(!!amWork(b.id)&&!amWork(added?.id),'before');
  clock=t;wskTick();
  check(document.getElementById('map-view').innerText.includes('追加の 見本'),'map');
  check(amTimes(amWork(a.id)).includes('10:30'),'only');
  check(!amWorks().some(w=>w.id===b.id)&&amRunActive(clock).some(r=>r.k==='demo'),'carry');
  amNxEnd('demo');
  check(!state.amRun.demo&&Object.values(state[AM_LOG_PRE+amLogDay(clock)]||{}).some(r=>r.w===b.id&&!r.miss),'finish');
  clock=t+604800000;wskTick();
  check(amTimes(amWork(a.id)).includes('11:00'),'restore');
  return 'WEEK '+JSON.stringify(out);
}
test('管理で追加・この週だけ・終了と作業中の火曜3時を画面で確認',{skip:!process.env.WS548_SHOOT||!fs.existsSync(shoot)},()=>{
  const output=cp.execFileSync(process.execPath,[shoot,tempShots(),'1180x820','10_'],{
    cwd:root,timeout:90000,encoding:'utf8',env:{...process.env,EV:'('+weekProbe.toString()+')()'}
  });
  assert.match(output,/WEEK \[\]/);assert.doesNotMatch(output,/NG |ERR /);
});
for(const size of ['1180x820','768x1024','390x844']) test('管理と編集の幅・再保存 '+size,{skip:!process.env.WS548_SHOOT||!fs.existsSync(shoot)},()=>{
  const output=cp.execFileSync(process.execPath,[shoot,tempShots(),size,'10_'],{
    cwd:root,timeout:90000,encoding:'utf8',env:{...process.env,EV:'('+browserProbe.toString()+')()'}
  });
  assert.match(output,/WS548 \[\]/);assert.doesNotMatch(output,/NG |ERR /);
});

test('2人の作業を連打しても1組、取消は両方の記録に残る',{skip:!process.env.WS548_SHOOT||!fs.existsSync(shoot)},()=>{
  function team(){
    const r=state.amRun.k1,key=AM_LOG_PRE+amLogDay(Date.now());
    r.wsPeople=['test-a','test-b'].map(n=>({n,s:r.s}));r.by='test-a';
    amNxEnd('k1');amNxEnd('k1');
    const rows=Object.entries(state[key]).filter(([id,v])=>v.wsTeam&&v.w===r.w);
    window.confirm=()=>true;
    amNxDoneUndo(key,rows[0][0],rows[0][1].at,true);
    return JSON.stringify([rows.length,rows[0][1].wsTeam===rows[1][1].wsTeam,rows.every(([id])=>!!state[key][id].u),!state.amRun.k1]);
  }
  const output=cp.execFileSync(process.execPath,[shoot,tempShots(),'1180x820','01_'],{
    cwd:root,timeout:60000,encoding:'utf8',env:{...process.env,EV:'('+team.toString()+')()'}
  });
  assert.equal(output.trim().split('\n').at(-1),'[2,true,true,true]');
});

test('A 火曜2:40の印は通常3時、週変更があっても戻る時刻まで',()=>{
 const c=context(),s=at(2,40);c.amNext3am=()=>at(3,0);
 assert.equal(c.wskRunLimit(s,at(3,40)),at(3,0));
 c.state.wsWeeks={'2026-12-29':{off:{a:1}}};
 assert.equal(c.wskRunLimit(s,at(3,40)),at(3,40));
});

function device(){
 const c=context();c.now=()=>at(2,59);vm.runInContext('Date.now=()=>now()',c);
 c.state.amWorks[0].times=['11:00'];return c;
}
const tue='2026-12-29';
test('E2 画面で今週と来週の臨時作業を編集・登録から削除・時刻を変えずにずっと',{skip:!process.env.WS548_SHOOT||!fs.existsSync(shoot)},()=>{
 async function probe(){
   window.confirm=()=>true;
   for(const day of [wskWeek(),wskShift(wskWeek(),1)]){
     const name='臨時'+day, row=()=>wsk.rows.findIndex(w=>w.name===name);
     const work=()=>amWorks(wskAt(day)).find(w=>w.name===name);
     const add=()=>{
       wskGo(3,day);wskEdit(-1);document.getElementById('amw-name').value=name;
       _amForm.times=['16:00'];amFormSync();
       document.querySelector('#wsk-scope button:last-child').click();
       if(!wskOnly()) throw Error('追加の範囲');
       amSaveWork('');
     };
     add();
     for(const [key,value] of [['time','17:10'],['goal','15']]){
       wskQuick(row(),key);
       if(!wskOnly()) return '範囲 '+day+key;
       document.querySelector('.wsk-quick input').value=value;wskApply(row(),key);
     }
     if(amTimes(work())[0]!=='17:10'||work().goal!==15) return '変更';
     if(day===wskWeek()){amDeleteWork(work().id);amCloseSheet();}
     else {wskEdit(row());wskRemove();}
     if(work()) return '削除';
     await new Promise(resolve=>setTimeout(resolve,600));
     add();wskQuick(row(),'time');document.querySelector('#wsk-scope button').click();wskApply(row(),'time');
     if(!amWorks(wskAt(day)+604800000).some(w=>w.name===name&&amTimes(w)[0]==='16:00')) return 'ずっと';
   }
   return 'E2 OK';
 }
 const out=cp.execFileSync(process.execPath,[shoot,tempShots(),'1180x820','10_'],{cwd:root,encoding:'utf8',env:{...process.env,EV:'('+probe.toString()+')()'}});
 assert.match(out,/E2 OK/);
});
function memoryDevices(mode=''){
 const host=vm.createContext({setTimeout,clearTimeout,console});host.window=host;
 vm.runInContext(read('core.js')+'\n'+read('wsspec.js'),host);
 const V=host.V2,cloud=new V.MemoryCloud();
 async function open(id){
   const c=device(),store=new V.Store({backend:cloud.device(),space:'test',device:id,kv:new V.MemKV(),snapshot:false});
   const coll=await store.open('ws~test','ws');
   if(mode.startsWith('初期値')){c.DEFAULT_WORKS=c.state.amWorks;delete c.state.amWorks;}
   c.window={__v2:{store,coll}};c.saveState=()=>coll.setState(c.state);
   coll.onChange(remote=>{if(remote)c.state=coll.getState();});
   if(id==='b') c.state=coll.getState();
   return Object.assign(c,{store,coll});
 }
 return {open,V};
}
for(const mode of ['先に受信','同時に写す','切断中に別の欄を直す','初期値から切断中に別の欄を直す']) test('E1 core 2台 '+mode,async()=>{
 const {open,V}=memoryDevices(mode),a=await open('a'),w=a.amWorks()[0];
 a.wskPut(tue,w,{...w,times:['13:30']},false);a.saveState();await a.store.settle();
 const b=await open('b');a.now=b.now=()=>at(3,0);
 if(mode==='同時に写す') await Promise.all([a.wskTick(),b.wskTick()]);
 else{
   b.store.be.setOnline(false);await b.wskTick();
   assert.equal((b.state.amWorks||b.DEFAULT_WORKS)[0].times[0],'11:00');assert.equal(b.amWorks()[0].times[0],'13:30');
   await a.wskTick();await a.store.settle();
   a.wskPut(tue,a.amWorks()[0],{...a.amWorks()[0],times:['14:00']},false);
   a.saveState();await a.store.settle();
   if(mode.includes('切断中')){
     b.wskPut(tue,b.amWorks()[0],{...b.amWorks()[0],goal:20},false);b.saveState();
     assert.equal(b.amWorks()[0].goal,20);
     assert.equal((b.state.amWorks||b.DEFAULT_WORKS)[0].times[0],'11:00');
   }
   b.store.be.setOnline(true);await b.store.settle();
   if(mode==='先に受信') await b.coll._onIndex(await b.store.be.get(b.store.id('i',b.coll.name)));
   await b.wskTick();
 }
 await Promise.all([a.store.settle(),b.store.settle()]);
 const result=V.SPECS.ws.join(await b.coll.readServer());
 assert.equal(result.wsWeeks[tue].applied,1);
 assert.equal(result.amWorks[0].times.join(),mode==='同時に写す'?'13:30':'14:00');
 if(mode.includes('切断中')) assert.equal(result.amWorks[0].goal,20);
});
for(const editor of ['5.48.0','5.46.2']) test('E1 眠った端末と'+editor+'の時刻・めやす・名前・追加削除・なくす取消',async()=>{
 const {open,V}=memoryDevices(),a=await open('a'),w=a.amWorks()[0];
 a.state.amWorks.push({id:'r'});
 a.wskPut(tue,w,{...w,times:['13:30'],goal:15,name:'予約'},false);
 a.wskPut(tue,null,{id:'n'},false);a.wskPut(tue,{id:'r'},null,false);
 a.saveState();await a.store.settle();
 const b=await open('b');b.store.be.setOnline(false);
 a.now=()=>at(3,0);await a.wskTick();await a.store.settle();
 a.now=()=>at(9,0);
 const edited={...a.amWorks()[0],times:['14:00'],goal:40,name:'変更'};
 if(editor==='5.48.0'){
   a.wskPut(tue,a.amWorks()[0],edited,false);a.wskPut(tue,{id:'n'},null,false);
   Object.assign(a,{isAdmin:true,confirm:()=>true,amSave(){},wskRender(){}});
   vm.runInContext("wsk.day=wskWeek();wsk.rows=[{id:'r'}];wskUndo(0)",a);
 }else{
   const old=legacyDevice();old.state=a.state;
   old.amWorksEdit().splice(0,2,edited,{id:'r'});
 }
 a.saveState();await a.store.settle();
 b.now=()=>at(10,0);
 await b.wskTick();
 assert.equal(b.amWorks()[0].goal,15);assert.equal(b.state.amWorks[0].times[0],'11:00');
 b.store.be.online=true;await b.wskTick();await b.wskTick();
 assert.equal(b.coll.pending(),0);
 for(const list of [b.amWorks(),V.SPECS.ws.join(await b.coll.readServer()).amWorks])
   assert.deepEqual(JSON.parse(JSON.stringify(list)),[edited,{id:'r'}]);
});
test('E1 受信前は直した欄だけ・読み残しと送信待ち・再接続後に写す',async()=>{
 const c=device(),w=c.amWorks()[0];c.wskPut(tue,w,{...w,times:['13:30']},false);
 c.now=()=>at(3,0);let pending=1,saves=0;
 const coll={pending:()=>pending,synced:true,recs:{},_onIndex:async()=>{}};
 c.window={__v2:{coll,store:{id:()=>1,status:()=>({online:true}),be:{get:async()=>({recs:{works:2}})}}}};
 c.saveState=()=>saves++;
 c.wskPut(tue,c.amWorks()[0],{...c.amWorks()[0],goal:20},false);c.wskFlush();
 assert.equal(c.state.amWorks[0].times[0],'11:00');assert.equal(c.state.amWorks[0].goal,20);
 await c.wskTick();pending=0;await c.wskTick();assert.equal(saves,0);
 coll.recs.works={rev:2};await c.wskTick();await c.wskTick();assert.equal(saves,1);
 assert.equal(c.state.amWorks[0].times[0],'13:30');
});
for(const day of ['2026-12-22',tue]) test('E2 この週だけの追加・時刻・めやす・ずっと・削除 '+day,()=>{
 const c=device(),w={id:'b',times:['16:00']},get=()=>c.amWorks(c.wskAt(day)).find(x=>x.id==='b');
 c.escapeHtml=s=>s;vm.runInContext("wsk.day='"+day+"'",c);
 c.wskPut(day,null,w,true);
 for(const [k,change] of [['time',{times:['17:10']}],['goal',{goal:15}]]){
   assert.match(c.wskScope(get(),k),/class="wsk-on"[^>]*>この週だけ/);
   c.wskPut(day,get(),{...get(),...change},true);
 }
 assert.equal(get().times[0],'17:10');assert.equal(get().goal,15);
 c.wskPut(day,get(),{...get(),goal:20},false);
 assert.equal(c.amWorks(c.wskAt(day)+604800000).find(x=>x.id==='b').goal,20);
 c.wskPut(day,null,{id:'x'},true);c.wskPut(day,{id:'x'},null);
 assert.ok(!c.amWorks(c.wskAt(day)).some(x=>x.id==='x'));
});
test('E3 地図をそのまま保存した翌週に場所が戻る',()=>{
 const c=device(),w=c.amWorks()[0];
 c.state.amMap={cells:[{id:'x',works:['a']},{id:'y',works:[]}]};
 c.wskPut('2026-12-22',w,{...w,wsCells:['y']},true);
 c._amEd={map:c.wskMap(c.state.amMap)};c.amSave=c.renderMapView=c.amSnack=()=>{};
 vm.runInContext(src.match(/function amEdSave\(\)[^]*?\n(?=function|\/\*)/)[0],c);c.amEdSave();
 assert.equal(c.wskMap(c.state.amMap).cells[1].works[0],'a');
 c.now=()=>at(3,0);assert.equal(c.wskMap(c.state.amMap).cells[0].works[0],'a');
});
function legacyDevice(){
 const old=vm.createContext({});
 const basePath=path.resolve(root,'../base/ws/index.html');
 const legacy=fs.existsSync(basePath)?fs.readFileSync(basePath,'utf8').match(/^function amWorks(?:Edit)?\(.*$/gm).join('\n'):'function amWorks(){ return Array.isArray(state.amWorks) ? state.amWorks : DEFAULT_WORKS; } function amWorksEdit(){ if(!Array.isArray(state.amWorks)) state.amWorks=JSON.parse(JSON.stringify(DEFAULT_WORKS)); return state.amWorks; }';
 vm.runInContext(legacy,old);
 return old;
}
test('B 旧版と往復・追加・終了・火曜3時の2台と再起動・過去',()=>{
 const c=device(),day='2026-12-22',next='2026-12-29',old=legacyDevice();
 const send=(a,b)=>b.state=structuredClone(a.state);
 const change=(d,t)=>c.wskPut(d,c.amWorks(c.wskAt(d))[0],{...c.amWorks(c.wskAt(d))[0],times:[t]},false);
 change(day,'11:20');send(c,old);assert.equal(old.amWorks()[0].times[0],'11:20');
 old.amWorksEdit()[0].times=['09:00'];send(old,c);assert.equal(c.amWorks()[0].times[0],'09:00');
 c.wskPut(day,null,{id:'b'},false);send(c,old);assert.equal(old.amWorks().length,2);
 c.wskPut(day,{id:'b'},null,false);send(c,old);assert.equal(old.amWorks().length,1);
 change(next,'13:30');const other=device();send(c,other);
 for(const d of [c,other]){d.now=()=>at(3,0);d.wskPromote(next);d.wskPromote(next);}
 assert.equal(JSON.stringify(c.state),JSON.stringify(other.state));
 send(c,old);assert.equal(old.amWorks()[0].times[0],'13:30');
 old.amWorksEdit()[0].times=['09:00'];send(old,c);c.wskPromote(next);
 assert.equal(c.amWorks()[0].times[0],'09:00');assert.equal(c.amWorks(at(2,59))[0].times[0],'09:00');
 assert.equal(c.amWorks(at(-169,0))[0].times[0],'11:00');
});

test('E 来週の時刻とめやすを両順で別の期間にする',()=>{
 for(const reverse of [false,true]){
  const c=device(),d='2026-12-29',w=c.amWorks()[0];
  const a={...w,times:[reverse?'12:50':'13:30']};
  c.wskPut(d,w,a,reverse);c.wskPut(d,a,{...a,goal:15},!reverse);
  assert.equal(c.amWorks(at(171,0))[0].times[0],reverse?'11:00':'13:30');
  assert.equal(c.amWorks(at(171,0))[0].goal,reverse?15:undefined);
  c.wskPromote(d);assert.equal(c.state.amWorks[0].goal,reverse?15:undefined);
  assert.equal(c.amWorks(at(3,0))[0].goal,15);
 }
});

test('D 13〜16時・18〜21時半から時刻に戻す両入力',()=>{
 const c=context(),w={times:['13:00','18:00'],lead:30,grace:60,win:{'13:00':'16:00','18:00':'21:30'}};
 c.wskCompat(w);assert.equal(w.grace,210);assert.equal(w.lead,0);
 for(const a of [{...w,win:undefined},{times:w.times,lead:0,grace:210}]){
  c.wskCompat(a,w);assert.equal(a.lead,30);assert.equal(a.grace,60);
 }
});

test('C 内容の場所を地図で動かし、来週の場所は保持',()=>{
 const c=device(),w=c.amWorks()[0],a={...w,wsCells:['x']};
 c.wskPut('2026-12-22',w,a,false);c.wskPut('2026-12-29',a,{...a,wsCells:['z']},false);
 c._amEd={map:{cells:['x','y','z'].map(id=>({id,works:id==='y'?['a']:[]}))}};
 c.amSave=c.renderMapView=c.amSnack=()=>{};
 vm.runInContext(src.match(/function amEdSave\(\)[^]*?\n(?=function|\/\*)/)[0],c);c.amEdSave();
 const cell=t=>c.wskMap(c.state.amMap,c.amWorks(t)).cells.find(x=>x.works.includes('a')).id;
 assert.equal(cell(at(2,59)),'y');assert.equal(cell(at(3,0)),'z');
});

test('F なくす前の時刻に戻す',()=>{
 for(const day of ['2026-12-22','2026-12-29']){
  const c=device(),w=c.amWorks()[0],a={...w,times:['11:20']};
  c.wskPut(day,w,a,false);c.wskPut(day,a,null,false);
  c.isAdmin=true;c.confirm=()=>true;c.amSave=c.wskRender=()=>{};c.day=day;c.a=a;
  vm.runInContext('wsk.day=day;wsk.rows=[a];wskUndo(0)',c);
  assert.equal(c.amWorks(c.wskAt(day))[0].times[0],'11:20');
 }
});
test('G 初期値で先の設定も戻し記録を保持',()=>{
 const c=device();c.state.wsWeeks={'2026-12-29':{off:{a:1}}};c.state.amRun={sample:1};
 c.amOffWorks=()=>[];c.amSave=c.amOpenWorks=c.renderMapView=c.amSnack=()=>{};
 let message;c.confirm=m=>(message=m,true);
 vm.runInContext(src.match(/function amResetWorks\(\).*/)[0],c);c.amResetWorks();
 assert.match(message,/先の週の変更も消えます/);assert.equal(c.state.wsWeeks,undefined);assert.equal(c.state.amRun.sample,1);
});

test('H 他端末の保存で検索・種類・カーソル・位置を保持',()=>{
 function search(){
  wskGo(3);
  const q=document.getElementById('wsk-q'), box=document.querySelector('.wsk-content');
  wskFilter(1);q.value=wsk.rows[0].name.slice(0,1);q.focus();q.setSelectionRange(0,1);wskFilter();box.scrollTop=60;
  const snapshot=()=>[document.activeElement.id,document.activeElement.value,document.activeElement.selectionEnd,document.querySelector('.wsk-filter .wsk-on').innerText,document.querySelector('.wsk-content').scrollTop,[...document.querySelectorAll('[data-wsk]:not([hidden])')].length];
  const before=snapshot();state=JSON.parse(JSON.stringify(state));wskRender();
  return 'SEARCH '+(JSON.stringify(before)===JSON.stringify(snapshot()));
 }
 const out=cp.execFileSync(process.execPath,[shoot,tempShots(),'390x844','10_'],{cwd:root,encoding:'utf8',env:{...process.env,EV:'('+search.toString()+')()'}});
 assert.match(out,/SEARCH true/);
});

test('D その場と内容で時刻へ戻す・I J 390幅の翻訳と操作段',()=>{
 function probe(){
   const errors=[],check=(ok,k)=>{if(!ok) errors.push(k);};
   const col=document.querySelector('#nxa-col'), acts=document.querySelector('.nxa-open .nxa-acts');
   check(acts&&acts.getBoundingClientRect().bottom<=col.getBoundingClientRect().bottom,'操作段');
   for(const sel of ['.nx547-end','button[data-action="startRequest"]']){
     const b=document.querySelector(sel);
     check(b&&b.offsetHeight<=46&&b.querySelector('small')?.textContent.includes('/'),sel);
   }
   isAdmin=true;window.confirm=()=>true;
   for(const quick of [true,false]){
     state.amWorks=[{id:'clock',name:'試験',place:'off',times:['13:00','18:00'],lead:30,grace:60}];
     delete state.wsWeeks;
     wskGo(3);
     for(const range of [true,false]){
       if(quick){
         wskQuick(0,'time');
         const inputs=document.querySelectorAll('.wsk-quick input');
         inputs[1].value=range?'16:00':'';inputs[3].value=range?'21:30':'';
         wskApply(0,'time');
       }else{
         wskEdit(0,1);_amForm.win=range?{'13:00':'16:00','18:00':'21:30'}:{};amFormSync();
         amSaveWork('clock');
       }
       const w=amWork('clock');
       check(w.lead===(range?0:30)&&w.grace===(range?210:60)&&!!w.win===range,[quick,range,w.lead,w.grace]);
     }
   }
   return 'FORM '+JSON.stringify(errors);
 }
 const out=cp.execFileSync(process.execPath,[shoot,tempShots(),'390x844','02_'],{cwd:root,encoding:'utf8',env:{...process.env,EV:'('+probe.toString()+')()'}});
 assert.match(out,/FORM \[\]/);
});
