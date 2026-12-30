const fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(file,'utf8');
const head=file=>cp.execFileSync('git',['show','ff84234:'+file],{encoding:'utf8',maxBuffer:8e6});
function app(html){
  const noop=()=>{}, ctx=vm.createContext({V2FF:{MEM:true},document:{addEventListener:noop,getElementById:()=>null,querySelectorAll:()=>[],documentElement:{style:{},classList:{add:noop}}},
    window:{addEventListener:noop},location:{search:'',protocol:'file:'},navigator:{},localStorage:{getItem:()=>null,setItem:noop},URLSearchParams,console,setTimeout:noop,setInterval:noop,clearTimeout:noop});
  const run=code=>vm.runInContext(code,ctx);
  run([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1]);
  run(`
    const cat='ホットFF', slots=S.catCfg[cat].slots, date=n=>_addDaysYmd(S.weekStart,n);
    function setup(seed=0){
      S.weekStart='2027-04-06'; S.activeWeek=weekKeyFromDate(S.weekStart); S.weeks={}; S.gaibu={};
      S.ext=DAYS.map(()=>({})); S.cust=DAYS.map(()=>Array(24).fill(20+seed));
      S.PM=['a','b'].map((id,i)=>({id,name:'試験'+id,category:cat,enabled:true,cost:40,shopPrice:108,batchUnit:1+seed%3}));
      for(let i=0;i<9;i++){
        const weekStart=date(-7*i), ji={a:{teika:56+seed,haiki:20},b:{teika:28+seed*i,haiki:14}};
        S.weeks[weekKeyFromDate(weekStart)]={weekStart,ji,cust:S.cust};
      }
      S.ji=S.weeks[S.activeWeek].ji; clearAllocCache();clearRiceCache();
    }
    function counts(){return JSON.stringify(S.PM.map(p=>DAYS.flatMap((_,d)=>slots.map(h=>getProdCnt(p.id,d,h)))));}
    const event=(from,to)=>({id:'x',cat,kind:'会員',label:'試験',names:['試験a'],from:date(from),to:date(to),store:'共通'});
    function spike(i,m=6,tag=true){
      const key=weekKeyFromDate(date(-7*i));
      S.weeks[key].ji.a.teika*=m;
      if(tag)S.gaibu[weekKeyFromDate(date(-7*i-7))]={sales:[event(-7*i-8,-7*i-2)]};
      clearAllocCache();
    }
  `);
  return run;
}
let passed=0;
function eq(a,b,label){assert.equal(a,b,label);passed++;}
for(const file of ['ff/index.html','v2/ff/index.html']){
  const run=app(read(file)), old=app(head(file));
  for(let i=0;i<20;i++){
    const code='setup('+i+');_probPreview='+!!(i%2)+';counts()';
    eq(run(code),old(code),file+' '+i);
  }
  const normal=run('setup();_probPreview=true;counts()');
  for(const i of [0,2,4]){
    eq(run('setup();spike('+i+');counts()'),normal,'通常と同じ '+i);
    eq(run('probHistory(cat,true).items[1].weeks.some(w=>w.sale)'),false,'対象外');
  }
  eq(run('setup();_probPreview=false;const legacy=counts();spike(0);counts()===legacy'),true,'旧計算');
  eq(run('setup();_probPreview=true;const a=event(0,0);S.gaibu[S.activeWeek]={sales:[a]};counts()'),normal,'実績なし');
  eq(run('saleStats(a).n'),0);
  eq(run('spike(0,3);saleStats(a).factor'),2);
  eq(run('spike(2,3);saleStats(a).n'),2);
  eq(run('Math.abs(saleFactor(S.PM[0],0)-(1+4/3))<1e-9'),true);
  eq(run('saleFactor(S.PM[0],1)'),1);
  eq(run('saleFactor(S.PM[1],0)'),1);
  eq(run('slots.some(h=>getProdCnt("a",0,h)>saleBase("a",0,h)&&millBadge("a",0,h).includes("セール"))'),true);
  eq(run('setup();spike(0);saleStats(a).factor'),3);
  eq(run(`setup();spike(0,2);
    S.weeks[weekKeyFromDate(date(-7))].soldOuts={'0_6_a':[{remain:0,pred:56,added:0}]};
    Math.abs(saleStats(a).avg-3)<1e-9`),true,'売り切れの不足分');
  eq(run(`setup();spike(0,3);const w=_gbEnsure();w.sales=[a];
    for(const h of slots)_gbPut(w.val,0,cat,h,50);
    const sumOf=fn=>slots.reduce((n,h)=>n+fn('a',0,h),0);
    const both=sumOf(getProdCnt), millOnly=sumOf(saleBase), saleOnly=sumOf(millBase);
    both>millOnly&&both>saleOnly&&sumOf(getProdCnt)===both`),true,'ミルとセールの差');
  eq(run(`w.val={};clearAllocCache();sumOf(getProdCnt)`),run('saleOnly'));
  eq(run(`w.sales=[];for(const h of slots)_gbPut(w.val,0,cat,h,50);
    clearAllocCache();sumOf(getProdCnt)`),run('millOnly'));
  eq(run(`setup();spike(0,3);S.gaibu[weekKeyFromDate(date(-7))].sales[0].names=[];
    Math.abs(saleStats(a).avg-196/84)<1e-9`),true,'商品の合計');
  eq(run(`setup();spike(0);S.weeks={[S.activeWeek]:S.weeks[S.activeWeek]};
    probHistory(cat,true).items[0].weeks[0].sale`),false,'通常週なし');
  eq(run(`saleMatch(a,{packOf:'a',id:'child',name:'別名'})&&saleMatch({...a,names:[]},{category:cat+'新商品'})`),true,'親と新商品');
  eq(run('setup();spike(0,2);S.gaibu[weekKeyFromDate(date(-7))].sales=[event(-7,-7)];Math.abs(saleStats(a).avg-8)<1e-8'),true,'部分週');
  eq(run(`setup();const data={week:{start:S.weekStart},days:[],sales:[a,null,{...a,cat:'無効'},{...a,from:'2027-02-30'},{...a,store:'大町'}]};
    gaibuImport(data,'file').ok&&_gbCur().sales.length`),1);
  eq(run('saleToggle(0);gaibuImport(data);_gbEnsure().saleOff.x&&saleList().length===0'),true);
  eq(run('saleToggle(0);saleList().length'),1);
  eq(run('gaibuImport({...data,week:{start:date(7)}}).ok'),false);
  eq(run('salePanel(_gbCur(),_gbDates()).includes("足していません")'),true);
  eq(run(`const saved=S.activeWeek, start=S.weekStart; S.activeWeek=weekKeyFromDate(date(7));
    S.weekStart=date(7);_gbEnsure();gaibuWeekChanged();syncActiveWeek();
    S.activeWeek=saved;S.weekStart=start;gaibuWeekChanged();_gbCur().sales.length`),1);
  eq(run('gaibuImport({...data,sales:[]});_gbCur().sales.length'),0);
  eq(run(`setup();spike(0);const title={};document.getElementById=id=>id==='jisseki-title'?title:null;
    renderJissekiTitle();title.innerHTML.includes('試験a')&&!title.innerHTML.includes('試験b')&&title.innerHTML.includes('probSale')`),true);
  // 1日だけ重なった週は外さない／同じ種類のセールの週は、登録しない時より減らない（2026-12-29：479個が435個に減っていた）
  eq(run(`setup();spike(1,1.5);probHistory(cat).items?.length;const it=[...probHistory(cat).values()];
    const sums=()=>JSON.parse(counts())[0].reduce((x,y)=>x+y,0);const plain=(()=>{setup();spike(1,1.5,false);return sums()})();
    setup();spike(1,1.5);S.gaibu[S.activeWeek]={sales:[event(0,6)]};clearAllocCache();sums()>=plain`),true,'セールの週は減らない');
  eq(run('saleMain(S.PM[0],saleDates(date(0)))'),false,'1日だけ重なった週');
  eq(run('saleMain(S.PM[0],saleDates(date(-7)))'),true,'セールの週');
  // 倍率をまだ出せないセールが1日だけかかった週は、増えた数のまま計算に入れない（2026-12-29 テスの点検）
  eq(run(`setup();spike(0,3);S.gaibu={};S.gaibu[S.activeWeek]={sales:[event(-3,6)]};clearAllocCache();
    [saleStats(event(-3,6)).n,saleNoRate(S.PM[0],saleDates(date(0))),saleNoRate(S.PM[0],saleDates(date(-14)))]`).join(),'0,true,false','倍率なしの週は外す');
  console.log(file,passed);
}
function spec(src){
  let result;
  vm.runInNewContext(src,{window:{V2:{defineSpec:(_,s)=>result=s,joinList:()=>[]}}});
  return result;
}
// 部屋分け（ffspec）は変えない：sales は g:（週ごとの③）の中に入ったまま往復する
// 2台の中身の合わせ方（mergeBase）だけは 2026-12-30 に直した。そこを外した残りは、1文字も変わらない
const parts=s=>{const a=s.replace(/\r/g,'').split(/^    mergeBase: /m);eq(a.length,2);const i=a[1].indexOf('\n    label: ');eq(i>0,true);return a[0]+a[1].slice(i);};
eq(parts(read('v2/ffspec.js')),parts(head('v2/ffspec.js')));
const v=spec(read('v2/ffspec.js')),k='2027.4.6',row={wx:[1],sales:[{id:'x'}],saleOff:{x:true}};
const back=v.join(v.split({gaibu:{[k]:row}},{}));
eq(JSON.stringify(back.gaibu[k]),JSON.stringify(row));
console.log('合格',passed);
