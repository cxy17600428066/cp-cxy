(() => {
  const report = document.getElementById('activity-data');
  const byId = id => document.getElementById('report-' + id);
  const filters = byId('filters');
  const { keyword, type, state, periodStart, periodEnd } = filters.elements;
  const customerFields = [
    { field: 'customerCategory', label: '客户类别', all: '全部类别' },
    { field: 'salesSector', label: '销售板块', all: '全部板块' },
    { field: 'salesRegion', label: '销售区域', all: '全部区域' },
    { field: 'responsibleRegion', label: '负责区域', all: '全部区域' },
    { field: 'salesOwner', label: '销售负责人', all: '全部负责人' }
  ];
  const customerFilters = customerFields.map(filter => ({ ...filter, select: filters.elements[filter.field] }));
  const source = byId('source');
  const baseHash = source ? '#activity-data' : '#summary';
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
      requested: 1_280_000, companyCost: 1_200_000, state: 'posted',
      postings: [
        { id: 'SZ-SAMPLE-011', start: '2026-11-01', end: '2026-11-12', amount: 600_000 },
        { id: 'SZ-SAMPLE-012', start: '2026-11-10', end: '2026-11-20', amount: 580_000 }
      ]
    },
    {
      id: 'HD-SAMPLE-005', customer: '示例华南经销商', name: '连锁门店限时特价', type: '特价活动',
      requested: 860_000, companyCost: 688_000, state: 'partial',
      postings: [{ id: 'SZ-SAMPLE-010', start: '2026-11-05', end: '2026-11-18', amount: 500_000 }]
    },
    {
      id: 'HD-SAMPLE-004', customer: '示例华东经销商', name: '重点门店陈列支持', type: '陈列活动',
      requested: 650_000, companyCost: 617_500, state: 'posted',
      postings: [{ id: 'SZ-SAMPLE-009', start: '2026-11-12', end: '2026-11-24', amount: 600_000 }]
    },
    {
      id: 'HD-SAMPLE-003', customer: '示例华北经销商', name: '新品首周特价', type: '特价活动',
      requested: 420_000, companyCost: 315_000, state: 'pending', postings: []
    },
    {
      id: 'HD-SAMPLE-002', customer: '示例西南经销商', name: '本地平台券补贴', type: '自定义活动',
      requested: 360_000, companyCost: 288_000, state: 'unsettled', postings: []
    },
    {
      id: 'HD-SAMPLE-001', customer: '示例华中经销商', name: '社区团购服务费', type: '自定义活动',
      requested: 180_000, companyCost: 144_000, state: 'other', payment: '对公付款', postings: []
    }
  ];
  const purchaseOrders = [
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

  // 扩展样本保持固定，便于反复核对客户合计、筛选结果和期间去重。
  const sampleProfiles = new Map([
    ['示例华东经销商', '经销商', '休食', '华东大区', '江苏省区', '周宁'],
    ['示例华南经销商', '经销商', '餐饮', '华南大区', '广东省区', '林悦'],
    ['示例华北经销商', '经销商', '休食', '华北大区', '京津区域', '韩越'],
    ['示例西南经销商', '经销商', '餐饮', '西南大区', '四川省区', '许佳'],
    ['示例华中经销商', '经销商', '大客', '华中大区', '湖北省区', '梁帆'],
    ['示例沪上商贸', '系统客户', '大客', '华东大区', '上海区域', '陈静', 165],
    ['示例苏南食品', '经销商', '休食', '华东大区', '江苏省区', '周宁', 122],
    ['示例钱塘商贸', '系统客户', '大客', '华东大区', '浙江省区', '陈静', 128],
    ['示例皖江食品', '经销商', '休食', '华东大区', '安徽省区', '周宁', 64],
    ['示例闽南商贸', '系统客户', '餐饮', '华南大区', '福建省区', '林悦', 85],
    ['示例赣北食品', '经销商', '餐饮', '华东大区', '江西省区', '陈静', 53],
    ['示例齐鲁商贸', '经销商', '休食', '华北大区', '山东省区', '韩越', 116],
    ['示例津门食品', '系统客户', '大客', '华北大区', '京津区域', '韩越', 71],
    ['示例中原供应链', '系统客户', '大客', '华中大区', '河南省区', '梁帆', 105],
    ['示例荆楚商贸', '经销商', '休食', '华中大区', '湖北省区', '梁帆', 99],
    ['示例湘江食品', '经销商', '餐饮', '华中大区', '湖南省区', '梁帆', 77],
    ['示例蓉城商贸', '系统客户', '大客', '西南大区', '四川省区', '许佳', 140],
    ['示例山城食品', '经销商', '餐饮', '西南大区', '重庆区域', '许佳', 112],
    ['示例关中商贸', '经销商', '休食', '西北大区', '陕西省区', '顾晨', 62],
    ['示例春城食品', '系统客户', '餐饮', '西南大区', '云南省区', '许佳', 56]
  ].map(([name, customerCategory, salesSector, salesRegion, responsibleRegion, salesOwner, scale]) =>
    [name, { customerCategory, salesSector, salesRegion, responsibleRegion, salesOwner, scale }]));
  const campaigns = [
    { name: '社区门店周末试吃', type: '试吃活动', budget: 2_100 },
    { name: '连锁系统会员日', type: '特价活动', budget: 4_600 },
    { name: '核心门店端架陈列', type: '陈列活动', budget: 3_800 },
    { name: '社区团购增量奖励', type: '自定义活动', budget: 5_200 },
    { name: '组合装满额赠送', type: '买赠活动', budget: 3_300 },
    { name: '重点商品门店试销', type: '新品试销', budget: 2_700 },
    { name: '商圈门店限时直降', type: '特价活动', budget: 3_500 },
    { name: '平台优惠券费用支持', type: '自定义活动', budget: 4_800 },
    { name: '重点门店堆头陈列', type: '陈列活动', budget: 4_200 }
  ];
  const sampleStages = ['posted', 'partial', 'posted', 'unsettled', 'posted', 'pending', 'other'];
  const sampleDate = (month, day) => '2026-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  const generatedCustomers = [...sampleProfiles].filter(([, profile]) => profile.scale);
  for (const [index, [name, { scale }]] of generatedCustomers.entries()) {
    for (const [round, month] of [9, 10, 11, 12].entries()) {
      const campaign = campaigns[(index + round * 2) % campaigns.length];
      const key = String(7 + index * 4 + round).padStart(3, '0');
      const state = sampleStages[(index + round * 2) % sampleStages.length];
      const requested = (campaign.budget + scale * 14 + ((index + 2) * (round + 1) * 173) % 2_600) * 100;
      const companyShare = state === 'posted' ? 94 + (index + round) % 7 : 60 + (index * 3 + round * 5) % 41;
      const companyCost = Math.round(requested * companyShare / 100);
      const start = 2 + (index + round) % 5;
      const end = month === 12 ? 15 + index % 3 : 18 + (index * 3 + round) % 8;
      const middle = Math.floor((start + end) / 2);
      const postings = [];
      if (state === 'posted' || state === 'partial') {
        const full = state === 'posted';
        const settled = requested * (full ? 81 + index % 13 : 35 + index % 16) / 100;
        const split = full && (index + round) % 3 === 0;
        const first = split ? Math.round(settled * 0.55) : settled;
        postings.push({
          id: 'SZ-SAMPLE-' + key + '-01',
          start: sampleDate(month, start),
          end: sampleDate(month, split ? middle + 1 : full ? end : middle),
          amount: first
        });
        if (split) {
          postings.push({
            id: 'SZ-SAMPLE-' + key + '-02',
            start: sampleDate(month, middle),
            end: sampleDate(month, end),
            amount: settled - first
          });
        }
      }
      sample.push({
        id: 'HD-SAMPLE-' + key, customer: name, name: campaign.name, type: campaign.type,
        requested, companyCost, state, postings,
        payment: state === 'other' ? (index % 2 ? '对公付款' : '账扣') : '经销商上账'
      });

      const orderDays = month === 12 ? [3, 6, 10, 14, 17] : [2, 5, 9, 14, 18, 23, 27];
      for (const [orderIndex, day] of orderDays.entries()) {
        const transactionKey = key + '-' + (orderIndex + 1);
        const paid = (scale * 58 + ((index + 3) * (round + 2) * (orderIndex + 4) * 311) % 7_900) * 100;
        purchaseOrders.push({ id: 'DD-SAMPLE-' + transactionKey, customer: name, date: sampleDate(month, day), amount: paid });
        if ((index + round + orderIndex * 2) % 7 === 0) {
          const refundDay = Math.min(orderDays.at(-1), day + 2);
          refunds.push({
            id: 'TK-SAMPLE-' + transactionKey, customer: name, date: sampleDate(month, refundDay),
            amount: paid * (3 + (index + orderIndex) % 10) / 100
          });
        }
      }
    }
  }
  let records = [];
  let profiles = new Map();
  let customer = null;
  let summaryFilter = { keyword: '', start: '', end: '', dimensions: [] };
  let detailPeriod = { start: '', end: '' };
  let detailFilter = { type: '', state: '', start: '', end: '' };
  let sortKey = 'posted';
  let sortDescending = true;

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
    const snapshot = document.createElement('template');
    snapshot.innerHTML = typeof application.html === 'string' ? application.html : '';
    const fields = [...snapshot.content.querySelectorAll('.basic-grid .basic-field')];
    const jurisdiction = fields.find(field => field.firstElementChild?.textContent.includes('经销商归属省区/城市'));
    const profile = {
      salesSector: snapshot.content.querySelector('input[name="center"][checked]')?.value,
      responsibleRegion: jurisdiction?.querySelector('input')?.value.split(/[/／]/)[0].trim()
    };
    const requested = sum(application.items.map(item => Math.round(item.budget * 100)));
    const share = application.share;
    const companyCost = Number.isFinite(share) && share >= 0 && share <= 100 ? Math.round(requested * share / 100) : null;
    return [{
      id: application.id,
      customer: application.dealer || '客户未填写',
      profile,
      name: '自定义活动',
      type: '自定义活动',
      requested,
      companyCost,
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
    const companyCost = rows.length && rows.every(row => Number.isFinite(row.companyCost)) ? sum(rows.map(row => row.companyCost)) : null;
    const posted = postings.length ? sum(postings) : null;
    const purchase = totalTransactions(rows.map(row => inPeriods(row, purchaseOrders)));
    const refund = totalTransactions(rows.map(row => inPeriods(row, refunds)));
    const net = purchase === null || refund === null ? null : purchase - refund;
    const ratio = posted !== null && net > 0 ? posted / net : null;
    const efficiency = ratio === null ? '—' : percent.format(ratio);
    return { requested, companyCost, posted, purchase, refund, ratio, efficiency };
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
      ['我司承担金额（申请）', currency(totals.companyCost)],
      ['实际上账费用', currency(totals.posted)],
      ['上账期间进货额', currency(totals.purchase)],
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
    for (const value of [totals.requested, totals.companyCost, totals.posted, totals.purchase, totals.refund]) {
      tr.append(element('td', amount(value), 'report-number'));
    }
    tr.append(element('td', totals.efficiency, 'report-number'));
  }

  function makeActivityRow(row) {
    const totals = summarize([row]);
    const showDetail = () => openDetail(row, totals);
    const tr = document.createElement('tr');
    const activity = element('td', '', 'report-activity');
    const button = element('button', row.name, 'report-link');
    button.type = 'button';
    button.setAttribute('aria-label', '查看详情 ' + row.name + ' ' + row.id);
    button.addEventListener('click', showDetail);
    activity.append(button, element('span', row.id + ' · ' + row.type, 'report-secondary'));
    const status = document.createElement('td');
    const badge = element('span', states[row.state], 'report-state');
    badge.dataset.state = row.state;
    status.append(badge);
    tr.append(activity, status, element('td', periodLabel(row), 'report-period'));
    appendMetrics(tr, totals);
    const operation = element('td', '', 'report-operation');
    const detail = element('button', '详情', 'report-link');
    detail.type = 'button';
    detail.setAttribute('aria-label', '详情 ' + row.name + ' ' + row.id);
    detail.addEventListener('click', showDetail);
    operation.append(detail);
    tr.append(operation);
    return tr;
  }

  function makeCustomerRow({ name, count, totals }) {
    const tr = document.createElement('tr');
    const cell = element('td', '', 'report-customer');
    const link = element('a', name, 'report-link');
    link.href = reportHash(summaryFilter, name);
    link.setAttribute('aria-label', '查看' + name + '的活动明细');
    cell.append(link);
    tr.append(cell);
    for (const { field } of customerFields) tr.append(element('td', profileValue(name, field), 'report-attribute'));
    tr.append(element('td', String(count), 'report-number'));
    appendMetrics(tr, totals);
    return tr;
  }

  function profileValue(name, field) {
    return profiles.get(name)?.[field] || '未登记';
  }

  function restrictPeriods(rows, { start, end }) {
    if (!start && !end) return rows;
    return rows.flatMap(row => {
      const postings = row.postings.filter(period => (!start || period.start >= start) && (!end || period.end <= end));
      return postings.length ? [{ ...row, postings }] : [];
    });
  }

  function updateScope(rows, customerCount, { start, end }) {
    let period = '暂无已确认上账期间';
    if (start && end) period = '查询范围 ' + range({ start, end });
    else if (start) period = '查询范围 自 ' + start + ' 起';
    else if (end) period = '查询范围 截至 ' + end;
    else {
      const postings = rows.flatMap(row => row.postings);
      if (postings.length) {
        const first = postings.map(posting => posting.start).sort().at(0);
        const last = postings.map(posting => posting.end).sort().at(-1);
        period = '上账期间覆盖 ' + range({ start: first, end: last });
      }
    }
    byId('scope').textContent = period + ' · ' + customerCount + ' 位客户 · ' + rows.length + ' 张申请单';
  }

  function compareCustomers(left, right) {
    const a = left.totals[sortKey];
    const b = right.totals[sortKey];
    if (a === b) return left.name.localeCompare(right.name, 'zh-CN');
    if (a === null) return 1;
    if (b === null) return -1;
    return sortDescending ? b - a : a - b;
  }

  function render() {
    const isDetail = customer !== null;
    const dates = isDetail ? detailPeriod : summaryFilter;
    const customerKey = summaryFilter.keyword.toLocaleLowerCase('zh-CN');
    const matching = records.filter(row => isDetail ? row.customer === customer :
      row.customer.toLocaleLowerCase('zh-CN').includes(customerKey) &&
      summaryFilter.dimensions.every(([field, value]) => profileValue(row.customer, field) === value));
    const scoped = restrictPeriods(matching, dates);
    updateScope(scoped, new Set(scoped.map(row => row.customer)).size, dates);
    const totals = summarize(scoped);
    byId('application-total').textContent = currency(totals.requested);
    byId('company-total').textContent = currency(totals.companyCost);
    byId('posting-total').textContent = currency(totals.posted);
    byId('purchase-total').textContent = currency(totals.purchase);
    byId('refund-total').textContent = currency(totals.refund);
    byId('efficiency').textContent = totals.efficiency;

    let rows;
    if (isDetail) {
      const matchingActivities = scoped.filter(row =>
        (!detailFilter.type || row.type === detailFilter.type) &&
        (!detailFilter.state || row.state === detailFilter.state));
      const selected = restrictPeriods(matchingActivities, detailFilter);
      byId('count').textContent = '显示 ' + selected.length + ' / ' + scoped.length + ' 张申请单';
      rows = selected.map(makeActivityRow);
    } else {
      const grouped = new Map();
      for (const row of scoped) {
        if (!grouped.has(row.customer)) grouped.set(row.customer, []);
        grouped.get(row.customer).push(row);
      }
      byId('count').textContent = '共 ' + grouped.size + ' 位客户';
      rows = [...grouped].map(([name, activities]) => ({ name, count: activities.length, totals: summarize(activities) }))
        .sort(compareCustomers).map(makeCustomerRow);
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
      cell.textContent = '没有符合当前范围的活动记录。请返回客户汇总调整条件。';
    } else {
      cell.append(element('p', isDetail ? '没有符合筛选条件的申请单。' : '没有符合筛选条件的客户。'));
      const reset = element('button', '清除筛选');
      reset.type = 'button';
      reset.addEventListener('click', () => {
        resetFilters();
        (isDetail ? type : keyword).focus();
      });
      cell.append(reset);
    }
  }

  function setOptions(select, options, allLabel) {
    const selection = select.value;
    select.replaceChildren(new Option(allLabel, ''), ...options.map(([value, label]) => new Option(label, value)));
    if (options.some(([value]) => value === selection)) select.value = selection;
  }

  function reportHash({ start, end }, name) {
    const params = new URLSearchParams();
    if (source?.value === 'local') params.set('source', 'local');
    if (start) params.set('from', start);
    if (end) params.set('to', end);
    if (name) params.set('customer', name);
    return baseHash + (params.size ? '?' + params : '');
  }

  function updateSort() {
    for (const button of byId('columns').querySelectorAll('.report-sort')) {
      const active = button.dataset.field === sortKey;
      const heading = button.closest('th');
      if (active) heading.setAttribute('aria-sort', sortDescending ? 'descending' : 'ascending');
      else heading.removeAttribute('aria-sort');
      button.querySelector('span').textContent = active ? (sortDescending ? '↓' : '↑') : '↕';
      button.setAttribute('aria-label', '按' + button.dataset.label + (active && sortDescending ? '升序' : '降序') + '排序');
    }
  }

  function makeHeading(label, numeric, field) {
    const heading = element('th', label, numeric ? 'report-number' : '');
    heading.scope = 'col';
    if (!field) return heading;
    const button = element('button', label, 'report-sort');
    const icon = element('span', '');
    icon.setAttribute('aria-hidden', 'true');
    button.type = 'button';
    button.dataset.field = field;
    button.dataset.label = label;
    button.append(icon);
    button.addEventListener('click', () => {
      sortDescending = sortKey === field ? !sortDescending : true;
      sortKey = field;
      updateSort();
      render();
    });
    heading.replaceChildren(button);
    return heading;
  }

  function setDateError(invalid) {
    byId('date-error').hidden = !invalid;
    if (invalid) periodEnd.setAttribute('aria-invalid', 'true');
    else periodEnd.removeAttribute('aria-invalid');
  }

  function refresh() {
    const params = new URLSearchParams(location.hash.split('?')[1]);
    const nextCustomer = params.get('customer') || null;
    const date = key => /^\d{4}-\d{2}-\d{2}$/.test(params.get(key) || '') ? params.get(key) : '';
    const start = date('from');
    const end = date('to');
    const dates = start && end && start > end ? { start: '', end: '' } : { start, end };
    const error = byId('error');
    error.hidden = true;
    if (source) source.value = params.get('source') === 'local' ? 'local' : 'sample';
    if (customer !== nextCustomer) {
      keyword.value = nextCustomer === null ? summaryFilter.keyword : '';
      clearDetailFilters();
      customer = nextCustomer;
      if (dialog.open) dialog.close();
      byId('rows').closest('.report-scroll').scrollLeft = 0;
    }
    if (source?.value === 'local') {
      byId('source-note').textContent = '本机申请快照 · 上账、订单及退款数据尚未接入';
      try {
        records = readLocal();
      } catch {
        records = [];
        error.textContent = '无法读取本机申请记录。请检查浏览器是否允许本地存储，或切换至演示数据。';
        error.hidden = false;
      }
      profiles = new Map(records.map(row => [row.customer, row.profile]));
    } else {
      records = sample;
      profiles = sampleProfiles;
      byId('source-note').textContent = source ? '演示数据 · 金额单位为人民币元' : '金额单位为人民币元';
    }
    const isDetail = customer !== null;
    const activities = isDetail ? restrictPeriods(records.filter(row => row.customer === customer), dates) : [];
    const hasPeriods = (isDetail ? activities : records).some(row => row.postings.length);
    periodStart.disabled = periodEnd.disabled = !hasPeriods;
    byId('date-hint').textContent = hasPeriods ? '统计完整落在所选日期范围内的上账期间。' : '当前范围暂无上账期间。';
    if (isDetail) {
      detailPeriod = dates;
      periodStart.value = detailFilter.start;
      periodEnd.value = detailFilter.end;
    } else {
      summaryFilter.start = periodStart.value = hasPeriods ? dates.start : '';
      summaryFilter.end = periodEnd.value = hasPeriods ? dates.end : '';
    }
    setDateError(false);
    for (const { field, all, select } of customerFilters) {
      const values = [...new Set([...profiles.keys()].map(name => profileValue(name, field)))];
      setOptions(select, values.map(value => [value, value]), all);
      select.disabled = !values.length;
    }
    setOptions(type, [...new Set(activities.map(row => row.type))].map(label => [label, label]), '全部类型');
    setOptions(state, Object.entries(states).filter(([value]) => activities.some(row => row.state === value)), '全部状态');
    byId('breadcrumb').hidden = !isDetail;
    byId('breadcrumb').querySelector('a').href = reportHash(isDetail ? detailPeriod : summaryFilter);
    byId('title').textContent = isDetail ? customer : '客户活动汇总';
    byId('description').textContent = isDetail ? '上方指标按客户汇总的范围统计，下方筛选用于查看活动明细。' : '点击客户名称，查看活动费用、进货额、退款额和上账记录。';
    byId('metrics').setAttribute('aria-label', isDetail ? '客户活动汇总' : '客户汇总指标');
    byId('list-title').textContent = isDetail ? '活动明细' : '客户汇总';
    byId('date-label').textContent = isDetail ? '上账时间' : '上账期间';
    filters.dataset.view = isDetail ? 'detail' : 'summary';
    if (!isDetail) {
      for (const { field, select } of customerFilters) select.value = summaryFilter.dimensions.find(([key]) => key === field)?.[1] || '';
      summaryFilter.dimensions = customerFilters.filter(({ select }) => select.value).map(({ field, select }) => [field, select.value]);
    }
    for (const label of filters.querySelectorAll('[data-customer-filter]')) label.hidden = isDetail;
    for (const label of filters.querySelectorAll('[data-activity-filter]')) label.hidden = !isDetail;
    const labels = isDetail ? ['活动 / 申请单号', '上账状态', '上账期间'] : ['客户', ...customerFields.map(field => field.label), '活动数'];
    labels.push('申请费用（元）', '我司承担金额（申请／元）', '实际上账（元）', '期间进货额（元）', '期间退款额（元）', '费效比');
    const sortable = { '实际上账（元）': 'posted', '期间进货额（元）': 'purchase', '费效比': 'ratio' };
    const columns = byId('columns');
    const firstNumeric = isDetail ? 3 : customerFields.length + 1;
    columns.closest('table').classList.toggle('report-customer-table', !isDetail);
    const headings = labels.map((label, index) => makeHeading(label, index >= firstNumeric, isDetail ? null : sortable[label]));
    if (isDetail) {
      const operation = makeHeading('操作', false);
      operation.className = 'report-operation';
      headings.push(operation);
    }
    columns.replaceChildren(...headings);
    updateSort();
    render();
  }

  function clearSummaryFilters() {
    summaryFilter = { keyword: '', start: '', end: '', dimensions: [] };
    periodStart.value = periodEnd.value = '';
    for (const { select } of customerFilters) select.value = '';
    setDateError(false);
  }

  function clearDetailFilters() {
    detailFilter = { type: '', state: '', start: '', end: '' };
    type.value = state.value = '';
  }

  function resetFilters() {
    if (customer === null) {
      keyword.value = '';
      clearSummaryFilters();
      history.replaceState(null, '', reportHash(summaryFilter));
    } else {
      clearDetailFilters();
      periodStart.value = periodEnd.value = '';
      setDateError(false);
    }
    render();
  }

  filters.addEventListener('submit', event => {
    event.preventDefault();
    const start = periodStart.value;
    const end = periodEnd.value;
    if (start && end && start > end) {
      setDateError(true);
      periodEnd.focus();
      return;
    }
    setDateError(false);
    if (customer === null) {
      summaryFilter = {
        keyword: keyword.value.trim(),
        start,
        end,
        dimensions: customerFilters.filter(({ select }) => select.value).map(({ field, select }) => [field, select.value])
      };
      history.replaceState(null, '', reportHash(summaryFilter));
    } else {
      detailFilter = { type: type.value, state: state.value, start, end };
    }
    render();
  });
  filters.addEventListener('reset', event => {
    event.preventDefault();
    resetFilters();
  });
  for (const input of [periodStart, periodEnd]) input.addEventListener('change', () => setDateError(false));
  source?.addEventListener('change', () => {
    clearSummaryFilters();
    keyword.value = '';
    history.replaceState(null, '', reportHash(summaryFilter));
    refresh();
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey && !report.hidden && source?.value === 'local' && !dialog.open) refresh();
  });
  window.activityReport = { refresh };
})();
