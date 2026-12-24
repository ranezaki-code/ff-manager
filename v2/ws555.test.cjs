'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const src=require('node:fs').readFileSync(__dirname+'/../ws/index.html','utf8'), vm=require('node:vm');
function setup(){
  const c=vm.createContext({escapeHtml:String,amFormSync(){},document:{}});
  for(const n of ['amTimeKey','amTimeTxt','amIsTimed','amTimes','amIsOff','wskWidth','wskLanePos','wskLaneHM','wskLaneRows','wskLaneSet','wskTimesRead','wskValidate','wskBandTime','wskBandGroups','wskCounts','wskWhenHtml','amSch']){
    const i=src.indexOf('function '+n+'('), e=src.indexOf('\n',i); assert.ok(i>0,n);
    vm.runInContext(src.slice(i,src.slice(i,e).split('//')[0].trimEnd().endsWith('}')?e:src.indexOf('\n}',i)+2),c);
  }
  vm.runInContext(src.match(/const AM_BANDS = \[[\s\S]*?\n\];/)[0]+src.match(/const AM_SCH_GROUP[^;]+;/)[0]+src.match(/const AM_SCH_OLD_MAX[^;]+;/)[0]+src.match(/const AM_NB\b[^;]+;/)?.[0],c);
  return c;
}
const row=(s,e='',v=s,w=e)=>({querySelectorAll:()=>[{value:s,dataset:{v}},{value:e,dataset:{v:w}}]});
const box=(...rows)=>({querySelectorAll:()=>rows});
test('位置と時刻：左が3時、右が次の3時',()=>{
  const c=setup();
  assert.equal(c.wskLanePos(180),0);assert.equal(c.wskLanePos(900),50);assert.equal(c.wskLanePos(1620),100);
  assert.equal(c.wskLaneHM(1440),'00:00');assert.equal(c.wskLaneHM(1620),'03:00');assert.equal(c.wskLaneHM(555),'09:15');
  const rows=c.wskLaneRows(box(row('22:00','03:00'),row('01:30'),row('')));
  assert.deepEqual([...rows].map(r=>[r.s,r.e]),[[1320,1620],[1530,null],[null,null]]);
});
test('設定の読みとり：さわらない時刻は元の書き方、並びは1日の順、まちがいは保存させない',()=>{
  const c=setup(), read=(...r)=>{c._amForm={};c.document={getElementById:()=>box(...r)};c.wskTimesRead();return JSON.parse(JSON.stringify(c._amForm));};
  assert.deepEqual(read(row('01:30'),row('09:05','10:00','9:05')),{timeErr:'',times:['9:05','01:30'],win:{'9:05':'10:00'}});
  assert.equal(read(row('')).timeErr,'始まりを入れてください');
  assert.match(read(row('10:00'),row('10:00')).timeErr,/同じ/);
  assert.match(read(row('10:00','12:00'),row('11:00')).timeErr,/重なり/);
});
