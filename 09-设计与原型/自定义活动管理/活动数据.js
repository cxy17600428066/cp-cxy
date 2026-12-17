(() => {
  const report = document.getElementById('activity-data');
  const byId = id => document.getElementById('report-' + id);
  const filters = byId('filters');
  const { keyword, type, state } = filters.elements;
  const source = byId('source');
  const dialog = byId('detail');
  const storageKey = 'activity-multi-records-v1';
  const number = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

  function periodLabel(row) {
    if (!row.postings.length) return '—';
    if (row.postings.length === 1) return range(row.postings[0]);
    return row.postings.length + ' 个上账期间';
  }

  function openDetail(row) {
    byId('detail-title').textContent = row.name;
    byId('detail-reference').textContent = row.id + ' · ' + row.customer;
    const fields = [
      ['活动类型', row.type],
      ['上账状态', states[row.state]],
      ['申请活动费用', currency(row.requested)],
      ['实际上账费用', currency(postedAmount(row))],
      ['上账期间订单销售额', currency(totalTransactions([inPeriods(row, orders)]))],
      ['上账期间退款额', currency(totalTransactions([inPeriods(row, refunds)]))]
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

  function makeRow(row, sales, refund) {
    const tr = document.createElement('tr');
    const activity = element('td', '', 'report-activity');
    const button = element('button', row.name, 'report-link');
    button.type = 'button';
    button.setAttribute('aria-label', '查看详情 ' + row.name + ' ' + row.id);
    button.addEventListener('click', () => openDetail(row));
    activity.append(button, element('span', row.id + ' · ' + row.type, 'report-secondary'));
    const status = document.createElement('td');
    const badge = element('span', states[row.state], 'report-state');
    badge.dataset.state = row.state;
    status.append(badge);
    tr.append(activity, element('td', row.customer, 'report-customer'), status, element('td', periodLabel(row), 'report-period'));
    for (const value of [row.requested, postedAmount(row), sales, refund]) {
      tr.append(element('td', amount(value), 'report-number'));
    }
    return tr;
  }

  function render() {
    const key = keyword.value.trim().toLocaleLowerCase('zh-CN');
    const selected = records.filter(row => (!type.value || row.type === type.value) && (!state.value || row.state === state.value) &&
      [row.id, row.customer, row.name].some(value => value.toLocaleLowerCase('zh-CN').includes(key)));
    const sales = selected.map(row => inPeriods(row, orders));
    const returned = selected.map(row => inPeriods(row, refunds));
    const posted = selected.map(postedAmount).filter(value => value !== null);
    byId('application-total').textContent = currency(selected.length ? sum(selected.map(row => row.requested)) : null);
    byId('posting-total').textContent = currency(posted.length ? sum(posted) : null);
    byId('sales-total').textContent = currency(totalTransactions(sales));
    byId('refund-total').textContent = currency(totalTransactions(returned));
    byId('count').textContent = '共 ' + selected.length + ' 张申请单';
    const tbody = byId('rows');
    tbody.replaceChildren(...selected.map((row, index) => makeRow(row, totalTransactions([sales[index]]), totalTransactions([returned[index]]))));
    if (selected.length) return;
    const cell = tbody.insertRow().insertCell();
    cell.colSpan = 8;
    cell.className = 'report-empty';
    if (!byId('error').hidden) {
      cell.textContent = '本机申请暂时无法显示。';
    } else if (!records.length) {
      cell.textContent = '暂无本机申请记录。可在「活动执行填报」确认申请快照后查看。';
    } else {
      cell.append(element('p', '没有符合筛选条件的申请单。'));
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
    setOptions(type, [...new Set(records.map(row => row.type))].map(label => [label, label]), '全部类型');
    setOptions(state, Object.entries(states).filter(([value]) => records.some(row => row.state === value)), '全部状态');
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
    keyword.value = '';
    type.value = '';
    state.value = '';
    refresh();
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey && !report.hidden && source.value === 'local' && !dialog.open) refresh();
  });
  window.activityReport = { refresh };
})();
