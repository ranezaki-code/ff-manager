'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const src=require('node:fs').readFileSync(__dirname+'/../ws/index.html','utf8');
const time=(h,m=0)=>new Date(2026,11,24,h,m).getTime(), now=time(20,27);
const ctx={
  amNxSlot:x=>x.o,amNxSetAt:x=>x.s&&!x.s.tm?NaN:x.o?.s,amIsRep:w=>!!w.rep,amRepTag:w=>w.rep,
  amIsTimed:()=>true,amOffSlots:w=>w.slots||[],amTr2:(a,b)=>a+' / '+b,
  amCtrSide:()=>'',amNxDormOfId:()=>[],amCkOn:()=>false,am539Restricted:()=>false,
  amNxStamp:()=>'',amNxBandRight:()=>'',escapeHtml:String
};
const names=['amHM','amNext3am','amNxWhen2','amNxScheduleAt','amNxDuration','amNxScheduleParts','amNxScheduleText','amNxScheduleTr','amNxTimeFig','amNxRowHtml'];
require('node:vm').runInNewContext(names.map(n=>{
  const i=src.indexOf('function '+n+'('), e=src.indexOf('\n',i);
  return src.slice(i,src.slice(i,e).trimEnd().endsWith('}')?e:src.indexOf('\n}',i)+2);
}).join('\n'),ctx);
function item(due=time(24),s=time(19),extra={}){
  const o={s,e:due};
  return {w:{slots:[o]},o,k:'soon',due,name:'見本',...extra};
}
const row=(x,t=now)=>ctx.amNxRowHtml(x,1,t,false,false).replace(/<[^>]*>/g,'');
test('1回・日またぎ',()=>{
  assert.equal(row(item()),'1見本あと3時間33分しめきり 0:00');
  assert.match(row(item(time(25))),/あと4時間33分しめきり 1:00/);
});
for(const [n,label] of [[0,'0分'],[45,'45分'],[60,'1時間'],[180,'3時間']]){
  test('あと'+label,()=>assert.ok(row(item(now+n*60000)).startsWith('1見本あと'+label+'しめきり')));
}
test('5回・先の回・鍵・長い形・訳',()=>{
  const x=item(time(20,10),time(20));
  x.w.slots=[10,20,21,22,23].map(h=>({s:time(h)}));
  assert.equal(row(x,time(19)),'1見本20:00〜20:10しめきり 20:10・5回中2回目');
  x.lock=true;x.lockAt=time(20);
  assert.match(row(x,time(19)),/🔒 20:00〜20:10/);
  const text=ctx.amNxScheduleText(x,time(19));
  assert.equal(text,'開始 20:00　しめきり 20:10　5回中2回目');
  assert.match(ctx.amNxScheduleTr(text),/Start 20:00.*Due 20:10.*Round 2 of 5.*सुरु 20:00.*म्याद 20:10.*5 मध्ये 2/);
});
test('おくれ・前の枠',()=>{
  const x=item(time(20,10),time(20),{k:'fire'});
  assert.equal(row(x,time(20,45)),'1見本35分おくれしめきり 20:10');
  x.s={cur:{s:time(21)}};
  assert.match(row(x,time(22)),/1時間50分おくれ.*前の枠 抜け/);
});
test('翌朝・別の日・持ち越し',()=>{
  assert.match(row(item(time(32))),/しめきり あした 8:00/);
  assert.match(row(item(time(80))),/しめきり 12\/27 8:00/);
  const x=item(time(-16),time(-17),{k:'fire'});x.o.carry=true;
  assert.match(row(x),/しめきり 12\/23 8:00持ち越し$/);
  x.o.carry=false;x.s={};
  assert.match(row(x),/きのうから/);
});
test('再チェック・あとの作業・週1・月1は1回だけ',()=>{
  for(const [label,opt] of [['再チェック',{re:true}],['あとの作業',{af:{}}],['週1',{rep:true,w:{rep:'週1'}}],['月1',{rep:true,w:{rep:'月1'}}]]){
    const x={...item(),...opt};
    for(const text of [row(x),ctx.amNxScheduleText(x,now)]) assert.equal(text.split(label).length,2,text);
  }
});
test('期限なし・開始のみ・時刻なし',()=>{
  const x=item(Infinity);
  assert.equal(row(x),'1見本開始 19:00');
  assert.equal(row({...x,o:null}),'1見本');
});
test('黄色は30分未満',()=>{
  for(const n of [29,30]) assert.equal(ctx.amNxRowHtml(item(now+n*60000),1,now).includes('nx5491-soon'),n<30);
});
test('時間の図：始まりからの割合・おくれは全部・何回目',()=>{
  const p={at:time(10),due:time(11),total:5,nth:2};
  assert.match(ctx.amNxTimeFig(p,time(10,15)),/width:25%.*data-t="10:00".*class="past".*class="on".*data-t="11:00"/);
  assert.match(ctx.amNxTimeFig(p,time(12),true),/width:100%/);
  assert.match(ctx.amNxTimeFig({...p,total:15,nth:4},time(10)),/data-t="4\/15"/);
  assert.equal(ctx.amNxTimeFig({...p,due:Infinity},time(10)),'');
  assert.doesNotMatch(ctx.amNxTimeFig(p,time(9),false,true),/class="bar"/);
});
test('間をあける作業は、押せる時刻から出す',()=>{
  const x=item(time(12),time(11),{lock:true,lockAt:time(11,23)});
  assert.match(row(x,time(11,1)),/🔒 11:23〜12:00/);
  x.lockAt=time(10,30);assert.match(row(x,time(10)),/🔒 11:00〜12:00/);
});
