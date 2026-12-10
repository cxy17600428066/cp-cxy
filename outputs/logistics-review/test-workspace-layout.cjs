const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

async function main() {
  const browser = await chromium.launch({ channel:'msedge', headless:true });
  try {
    const page = await browser.newPage({ viewport:{width:1440,height:960}, acceptDownloads:true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const file = path.resolve(__dirname, '../../09-设计与原型/计划发货管理-交互原型.html');
    await page.goto(pathToFileURL(file).href);
    const dialog = page.getByRole('dialog');
    const button = name => page.getByRole('button', {name, exact:true});
    await button('＋ 新建发货计划').click();
    assert.equal(await button('下一步').isDisabled(), true);
    await page.getByRole('textbox', {name:'筛选可选订单'}).fill('SO-001');
    await page.getByRole('checkbox', {name:'全选搜索结果'}).check();
    assert.equal(await dialog.getByRole('checkbox', {name:'选择 SO-001', exact:true}).isChecked(), true);
    await button('下一步').click();
    await page.locator('#note').fill('到货前联系');
    await page.locator('#warehouse').selectOption('yes');
    assert.equal(await page.locator('#note').inputValue(), '到货前联系');
    await page.locator('#warehouseName').fill('样例收货仓');
    await button('下一步').click();
    for (const [name, cents] of [['常温',50],['冷藏',30],['冷冻',20]]) {
      await button(name + '报价').click();
      await page.locator('#repair-product').selectOption('custom');
      await button('应用报价').click();
      assert.notEqual((await page.locator('#error').innerText()).trim(), '');
      await page.locator('#customCarrierName').fill(name === '常温' ? '样例常温物流' : '样例冷运物流');
      await page.locator('#manualTotal').fill(String(cents));
      await page.locator('#manualHours').fill('12');
      await page.locator('#manualSource').fill('演示确认报价');
      await page.locator('#repair-service').check();
      await button('应用报价').click();
    }
    await button('确认组合，下一步').click();
    assert.match(await dialog.locator('.clear-total strong').innerText(), /100\.00/);
    assert.match(await dialog.innerText(), /到货前联系/);
    await button('下达结果给仓库').click();
    await button('关闭弹窗').click();
    const row = page.locator('.workspace-plan-table tbody tr').filter({hasText:'样例常温物流'});
    assert.match(await row.innerText(), /样例常温物流 ＋ 样例冷运物流/);
    assert.match(await row.innerText(), /¥100\.00/);
    if (process.env.WORKSPACE_QA_SCREENSHOT) await page.screenshot({path: process.env.WORKSPACE_QA_SCREENSHOT});
    await page.locator('#role').selectOption('warehouse');
    assert.equal(await button('＋ 新建发货计划').count(), 0);
    assert.match(await row.locator('.workspace-shipping').innerText(), /未发货/);
    await page.locator('select[aria-label="筛选发货状态"]').selectOption('shipped');
    assert.equal(await button('导出 Excel').isDisabled(), true);
    await page.locator('select[aria-label="筛选发货状态"]').selectOption('unshipped');
    const [download] = await Promise.all([page.waitForEvent('download'), button('导出 Excel').click()]);
    assert.match(download.suggestedFilename(), /\.xlsx$/);
    await button('查看结果').click();
    assert.equal(await dialog.getByText('商品资料', {exact:false}).count() > 0, true);
    assert.equal(await button('修改方案').count(), 0);
    await button('关闭弹窗').click();
    await page.evaluate(() => applyOmsOrderUpdates([{orderId:'SO-001', shippingStatus:'shipped', updatedAt:now()+1, source:'demo'}]));
    await page.locator('select[aria-label="筛选发货状态"]').selectOption('shipped');
    assert.match(await row.locator('.workspace-shipping').innerText(), /^已发货/);
    await page.locator('#role').selectOption('planner');
    await page.locator('#nav-orders').click();
    await page.getByRole('checkbox', {name:'全选本页待计划订单'}).check();
    await page.getByRole('button', {name:/批量创建计划/}).click();
    await page.getByRole('button', {name:/生成\d+个计划草稿/}).click();
    await page.getByRole('button', {name:'完善物流与费用',exact:true}).first().click();
    assert.match(await dialog.innerText(), /配送要求/);
    assert.equal(await dialog.locator('input[oninput*="freightPackage"]').count(), 0);
    await button('关闭弹窗').click();
    await page.locator('#nav-rules').click();
    await page.getByText('维护计费口径与时效', {exact:true}).click();
    await button('保存已确认口径').click();
    assert.match(await page.locator('#configResult').innerText(), /已保存/);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    console.log('PASS: 可见入口选单、填写需求、补充自定义报价、下达、仓库筛选导出、批量创建草稿、移动端布局');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
