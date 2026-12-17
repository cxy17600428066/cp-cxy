// 逐页检查默认演示，同时确认历史进度与可交互单据。
const {chromium}=require(process.env.PLAYWRIGHT_HOME||'playwright')
const path=require('node:path'),assert=require('node:assert/strict')
const href=require('node:url').pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../../../09-设计与原型/脱骨侠经销商资金池/二期/04-脱骨侠二期营销工作台.html'))).href
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 const p=await browser.newPage({viewport:{width:1360,height:920}}),errors=[]
 p.setDefaultTimeout(5000)
 p.on('pageerror',e=>errors.push(e.stack))
 p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 const click=async a=>p.locator('main [data-a="'+a+'"]').first().click()
 const nav=async i=>p.locator('aside [data-id="'+i+'"]').click()
 const sub=()=>p.locator('dialog [type=submit]').click()
 const snap=async i=>{if(process.env.SAVE_SCREENSHOTS)await p.screenshot({path:'sample'+i+'.png'})}
 const scene=async index=>{await p.locator('header [data-a="scene"]').click();await p.locator('dialog [data-a="selectScene"][data-id="'+index+'"]').click();await sub()}
 try{
  await p.goto(href+'#legacy')
  assert.deepEqual(errors,[])
  assert.equal(await p.evaluate(()=>S.k),5)
  for(let k=0;k<4;k++){
   await p.selectOption('#sector',String(k))
   const stats=await p.evaluate(()=>{
    checkAll()
    const a=aut(),v=sec(),fund=P()
    return {board:names[b],counts:[a.sales.length,a.grants.length,v.req.filter(pending).length,v.acts.length,a.cases.length,v.projects.length,a.payments.length],pool:[fund.a,fund.w,fund.l,fund.u],debt:sum(a.debts,t=>t.m-t.got),paid:sum(a.payments.filter(t=>!t.recv),t=>t.m),used:sum(a.grants,g=>g.used)+sum(v.acts,z=>z.paid),reserve:sum(a.grants,g=>g.total-g.used)+sum(v.plans,g=>g.cap-g.used)+sum(v.acts.filter(z=>!z.plan&&!z.closed),z=>z.m-z.paid),statuses:[...new Set(a.sales.map(shipStatus))],lines:v.orders.length}
   })
   console.log(JSON.stringify(stats))
   assert.equal(stats.debt,[17000,12500,25000,30000][k])
   assert.equal(stats.paid,[70000,98000,78000,135000][k])
   assert.equal(stats.pool[3],stats.used)
   assert.equal(stats.pool[2],stats.reserve)
   assert.equal(stats.statuses.length,5)
   assert(stats.counts.every(n=>n>0))
   for(let i=0;i<15;i++){
    await nav(i)
    const txt=await p.innerText('main')
    assert(!/暂无|尚未开通|没有匹配|没有符合|暂时没有|无获批|尚无|NaN|undefined|null/.test(txt),k+' '+i+' '+txt.slice(-200))
    assert(await p.locator('main tbody tr,main article').count()>0,k+' '+i)
    assert.equal(await p.evaluate(()=>document.body.scrollWidth),1360)
    if(i===9)assert.equal(await p.evaluate(()=>choose2(qform()).pay),[1950000,1170000,950000,6790000][k])
    if(k===0)await snap(i)
   }
  }
  console.log('PASS 四板块 60 个页面、收付记录、账实核对')
  await p.selectOption('#sector','0')
  await nav(1);await click('p2order');assert.match(await p.innerText('dialog'),/订单应付/);await p.keyboard.press('Escape')
  await nav(4);for(const a of await p.locator('main [data-a="act"]').all()){await a.click();assert.doesNotMatch(await p.innerText('dialog'),/尚无执行记录|NaN/);await p.keyboard.press('Escape')}
  await nav(12);await click('p2order');await p.locator('dialog [data-a="p2ship"]').click();await sub();assert.equal(await p.evaluate(()=>shipStatus(aut().sales[0])),'已发货')
  await nav(14)
  for(let i=0;i<2;i++){await click('p2recover');await sub()}
  await click('p2pay');await sub()
  await p.reload()
  assert.equal(await p.evaluate(()=>{checkAll();return sum(aut().debts,t=>t.m-t.got)}),0)
  await nav(7);await click('oa');await p.locator('dialog [data-a="通过"]').click();assert.equal(await p.evaluate(()=>aut().due.length),4)
  await nav(0);await p.selectOption('#role','1')
  assert.doesNotMatch(await p.innerText('main'),/普通可用余额/)
  assert.equal(await p.locator('aside [data-id="14"]').count(),0)
  await scene(3);assert.equal(await p.evaluate(()=>aut().sales.length),0)
  await p.evaluate(()=>localStorage.setItem(oldKey,JSON.stringify(S)))
  await scene(5);assert.equal(await p.evaluate(()=>aut().sales.length),7)
  await p.locator('header [data-a="scene"]').click();await p.locator('dialog [data-a="loadPrior"]').click();await sub()
  assert.equal(await p.evaluate(()=>S.k),3)
  await scene(5)
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(oldKey)).k),3)
  await p.setViewportSize({width:390,height:844})
  for(let i=0;i<15;i++){
   await p.locator('header [data-a=menu]').click();await nav(i)
   assert.equal(await p.evaluate(()=>document.body.scrollWidth),390,'mobile '+i)
   if(i===14||i===10)await snap('m'+i)
  }
  assert.deepEqual(errors,[])
  console.log('PASS 原单详情、填报记录、发货、追回、支付、审批、刷新、历史进度、城市视角、390px 全页面')
 }catch(e){console.error(e.message,e.stack?.slice(0,520),errors);process.exitCode=1}finally{await browser.close()}
})()

