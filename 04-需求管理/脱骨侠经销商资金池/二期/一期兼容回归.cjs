const {chromium}=require(process.env.PLAYWRIGHT_HOME||'playwright'),assert=require('node:assert/strict'),url=require('url').pathToFileURL(require('path').resolve(process.argv[2]||require('node:path').join(__dirname,'../../../09-设计与原型/脱骨侠经销商资金池/二期/04-脱骨侠二期营销工作台.html'))).href;
(async()=>{const w=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),p=await w.newPage({viewport:{width:1380,height:940}});p.setDefaultTimeout(4500)
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
try{
const click=async(a,i='')=>p.locator((await p.locator('dialog[open]').count()?'dialog ':'main ' )+'[data-a="'+a+'"]'+(i?'[data-id="'+i+'"]':'')).first().click();
const nav=i=>p.locator('aside [data-id="'+i+'"]').click(), fill=(k,v)=>p.locator('dialog [name="'+k+'"]').fill(String(v)),select=(k,v)=>p.locator('dialog [name="'+k+'"]').selectOption(String(v));
const sub=async()=>{await p.locator('dialog [type=submit]').click();if(await p.locator('dialog[open] #error:not([hidden])').count())throw Error(await p.innerText('#error'))}
const scene=async i=>{await p.locator('header [data-a="scene"]').click();await click('selectScene',String(i));await sub()}
const oa=async(x='通过')=>{await click('oa');await click(x)}
const state=()=>p.evaluate(()=>{checkAll();let {a,w,l,u}=P();return [a,w,l,u].map(x=>x/100)})
const eq=async(...n)=>{assert.deepEqual(await state(),n)}
const execute=async m=>{await click('act');await click('execute');await fill('total',m);await sub();await oa()}
const claim=async()=>{await click('act');await click('claim');await sub();await oa()}
const close=async()=>{await click('act');await click('closeAct');await sub()}
await p.goto(url+'#legacy');await scene(0);await eq(20000,0,10000,0);await oa();await execute(4000);await execute(3000);await claim();await eq(20000,0,5800,4200);await close();await nav(3);assert.equal(await p.evaluate(()=>available(sec().plans[0])),580000)
await click('plan');await click('terminate');await sub();await oa();await eq(25800,0,0,4200);
console.log('PASS 策略只锁一次、执行两单合并核销、活动结案、策略结清')
await scene(1);await click('transfer');await sub();await oa();await click('fromProject');await sub();await oa();await eq(0,0,20000,0);await execute(15000);await claim();await close();await eq(0,0,0,15000);assert.equal(await p.evaluate(()=>S.pools[2].a),7700000);console.log('PASS 补差专项退回5000')
await scene(1);await click('transfer');await select('first',1);await sub();await oa();await click('fromProject');await sub();await oa();await execute(15000);await claim();await close();await eq(5000,0,0,15000);console.log('PASS 专项优先')
await scene(2);await eq(2000,8000,0,0);await nav(1);await click('refund');await sub();await eq(-3000,8000,0,0);await nav(7);await oa();await eq(-3000,8000,0,0);assert.equal(await p.evaluate(()=>sec().req[0].st),'已审批，待资金补足');await nav(0);await click('transfer');await sub();await oa();await eq(0,0,8000,0);console.log('PASS 退货缺口保留预占，补足自动恢复')
await scene(3);await nav(1);await click('ship');await sub();await click('ship');await select('sku',1);await fill('net',40000);await sub();await eq(32300,0,0,0)
await p.selectOption('#role','2');await nav(8);await click('rule');await fill('r1',3);await sub();await oa();await nav(1);await click('refund','SO-1001');await fill('amt',10000);await sub();await eq(32050,0,0,0);await p.reload();await eq(32050,0,0,0);console.log('PASS 两行贡献4600、原费率冲回500、刷新保存')
await scene(3);await click('grant');await fill('m',40000);await p.locator('dialog [type=submit]').click();assert.match(await p.innerText('#error'),/不足/);assert.equal(await p.inputValue('[name=m]'),'40000');await fill('m',10000);await sub();await eq(20000,10000,0,0);await oa('退回');await eq(20000,10000,0,0);await oa('补交');await oa('驳回');await eq(30000,0,0,0);console.log('PASS 申请超额拦截保留输入，退回保留预占，驳回释放')
await scene(3);await click('newAct');await sub();await oa();await execute(4000);await claim();await execute(3000);await claim();await close();await eq(25800,0,0,4200);console.log('PASS 独立活动两次分批核销')
await scene(3);await nav(3);await click('combo');await sub();await eq(22000,8000,0,0);await oa();await eq(22000,0,8000,0);assert.equal(await p.evaluate(()=>sec().plans.length),2)
await click('plan');await click('terminate');await sub();await oa();await eq(27000,0,3000,0)
await click('grant');await sub();await oa('退回');await click('oa');await click('amend');await fill('amt',9000);await sub();await eq(18000,9000,3000,0);await oa();await eq(18000,0,12000,0)
console.log('PASS 组合一次锁款、单项终止、退回改额按差额重提')
await scene(3);await click('newAct');await select('type',4);await fill('qty',10);await fill('name','试样领用');assert.equal(await p.inputValue('[name=total]'),'500.00');await sub();await oa();await click('act');await click('execute');await fill('actualQty',8);await sub();await oa();await claim();await close();await eq(29600,0,0,400)
console.log('PASS 赠品按10件预计500元、实领8件核销400元')
await scene(3);await click('grant');await fill('m',4800);await sub();await oa();await nav(4);await click('newAct');await sub();await oa();await execute(8000);await claim();await close();await nav(1);await click('ship');await sub();assert.equal(await p.evaluate(()=>available(sec().plans[0])),0);await nav(4);await click('newAct');await select('from','pool');await select('type',0);await fill('name','陈列再报');await p.locator('dialog [type=submit]').click();assert.match(await p.innerText('#error'),/关联策略/);await click('cancel');console.log('PASS 耗尽停用，新发货不补，不能改走独立通道')
await scene(0);for(let i of ['0','1','2','3']){await p.selectOption('#sector',i);for(let j=0;j<9;j++){await nav(j);assert(await p.locator('main h1').count());if(i==='0'&&[2,3,8].includes(j))process.env.SAVE_SCREENSHOTS&&await p.screenshot({path:'ui'+j+'.png'})}}
await p.selectOption('#role','1');assert(!await p.locator('aside [data-id="5"]').count());assert(!(await p.innerText('main')).includes('普通可用余额'))
console.log('PASS 4板块9入口及城市经理隐藏')
await p.setViewportSize({width:390,height:844});await p.selectOption('#role','0');await p.selectOption('#sector','0');await click('grant');process.env.SAVE_SCREENSHOTS&&await p.screenshot({path:'phoneForm.png'});await click('cancel');assert.equal(await p.evaluate(()=>document.body.scrollWidth),390)
assert.equal(errors.length,0);console.log('PASS 手机布局及无运行报错')
} catch(e){console.error(e.message,e.stack?.slice(0,540));console.log((await p.innerText('body')).slice(-600));process.env.SAVE_SCREENSHOTS&&await p.screenshot({path:'error.png'});process.exitCode=1}finally{await w.close()}})()
