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
    const carrierQuotes = dialog.getByRole('region', {name:'常温物流报价'});
    assert.equal(await dialog.getByRole('table').count(), 1);
    await dialog.getByRole('button', {name:'冷藏',exact:true}).click();
    assert.equal(await dialog.getByRole('table').count(), 1);
    assert.equal(await dialog.getByRole('region', {name:'冷藏物流报价'}).isVisible(), true);
    await dialog.getByRole('button', {name:'常温',exact:true}).click();
    const land = carrierQuotes.getByRole('row').filter({hasText:'跨越 · 陆运件'});
    assert.match(await land.innerText(), /无法配送/);
    assert.equal(await land.getByRole('button').count(), 0);
    for (const [label, amount] of [['跨越 · 省内次日','¥117.00'],['顺丰 · 常温重货','¥102.75']]) {
      const quote = carrierQuotes.getByRole('row').filter({hasText:label});
      assert.ok((await quote.innerText()).includes(amount));
      assert.match(await quote.innerText(), /模拟时长/);
    }
    const outsideDistrict = await page.evaluate(() => {
      const group = wizard.freightGroups.find(g => g.temp === 'chilled');
      return orderBaseQuoteProducts({...wizard,...group,temp:'cold',district:'未覆盖区县'})
        .filter(q => ['sfPort','zto'].includes(q.id))
        .every(q => !q.support && !q.ready && q.total === null);
    });
    assert.equal(outsideDistrict, true);
    assert.equal(await page.locator('#manualTotal').count(), 0);
    const alternative = carrierQuotes.getByRole('button', {name:/选择常温/}).first();
    const selectedCarrier = (await alternative.getAttribute('aria-label')).slice(4);
    await alternative.click();
    assert.match(await carrierQuotes.locator('.workspace-selected-quote').innerText(), new RegExp(selectedCarrier));

    const ambientQuoteGroup = dialog.locator('.workspace-quote-group').filter({has:page.getByRole('region', {name:'常温物流报价'})});
    await ambientQuoteGroup.getByText('添加自定义物流', {exact:true}).click();
    await ambientQuoteGroup.getByRole('textbox', {name:'常温自定义物流公司'}).fill('样例常温物流');
    await ambientQuoteGroup.getByRole('button', {name:'估算并选择'}).click();
    assert.match(await carrierQuotes.locator('.workspace-selected-quote').innerText(), /样例常温物流.*¥120\.00/);
    await button('保存草稿').click();
    await page.reload();
    const draft = page.locator('.workspace-plan-table tr').filter({hasText:'样例常温物流'});
    assert.match(await draft.innerText(), /草稿报价/);
    await draft.getByRole('button', {name:'继续完善'}).click();
    await button('下一步').click();
    assert.match(await carrierQuotes.locator('.workspace-selected-quote').innerText(), /样例常温物流/);
    await dialog.getByRole('checkbox', {name:'确认SO-001冷运温层'}).check();
    const amount = await dialog.locator('.workspace-current-logistics .clear-total strong').innerText();
    if (process.env.WORKSPACE_QA_SCREENSHOT) await page.screenshot({path: process.env.WORKSPACE_QA_SCREENSHOT});
    await button('确认组合，下一步').click();
    assert.equal(await dialog.locator('.clear-total strong').innerText(), amount);
    assert.match(await dialog.innerText(), /到货前联系/);
    await button('下达结果给仓库').click();
    await button('关闭弹窗').click();
    const row = page.locator('.workspace-plan-table tbody tr').filter({hasText:'样例常温物流'});
    assert.match(await row.innerText(), /样例常温物流 ＋ /);
    assert.ok((await row.innerText()).includes(amount));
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
    await dialog.getByText('报价依据', {exact:true}).click();
    assert.match(await dialog.locator('.workspace-quote-records').first().innerText(), /原型模拟报价/);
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
    const result = page.locator('#rate-result');
    assert.match(await result.innerText(), /¥42\.75/);
    await button('跨越 · 陆运件 常温').click();
    assert.match(await result.innerText(), /无法配送/);
    await button('顺丰 · 常温重货 常温').click();
    await button('维护产品参数').click();
    await dialog.locator('[name="hours"]').fill('32');
    await button('保存产品参数').click();
    assert.match(await result.innerText(), /32 小时/);
    const searchRates = page.getByRole('textbox', {name:'搜索报价城市或区县'});
    await searchRates.fill('上海');
    const shanghai = page.getByRole('region', {name:'城市运输费表'}).getByRole('row').filter({hasText:'上海市'});
    await shanghai.getByRole('button',{name:'编辑',exact:true}).click();
    await shanghai.getByRole('spinbutton',{name:'首重价格（元）'}).fill('66');
    await shanghai.getByRole('spinbutton',{name:'线路运输时长（小时）'}).fill('28');
    await shanghai.getByRole('button',{name:'取消',exact:true}).click();
    assert.match(await result.innerText(), /¥42\.75/);
    await shanghai.getByRole('button',{name:'编辑',exact:true}).click();
    await shanghai.getByRole('spinbutton',{name:'首重价格（元）'}).fill('66');
    await shanghai.getByRole('spinbutton',{name:'线路运输时长（小时）'}).fill('28');
    await shanghai.getByRole('button',{name:'保存',exact:true}).click();
    assert.equal(await shanghai.getByRole('cell',{name:'66',exact:true}).count(), 1);
    assert.match(await result.innerText(), /¥66\.00/);
    assert.match(await result.innerText(), /28 小时/);
    const dates = await page.evaluate(() => {
      const overdue = now() - 55 * 24 * H;
      const draft = state.plans.find(p => p.status === 'draft');
      const shipped = state.plans.find(p => p.publishedAt);
      draft.due = overdue;
      shipped.due = overdue;
      save();
      return {draft:draft.id,shipped:shipped.id,overdue};
    });
    await page.reload();
    const migrated = await page.evaluate(ids => ({
      draft:state.plans.find(p => p.id === ids.draft).due,
      shipped:state.plans.find(p => p.id === ids.shipped).due,
      quote:state.config.rateProducts.sfNormal.routes[rateRouteKey('上海市')].fields[2]
    }),dates);
    assert.ok(migrated.draft > Date.now());
    assert.equal(migrated.shipped,dates.overdue);
    assert.equal(migrated.quote,66);
    await page.locator('#nav-rules').click();
    const changed = await page.evaluate(() => orderBaseQuoteProducts({
      city:'上海市', district:'闵行区', temp:'normal', warehouse:false, totalGross:50, totalVolumeCm3:160000
    }).find(q => q.id === 'sfNormal'));
    assert.equal(changed.total, 66);
    assert.equal(changed.transit, 28);
    assert.equal(await page.evaluate(() => state.plans.find(p => p.publishedAt).estimate.quote.total), Number(amount.replace(/[^0-9.]/g,'')));
    await button('顺丰冷运 · 大件到港 冷藏 / 冷冻').click();
    await button('区县配送费').click();
    await searchRates.fill('闵行');
    const minhang = page.getByRole('region',{name:'区县配送费表'}).getByRole('row').filter({hasText:'闵行区'});
    await minhang.getByRole('button',{name:'编辑',exact:true}).click();
    await minhang.getByRole('spinbutton',{name:'2 吨内配送封顶（元）'}).fill('1');
    await minhang.getByRole('button',{name:'保存',exact:true}).click();
    assert.match(await page.locator('#rate-edit-error').innerText(), /封顶/);
    await minhang.getByRole('spinbutton',{name:'配送最低收费（元）'}).fill('231');
    await minhang.getByRole('spinbutton',{name:'2 吨内配送封顶（元）'}).fill('550');
    await minhang.getByRole('spinbutton',{name:'6 吨内配送封顶（元）'}).fill('850');
    await minhang.getByRole('button',{name:'保存',exact:true}).click();
    assert.match(await result.innerText(), /配送费\s+¥231\.00/);
    await page.locator('#rate-district').selectOption('宝山区');
    assert.match(await result.innerText(), /配送费\s+¥200\.00/);
    await button('发货时效设置').click();
    await dialog.locator('[name="buffer"]').fill('6');
    await button('保存时效设置').click();
    assert.equal(await page.evaluate(() => state.config.buffer), 6);
    await page.reload();
    await page.locator('#nav-rules').click();
    assert.match(await result.innerText(), /¥66\.00/);
    assert.match(await result.innerText(), /28 小时/);
    if (process.env.WORKSPACE_QA_SCREENSHOT) await page.screenshot({path:process.env.WORKSPACE_QA_SCREENSHOT.replace(/\.png$/, '-rules.png')});
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    console.log('PASS: 发货流程、仓库筛选导出、运费产品与线路维护、试算与计划共用规则、历史金额、区县校验、配置持久化、移动端布局');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
