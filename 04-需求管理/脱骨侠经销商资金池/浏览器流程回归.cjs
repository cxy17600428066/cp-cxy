const assert=require('node:assert/strict');
// 安装 Playwright 及 Chromium 的测试环境可直接执行本文件。
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_HOME || 'playwright');
const prototype=path.resolve(__dirname,'../../09-设计与原型/脱骨侠经销商资金池/资金池工作台.html');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE || undefined,headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:950}}); page.setDefaultTimeout(3000);
 const errors=[],remote=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
 const ui=name=>page.locator('dialog [name="'+name+'"]'),act=async n=>page.locator('[data-do="'+n+'"]:visible').first().click(),nav=async n=>page.locator('[data-go="'+n+'"]').click(), state=()=>page.evaluate(()=>TGX.getState());
 const submit=async()=>{await page.locator('dialog button[type=submit]').click();await page.waitForFunction(()=>!document.querySelector('dialog').open||Boolean(document.querySelector('#error')?.textContent));const err=await page.locator('dialog[open] #error').allTextContents();if(err.join(''))throw Error(err.join(''));};
 const detail=async(type,id)=>page.locator('[data-do="detail'+type+'"][data-id="'+id+'"]').click();
 const action=async op=>page.locator('dialog [data-do="action"][data-id^="'+op+'|"]').click();
 await page.goto(pathToFileURL(prototype).href);
 await page.locator('[data-go="orders"]').waitFor();
 const first=await state();
 const p0=first.pools.find(x=>x.id==='PR3').available;
 for(const [v,h] of [['pools','资金池与流水'],['orders','订单与退货'],['policies','经销商政策'],['expenses','活动与费用'],['transfers','资金调拨'],['home','资金总览']]){
   await nav(v);assert.equal(await page.locator('h1').innerText(),h);
 }
 console.log('PASS 六入口导航');
 await act('newPolicy');await ui('customerId').selectOption('C03');
 await ui('copyPolicy').selectOption(first.policies[0].id);await ui('name').fill('UI跨板块组合');
 assert.equal(await page.locator('dialog [name=chosen]:checked').count(),3);
 assert.match(await page.locator('#comboPreview').innerText(),/9,500.00/);
 await submit();let s=await state();const pol=s.policies.find(p=>p.name==='UI跨板块组合');
 assert.equal(pol.status,'pending');await detail('Policy',pol.id);await action('approvePolicy');await submit();
 s=await state();assert.equal(s.pools.find(x=>x.id==='PR3').available,p0-240000);
 console.log('PASS 组合套用、试算、提交及审批锁额');
 await nav('expenses');await act('newExpense');await ui('customerId').selectOption('C03');await ui('type').selectOption('陈列费用');
 await ui('fact').fill('UI门店陈列');await ui('shop').fill('南京门店A');await ui('gross').fill('800');await ui('amount').fill('400');
 assert.match(await ui('source').inputValue(),/POL/); await submit();s=await state();const exp=s.expenses.find(e=>e.fact==='UI门店陈列');
 assert.equal(s.pools.find(x=>x.id==='PR3').available,p0-240000);
 await detail('Expense',exp.id);await action('approveExpense');await submit();
 await detail('Expense',exp.id);await action('attachProof');await ui('proof').fill('UI凭证');await ui('proofTotal').fill('700');await ui('proofGross').fill('700');await submit();
 await detail('Expense',exp.id);await action('settleExpense');await ui('amount').fill('400');await page.locator('dialog button[type=submit]').click();await page.waitForFunction(()=>!!document.querySelector('#error')?.textContent);
 assert.equal(await ui('amount').inputValue(),'400');await ui('amount').fill('350');await submit();s=await state();
 assert.equal(s.expenses.find(x=>x.id===exp.id).used,35000);assert.equal(s.expenses.find(x=>x.id===exp.id).released,5000);
 console.log('PASS 陈列预留、补证、错误保留输入及末次核销');
 await nav('orders');await act('newOrder');await ui('customerId').selectOption('C03');await ui('reference').fill('UI-ORD');await ui('gross').fill('10000');await ui('policyId').selectOption(pol.id);await ui('discountItemId').selectOption(pol.items[0].id);await ui('rebateItemId').selectOption(pol.items[1].id);await submit();
 s=await state();const order=s.orders.find(o=>o.reference==='UI-ORD');assert.equal(order.net,950000);assert.equal(order.allocation.length,4);
 await detail('Order',order.id);await action('returnOrder');await ui('reference').fill('UI-RET');await ui('amount').fill('2000');await submit();s=await state();assert.equal(s.orders.find(o=>o.id===order.id).returned,200000);
 console.log('PASS 订单折让、发货分配和部分退货');
 await nav('transfers');await act('newTransfer');await ui('amount').fill('3000');await ui('toId').selectOption('PR4');await ui('mode').selectOption('special');await ui('purpose').fill('UI专项');await submit();s=await state();const tr=s.transfers.find(t=>t.purpose==='UI专项');
 await detail('Transfer',tr.id);await action('approveTransfer');await submit();await detail('Transfer',tr.id);await action('recoverTransfer');await submit();
 assert.equal((await state()).transfers.find(t=>t.id===tr.id).recovered,300000);console.log('PASS 专项拨入及退余');
 await page.reload();assert.equal((await state()).expenses.find(x=>x.id===exp.id).used,35000);
 console.log('PASS 刷新保留本地数据');
 await page.setViewportSize({width:390,height:844});await page.getByRole('button', {name:'切换导航'}).click();await nav('home');
 
 assert(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+2),'移动页面溢出');
 assert.equal(errors.length,0,errors.join('\n'));assert.equal(remote.length,0,remote.join('\n'));
 console.log('PASS 移动导航、无页面横溢、离线无外部请求');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

