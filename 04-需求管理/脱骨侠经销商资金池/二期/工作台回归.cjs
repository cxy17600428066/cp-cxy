const {chromium}=require(process.env.PLAYWRIGHT_HOME||'playwright'),assert=require('node:assert/strict'),url=require('url').pathToFileURL(require('path').resolve(process.argv[2]||require('node:path').join(__dirname,'../../../09-设计与原型/脱骨侠经销商资金池/二期/04-脱骨侠二期营销工作台.html'))).href;
(async()=>{const w=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),p=await w.newPage({viewport:{width:1390,height:940}});p.setDefaultTimeout(5000)
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
try{
const click=async(a,i='')=>p.locator((await p.locator('dialog[open]').count()?'dialog ':'main ' )+'[data-a="'+a+'"]'+(i!==''?'[data-id="'+i+'"]':'')).first().click()
const nav=i=>p.locator('aside [data-id="'+i+'"]').click(),fill=(k,v)=>p.locator('dialog [name="'+k+'"]').fill(String(v)),select=(k,v)=>p.locator('dialog [name="'+k+'"]').selectOption(String(v));
const sub=async()=>{await p.locator('dialog [type=submit]').click();if(await p.locator('dialog[open]').count())throw Error((await p.innerText('#error'))||await p.locator('dialog :invalid').first().getAttribute('name'))}
const scene=async i=>{await p.locator('header [data-a="scene"]').click();await click('selectScene',String(i));await sub()}
const oa=async(x='通过')=>{await nav(7);await click('oa');await click(x)}
const state=()=>p.evaluate(()=>{checkAll();let {a,w,l,u}=P();return [a,w,l,u].map(x=>x/100)})
const eq=async(...n)=>{assert.deepEqual(await state(),n)}
const snap=async s=>process.env.SAVE_SCREENSHOTS&&p.screenshot({path:s+'.png'})
await p.goto(url+'#legacy');await scene(4);await eq(48000,0,12000,0)
assert.match(await p.innerText('#calcout'),/19,500.00/)
await click('p2place');await sub();await eq(48000,0,12000,0)
await click('p2order');await click('p2ship');await fill('n0',0);await p.locator('dialog [type=submit]').click();assert.match(await p.innerText('#error'),/至少发货/);await fill('n0',20);await sub()
await eq(48243.75,0,11700,300)
await click('p2order');await click('p2ship');await sub();await eq(48487.50,0,11400,600)
console.log('PASS 订单确认、分批两次发货与优惠预留')
await nav(13);await click('p2settle');await snap('settle2');await sub();await oa();await eq(48487.50,0,11010,990)
await click('p2pay');await sub();await eq(48487.50,0,11010,990);await nav(12);await click('p2order');await click('p2return');await fill('qty',20);await sub()
await eq(48243.75,0,11260,740)
await nav(14);await snap('recover2')
await click('p2recover');await sub();await click('p2recover');await sub()
await eq(48243.75,0,11700,300)
await p.reload();await eq(48243.75,0,11700,300)
console.log('PASS 周期复核、审批、支付、退货降档、追回、退库及刷新')
await scene(3);await nav(10)
assert.equal(await p.locator('.templates article').count(),22)
await click('p2config','2');await fill('rate',800);await sub();await oa();await click('p2grant','2');await select('mode','1');await fill('m0',2000);await fill('m1',3000);await fill('m2',4000);await sub()
await eq(21000,9000,0,0);await oa();await eq(21000,0,9000,0);await click('p2batch');await snap('batch2');await click('cancel')
await nav(9);assert.match(await p.innerText('#calcout'),/19,200.00/);await click('p2place');await sub();await click('p2order');await click('p2cancel');await sub();await eq(21000,0,9000,0)
await nav(11);await click('p2batch');await click('p2raise');await sub();await oa();await eq(20000,0,10000,0);await click('p2batch');await click('p2stop');await sub();await oa();await eq(30000,0,0,0)
console.log('PASS 22 个模板、模板发布、逐户预算、订单取消、追加和结清')
await nav(10);await click('p2grant','19');await select('mode','0');await sub();await oa();await click('p2batch');await click('p2case');await sub();await oa();await click('p2reimburse');await fill('amt',700);await sub();await oa();await eq(24000,0,5300,700)
console.log('PASS 共享预算及堆头活动申请、核销和退余')
await scene(4);for(let i of ['0','1','2','3']){await p.selectOption('#sector',i);await nav(9);assert.equal(await p.evaluate(()=>choose2(qform()).pay),[1950000,1170000,950000,6790000][i]);for(let j=0;j<15;j++){await nav(j);assert(await p.locator('main h1').count())}}
await p.selectOption('#role','1');assert.equal(await p.locator('aside [data-id="5"]').count(),0)
await nav(11);assert.match(await p.innerText('main'),/授权客户与策略/);assert.equal(await p.locator('aside [data-id="14"]').count(),0);await p.setViewportSize({width:390,height:844});await p.selectOption('#sector','0');await p.locator('header [data-a=menu]').click();await nav(9);assert.equal(await p.evaluate(()=>document.body.scrollWidth),390)
await click('p2place');await sub();await click('p2order');await click('p2ship');await sub();assert.equal(await p.evaluate(()=>document.body.scrollWidth),390)
assert.equal(errors.length,0);console.log('PASS 四板块、15 入口与手机履约')
} catch(e){console.error(e.stack?.slice(0,550));console.log((await p.innerText('body')).slice(-560));process.env.SAVE_SCREENSHOTS&&await p.screenshot({path:'error2.png'});process.exitCode=1}finally{await w.close()}})()
