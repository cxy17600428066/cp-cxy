const {chromium}=require(process.env.PLAYWRIGHT_HOME||'playwright'),url=require('url').pathToFileURL(require('path').resolve(process.argv[2]||require('node:path').join(__dirname,'../../../09-设计与原型/脱骨侠经销商资金池/二期/04-脱骨侠二期营销工作台.html'))).href
;(async()=>{
const w=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),p=await w.newPage()
try{
await p.goto(url+'#legacy')
p.on('console',m=>console.log(m.text()))
await p.evaluate(()=>{
const verify=(ok,name='')=>{if(!ok)throw Error(name||'规则校验失败')},eq=(a,b)=>verify(a===b,'获取 '+a+'，应为 '+b)
const expectFail=(fn,re)=>{let r=false;try{fn()}catch(e){if(!re.test(e.message))throw e;r=true}verify(r,'未成功拦截 '+re)}
const init=(i=3)=>{seed(i);initAuto();checkAll()}
const grant=(n,amount=200000,mod={},mode=0,cap=amount)=>{let r=batch({...catalog[n],...mod},[0,1,2],mode,amount,cap,[cap,cap,cap],'2026-11-01','2026-12-31','T'+n);callback(r,'通过');checkAll();return chan(r.id)}
const d={client:0,q0:40,q1:0,pr0:500,pr1:600,max:2500,date:'2026-12-15',freight:0},end='2026-12-31'
const ship=(data=d)=>{let o=place2(data);ship2(o,[data.q0,data.q1],data.date);checkAll();return o}
for(let i=0;i<9;i++){
 init();let g=grant(i),data={...d,client:i===7?2:0,q1:i===4?1:0,team:i===5,freight:i===6?70:0}
 let a=choose2(data);eq(a.list[0].ok,[100000,60000,50000,10000,30000,20000,7000,50000,30000][i]);eq(g.hold,0)
 let o=ship(data);eq(g.hold,0);eq(g.used,a.list[0].ok)
 if([0,7].includes(i))eq(choose2(data).list[0].ok,0)
}
init();grant(1);grant(2);eq(choose2(d).reduction,60000)
init();grant(1);grant(2,100000,{rank:1,style:1});eq(choose2(d).reduction,50000)
init();grant(1);grant(2,100000,{style:2,part:true});eq(choose2({...d,max:900}).reduction,90000)
init();grant(1);grant(2,100000,{style:2});eq(choose2({...d,max:900}).reduction,60000)
init();let g=grant(2,50000),o=place2(d);eq(choose2({...d,client:1}).reduction,0);cancel2(o);eq(choose2({...d,client:1}).reduction,50000)
init();g=grant(2,120000,{},2,50000);o=place2(d);eq(choose2(d).reduction,0);eq(choose2({...d,client:1}).reduction,50000)
expectFail(()=>grant(2),/同一客户/);checkAll()
console.log('PASS 9 类订单、三种组内选择、部分兑现、共享与单户封顶、重复开通')
for(let i=0;i<4;i++){
 init();g=grant(9,200000,{algo:i,t2:20000,rate:i?2:300});o=ship({...d,q0:60});eq(estimate(g,0,end).raw,[30000,60000,40000,50000][i])
}
init();g=grant(9,50000,{cycleMax:250});ship({...d,date:'2026-11-30'});ship();for(let date of ['2026-11-30',end]){
 let r=settle2(g,0,date);eq(r.m,25000);expectFail(()=>settle2(g,0,date),/在途|耗尽/);callback(r,'通过');checkAll()
}
eq(g.used,50000);eq(estimate(g,0,end).prev,25000)
init();g=grant(10,300000,{base:5000});ship();eq(estimate(g,0,end).raw,45000)
init();g=grant(11);let ord=ship({...d,date:'2026-11-20'});ship();eq(estimate(g,0,end).raw,80000);return2(ord,ord.batches[0].items[0],40);eq(estimate(g,0,end).raw,0)
init();g=grant(12);let r=settle2(g,0,end,2000000,'D-1');callback(r,'通过');eq(g.used,40000);expectFail(()=>settle2(g,1,end,2000000,'D-1'),/凭证/);checkAll()
console.log('PASS 4 类奖励及 4 种算法、按月封顶、连续中断、凭证防重')
for(let n=13;n<22;n++){
 init();g=grant(n);let s=oa2('执行申报',{gid:g.id,c:0,name:'测试',m:80000,proof:'S1',pct:100});change2(g,0,80000,0,s.id,'测试');callback(s,'通过')
 let t=oa2('执行核销',{gid:g.id,c:0,cid:s.id,m:70000,proof:'E1'});callback(t,'通过');eq(g.hold,0);eq(g.used,70000);eq(aut().due[0].amount,70000);checkAll()
}
console.log('PASS 9 类执行支持共用的预留、核销和退余逻辑')
init(4);g=aut().grants.find(g=>g.t.n===9);o=ship();r=settle2(g,0,end);return2(o,o.batches[0].items[0],20);callback(r,'通过');eq(g.hold,0);eq(g.used,0);eq(aut().due.length,0);checkAll()
init(4);g=aut().grants.find(g=>g.t.n===9);o=ship();r=settle2(g,0,end);callback(r,'通过');let due=aut().due[0];pay2(due,15000,'A','上账');return2(o,o.batches[0].items[0],20);eq(due.amount,15000);let debt=aut().debts.find(x=>x.gid===g.id);eq(debt.m,15000);pay2(debt,10000,'B','抵扣',true);eq(g.used,5000);expectFail(()=>pay2(debt,5000,'B','抵扣',true),/已使用/);checkAll()
console.log('PASS 审批中退货、部分清偿后调减未付、实际追回、回执去重')
init();g=grant(2,100000,{rate:137.81,min:200});o=place2({...d,pr0:78.09,q0:37});for(let n of [5,9,4,3,1,15])ship2(o,[n,0],d.date);checkAll()
eq(o.rows[0].totalIn,Math.round((37*7809-13781)*5/100));for(let j of [3,4,2,1,0,5]){let i=o.batches[j].items[0];return2(o,i,i.n);checkAll()}eq(g.used,0);eq(o.rows[0].totalIn,0);eq(P().a,2900000)
console.log('PASS 六批发货及乱序逐行全退，四池与折让归零')
})
} finally{await w.close()}})().catch(e=>{console.error(e.stack);process.exitCode=1})

