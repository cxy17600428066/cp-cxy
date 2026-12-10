// The workbench shares the existing order, rating, and OMS state.
const workspacePlanStates = {draft:'草稿', published:'已下达', cancelled:'已取消'};
const workspaceShippingStates = {unshipped:'未发货', partial:'部分发货', shipped:'已发货', unknown:'状态待更新'};

const demoRateDefaults = {
  kyMode:'first50', sfMode:'first50', rounding:'ceil', coldFormula:'progressive',
  discountFloor:'before', entryBasis:'actual', ztoEntry:'proportional', sfCap:'ranges', ztoCap:'uncapped'
};
const demoTransitHours = {kyLand:48, kyNext:24, sfNormal:36, sfCold:36, sfPort:48, zto:54};

function prototypeRateConfig(config) {
  const values = {...config, transit:{...demoTransitHours}};
  for (const [product, hours] of Object.entries(config.transit || {})) {
    if (Number(hours) > 0) values.transit[product] = Number(hours);
  }
  for (const [key, value] of Object.entries(demoRateDefaults)) {
    if (!config[key] || config[key] === 'pending') values[key] = value;
  }
  return values;
}

function demoKeysForQuote(w, product) {
  const config = rateProductConfig(w, product);
  const keys = product.temp === 'normal' ? ['rounding', product.company === 'ky' ? 'kyMode' : 'sfMode'] :
    product.company === 'sf' ? ['rounding', 'coldFormula', 'discountFloor', ...(product.id === 'sfPort' ? ['sfCap'] : [])] : ['ztoCap'];
  if (w.warehouse && product.temp === 'cold') {
    keys.push('entryBasis');
    if (product.id === 'zto') keys.push('ztoEntry');
  }
  const transit = Number(w.product === product.id && Number(w.manualHours) > 0 ? w.manualHours : config.transit?.[product.id]);
  const usesDemoPrice = keys.some(k => !config[k] || config[k] === 'pending');
  return {demoPrice:usesDemoPrice, demoTransit:!(transit > 0)};
}

function workspaceSelect(label, current, choices, action) {
  return `<select aria-label="${label}" onchange="${action}">${choices.map(([value, name]) =>
    `<option value="${value}" ${current === value ? 'selected' : ''}>${name}</option>`).join('')}</select>`;
}

function workspaceHeading(title, description, action = '') {
  return `<div class="workspace-heading"><div><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
}

function workspaceVisiblePlans() {
  return state.plans.filter(p => planner() || p.publishedAt);
}

function workspaceFilteredPlans() {
  const query = searchText.trim().toLowerCase();
  return workspaceVisiblePlans().filter(p => {
    const words = [p.id, p.customer, ...p.orderIds.flatMap(id => [id, state.orders.find(o => o.id === id)?.source])];
    if (query && !words.join(' ').toLowerCase().includes(query)) return false;
    if (filter === 'urgent' && (p.status !== 'published' || warning(p).c !== 'bad')) return false;
    if (filter === 'done' && (p.status !== 'published' || !activeQuote(p))) return false;
    if (filter === 'pending' && (p.status !== 'published' || activeQuote(p))) return false;
    if (workspacePlanStates[filter] && p.status !== filter) return false;
    return shippingFilter === 'all' || (p.status !== 'draft' && omsMatchFilter(p));
  }).sort((a, b) => (b.created || 0) - (a.created || 0));
}

displayedPlans = function() {
  return page === 'plans' ? workspaceFilteredPlans() : [];
};

function workspaceSavedQuote(p) {
  const active = activeQuote(p);
  if (active) return active;
  if (p.status === 'draft' && p.estimate?.planVersion === p.version) return p.estimate.quote;
  return null;
}

function workspaceFreight(p) {
  const quote = workspaceSavedQuote(p);
  const parts = p.orderIds.flatMap(id => clearFreightParts(p, id));
  const total = Number.isFinite(quote?.total) ? quote.total : p.status === 'draft' ? clearPartsTotal(parts) : null;
  if (!Number.isFinite(total)) {
    const saved = parts.filter(x => Number.isFinite(x.quote.total));
    if (!saved.length) return '<span class="muted">方案待完善</span>';
    return `<b>整单运费待确认</b><small>${saved.map(({group, quote}) =>
      `${esc(TEMP_NAMES[group.temp])} ${esc(clearCarrierName(quote))} ${money(quote.total)}`).join(' · ')}</small>`;
  }
  const names = parts.length ? clearComboName(parts) : clearCarrierName(quote);
  let breakdown = quote?.name;
  if (parts.length) {
    breakdown = ['normal','cold'].map(key => {
      const group = parts.filter(x => (x.group.temp === 'normal' ? 'normal' : 'cold') === key);
      return group.length ? `${key === 'normal' ? '常温' : '冷运'} ${clearComboName(group)} ${money(clearPartsTotal(group))}` : '';
    }).filter(Boolean).join(' · ');
  }
  return `<div class="workspace-price-line"><b>${esc(names)}</b><strong>${money(total)}</strong></div>
    <small>${p.status === 'draft' ? '草稿报价 · ' : ''}${esc(breakdown)}</small>`;
}

function workspacePlanRow(p) {
  const id = esc(p.id);
  const editable = planner() && p.status !== 'cancelled' && !hasShipped(p);
  const status = omsShipping(p);
  const stage = badge(workspacePlanStates[p.status], p.status === 'published' ? 'good' : '');
  const shipping = p.status === 'draft' ? '<span class="muted">—</span>' :
    badge(status.label, status.full ? 'good' : ['partial','unknown'].includes(status.status) ? 'warn' : '');
  const due = warning(p);
  const action = p.status === 'draft' && editable ?
    `<button onclick="editPlan('${id}')">继续完善</button>` :
    `<button onclick="detail('${id}')">${warehouse() ? '查看结果' : '查看详情'}</button>`;
  return `<tr>
    <td><button class="link workspace-id" onclick="detail('${id}')">${id}</button><small>${stage}</small>
      ${planner() && p.status === 'published' ? `<small>仓库${esc(readLabel(p))}</small>` : ''}</td>
    <td><b>${esc(p.customer)}</b><small>${p.orderIds.length} 单 · ${esc(p.city + p.district)}</small></td>
    <td class="workspace-date"><b>${fmt(p.due)}</b>
      ${!status.full && p.status !== 'cancelled' ? `<small class="${due.c === 'bad' ? 'err' : ''}">${esc(countdown(p.due))}</small>` : ''}
      ${p.status === 'published' && p.due >= now() && (due.c === 'bad' || due.t === '临近发货截止') ? `<small class="err">${esc(due.t)}</small>` : ''}</td>
    <td class="workspace-freight-cell">${workspaceFreight(p)}</td>
    <td class="workspace-shipping">${shipping}${p.status !== 'draft' && status.updatedAt ? `<small>更新 ${fmt(status.updatedAt)}</small>` : ''}</td>
    <td class="workspace-row-action">${action}</td>
  </tr>`;
}

plansView = function() {
  const rows = workspaceFilteredPlans();
  const filters = filter !== 'all' || shippingFilter !== 'all' || !!searchText.trim();
  const stages = [['all','全部计划'], ...Object.entries(workspacePlanStates).filter(([key]) => planner() || key !== 'draft'), ['urgent','时效已超时']];
  return workspaceHeading(
    planner() ? '发货计划' : '发货计划 · 仓库',
    planner() ? '建立计划、比较运费，确认后下达给仓库。' : '查看已下达的物流方案、预估运费和发货进度。',
    planner() ? '<button class="primary" onclick="startPlan()">＋ 新建发货计划</button>' : ''
  ) + `<section class="panel workspace-panel" aria-label="发货计划列表">
    <div class="workspace-toolbar">
      <div class="row filters">
        <input aria-label="搜索计划" placeholder="搜索计划号、订单号或客户" value="${esc(searchText)}" oninput="setSearch(this.value)">
        ${workspaceSelect('筛选计划', filter, stages, 'setFilter(this.value)')}
        ${workspaceSelect('筛选发货状态', shippingFilter, [['all','全部发货状态'], ...Object.entries(workspaceShippingStates)], 'setShippingFilter(this.value)')}
        ${filters ? '<button class="link" onclick="clearShipmentFilters()">清除筛选</button>' : ''}
      </div>
      <button onclick="exportPlans()" ${rows.length ? '' : 'disabled'}>导出 Excel</button>
    </div>
    <div class="tablewrap" role="region" aria-label="计划列表" tabindex="0"><table class="workspace-table workspace-plan-table">
      <thead><tr><th>计划 / 状态</th><th>客户 / 订单</th><th>要求到货</th><th>物流组合 / 整单运费</th><th>发货状态</th><th>操作</th></tr></thead>
      <tbody>${rows.length ? rows.map(workspacePlanRow).join('') :
        `<tr><td colspan="6" class="empty"><b>${filters ? '没有符合条件的计划' : '暂无发货计划'}</b><small>${filters ? '可以缩小搜索范围或清除筛选。' : planner() ? '选择待计划订单，创建第一条发货计划。' : '计划部下达后，方案会显示在这里。'}</small></td></tr>`}</tbody>
    </table></div>
    <div class="workspace-table-footer"><span>共 ${rows.length} 个计划</span><span>发货状态来自 OMS 订单 · 原型演示数据</span></div>
  </section>`;
};

function workspaceOrderTemps(order) {
  return [...new Set(order.items.map((_, index) => itemTemp(order, index)))];
}

function workspaceOrderRow(o, selection) {
  const id = esc(o.id);
  const status = {ready:'待计划', occupied:'已占用', processed:'已拆合', shipped:'已发货'}[o.status];
  const terms = workspaceOrderTemps(o).map(t => TEMP_NAMES[t] || '温层待确认').join(' / ');
  const items = o.items.reduce((n, i) => n + i.qty, 0);
  return `<tr data-order-search="${esc([o.id, o.source, o.customer, o.address].join(' ').toLowerCase())}">
    <td><input type="checkbox" aria-label="选择 ${id}" ${selection.checked ? 'checked' : ''} ${selection.disabled ? 'disabled' : ''} onchange="${selection.onchange}"></td>
    <td><b class="workspace-id">${id}</b>${o.source !== o.id ? `<small>来源 ${esc(o.source)}</small>` : ''}</td>
    <td><b>${esc(o.customer)}</b><small>${esc(o.city + o.district + o.address)}</small></td>
    <td>${esc(terms)}<small>${o.items.length} 种 · ${items} 件</small></td>
    <td class="workspace-date">${fmt(o.due)}<small>下单 ${fmt(o.created)}</small></td>
    ${status && selection.showStatus ? `<td>${badge(status, o.status === 'ready' ? 'good' : '')}</td>` : ''}
  </tr>`;
}

filteredBatchOrders = function() {
  const from = orderDateFrom ? new Date(orderDateFrom + 'T00:00:00').getTime() : -Infinity;
  const to = orderDateTo ? new Date(orderDateTo + 'T00:00:00').getTime() + 24 * H : Infinity;
  const query = searchText.trim().toLowerCase();
  return state.orders.filter(o =>
    [o.id,o.source,o.customer,o.city,o.district,o.address].join(' ').toLowerCase().includes(query) &&
    (orderStatusFilter === 'all' || o.status === orderStatusFilter) &&
    (orderTempFilter === 'all' || workspaceOrderTemps(o).includes(orderTempFilter)) &&
    o.created >= from && o.created < to && (!onlySelectedOrders || selected.has(o.id))
  ).sort((a,b) => a.due - b.due || a.id.localeCompare(b.id));
};

ordersView = function() {
  const all = filteredBatchOrders();
  const rows = batchOrderPageRows();
  const eligible = eligibleSelection();
  const ready = all.filter(o => o.status === 'ready');
  const canMerge = eligible.length > 1 && compatible(eligible);
  const canSingle = eligible.length > 0 && compatible(eligible);
  const pages = Math.max(1, Math.ceil(all.length / orderPageSize));
  const advanced = !!(orderDateFrom || orderDateTo || onlySelectedOrders || orderTempFilter !== 'all');
  return workspaceHeading('订单准备', '筛选订单、拆单或合单，再将待计划订单加入发货计划。') +
    `<section class="panel workspace-panel" aria-label="订单列表">
      <div class="workspace-toolbar"><div class="row filters">
        <input aria-label="搜索订单" placeholder="搜索订单、客户或收货地址" value="${esc(searchText)}" oninput="setBatchSearch(this.value)">
        ${workspaceSelect('订单状态筛选', orderStatusFilter, [['ready','待计划'],['all','全部状态'],['occupied','已占用'],['processed','已拆合'],['shipped','已发货']], "setBatchOrderFilter('status',this.value)")}
        <details class="workspace-advanced" ${advanced ? 'open' : ''}><summary>更多筛选</summary><div class="row">
          ${workspaceSelect('订单温层筛选', orderTempFilter, [['all','全部温层'], ...Object.entries(TEMP_NAMES)], "setBatchOrderFilter('temp',this.value)")}
          <label>下单开始<input id="orderDateFrom" type="date" value="${orderDateFrom}" onchange="setBatchOrderFilter('from',this.value)"></label>
          <label>下单结束<input aria-label="下单结束日期" type="date" value="${orderDateTo}" onchange="setBatchOrderFilter('to',this.value)"></label>
          <label class="check"><input type="checkbox" ${onlySelectedOrders ? 'checked' : ''} onchange="setBatchOrderFilter('selected',this.checked)">仅看已选</label>
          <button class="link" onclick="clearBatchOrderFilters()">清除筛选</button>
        </div></details>
      </div></div>
      <div class="workspace-tablewrap tablewrap" role="region" tabindex="0" aria-label="可选订单">
        <table class="workspace-table"><thead><tr>
          <th><input id="selectOrderPage" type="checkbox" aria-label="全选本页待计划订单" onchange="selectOrderPage(this.checked)" ${rows.some(o => o.status === 'ready') ? '' : 'disabled'}></th>
          <th>订单</th><th>客户 / 收货地址</th><th>商品温层</th><th>要求到货</th><th>状态</th>
        </tr></thead><tbody>${rows.length ? rows.map(o => workspaceOrderRow(o, {checked:selected.has(o.id), disabled:o.status !== 'ready', onchange:`pick('${esc(o.id)}',this.checked)`, showStatus:true})).join('') :
          '<tr><td colspan="6" class="empty">没有符合筛选条件的订单。<br><button class="link" onclick="clearBatchOrderFilters()">清除筛选</button></td></tr>'}</tbody></table>
      </div>
      <div class="workspace-table-footer workspace-pagination"><span>共 ${all.length} 单 · 第 ${orderPage} / ${pages} 页</span><div class="row">
        ${workspaceSelect('每页订单数', orderPageSize, [20,50,100].map(n => [n,n+' 单 / 页']), 'orderPageSize=Number(this.value);orderPage=1;render()')}
        <button ${orderPage === 1 ? 'disabled' : ''} onclick="orderPage--;render()">上一页</button><button ${orderPage === pages ? 'disabled' : ''} onclick="orderPage++;render()">下一页</button>
      </div></div>
      <div class="workspace-selection"><div class="row"><b>已选 ${eligible.length} 单</b>
        <button class="link" ${ready.some(o => !selected.has(o.id)) ? '' : 'disabled'} onclick="selectAllFilteredOrders()">选择全部筛选结果（${ready.length}单）</button>
        ${eligible.length ? '<button class="link" onclick="clearBatchSelection()">清空已选</button>' : ''}
      </div><div class="row">
        <button ${eligible.length === 1 ? '' : 'disabled'} onclick="splitOrder()">拆分订单</button>
        <button ${canMerge ? '' : 'disabled'} onclick="mergeOrders()">合并订单</button>
        ${eligible.length > 1 && canSingle ? '<button onclick="startPlan()">建为一个计划</button>' : ''}
        ${eligible.length > 1 ? `<button class="primary" onclick="previewBatchPlans([...selected])">批量创建计划（${eligible.length}）</button>` :
          `<button class="primary" ${canSingle ? '' : 'disabled'} onclick="startPlan()">创建发货计划</button>`}
      </div></div>
    </section>`;
};

// Order picking and the delivery form share one wizard and one action bar.
const workspaceWizardSteps = ['选订单', '核对需求', '选物流', '确认下达'];

function workspaceSteps(step) {
  return `<ol class="workspace-steps" aria-label="建计划进度">${workspaceWizardSteps.map((name, i) =>
    `<li class="${i < step - 1 ? 'is-done' : ''}" ${i === step - 1 ? 'aria-current="step"' : ''}><span>${i + 1}</span>${name}</li>`).join('')}</ol>`;
}

function workspaceWizardPick() {
  const orders = state.orders.filter(o => o.status === 'ready' || wizard.orderIds.includes(o.id));
  const allowBatch = !wizard.editId && wizard.orderIds.length > 1;
  return `<div class="workspace-pickbar">
    <input id="wizardOrderQuery" aria-label="筛选可选订单" value="${esc(wizardOrderSearch)}" placeholder="搜索订单号、客户或地址" oninput="filterWorkspaceWizardOrders(this.value)">
    <strong>${wizard.orderIds.length ? '已选 ' + wizard.orderIds.length + ' 单' : '请选择订单'}</strong>
  </div>
  <div class="tablewrap" role="region" tabindex="0" aria-label="待计划订单"><table class="workspace-table workspace-pick-table">
    <thead><tr><th><input id="workspace-pick-all" type="checkbox" aria-label="全选搜索结果" onchange="workspaceSelectWizardVisible(this.checked)"></th><th>订单</th><th>客户 / 收货地址</th><th>商品温层</th><th>要求到货</th></tr></thead>
    <tbody>${orders.map(o => workspaceOrderRow(o,{checked:wizard.orderIds.includes(o.id), onchange:`chooseWorkspaceOrder('${esc(o.id)}',this.checked)`})).join('')}
    <tr id="workspace-pick-empty" hidden><td colspan="5" class="empty">${orders.length ? '没有匹配的订单。' : '暂无可选的待计划订单。'}</td></tr></tbody>
  </table></div>
  <div class="workspace-pick-actions"><small>${allowBatch ? '不同收货地址的订单可分组创建草稿。' : '同一客户、同一收货地址的订单可建为一个计划。'}</small>
    ${allowBatch ? '<button onclick="previewBatchPlans(wizard.orderIds)">批量建计划</button>' : ''}</div>`;
}

function filterWorkspaceWizardOrders(value) {
  wizardOrderSearch = value;
  const query = value.trim().toLowerCase();
  const rows = [...$('modalBody').querySelectorAll('[data-order-search]')];
  const visible = rows.filter(row => {
    row.hidden = !row.dataset.orderSearch.includes(query);
    return !row.hidden;
  });
  const checked = visible.filter(row => row.querySelector('input').checked).length;
  const all = $('workspace-pick-all');
  all.checked = !!visible.length && checked === visible.length;
  all.indeterminate = checked > 0 && checked < visible.length;
  all.disabled = !visible.length;
  $('workspace-pick-empty').hidden = !!visible.length;
}

function chooseWorkspaceOrder(id, checked) {
  const ids = new Set(wizard.orderIds);
  checked ? ids.add(id) : ids.delete(id);
  wizard.orderIds = [...ids];
  const scroll = $('modalBody').scrollTop;
  showWizard();
  const input = [...$('modalBody').querySelectorAll('[data-order-search] input')].find(el => el.getAttribute('aria-label') === '选择 ' + id);
  input?.focus({preventScroll:true});
  $('modalBody').scrollTop = scroll;
}

function workspaceSelectWizardVisible(checked) {
  const ids = new Set(wizard.orderIds);
  $('modalBody').querySelectorAll('[data-order-search]:not([hidden]) input').forEach(input => {
    const id = input.getAttribute('aria-label').slice(3);
    checked ? ids.add(id) : ids.delete(id);
  });
  wizard.orderIds = [...ids];
  showWizard();
  $('workspace-pick-all').focus({preventScroll:true});
}

function workspaceDeliveryFacts(p) {
  const address = [p.city,p.district,p.address].filter(Boolean).join('');
  return `<div class="workspace-delivery"><div><small>收货方</small><b>${esc(p.customer)}</b><span>${esc(address)}</span></div><div><small>客户要求到货</small><b>${fmt(p.due)}</b><span>${countdown(p.due)}</span></div></div>`;
}

function workspaceProductDetails(p, defaultOpen = false) {
  return `<details class="workspace-disclosure workspace-products" ${defaultOpen ? 'open' : ''}><summary>商品资料 <small>模拟后台数据 · 只读</small></summary>
    <div>${p.orderIds.map(id => backendProductTable(p, id)).join('')}</div></details>`;
}

function workspaceWizardDemand() {
  const summaries = wizard.freightGroups.map(g =>
    `<span class="workspace-load"><b>${esc(TEMP_NAMES[g.temp] || '待补齐')}</b>${wizard.orderIds.length > 1 ? esc(g.orderId) + ' · ' : ''}${g.boxes} 件 · ${Number.isFinite(g.totalGross) ? g.totalGross + ' kg' : '毛重待补齐'} · ${volumeText(g.totalVolumeCm3)}</span>`).join('');
  const missing = wizard.freightGroups.some(g => !g.productDataValid);
  return workspaceDeliveryFacts(wizard) + `<section class="workspace-form-block"><h3>配送要求</h3><div class="grid">
    <div class="field"><label for="warehouse">是否要求入仓</label>
      <select id="warehouse" onchange="wizard.warehouse=this.value==='yes';showWizard()"><option value="no" ${wizard.warehouse ? '' : 'selected'}>普通配送</option><option value="yes" ${wizard.warehouse ? 'selected' : ''}>配送到指定仓库</option></select></div>
    <div class="field"><label for="plannedShip">期望发货时间（选填）</label><input id="plannedShip" type="datetime-local" value="${esc(wizard.plannedShip || '')}" oninput="wizard.plannedShip=this.value"></div>
    ${wizard.warehouse ? `<div class="field"><label for="warehouseName">入仓仓库名称 *</label><input id="warehouseName" value="${esc(wizard.warehouseName || '')}" oninput="wizard.warehouseName=this.value"></div><div class="field"><label for="payer">费用承担方</label><select id="payer" onchange="wizard.payer=this.value">${['公司承担','客户承担'].map(p => `<option ${wizard.payer === p ? 'selected' : ''}>${p}</option>`).join('')}</select></div>` : ''}
    <div class="field full"><label for="note">配送备注（选填）</label><textarea id="note" rows="2" placeholder="预约、卸货或收货时段" oninput="wizard.note=this.value">${esc(wizard.note || '')}</textarea></div>
  </div></section>
  <div class="workspace-loads">${summaries}</div>
  ${missing ? '<p class="workspace-warning">部分商品规格缺失，请补齐商品资料再计算运费。</p>' : ''}
  ${workspaceProductDetails(wizard, true)}`;
}

function workspaceReview(p, includeHistory = false) {
  const q = activeQuote(p);
  const freight = p.freightGroups || p.estimate?.orderTemperatureQuotes;
  let html = freight ? orderFreightHtml(p) : `<div class="workspace-review-freight">${workspaceFreight(p)}</div>`;
  if (includeHistory) {
    const entries = freight?.map(g => ({label: g.orderId + ' · ' + TEMP_NAMES[g.temp], quote:g.quote})) ||
      [{label:'整单报价', quote:workspaceSavedQuote(p)}];
    const old = (p.estimateHistory || []).filter(e => Number.isFinite(e.quote?.total));
    const legacy = p.legacyQuote;
    const history = [
      ...old.map(e => ({label:'版本 ' + e.planVersion, quote:e.quote})),
      ...(Number.isFinite(legacy?.total) ? [{label:'旧版报价', quote:legacy}] : [])
    ];
    html += workspaceQuoteRecords('报价依据', entries);
    html += workspaceQuoteRecords('历史报价', history);
  }
  html += workspaceDeliveryFacts(p);
  html += `<div class="workspace-review-note"><b>${p.warehouse ? '入仓配送' : '普通配送'}</b>
    ${p.warehouse ? `<span>${esc(p.warehouseName)} · ${esc(p.payer || '公司承担')}</span>` : ''}
    ${p.plannedShip ? `<span>期望发货 ${fmt(new Date(p.plannedShip).getTime())}</span>` : ''}
    ${q?.transit ? `<span>预计运输 ${q.transit} 小时 · 最迟发货 ${fmt(cutoff(p))}</span>` : ''}
    ${p.note ? `<span>备注 ${esc(p.note)}</span>` : ''}</div>`;
  html += workspaceProductDetails(p);
  if (includeHistory && p.logs?.length) html += `<details class="workspace-disclosure"><summary>计划记录</summary><div class="timeline">${p.logs.map(s => '<p>'+esc(s)+'</p>').join('')}</div></details>`;
  return html;
}

function workspaceQuoteRecords(title, entries) {
  const quotes = entries.filter(({quote}) => !!quote);
  if (!quotes.length) return '';
  return `<details class="workspace-disclosure workspace-quote-records"><summary>${title}</summary>
    ${quotes.map(({label, quote}) => `<section class="workspace-quote-record">
      <div class="workspace-price-line"><b>${esc(label)} · ${esc(quote.name)}</b><strong>${money(quote.total)}</strong></div>
      ${quote.source ? `<small>${esc(quote.source)}</small>` : ''}
      <dl>${(quote.rows || []).map(([name, value]) => `<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
    </section>`).join('')}</details>`;
}

function workspaceGroupQuotes(group, current, active, index) {
  const request = {...wizard, ...group, temp:group.temp === 'normal' ? 'normal' : 'cold'};
  const candidates = combinationCandidates(wizard, group);
  const allProducts = orderBaseQuoteProducts(request);
  const products = allProducts.map(q => candidates.find(c => c.id === q.id) || q)
    .filter(q => !q.custom || q.ready)
    .sort((a, b) => Number(b.ready) - Number(a.ready) || (a.total ?? Infinity) - (b.total ?? Infinity));
  const selectedId = current?.parts.find(x => x.group.key === group.key)?.quote.id;
  return `<div class="workspace-quote-group" data-quote-group="${index}" ${active ? '' : 'hidden'}>
    <div class="tablewrap" role="region" tabindex="0" aria-label="${esc(TEMP_NAMES[group.temp])}物流报价">
      <table class="workspace-table workspace-carrier-quotes"><thead><tr><th>物流产品</th><th>预估运费</th><th>送达情况</th><th>选择</th></tr></thead>
      <tbody>${products.map(q => {
        const unsupported = q.support === false && !q.custom;
        const stateText = unsupported ? '无法配送' : q.ready ? (q.onTime ? '预计按时' : '有晚到风险') : '计费参数待补齐';
        const label = q.custom && q.customCarrierName ? q.customCarrierName + '（自定义）' : q.name;
        const parts = [
          ['运输',q.transport], ['配送',q.delivery], ['入仓', q.entry]
        ].filter(([, amount]) => Number.isFinite(amount) && amount > 0);
        const amount = unsupported ? '—' : Number.isFinite(q.total) ? money(q.total) :
          parts.length ? '总价待确认' : '待报价';
        const reference = !unsupported && !Number.isFinite(q.total) && parts.length ?
          '<small>' + parts.map(([name, value]) => name + ' ' + money(value)).join(' · ') + '</small>' : '';
        const details = !q.custom && q.rows?.length ? `<details class="workspace-carrier-details"><summary>计费依据</summary>${q.rows.map(([name, value]) => `<small>${esc(name)} · ${esc(value)}</small>`).join('')}</details>` : '';
        const selected = q.ready && q.id === selectedId;
        return `<tr class="${selected ? 'workspace-selected-quote' : ''}" data-quote-product="${esc(q.id)}" tabindex="-1"><td><b>${esc(label)}</b>${unsupported ? '' : details}</td>
          <td><strong class="workspace-amount">${amount}</strong>${reference}${!unsupported && (q.demoPrice || q.source?.includes('原型模拟报价')) ? '<small>演示估算</small>' : ''}</td>
          <td><span class="${unsupported || (q.ready && !q.onTime) ? 'workspace-quote-caution' : ''}">${stateText}</span>
          ${!unsupported && q.transit ? `<small>${q.transit} 小时${q.demoTransit || q.source?.includes('原型模拟报价') ? ' · 模拟时长' : ''}</small>` : ''}
          ${q.pending?.length ? `<small>${esc(q.pending.join('。'))}</small>` : ''}</td>
          <td>${selected ? badge('已选','good') : q.ready ? `<button type="button" aria-label="选择${esc(TEMP_NAMES[group.temp] + label)}" onclick="selectWorkspaceCarrier('${esc(group.key)}','${esc(q.id)}')">选择</button>` : '—'}</td></tr>`;
      }).join('')}</tbody></table>
    </div>
    <details class="workspace-custom-quote"><summary>添加自定义物流</summary>
      <form class="row" onsubmit="addWorkspaceDemoCarrier(event,'${esc(group.key)}')">
        <input aria-label="${esc(TEMP_NAMES[group.temp])}自定义物流公司" placeholder="输入物流公司名称" maxlength="100" required>
        <button type="submit">估算并选择</button>
      </form>
    </details>
  </div>`;
}

function showWorkspaceQuoteGroup(button, id, index) {
  wizard.workspaceQuoteGroups ||= {};
  wizard.workspaceQuoteGroups[id] = index;
  const section = button.closest('.workspace-comparison');
  for (const tab of section.querySelectorAll('[data-quote-switch]')) {
    tab.setAttribute('aria-pressed', String(Number(tab.dataset.quoteSwitch) === index));
  }
  for (const group of section.querySelectorAll('[data-quote-group]')) {
    group.hidden = Number(group.dataset.quoteGroup) !== index;
  }
}

function selectWorkspaceCarrier(key, product) {
  const group = wizard.freightGroups.find(g => g.key === key);
  const combos = buildOrderCombinations(wizard, group.orderId);
  const current = combos.find(c => c.key === wizard.selectedCombinations?.[group.orderId]);
  const choices = combos.filter(c => c.parts.some(x => x.group.key === key && x.quote.id === product && x.quote.ready));
  const choice = choices.find(c => c.parts.every(x => x.group.key === key ||
    current?.parts.some(y => y.group.key === x.group.key && y.quote.id === x.quote.id))) || choices[0];
  if (!choice) return;
  delete wizard.combinationRisk?.[group.orderId];
  const scroll = $('modalBody').scrollTop;
  selectOrderCombination(group.orderId, choice.key);
  $('modalBody').scrollTop = scroll;
  const section = [...$('modalBody').querySelectorAll('.workspace-comparison')].find(el => el.dataset.quoteOrder === group.orderId);
  section?.querySelector(`[data-quote-group]:not([hidden]) [data-quote-product="${product}"]`)?.focus({preventScroll:true});
}

function addWorkspaceDemoCarrier(event, key) {
  event.preventDefault();
  const input = event.currentTarget.querySelector('input');
  const name = input.value.trim();
  if (!name) {
    input.setCustomValidity('请填写物流公司名称');
    input.reportValidity();
    input.setCustomValidity('');
    return;
  }
  const group = wizard.freightGroups.find(g => g.key === key);
  const chilled = group.temp !== 'normal';
  const bill = Math.ceil(Math.max(group.totalGross, group.totalVolumeCm3 / (chilled ? 3000 : 8000)));
  const entry = wizard.warehouse ? chilled ? clamp(group.totalGross * .2,100,800) : 60 : 0;
  const fields = {
    product:'custom', customCarrierName:name, customServiceConfirmed:true,
    manualTotal:Math.round((Math.max(chilled ? 120 : 60, bill * (chilled ? 2.2 : 1.1)) + entry) * 100) / 100,
    manualHours:chilled ? 48 : 36, manualSource:'原型模拟报价'
  };
  group.quoteOverrides = (group.quoteOverrides || []).filter(v => v.fields.product !== 'custom');
  group.quoteOverrides.push({packageKey:comboPackageKey(wizard, group), fields});
  selectWorkspaceCarrier(key, 'custom');
}

function workspaceCurrentLogistics(id, current, recommended) {
  const parts = current?.parts || [];
  const cold = parts.filter(({group}) => group.temp !== 'normal');
  const coldConfirmed = cold.every(({group, quote}) => group.temperatureSupport?.[quote.id]);
  const priced = current?.priced;
  const onTime = current?.onTime;
  const name = priced ? clearComboName(parts) : '无法覆盖整单配送';
  const status = !priced ? '请查看各温层的配送范围' : !onTime ? '有晚到风险' :
    current === recommended ? '预计按时 · 推荐最低价' : '预计按时';
  const breakdown = priced && parts.length > 1 ? `<ul class="workspace-selected-parts">
    ${parts.map(({group, quote}) => `<li>${esc(TEMP_NAMES[group.temp])} <b>${esc(clearCarrierName(quote))}</b> ${money(quote.total)}</li>`).join('')}
  </ul>` : '';
  const confirmations = priced ? [
    cold.length ? `<label class="check"><input type="checkbox" aria-label="确认${esc(id)}冷运温层" ${coldConfirmed ? 'checked' : ''} onchange="confirmCombinationTemperature('${esc(id)}',this.checked)">已确认冷运支持所选温层</label>` : '',
    !onTime ? `<label class="check"><input type="checkbox" ${wizard.combinationRisk?.[id] ? 'checked' : ''} onchange="wizard.combinationRisk||={};wizard.combinationRisk['${esc(id)}']=this.checked">已与客户确认晚到风险并安排跟进</label>` : ''
  ].filter(Boolean) : [];
  return `<div class="workspace-current-logistics">
    <div class="workspace-current-heading">
      <div><small>订单 ${esc(id)} · 当前方案</small><h3>${esc(name)}</h3><span class="${!onTime ? 'workspace-quote-caution' : 'muted'}">${status}</span></div>
      <div class="clear-total"><span>整单预估运费</span><strong>${priced ? money(current.total) : '—'}</strong></div>
    </div>
    ${breakdown}
    ${confirmations.length ? `<div class="workspace-logistics-checks">${confirmations.join('')}</div>` : ''}
  </div>`;
}

function workspaceCompareOrder(id) {
  const choices = buildOrderCombinations(wizard, id);
  const current = choices.find(c => c.key === wizard.selectedCombinations?.[id]);
  const groups = wizard.freightGroups.filter(g => g.orderId === id)
    .sort((a,b) => ['normal','chilled','frozen'].indexOf(a.temp) - ['normal','chilled','frozen'].indexOf(b.temp));
  const storedIndex = wizard.workspaceQuoteGroups?.[id] ?? 0;
  const active = Math.min(storedIndex, groups.length - 1);
  return `<section class="workspace-comparison" data-quote-order="${esc(id)}">
    ${workspaceCurrentLogistics(id, current, choices[0])}
    <div class="workspace-quote-heading">
      <h3>物流报价</h3>
      ${groups.length > 1 ? `<div class="workspace-quote-switch" role="group" aria-label="报价温层">
        ${groups.map((g,index) => `<button type="button" data-quote-switch="${index}" aria-pressed="${index === active}" onclick="showWorkspaceQuoteGroup(this,'${esc(id)}',${index})">${esc(TEMP_NAMES[g.temp])}</button>`).join('')}
      </div>` : `<span class="muted">${groups.length ? esc(TEMP_NAMES[groups[0].temp]) : ''}</span>`}
    </div>
    ${groups.map((g, index) => workspaceGroupQuotes(g, current, active === index, index)).join('')}
  </section>`;
}

const workspaceValidate = validStep;
validStep = function() {
  if (wizard?.mode === 'plan' && wizard.step === 1 && !compatible(chosen())) {
    $('error').textContent = '选择同一客户、同一收货地址的订单，或使用批量建计划按地址分组。';
    $('error').scrollIntoView({block:'nearest'});
    return false;
  }
  const valid = workspaceValidate();
  if (!valid) $('error')?.scrollIntoView({block:'nearest'});
  return valid;
};

showWizard = function() {
  if (!planner() || wizard?.mode !== 'plan') return;
  wizard.comboRepairKey = null;
  const step = wizard.step;
  if (step > 1) syncFreightGroups();
  if (step >= 3) {
    if (!wizard.selectedCombinations && wizard.editId) {
      wizard.selectedCombinations = {};
      for (const id of wizard.orderIds) {
        const groups = wizard.freightGroups.filter(g => g.orderId === id);
        if (groups.length && groups.every(g => g.product)) {
          wizard.selectedCombinations[id] = comboKey(groups.map(g => ({group:g, quote:{id:g.product}})));
        }
      }
    }
    syncCombinationSelection();
  }
  const headings = ['选择订单','核对发货需求','选择物流组合','确认下达'];
  const subtitles = [
    '勾选待计划订单后继续。',
    '核对收货信息和商品资料，按需填写配送要求。',
    '按温层选择物流，整单运费自动更新。',
    '核对物流组合与配送要求，确认后仓库可查看结果。'
  ];
  let body;
  if (step === 1) body = workspaceWizardPick();
  if (step === 2) body = workspaceWizardDemand();
  if (step === 3) body = wizard.orderIds.map(workspaceCompareOrder).join('');
  if (step === 4) body = workspaceReview(wizard);
  const primary = ['下一步','下一步','确认组合，下一步','下达结果给仓库'][step - 1];
  const inactive = step === 1 && !wizard.orderIds.length;
  const draft = step > 1 && !wizard.editingPublished ? '<button onclick="saveDraft()">保存草稿</button>' : '';
  showModal(headings[step - 1], subtitles[step - 1],
    workspaceSteps(step) + body + '<p id="error" class="err" role="alert"></p>',
    `<button onclick="${step === 1 ? 'closeModal()' : 'previousStep()'}">${step === 1 ? '取消' : '上一步'}</button>
      <div class="row">${draft}<button class="primary" ${inactive ? 'disabled' : ''} onclick="${step === 4 ? 'publishPlan()' : 'nextStep()'}">${primary}</button></div>`);
  $('modal').classList.add('workspace-wizard');
  if (step === 1) filterWorkspaceWizardOrders(wizardOrderSearch);
};

const workspacePreviousModal = showModal;
showModal = function(title, subtitle, body, footer) {
  workspacePreviousModal(title, subtitle, body, footer);
  $('modal').classList.remove('workspace-wizard');
  $('modal').classList.add('workspace-dialog');
};

detail = function(id) {
  const p = state.plans.find(p => p.id === id);
  if (!p || (warehouse() && !p.publishedAt)) return;
  if (warehouse() && p.status === 'published' && p.viewedVersion !== p.version) {
    p.viewedVersion = p.version;
    p.viewedAt = now();
    p.logs.push(fmt(now()) + ' · 仓库查看结果 V' + p.version);
    save();
    render();
  }
  const editable = planner() && p.status !== 'cancelled' && !hasShipped(p);
  const canEdit = editable ? `<button class="primary" onclick="editPlan('${esc(id)}')">${p.status === 'draft' ? '继续完善' : '修改方案'}</button>` : '';
  const cancel = editable ? `<button class="link danger" onclick="cancelAsk('${esc(id)}')">取消计划</button>` : '<span></span>';
  const subtitle = [workspacePlanStates[p.status], p.publishedAt ? '下达 ' + fmt(p.publishedAt) : '', p.createdBy].filter(Boolean).join(' · ');
  showModal('发货计划 ' + id, subtitle, workspaceReview(p, true),
    `${cancel}<div class="row"><button onclick="closeModal()">关闭</button>${canEdit}</div>`);
};

const workspacePreviousRender = render;
render = function() {
  workspacePreviousRender();
  const targets = {plans:'发货计划', orders:'订单准备', rules:'运费规则'};
  const nav = $('nav-' + page);
  for (const [key, label] of Object.entries(targets)) {
    const button = $('nav-' + key);
    button.textContent = label;
    if (button === nav) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  $('crumb').textContent = targets[page];
  $('app').dataset.page = page;
};

// Refresh long-expired sandbox deadlines without resetting saved plans or quotes.
function refreshDemoArrivalDates() {
  if (state.demoArrivalDatesRefreshed) return;
  const demoOrderIds = new Set(['SO-001','SO-002','SO-003','SO-004','SO-005']);
  const orders = new Map(state.orders.map(order => [order.id,order]));
  const isOpenDemoOrder = order => {
    if (!order || order.status === 'shipped') return false;
    const ids = sourceOmsIds(order);
    if (!ids.length || ids.some(id => !demoOrderIds.has(id))) return false;
    return ids.every(id => {
      const data = state.omsOrderStates?.[id] || (order.oms?.orderId === id ? order.oms : null);
      return !data || (data.source === 'demo' &&
        !['partial','shipped'].includes(normalOmsStatus(data.shippingStatus)) && !(Number(data.shippedQty) > 0));
    });
  };
  const current = now();
  const expired = row => Number.isFinite(row.due) && row.due < current - 7 * 24 * H;
  const plans = state.plans.filter(plan => ['draft','published'].includes(plan.status));
  const historicalOrders = new Set(plans.filter(p => !p.orderIds?.length || !p.orderIds.every(id => isOpenDemoOrder(orders.get(id))))
    .flatMap(p => p.orderIds || []));
  const dates = [
    ...state.orders.filter(o => !historicalOrders.has(o.id) && expired(o) && isOpenDemoOrder(o)),
    ...plans.filter(p => expired(p) && p.orderIds?.length && p.orderIds.every(id => !historicalOrders.has(id) && isOpenDemoOrder(orders.get(id))))
  ];
  if (!dates.length) return;
  const shift = current + 3 * 24 * H - Math.min(...dates.map(row => row.due));
  for (const row of dates) row.due += shift;
  state.demoArrivalDatesRefreshed = true;
  save();
}

refreshDemoArrivalDates();

