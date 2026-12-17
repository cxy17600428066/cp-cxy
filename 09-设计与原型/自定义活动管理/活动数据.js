(() => {
  const report = document.getElementById('activity-data');
  const byId = id => document.getElementById('report-' + id);
  const filters = byId('filters');
  const { keyword, type, state } = filters.elements;
  const source = byId('source');
  const dialog = byId('detail');
  const storageKey = 'activity-multi-records-v1';
  const number = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat('zh-CN', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const amount = cents => cents == null ? '—' : number.format(cents / 100);
  const currency = cents => cents == null ? '—' : '¥' + amount(cents);
  const sum = values => values.reduce((total, value) => total + value, 0);
  const range = ({ start, end }) => start + ' 至 ' + end;
  const states = {
    posted: '已上账',
    partial: '部分上账',
    pending: '待上账',
    unsettled: '未上账',
    other: '其他支付方式',
    unavailable: '数据未接入'
  };

  // 示例数据独立于本地申请。金额以分存储，避免汇总时产生浮点误差。
  const sample = [
    {
      id: 'HD-SAMPLE-006', customer: '示例华东经销商', name: '双节团购奖励', type: '自定义活动',
      requested: 1_280_000, state: 'posted',
      postings: [
        { id: 'SZ-SAMPLE-011', start: '2026-11-01', end: '2026-11-12', amount: 600_000 },
        { id: 'SZ-SAMPLE-012', start: '2026-11-10', end: '2026-11-20', amount: 580_000 }
      ]
    },
    {
      id: 'HD-SAMPLE-005', customer: '示例华南经销商', name: '连锁门店限时特价', type: '特价活动',
      requested: 860_000, state: 'partial',
      postings: [{ id: 'SZ-SAMPLE-010', start: '2026-11-05', end: '2026-11-18', amount: 500_000 }]
    },
    {
      id: 'HD-SAMPLE-004', customer: '示例华东经销商', name: '重点门店陈列支持', type: '陈列活动',
      requested: 650_000, state: 'posted',
      postings: [{ id: 'SZ-SAMPLE-009', start: '2026-11-12', end: '2026-11-24', amount: 600_000 }]
    },
    {
      id: 'HD-SAMPLE-003', customer: '示例华北经销商', name: '新品首周特价', type: '特价活动',
      requested: 420_000, state: 'pending', postings: []
    },
    {
      id: 'HD-SAMPLE-002', customer: '示例西南经销商', name: '本地平台券补贴', type: '自定义活动',
      requested: 360_000, state: 'unsettled', postings: []
    },
    {
      id: 'HD-SAMPLE-001', customer: '示例华中经销商', name: '社区团购服务费', type: '自定义活动',
      requested: 180_000, state: 'other', payment: '对公付款', postings: []
    }
  ];
  const orders = [
    { id: 'DD-SAMPLE-001', customer: '示例华东经销商', date: '2026-10-31', amount: 480_000 },
    { id: 'DD-SAMPLE-002', customer: '示例华东经销商', date: '2026-11-01', amount: 1_650_000 },
    { id: 'DD-SAMPLE-003', customer: '示例华东经销商', date: '2026-11-12', amount: 2_846_000 },
    { id: 'DD-SAMPLE-004', customer: '示例华东经销商', date: '2026-11-20', amount: 1_792_000 },
    { id: 'DD-SAMPLE-005', customer: '示例华东经销商', date: '2026-11-24', amount: 970_000 },
    { id: 'DD-SAMPLE-006', customer: '示例华南经销商', date: '2026-11-05', amount: 1_980_000 },
    { id: 'DD-SAMPLE-007', customer: '示例华南经销商', date: '2026-11-18', amount: 1_776_000 }
  ];
  const refunds = [
    { id: 'TK-SAMPLE-001', customer: '示例华东经销商', date: '2026-11-04', amount: 48_000 },
    { id: 'TK-SAMPLE-002', customer: '示例华东经销商', date: '2026-11-12', amount: 82_000 },
    { id: 'TK-SAMPLE-003', customer: '示例华东经销商', date: '2026-11-20', amount: 51_000 },
    { id: 'TK-SAMPLE-004', customer: '示例华南经销商', date: '2026-11-19', amount: 29_000 }
  ];
  let initialized = false;
  let records = [];
  let customer = null;
  let customerKeyword = '';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function readLocal() {
    const db = JSON.parse(localStorage.getItem(storageKey));
    if (!db?.application) return [];
    const application = db.application;
    if (!application.id || !Array.isArray(application.items) ||
        !application.items.every(item => Number.isFinite(item?.budget) && item.budget >= 0)) {
      throw new Error('活动申请数据不完整');
    }
    return [{
      id: application.id,
      customer: application.dealer || '客户未填写',
      name: '自定义活动',
      type: '自定义活动',
      requested: sum(application.items.map(item => Math.round(item.budget * 100))),
      state: 'unavailable',
      payment: application.pay,
      postings: []
    }];
  }

  function inPeriods(row, transactions) {
    if (!row.postings.length) return null;
    return transactions.filter(tx => tx.customer === row.customer &&
      row.postings.some(period => tx.date >= period.start && tx.date <= period.end));
  }

  function totalTransactions(groups) {
    const available = groups.filter(group => group !== null);
    if (!available.length) return null;
    const distinct = new Map(available.flat().map(tx => [tx.id, tx.amount]));
    return sum([...distinct.values()]);
  }

  function postedAmount(row) {
    if (row.state === 'unavailable') return null;
    return sum(row.postings.map(posting => posting.amount));
  }

  function summarize(rows) {
    const postings = rows.map(postedAmount).filter(value => value !== null);
    const requested = rows.length ? sum(rows.map(row => row.requested)) : null;
    const posted = postings.length ? sum(postings) : null;
    const sales = totalTransactions(rows.map(row => inPeriods(row, orders)));
    const refund = totalTransactions(rows.map(row => inPeriods(row, refunds)));
    const net = sales === null || refund === null ? null : sales - refund;
    const efficiency = posted !== null && net > 0 ? percent.format(posted / net) : '—';
    return { requested, posted, sales, refund, efficiency };
  }

  function periodLabel(row) {
    if (!row.postings.length) return '—';
    if (row.postings.length === 1) return range(row.postings[0]);
    return row.postings.length + ' 个上账期间';
  }

  function openDetail(row, totals) {
    byId('detail-title').textContent = row.name;
    byId('detail-reference').textContent = row.id + ' · ' + row.customer;
    const fields = [
      ['活动类型', row.type],
      ['上账状态', states[row.state]],
      ['申请活动费用', currency(totals.requested)],
      ['实际上账费用', currency(totals.posted)],
      ['上账期间订单销售额', currency(totals.sales)],
      ['上账期间退款额', currency(totals.refund)],
      ['费效比', totals.efficiency]
    ];
    if (row.payment) fields.splice(2, 0, ['申请支付方式', row.payment]);
    byId('detail-fields').replaceChildren(...fields.map(([label, value]) => {
      const field = document.createElement('div');
      field.append(element('dt', label), element('dd', value));
      return field;
    }));
    const postings = byId('detail-postings');
    postings.replaceChildren();
    if (row.postings.length) {
      const scroll = document.createElement('div');
      scroll.className = 'report-scroll';
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', '上账记录表格');
      const table = document.createElement('table');
      table.className = 'report-table';
      table.setAttribute('aria-label', '上账记录');
      const headings = table.createTHead().insertRow();
      for (const [label, numeric] of [['上账单号', false], ['上账期间', false], ['金额（元）', true]]) {
        const heading = element('th', label, numeric ? 'report-number' : '');
        heading.scope = 'col';
        headings.append(heading);
      }
      const body = table.createTBody();
      for (const posting of row.postings) {
        const entry = body.insertRow();
        entry.append(element('td', posting.id), element('td', range(posting)), element('td', amount(posting.amount), 'report-number'));
      }
      scroll.append(table);
      postings.append(scroll);
    } else {
      const note = row.state === 'unavailable' ? '本机记录来自已确认的申请快照。上账、订单及退款数据尚未接入。' : '暂无已确认上账记录。';
      postings.append(element('p', note, 'report-muted report-detail-note'));
    }
    dialog.showModal();
  }

  function appendMetrics(tr, totals) {
    for (const value of [totals.requested, totals.posted, totals.sales, totals.refund]) {
      tr.append(element('td', amount(value), 'report-number'));
    }
    tr.append(element('td', totals.efficiency, 'report-number'));
  }

  function makeActivityRow(row) {
    const totals = summarize([row]);
    const tr = document.createElement('tr');
    const activity = element('td', '', 'report-activity');
    const button = element('button', row.name, 'report-link');
    button.type = 'button';
    button.setAttribute('aria-label', '查看详情 ' + row.name + ' ' + row.id);
    button.addEventListener('click', () => openDetail(row, totals));
    activity.append(button, element('span', row.id + ' · ' + row.type, 'report-secondary'));
    const status = document.createElement('td');
    const badge = element('span', states[row.state], 'report-state');
    badge.dataset.state = row.state;
    status.append(badge);
    tr.append(activity, status, element('td', periodLabel(row), 'report-period'));
    appendMetrics(tr, totals);
    return tr;
  }

  function makeCustomerRow(name, rows) {
    const tr = document.createElement('tr');
    const cell = element('td', '', 'report-customer');
    const link = element('a', name, 'report-link');
    link.href = '#activity-data?' + new URLSearchParams({ source: source.value, customer: name });
    link.setAttribute('aria-label', '查看' + name + '的活动明细');
    cell.append(link);
    tr.append(cell, element('td', String(rows.length), 'report-number'));
    appendMetrics(tr, summarize(rows));
    return tr;
  }

  function render() {
    const key = keyword.value.trim().toLocaleLowerCase('zh-CN');
    const isDetail = customer !== null;
    const scoped = records.filter(row => isDetail ? row.customer === customer : row.customer.toLocaleLowerCase('zh-CN').includes(key));
    const totals = summarize(scoped);
    byId('application-total').textContent = currency(totals.requested);
    byId('posting-total').textContent = currency(totals.posted);
    byId('sales-total').textContent = currency(totals.sales);
    byId('refund-total').textContent = currency(totals.refund);
    byId('efficiency').textContent = totals.efficiency;

    let rows;
    if (isDetail) {
      const selected = scoped.filter(row => (!type.value || row.type === type.value) && (!state.value || row.state === state.value) &&
        [row.id, row.name].some(value => value.toLocaleLowerCase('zh-CN').includes(key)));
      byId('count').textContent = '显示 ' + selected.length + ' / ' + scoped.length + ' 张申请单';
      rows = selected.map(makeActivityRow);
    } else {
      customerKeyword = keyword.value;
      const grouped = new Map();
      for (const row of scoped) {
        if (!grouped.has(row.customer)) grouped.set(row.customer, []);
        grouped.get(row.customer).push(row);
      }
      byId('count').textContent = '共 ' + grouped.size + ' 位客户';
      rows = [...grouped].map(([name, activities]) => makeCustomerRow(name, activities));
    }
    const tbody = byId('rows');
    tbody.replaceChildren(...rows);
    if (rows.length) return;
    const cell = tbody.insertRow().insertCell();
    cell.colSpan = byId('columns').cells.length;
    cell.className = 'report-empty';
    if (!byId('error').hidden) {
      cell.textContent = '本机申请暂时无法显示。';
    } else if (!records.length) {
      cell.textContent = '暂无本机申请记录。可在「活动执行填报」确认申请快照后查看。';
    } else if (isDetail && !scoped.length) {
      cell.textContent = '当前数据来源下没有该客户的活动记录。请返回客户汇总重新选择。';
    } else {
      cell.append(element('p', isDetail ? '没有符合筛选条件的申请单。' : '没有符合筛选条件的客户。'));
      const reset = element('button', '清除筛选');
      reset.type = 'button';
      reset.addEventListener('click', () => {
        resetFilters();
        keyword.focus();
      });
      cell.append(reset);
    }
  }

  function setOptions(select, options, allLabel) {
    const selection = select.value;
    select.replaceChildren(new Option(allLabel, ''), ...options.map(([value, label]) => new Option(label, value)));
    if (options.some(([value]) => value === selection)) select.value = selection;
  }

  function refresh() {
    const params = new URLSearchParams(location.hash.split('?')[1]);
    const nextCustomer = params.get('customer') || null;
    const nextSource = params.get('source');
    const error = byId('error');
    error.hidden = true;
    if (!initialized) {
      initialized = true;
      try {
        if (readLocal().length) source.value = 'local';
      } catch {
        source.value = 'local';
      }
    }
    if (nextSource === 'sample' || nextSource === 'local') source.value = nextSource;
    if (customer !== nextCustomer) {
      keyword.value = nextCustomer === null ? customerKeyword : '';
      type.value = '';
      state.value = '';
      customer = nextCustomer;
      if (dialog.open) dialog.close();
      byId('rows').closest('.report-scroll').scrollLeft = 0;
    }
    if (source.value === 'local') {
      byId('source-note').textContent = '本机申请快照 · 上账、订单及退款数据尚未接入';
      try {
        records = readLocal();
      } catch {
        records = [];
        error.textContent = '无法读取本机申请记录。请检查浏览器是否允许本地存储，或切换至演示数据。';
        error.hidden = false;
      }
    } else {
      records = sample;
      byId('source-note').textContent = '演示数据 · 金额单位为人民币元';
    }
    const isDetail = customer !== null;
    const activities = isDetail ? records.filter(row => row.customer === customer) : [];
    setOptions(type, [...new Set(activities.map(row => row.type))].map(label => [label, label]), '全部类型');
    setOptions(state, Object.entries(states).filter(([value]) => activities.some(row => row.state === value)), '全部状态');
    byId('breadcrumb').hidden = !isDetail;
    byId('title').textContent = isDetail ? customer : '客户活动汇总';
    byId('description').textContent = isDetail ? '汇总上方显示该客户全部活动的累计数据。' : '查看每位客户的累计活动费用与上账期间订单数据。';
    byId('metrics').setAttribute('aria-label', isDetail ? '客户全部活动汇总' : '客户汇总指标');
    byId('list-title').textContent = isDetail ? '活动明细' : '客户汇总';
    byId('search-label').textContent = isDetail ? '活动' : '客户';
    keyword.placeholder = isDetail ? '输入活动名称或申请单号' : '输入客户名称';
    for (const label of filters.querySelectorAll('[data-activity-filter]')) label.hidden = !isDetail;
    const labels = isDetail ? ['活动 / 申请单号', '上账状态', '上账期间'] : ['客户', '活动数'];
    labels.push('申请费用（元）', '实际上账（元）', '期间销售额（元）', '期间退款额（元）', '费效比');
    byId('columns').replaceChildren(...labels.map((label, index) => {
      const firstNumeric = isDetail ? 3 : 1;
      const heading = element('th', label, index >= firstNumeric ? 'report-number' : '');
      heading.scope = 'col';
      return heading;
    }));
    render();
  }

  function resetFilters() {
    keyword.value = '';
    type.value = '';
    state.value = '';
    render();
  }

  filters.addEventListener('submit', event => {
    event.preventDefault();
    render();
  });
  filters.addEventListener('reset', event => {
    event.preventDefault();
    resetFilters();
  });
  source.addEventListener('change', () => {
    customerKeyword = '';
    keyword.value = '';
    type.value = '';
    state.value = '';
    if (customer !== null) history.replaceState(null, '', '#activity-data');
    refresh();
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey && !report.hidden && source.value === 'local' && !dialog.open) refresh();
  });
  window.activityReport = { refresh };
})();
