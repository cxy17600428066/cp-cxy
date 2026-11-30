(() => {
  'use strict';

  const nav = {
    home: ['资金总览', 'grid'],
    pools: ['资金池与流水', 'wallet'],
    orders: ['订单与退货', 'box'],
    policies: ['经销商政策', 'layers'],
    expenses: ['活动与费用', 'receipt'],
    transfers: ['资金调拨', 'switch']
  };
  const paths = {
    grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    wallet: 'M3 6a2 2 0 0 1 2-2h13v3H5a2 2 0 0 1-2-1v12a2 2 0 0 0 2 2h16V7H5 M21 11h-6v5h6',
    box: 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7 5l9 5',
    layers: 'M2 8l10-5 10 5-10 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
    receipt: 'M5 3l3 1 2-1 2 1 3-1 2 1 2-1v18l-2-1-2 1-3-1-2 1-2-1-3 1z M8 8h8 M8 12h8 M8 16h4',
    switch: 'M3 7h17l-4-4 M21 17H4l4 4',
    cal: 'M4 5h16v16H4z M8 3v5 M16 3v5 M4 10h16',
    chev: 'M9 5l7 7-7 7',
    plus: 'M12 5v14 M5 12h14',
    lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3',
    ok: 'M4 12l5 5L20 6',
    list: 'M4 6h16 M4 12h16 M4 18h16',
    close: 'M5 5l14 14 M19 5L5 19',
    clock: 'M12 3a9 9 0 1 0 .01 0 M12 7v6l4 2',
    chart: 'M4 20V4 M4 20h17 M8 16v-4 M13 16V8 M18 16V5',
    download: 'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4',
    adjust: 'M3 7h18 M3 17h18 M8 4v6 M16 14v6'
  };
  const sectors = ['休食', '餐饮', '大客', '私域'];
  const fees = ['促销费用', '陈列费用', '经销商返利', '价格促销', '进场费用'];
  const states = {
    pending: '待审批',
    active: '执行中',
    approved: '已批准',
    settled: '已核销',
    partial: '部分核销',
    expired: '待结案',
    closed: '已结案',
    rejected: '已驳回',
    recovered: '已回收',
    shipped: '已发货',
    returned: '已退货',
    partial_return: '部分退货',
    scheduled: '待生效',
    waiting: '待生效',
    cancelled: '已撤销'
  };
  const templateNotes = {
    discount: '按首单商品金额计算即时优惠',
    rebate: '按结算周期内的净采购额计提返利',
    display: '按门店和期间核验陈列补贴'
  };
  const $ = (s, el = document) => el.querySelector(s);
  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
  const ic = k => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (paths[k] || paths.grid) + '"/></svg>';
  const money = v => '¥' + (Number(v || 0) / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const amt = v => Math.round(Number(v || 0) * 100);
  const btn = (name, label, style = '', id = '', icon = '') => '<button type="button" class="' + (style === 'link' ? 'txtBtn' : 'btn ' + style) + '" data-do="' + name + '" data-id="' + escape(id) + '">' + (icon ? ic(icon) : '') + escape(label) + '</button>';
  const customOpt = (v, t, selected = false) => '<option value="' + escape(v) + '"' + (selected ? ' selected' : '') + '>' + escape(t) + '</option>';
  const by = (items, id) => items.find(x => x.id === id);
  const badge = s => '<span class="badge ' + escape(s) + '">' + escape(states[s] || s || '—') + '</span>';
  const stack = (a, b = '') => '<span class="stack"><b>' + escape(a) + '</b>' + (b ? '<small>' + escape(b) + '</small>' : '') + '</span>';
  const out = v => '<span class="money">' + money(v) + '</span>';
  const get = () => window.TGX.getState();
  const local = {
    view: 'home',
    sector: '全部',
    q: '',
    pool: '',
    poolTab: 'pool',
    policyTab: 'records',
    status: '',
    expenseType: '',
    modal: '',
    op: '',
    id: ''
  };
  const cur = (s, cid) => by(s.customers, cid) || {
    name: '未识别客户',
    sector: '',
    provincePoolId: ''
  };
  const pool = (s, id) => by(s.pools, id) || {
    name: '—',
    sector: '',
    level: ''
  };
  const sectorOK = s => local.sector === '全部' || s === local.sector;
  const custOK = (s, x) => sectorOK(cur(s, x.customerId).sector);
  const norm = s => String(s ?? '').toLowerCase();
  function matches(...v) {
    return !local.q || v.some(x => norm(x).includes(norm(local.q)));
  }
  function summaryCard(label, value, note, icon, hero = false) {
    return '<div class="stat ' + (hero ? 'hero' : '') + '"><div class="rowBetween"><span class="statLabel">' + label + '</span><span class="statIcon">' + ic(icon) + '</span></div><div class="value"><small>¥ </small>' + money(value).slice(1) + '</div><small>' + escape(note) + '</small></div>';
  }
  function table(title, cols, rows, extra = '') {
    return '<section class="card tableCard"><div class="panelHead"><h2>' + title + '</h2>' + extra + '</div><div class="tableArea"><table><thead><tr>' + cols.map(x => '<th scope="col">' + x + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td' + (String(c).startsWith('<span class="money') ? ' class="money"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' + (!rows.length ? '<div class="empty">没有符合当前条件的记录。</div>' : '') + '</section>';
  }
  function tabs(entries, selected, action) {
    return '<div class="tabGroup">' + entries.map(([id, title]) => '<button class="tab ' + (selected === id ? 'on' : '') + '" aria-pressed="' + (selected === id) + '" data-do="' + action + '" data-id="' + id + '">' + title + '</button>').join('') + '</div>';
  }
  function searchbar(extra = '') {
    return '<div class="filters"><input id="search" type="search" placeholder="搜索名称或单号" aria-label="搜索名称或单号" value="' + escape(local.q) + '">' + extra + '</div>';
  }
  function title(h, sub, actions = '') {
    return '<div class="heading"><div><h1>' + h + '</h1><p>' + sub + '</p></div><div class="navTools">' + actions + '</div></div>';
  }
  function go(view) {
    if (!nav[view]) return;
    Object.assign(local, {
      view,
      q: '',
      status: '',
      pool: '',
      poolTab: 'pool',
      policyTab: 'records',
      expenseType: ''
    });
    document.body.classList.remove('menuOpen');
    history.replaceState(null, '', '#' + view);
    render();
    window.scrollTo(0, 0);
  }
  function filtersSelect() {
    return '<select aria-label="业务板块" id="sector">' + ['全部', ...sectors].map(t => customOpt(t, t === '全部' ? '全部板块' : t, t === local.sector)).join('') + '</select>';
  }
  function renderChrome(s) {
    $('#sidebar').innerHTML = '<div class="brand"><div class="mark" aria-hidden="true">侠</div><div><strong>脱骨侠</strong><small>经销商资金工作台</small></div></div><p class="navLabel">工作空间</p><nav class="navList">' + Object.entries(nav).map(([k, v]) => '<button type="button" class="' + (k === local.view ? 'on' : '') + '" data-go="' + k + '"' + (k === local.view ? ' aria-current="page"' : '') + '>' + ic(v[1]) + v[0] + '</button>').join('') + '</nav><div class="asideFoot"><div class="avatar">运</div><div><b>运营管理</b><small>本地演示工作区</small></div></div>';
    $('#bar').innerHTML = '<div class="crumb"><button class="btnIcon mobileMenu" aria-label="切换导航" data-do="menu">' + ic('list') + '</button><span>工作台</span>' + ic('chev') + '<b>' + nav[local.view][0] + '</b></div><div class="barRight"><span class="demo">本地演示</span><span class="sep"></span>' + ic('cal') + '<span class="dateLab">' + escape(s.date) + '</span><button class="btnIcon" data-do="settings" aria-label="演示设置">' + ic('adjust') + '</button></div>';
  }
  function ledgerTable(s, items, compact = false) {
    return table(compact ? '最近资金流水' : '资金流水', ['业务事项', '资金池', '可用变动', '冻结变动', '业务日期', ''], items.map(r => [stack(r.kind, r.sourceId), escape(pool(s, r.poolId).name), out(r.deltaAvailable), out(r.deltaFrozen), escape(r.date), btn('detailLedger', '明细', 'link', r.id)]), compact ? btn('allLedger', '查看全部', 'link') : '<span class="caption">' + items.length + ' 条流水</span>');
  }
  function home(s) {
    const pools = s.pools.filter(x => sectorOK(x.sector)),
      sum = (ls, k) => ls.reduce((v, x) => v + Number(x[k] || 0), 0),
      fund = sum(pools, 'available'),
      ice = sum(pools, 'frozen'),
      used = sum(pools, 'used');
    const groups = sectors.filter(sectorOK).map(k => ({
      k,
      a: sum(pools.filter(x => x.sector === k), 'available'),
      f: sum(pools.filter(x => x.sector === k), 'frozen'),
      u: sum(pools.filter(x => x.sector === k), 'used')
    }));
    const max = Math.max(...groups.map(g => g.a + g.f + g.u), 1);
    const pending = [[s.policies.filter(x => custOK(s, x) && x.status === 'pending').length, '政策开通待审批', 'policies', 'layers'], [s.expenses.filter(x => custOK(s, x) && x.status === 'pending').length, '费用申请待审批', 'expenses', 'receipt'], [s.transfers.filter(x => x.status === 'pending' && (sectorOK(pool(s, x.toId).sector) || sectorOK(pool(s, x.fromId).sector))).length, '调拨申请待审批', 'transfers', 'switch']];
    const scope = '<div class="filters">' + filtersSelect() + '</div>';
    return title('资金总览', '查看销售预算、组织分布与待办事项。', scope + btn('newPolicy', '开通政策', 'primary', '', 'plus')) + '<div class="statGrid">' + summaryCard('可用预算', fund, pools.length + ' 个资金池 · 含未分配专项资金', 'wallet', true) + summaryCard('已冻结', ice, '政策预留及独立费用占用', 'lock') + summaryCard('累计净使用', used, '已确认的折让、返利及费用', 'chart') + '</div><div class="dashGrid"><section class="card"><div class="panelHead"><h2>板块预算分布</h2><small>单位：元</small></div><div class="metricNames">' + ['可用', '冻结', '净使用'].map((n, i) => '<span class="key"><i class="sw ' + ['', 'f', 'u'][i] + '"></i>' + n + '</span>').join('') + '</div>' + groups.map(g => '<div class="barRow"><span>' + g.k + '</span><div class="barTrack" aria-label="' + escape(g.k + ' 可用 ' + money(g.a) + ' 冻结 ' + money(g.f) + ' 已用 ' + money(g.u)) + '">' + [g.a, g.f, g.u].map((n, i) => '<i class="sw ' + ['', 'f', 'u'][i] + '" style="width:' + Math.max(0, n) / max * 100 + '%"></i>').join('') + '</div><b>' + money(g.a + g.f + g.u) + '</b></div>').join('') + '</section><section class="card"><div class="panelHead"><h2>待办事项</h2><small>' + pending.reduce((v, x) => v + x[0], 0) + ' 项</small></div>' + pending.map(([n, l, k, i]) => '<button class="taskRow" data-do="pending" data-id="' + k + '"><span class="taskIcon">' + ic(i) + '</span><span class="grow">' + l + '</span><strong>' + n + '</strong>' + ic('chev') + '</button>').join('') + '</section></div>' + ledgerTable(s, [...s.ledger].filter(x => sectorOK(pool(s, x.poolId).sector)).reverse().slice(0, 6), true);
  }
  function poolsView(s) {
    const base = s.pools.filter(x => sectorOK(x.sector)),
      ps = base.filter(x => matches(x.name, x.id, x.level));
    const selected = local.pool;
    const intro = title('资金池与流水', '按板块和组织核对可用、冻结与已用预算。', btn('newTransfer', '申请调拨', 'primary', '', 'switch'));
    const controls = '<div class="tools">' + tabs([['pool', '组织资金池'], ['ledger', '资金流水']], local.poolTab, 'poolTab') + searchbar(filtersSelect() + (local.poolTab === 'ledger' ? '<select aria-label="选择资金池" id="poolSel">' + customOpt('', '全部资金池') + base.map(x => customOpt(x.id, x.name, x.id === selected)).join('') + '</select>' : '')) + '</div>';
    return intro + controls + (local.poolTab === 'ledger' ? ledgerTable(s, [...s.ledger].reverse().filter(x => sectorOK(pool(s, x.poolId).sector) && (!selected || x.poolId === selected) && matches(x.id, x.sourceId, x.kind, pool(s, x.poolId).name))) : table('组织资金池', ['资金池 / 编号', '板块', '层级', '可用预算', '其中专项', '冻结', '净使用', ''], ps.map(x => [stack(x.name, x.id), escape(x.sector), escape(x.level), out(x.available), out(x.restricted), out(x.frozen), out(x.used), btn('poolHistory', '查流水', 'link', x.id)])));
  }
  const statusFilter = opts => '<select aria-label="单据状态" id="statusSel">' + customOpt('', '全部状态') + opts.map(k => customOpt(k, states[k] || k, k === local.status)).join('') + '</select>';
  function okStatus(s) {
    return !local.status || s === local.status;
  }
  function policies(s) {
    const ps = [...s.policies].filter(x => custOK(s, x) && okStatus(x.status) && matches(x.name, x.id, cur(s, x.customerId).name)).reverse();
    return title('经销商政策', '从共用政策库选择优惠与补贴，按客户组合开通。', btn('newPolicy', '开通政策', 'primary', '', 'plus')) + '<div class="tools">' + tabs([['records', '客户开通记录'], ['library', '共用政策库'], ['customers', '客户档案']], local.policyTab, 'policyTab') + (local.policyTab === 'records' ? searchbar(filtersSelect() + statusFilter(['pending', 'scheduled', 'active', 'expired', 'closed', 'rejected'])) : local.policyTab === 'customers' ? searchbar(filtersSelect()) : '') + '</div>' + (local.policyTab === 'records' ? table('客户开通记录', ['政策组合 / 单号', '经销商', '已选政策', '预算上限', '状态', ''], ps.map(x => [stack(x.name, x.id), stack(cur(s, x.customerId).name, cur(s, x.customerId).sector), escape(x.items.map(i => i.name).join('、')), out(x.items.reduce((v, i) => v + i.cap, 0)), badge(x.status), btn('detailPolicy', '查看', 'link', x.id)])) : local.policyTab === 'customers' ? table('经销商档案', ['经销商', '所属板块', '省区池', '预算情况', ''], s.customers.filter(c => sectorOK(c.sector) && matches(c.name, c.id)).map(c => [stack(c.name, c.id), escape(c.sector), escape(pool(s, c.provincePoolId).name), escape(endUserSummary(s, c)), btn('newPolicy', '开通政策', 'link', c.id)])) : '<div class="card"><div class="panelHead"><h2>可开通策略</h2><small>四个板块共用</small></div>' + s.templates.map(t => '<div class="templateRow rowBetween"><div><strong>' + escape(t.name) + '</strong><p>' + escape(templateNotes[t.type]) + '</p></div>' + btn('newPolicy', '选用', '', t.id) + '</div>').join('') + '</div>');
  }
  function expenses(s) {
    const list = [...s.expenses].reverse().filter(x => custOK(s, x) && okStatus(x.status) && (!local.expenseType || x.type === local.expenseType) && matches(x.id, x.type, x.fact, cur(s, x.customerId).name));
    return title('活动与费用', '按单申请公司承担金额，跟踪冻结、核销和释放。', btn('newExpense', '申请费用', 'primary', '', 'plus')) + '<div class="tools">' + searchbar(filtersSelect() + statusFilter(['pending', 'approved', 'partial', 'settled', 'rejected']) + '<select id="expenseType" aria-label="费用类型">' + customOpt('', '全部费用类型') + fees.map(f => customOpt(f, f, f === local.expenseType)).join('') + '</select>') + '</div>' + table('费用申请', ['申请单 / 事项', '经销商', '预算来源', '申请额', '已核销', '状态', ''], list.map(x => [stack(x.type, x.id), stack(cur(s, x.customerId).name, x.fact), escape(x.policyId ? '政策子额度' : x.transferId ? '专项调拨' : '独立资金池'), out(x.amount), out(x.used), badge(x.status), btn('detailExpense', '查看', 'link', x.id)]));
  }
  function transfers(s) {
    const list = [...s.transfers].reverse().filter(x => (sectorOK(pool(s, x.toId).sector) || sectorOK(pool(s, x.fromId).sector)) && okStatus(x.status) && matches(x.id, x.purpose, pool(s, x.fromId).name, pool(s, x.toId).name));
    return title('资金调拨', '在授权资金池之间划转预算，追踪专项用途与余额。', btn('newTransfer', '申请调拨', 'primary', '', 'switch')) + '<div class="tools">' + searchbar(filtersSelect() + statusFilter(['pending', 'approved', 'recovered', 'rejected'])) + '</div>' + table('调拨申请', ['调拨单 / 用途', '来源资金池', '目标资金池', '调拨方式', '金额', '状态', ''], list.map(x => [stack(x.id, x.purpose), escape(pool(s, x.fromId).name), escape(pool(s, x.toId).name), escape(x.mode === 'special' ? '专项调拨' : '普通调拨'), out(x.amount), badge(x.status), btn('detailTransfer', '查看', 'link', x.id)]));
  }
  function orders(s) {
    const list = [...s.orders].reverse().filter(x => custOK(s, x) && matches(x.id, x.reference, cur(s, x.customerId).name));
    return title('订单与退货', '按发货确认入池，退货沿原组织路径冲回。', btn('newOrder', '登记发货', 'primary', '', 'box')) + '<div class="tools">' + searchbar(filtersSelect()) + '</div>' + table('订单记录', ['订单 / 参考号', '经销商', '商品原额', '折后净额', '已退原额', '状态', ''], list.map(x => [stack(x.id, x.reference), stack(cur(s, x.customerId).name, cur(s, x.customerId).sector), out(x.gross), out(x.net), out(x.returned), x.status === 'partial' ? '<span class="badge partial">部分退货</span>' : badge(x.status), btn('detailOrder', '查看', 'link', x.id)]));
  }
  function render(onlyMain = false) {
    const s = get();
    if (!onlyMain) renderChrome(s);
    $('#main').innerHTML = {
      home,
      pools: poolsView,
      policies,
      expenses,
      transfers,
      orders
    }[local.view](s);
  }
  const diag = $('#panel');
  let opener = null;
  function show(title, body, foot = '', op = '', id = '') {
    const isOpen = diag.open;
    local.op = op;
    local.id = id;
    if (!isOpen) opener = document.activeElement;
    $('#modalContent').innerHTML = '<div class="modalHead"><h2 id="dialogTitle">' + escape(title) + '</h2><button type="button" class="btnIcon" aria-label="关闭窗口" data-do="close">' + ic('close') + '</button></div><form id="form"><div class="modalBody">' + body + '<div role="alert" id="error" class="formError"></div></div>' + (foot ? '<div class="modalFoot">' + foot + '</div>' : '') + '</form>';
    if (!isOpen) diag.showModal();
    diag.scrollTop = 0;
  }
  function close() {
    diag.close();
    local.op = '';
    local.id = '';
    if (opener?.isConnected) opener.focus();
  }
  function msg(t) {
    const a = $('#announce');
    a.className = 'success';
    a.textContent = t;
    clearTimeout(msg.timer);
    msg.timer = setTimeout(() => {
      a.className = '';
      a.textContent = '';
    }, 4200);
  }
  const footer = label => btn('close', '取消') + '<button class="btn primary" type="submit">' + escape(label) + '</button>';
  const inp = (n, v = '', type = 'text', extra = '') => '<input name="' + n + '" type="' + type + '" value="' + escape(v) + '" ' + extra + '>';
  const sel = (n, opts, extra = '') => '<select name="' + n + '" ' + extra + '>' + opts + '</select>';
  const field = (t, c, full = false) => '<label class="field ' + (full ? 'full' : '') + '"><span>' + escape(t) + '</span>' + c + '</label>';
  const mInput = (n, v, min = '0.01') => inp(n, v, 'number', 'step="0.01" min="' + min + '" required');
  const opts = (ls, id = '') => ls.map(x => customOpt(x.id, x.name, x.id === id)).join('');
  const selectCustomers = s => sel('customerId', opts(s.customers, s.customers.find(x => sectorOK(x.sector))?.id), 'required');
  const grid = a => '<div class="formGrid">' + a.join('') + '</div>';
  function details(rows) {
    return '<dl class="detailGrid">' + rows.map(([k, v]) => '<div><dt>' + escape(k) + '</dt><dd>' + escape(v ?? '—') + '</dd></div>').join('') + '</dl>';
  }
  function datePlus(d, n) {
    const t = new Date(d + 'T12:00:00Z');
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);
  }
  function formNew(kind, preset = '') {
    const s = get();
    let form = '',
      titleText = '',
      submit = '';
    if (kind === 'newPolicy') {
      titleText = '开通经销商政策';
      submit = '提交开通申请';
      form = grid([field('经销商', selectCustomers(s)), field('组合名称', inp('name', '', 'text', 'required maxlength="80" placeholder="例如：冬季首批合作政策"')), field('开始日期', inp('start', s.date, 'date', 'required')), field('结束日期', inp('end', datePlus(s.date, 30), 'date', 'required')), field('到期补证宽限天数', inp('graceDays', '7', 'number', 'required min="0" max="90"')), field('出资组织', sel('poolId', '')), field('资金来源', sel('transferId', ''), true)]) + '<div id="fundHint" class="inset"></div><h3>选择策略与子额度</h3>' + s.templates.map((t, k) => '<div class="optionItem"><label class="chk"><input name="chosen" type="checkbox" value="' + escape(t.id) + '" ' + (preset === t.id || !preset && k === 0 ? 'checked' : '') + '>' + escape(t.name) + '</label><div class="optionParams" data-params="' + escape(t.id) + '">' + field('上限（元）', mInput('cap_' + t.id, t.type === 'discount' ? 800 : t.type === 'rebate' ? 1000 : 600)) + field('比例（%）', mInput('rate_' + t.id, t.type === 'discount' ? 5 : t.type === 'rebate' ? 2 : 50)) + (t.type === 'rebate' ? field('达标净额（元）', mInput('threshold_' + t.id, 9000, '0')) : t.type === 'display' ? field('单店单期上限（元）', mInput('shopCap_' + t.id, 500)) : '') + '</div></div>').join('') + '<div id="comboPreview" class="inset"></div>';
    }
    if (kind === 'newExpense') {
      titleText = '申请活动费用';
      submit = '提交并占用额度';
      form = grid([field('经销商', selectCustomers(s)), field('费用类型', sel('type', fees.map(f => customOpt(f, f)).join(''))), field('支出事项 / 事实编号', inp('fact', '', 'text', 'required placeholder="如：门店＋档期＋费用事项"'), true), field('发生费用（元）', mInput('gross', '')), field('公司承担金额（元）', mInput('amount', '')), field('出资方式', sel('source', ''), true), field('出资组织', sel('poolId', '')), field('专项资金', sel('transferId', ''), true), field('门店 / 执行地点', inp('shop', '', 'text', 'placeholder="陈列补贴填写"')), field('费用期间', inp('period', s.date.slice(0, 7), 'month', 'required')), field('凭证编号', inp('proof', '', 'text', 'placeholder="可先预留，核销前补齐"')), field('整张凭证面额（元）', inp('proofTotal', '', 'number', 'min="0.01" step="0.01"')), field('本笔凭证分摊的费用原值（元）', inp('proofGross', '', 'number', 'min="0.01" step="0.01" placeholder="默认等于发生费用"'), true), field('独立出资例外原因', inp('overrideReason', '', 'text', 'placeholder="已开适用政策但单独出资时填写"'), true)]) + '<div id="fundHint" class="inset"></div>';
    }
    if (kind === 'newTransfer') {
      titleText = '申请资金调拨';
      submit = '提交调拨申请';
      form = grid([field('来源资金池', sel('fromId', opts(s.pools, s.pools.find(x => x.level === '公司')?.id))), field('目标资金池', sel('toId', opts(s.pools, s.pools.find(x => x.level === '省区' && sectorOK(x.sector))?.id))), field('调拨金额（元）', mInput('amount', '')), field('调拨类型', sel('mode', customOpt('general', '普通调拨') + customOpt('special', '专项调拨'))), field('调拨用途', inp('purpose', '', 'text', 'required placeholder="填写资金用途"'), true)]) + '<div id="fundHint" class="inset"></div>';
    }
    if (kind === 'newOrder') {
      titleText = '登记订单发货';
      submit = '确认发货并入池';
      form = grid([field('经销商', selectCustomers(s)), field('订单参考号', inp('reference', '', 'text', 'required placeholder="输入唯一来源单号"')), field('商品原额（元）', mInput('gross', ''), true), field('使用已开政策', sel('policyId', ''), true), field('首单优惠', sel('discountItemId', '')), field('周期返利', sel('rebateItemId', ''))]) + '<div id="fundHint" class="inset"></div>';
    }
    show(titleText, form, footer(submit), kind);
    if (kind === 'newPolicy' && by(s.customers, preset)) {
      node('customerId').value = preset;
      const first = formEl().querySelector('[name="chosen"]');
      if (first) first.checked = true;
    }
    refreshForm(true);
  }
  const formEl = () => $('#form');
  const node = n => formEl()?.elements.namedItem(n);
  const val = n => node(n)?.value ?? '';
  function replaceOpts(n, html, pickFirst = false) {
    const e = node(n);
    if (!e) return;
    const old = e.value;
    if (e.dataset.lastOptions === html) return;
    e.dataset.lastOptions = html;
    e.innerHTML = html;
    if ([...e.options].some(x => x.value === old) && (!pickFirst || old !== '')) e.value = old;
  }
  function policiesFor(s, c) {
    return s.policies.filter(p => p.customerId === c.id && p.status === 'active' && p.start <= s.date && p.end >= s.date);
  }
  function fundingOptions(s, poolId) {
    return customOpt('', '使用组织普通额度') + s.transfers.filter(t => t.status === 'approved' && t.mode === 'special' && t.toId === poolId && t.remaining > 0).map(t => customOpt(t.id, t.id + ' · ' + t.purpose + ' · ' + money(t.remaining))).join('');
  }
  function endUserSummary(s, c) {
    const orders = s.orders.filter(o => o.customerId === c.id);
    const contribution = orders.reduce((v, o) => v + (o.allocation || []).reduce((a, z) => a + z.amount - z.returned, 0), 0);
    const caps = s.policies.filter(p => p.customerId === c.id && ['active', 'scheduled', 'expired'].includes(p.status)).reduce((a, p) => a + p.cap, 0);
    return '客户订单累计净贡献 ' + money(contribution) + '　·　已批未结案政策上限 ' + money(caps);
  }
  function refreshForm(initial = false) {
    const s = get(),
      f = formEl();
    if (!f) return;
    const c = cur(s, val('customerId'));
    let p = pool(s, c.provincePoolId);
    if (node('poolId')) {
      const options = [c.provincePoolId, c.regionPoolId, c.centerPoolId, 'CO'].map(id => customOpt(id, pool(s, id).name)).join('');
      const control = node('poolId');
      if (control.dataset.customer !== c.id) {
        control.dataset.customer = c.id;
        replaceOpts('poolId', options);
        control.value = c.provincePoolId;
      } else replaceOpts('poolId', options);
      p = pool(s, val('poolId'));
    }
    const hint = $('#fundHint');
    if (local.op === 'newPolicy') {
      if (initial) {
        const wrap = document.createElement('div');
        wrap.innerHTML = grid([field('套用已有组合', sel('copyPolicy', customOpt('', '自定义组合') + s.policies.filter(x => x.items.length).map(x => customOpt(x.id, x.name)).join('')), true)]);
        $('.modalBody').prepend(wrap);
        $('#comboPreview').insertAdjacentHTML('beforebegin', field('试算订单商品原额（元）', mInput('sampleGross', 10000, '0')));
      }
      replaceOpts('transferId', fundingOptions(s, p.id));
      let capTotal = 0,
        disc = null,
        rebate = null;
      for (const item of s.templates) {
        const chk = [...f.querySelectorAll('[name="chosen"]')].find(x => x.value === item.id),
          block = f.querySelector('[data-params="' + item.id + '"]');
        block.hidden = !chk.checked;
        block.querySelectorAll('input').forEach(el => el.disabled = !chk.checked);
        if (!chk.checked) continue;
        capTotal += amt(val('cap_' + item.id));
        if (item.type === 'discount') disc = item;
        if (item.type === 'rebate') rebate = item;
      }
      const gross = amt(val('sampleGross')),
        eligible = !s.orders.some(o => o.customerId === c.id);
      const d = disc && eligible ? Math.round(gross * Number(val('rate_' + disc.id)) / 100) : 0,
        net = gross - d;
      const projected = rebate && net >= amt(val('threshold_' + rebate.id)) ? Math.min(amt(val('cap_' + rebate.id)), Math.round(net * Number(val('rate_' + rebate.id)) / 100)) : 0;
      const discountOver = disc && d > amt(val('cap_' + disc.id));
      $('#comboPreview').innerHTML = '拟锁定 <strong>' + money(capTotal) + '</strong>　·　试算' + (discountOver ? '：直降超出子额度，请调高上限。' : '折后成交 <strong>' + money(net) + '</strong>，本单预计季返 <strong>' + money(projected) + '</strong>。') + '<small class="hint" style="display:block">按本单净额试算，实际返利按季度累计；试算不扣预算。' + (disc && !eligible ? '该客户已有发货记录，首单优惠不生效。' : '') + (rebate ? ' 季返有效期须在同一自然季度，跨季另开。' : '') + '</small>';
      hint.innerHTML = escape(p.name) + ' · 普通可用 ' + money(p.free ?? p.available) + '<br>' + endUserSummary(s, c);
    } else if (local.op === 'newExpense') {
      const applicable = val('type') === '陈列费用' ? policiesFor(s, c).flatMap(pol => pol.items.filter(i => i.type === 'display').map(i => ({
        pol,
        i
      }))) : [];
      const srcOpts = applicable.map(({
        pol,
        i
      }) => customOpt(pol.id + '|' + i.id, pol.name + ' / ' + i.name + ' · ' + money(i.available))).join('') + customOpt('', '独立资金池');
      replaceOpts('source', srcOpts, true);
      const active = Boolean(val('source'));
      node('poolId').closest('label').hidden = active;
      node('transferId').closest('label').hidden = active;
      node('overrideReason').closest('label').hidden = active || !applicable.length;
      replaceOpts('transferId', fundingOptions(s, p.id));
      hint.textContent = active ? '从已批准的政策额度预留，本池不再冻结第二次。' : p.name + ' · 普通可用 ' + money(p.free ?? p.available);
    } else if (local.op === 'newOrder') {
      const ps = policiesFor(s, c);
      replaceOpts('policyId', customOpt('', '按客户有效季返自动累计') + ps.map(x => customOpt(x.id, x.name)).join(''));
      const active = by(ps, val('policyId'));
      for (const [fieldName, type] of [['discountItemId', 'discount'], ['rebateItemId', 'rebate']]) replaceOpts(fieldName, customOpt('', type === 'rebate' ? '自动按客户有效季返累计' : '不使用') + (active?.items || []).filter(i => i.type === type).map(i => customOpt(i.id, i.name + ' · ' + i.rate / 100 + '%')).join(''));
      const gross = amt(val('gross')),
        di = active?.items.find(i => i.id === val('discountItemId')),
        discount = di ? Math.round(gross * di.rate / 10000) : 0;
      hint.textContent = '预计折后净额 ' + money(gross - discount) + ' · 预计入池 ' + money(Math.round((gross - discount) * 0.03)) + '（演示入池率 3%）。符合已开季返的发货自动累计。';
    } else if (local.op === 'newTransfer') {
      const from = pool(s, val('fromId'));
      hint.textContent = from.name + ' · 可调出的普通额度 ' + money(from.free ?? from.available);
    }
  }
  function copyCombo() {
    const s = get(),
      p = by(s.policies, val('copyPolicy'));
    if (!p) return;
    node('name').value = p.name + '（新组合）';
    for (const c of formEl().querySelectorAll('[name="chosen"]')) {
      const i = p.items.find(it => it.templateId === c.value);
      c.checked = !!i;
      if (i) {
        node('cap_' + c.value).value = i.cap / 100;
        node('rate_' + c.value).value = i.rate / 100;
        if (node('threshold_' + c.value)) node('threshold_' + c.value).value = i.threshold / 100;
        if (node('shopCap_' + c.value)) node('shopCap_' + c.value).value = i.shopCap / 100;
      }
    }
  }
  const actionLabels = {
    approvePolicy: '批准开通',
    rejectPolicy: '驳回开通',
    expirePolicy: '终止新增权益',
    closePolicy: '结案释放',
    settleRebate: '确认返利结算',
    confirmRecovery: '确认追回',
    approveExpense: '批准申请',
    rejectExpense: '驳回或撤销',
    settleExpense: '核销费用',
    attachProof: '登记凭证',
    supplementExpense: '申请追加额度',
    approveSupplement: '批准追加额度',
    approveTransfer: '批准并划转',
    rejectTransfer: '驳回调拨',
    recoverTransfer: '收回专项余额',
    returnOrder: '登记退货',
    advanceDate: '推进演示日期',
    resetDemo: '重置演示数据'
  };
  const actBtn = (n, id, style = '') => btn('action', actionLabels[n], style, n + '|' + id);
  function detail(type, id) {
    const s = get();
    if (type === 'detailLedger') {
      const l = by(s.ledger, id);
      if (!l) return;
      show('资金流水明细', details([['动作', l.kind], ['流水号', l.id], ['资金池', pool(s, l.poolId).name], ['业务单号', l.sourceId], ['可用变动', money(l.deltaAvailable)], ['冻结变动', money(l.deltaFrozen)], ['净已用变动', money(l.deltaUsed)], ['业务日期', l.date], ['摘要', l.note]]), btn('close', '关闭'));
      return;
    }
    let d,
      body = '',
      acts = '';
    if (type === 'detailPolicy') {
      d = by(s.policies, id);
      const c = cur(s, d.customerId);
      body = details([['组合名称', d.name], ['经销商', c.name], ['状态', states[d.status]], ['有效期', d.start + ' 至 ' + d.end], ['出资池', pool(s, d.poolId).name], ['资金来源', d.transferId ? d.transferId + ' · ' + (by(s.transfers, d.transferId)?.purpose || '专项') : '普通预算'], ['补证宽限', d.graceDays + ' 天'], ['开通上限', money(d.cap)]]) + '<p class="inset">' + endUserSummary(s, c) + '</p>' + table('客户已开政策', ['政策', '上限', '可用', '在途', '净已用'], d.items.map(i => [stack(i.name, i.rate / 100 + '%'), out(i.cap), out(i.available), out(i.held), out(i.used)]));
      if (d.status === 'pending') acts = actBtn('rejectPolicy', id) + actBtn('approvePolicy', id, 'primary');
      if (['active', 'scheduled'].includes(d.status)) acts += actBtn('expirePolicy', id);
      if (d.status === 'expired') acts += actBtn('closePolicy', id, 'primary');
      for (const i of d.items.filter(i => i.type === 'rebate' && i.held > 0)) acts += actBtn('settleRebate', id + '|' + i.id);
      for (const r of (s.recoveries || []).filter(r => r.policyId === id && r.status === 'pending')) body += '<div class="inset rowBetween"><span>待追回 ' + money(r.amount) + ' · ' + escape(r.id) + '</span>' + actBtn('confirmRecovery', r.id) + '</div>';
    } else if (type === 'detailExpense') {
      d = by(s.expenses, id);
      body = details([['申请单', d.id], ['经销商', cur(s, d.customerId).name], ['费用类型', d.type], ['状态', states[d.status]], ['实际事项', d.fact], ['资金来源', d.policyId || d.transferId || pool(s, d.poolId).name], ['原始费用', money(d.gross)], ['申请承担', money(d.amount)], ['在途金额', money(d.held)], ['已核销', money(d.used)], ['已解冻', money(d.released)], ['凭证费用原值', d.proof ? money(d.proofGross ?? d.gross) : '待补证'], ['凭证 / 面额', d.proof ? d.proof + ' / ' + money(d.proofTotal) : '待补证'], ['执行门店', d.shop || '—'], ['期别', d.period || '—']]);
      if (d.exceptionPolicyId) body += details([['命中原政策', d.exceptionPolicyId], ['独立出资依据', d.overrideReason], ['例外复核', d.exceptionConfirmed ? '已确认' : '待确认']]);
      if (d.supplement) body += '<div class="inset">待补批 ' + money(d.supplement.amount) + ' · ' + escape(d.supplement.reason) + '</div>';
      if (['pending', 'approved', 'partial'].includes(d.status) && !d.used) acts += actBtn('attachProof', id);
      if (['pending', 'approved', 'partial'].includes(d.status) && !(d.used > 0)) acts += actBtn('rejectExpense', id);
      if (d.status === 'pending') acts += actBtn('approveExpense', id, 'primary');
      if (['approved', 'partial'].includes(d.status)) acts += (d.supplement ? actBtn('approveSupplement', id) : actBtn('supplementExpense', id)) + actBtn('settleExpense', id, 'primary');
    } else if (type === 'detailTransfer') {
      d = by(s.transfers, id);
      body = details([['调拨方式', d.mode === 'special' ? '专项调拨' : '普通调拨'], ['状态', states[d.status]], ['来源池', pool(s, d.fromId).name], ['目标池', pool(s, d.toId).name], ['调拨额', money(d.amount)], ['专项剩余', money(d.remaining)], ['已回收', money(d.recovered)], ['用途', d.purpose]]);
      if (d.status === 'pending') acts = actBtn('rejectTransfer', id) + actBtn('approveTransfer', id, 'primary');
      if (d.status === 'approved' && d.mode === 'special') acts = actBtn('recoverTransfer', id, 'primary');
    } else if (type === 'detailOrder') {
      d = by(s.orders, id);
      body = details([['订单', d.id], ['订单参考号', d.reference], ['经销商', cur(s, d.customerId).name], ['发货日', d.date], ['商品原额', money(d.gross)], ['实际折后净额', money(d.net)], ['已退原额', money(d.returned)], ['使用政策', d.policyId || '无']]) + table('订单预算分配', ['入账组织', '原入池金额', '已冲回'], (d.allocation || []).map(a => [escape(pool(s, a.poolId).name), out(a.amount), out(a.returned)]));
      if (d.gross > d.returned) acts = actBtn('returnOrder', id, 'primary');
    }
    if (d) {
      local.modal = type;
      show({
        detailPolicy: '政策开通详情',
        detailExpense: '费用申请详情',
        detailTransfer: '资金调拨详情',
        detailOrder: '订单详情'
      }[type], body, acts || btn('close', '关闭'), '', id);
    }
  }
  function actionForm(key) {
    const [op, id = '', itemId = ''] = key.split('|'),
      s = get(),
      e = by(s.expenses, id),
      o = by(s.orders, id);
    let fields = '',
      label = actionLabels[op],
      helper = '此操作将保存至本地演示台账。';
    if (op === 'attachProof') {
      fields = grid([field('凭证编号', inp('proof', e.proof, 'text', 'required')), field('整张凭证面额（元）', mInput('proofTotal', e.proofTotal / 100)), field('本笔凭证分摊的费用原值（元）', mInput('proofGross', (e.proofGross ?? e.gross) / 100), true)]);
      helper = '同一凭证按费用原值分摊；按有效分摊额和支持比例核定公司承担。';
    }
    if (op === 'returnOrder') fields = grid([field('退货参考号', inp('reference', '', 'text', 'required')), field('本次退货原额（元）', mInput('amount', (o.gross - o.returned) / 100))]);
    if (op === 'settleExpense') {
      fields = grid([field('本次核销（元）', mInput('amount', e.held / 100, '0')), field('结算方式', sel('final', customOpt('1', '末次核销，余款解冻') + customOpt('0', '分批核销，余款继续冻结')))]);
      helper = '当前预留 ' + money(e.held) + '，最终核准以执行凭证为依据。';
    }
    if (op === 'supplementExpense') fields = grid([field('新增申请额（元）', mInput('amount', '')), field('追加原因', inp('reason', '', 'text', 'required'))]);
    if (op === 'advanceDate') {
      fields = grid([field('演示业务日期', inp('date', s.date, 'date', 'required min="' + s.date + '"'), true)]);
      helper = '推进日期会更新待生效与到期政策，并影响补证宽限期。';
    }
    if (op === 'resetDemo') helper = '此操作将清除本浏览器中新增的演示记录，恢复初始样例。';
    if (op === 'approveExpense' && e.exceptionPolicyId) {
      helper = '本事项命中已有陈列政策。请核对独立预算的单独合同或其他批准依据。';
      fields = details([['原政策', e.exceptionPolicyId], ['例外申请依据', e.overrideReason]]) +
        '<label class="chk"><input type="checkbox" name="exceptionConfirmed" required> 已核对例外依据，确认独立出资</label>';
    }
    if (op === 'approvePolicy') helper = '系统将检查客户政策冲突和可用预算，并一次性冻结组合总额。';
    if (op === 'closePolicy') helper = '核对在途费用和返利后，将未使用金额原路释放。';
    if (op === 'expirePolicy') helper = '终止后停止新增权益，已发生的在途承诺继续办理。';
    if (op === 'recoverTransfer') helper = '关联业务结清后，将剩余专项余额退回来源池。';
    show(label, (id ? '<p class="caption">' + escape(id) + '</p>' : '') + '<div class="inset">' + helper + '</div>' + fields, footer(label), op, id);
    diag.dataset.itemId = itemId;
  }
  function payload() {
    const op = local.op;
    const fields = Object.fromEntries(new FormData(formEl()).entries());
    let p = {
      ...fields
    };
    if (op === 'approveExpense') p.exceptionConfirmed = fields.exceptionConfirmed === 'on';
    if (op === 'newPolicy') {
      p = {
        customerId: val('customerId'),
        poolId: val('poolId'),
        name: val('name').trim(),
        start: val('start'),
        end: val('end'),
        graceDays: Number(val('graceDays')),
        transferId: val('transferId'),
        items: [...formEl().querySelectorAll('[name="chosen"]:checked')].map(el => {
          const k = el.value;
          const it = {
            templateId: k,
            cap: amt(val('cap_' + k)),
            rate: amt(val('rate_' + k))
          };
          if (node('threshold_' + k)) it.threshold = amt(val('threshold_' + k));
          if (node('shopCap_' + k)) it.shopCap = amt(val('shopCap_' + k));
          return it;
        })
      };
    } else if (op === 'newExpense') {
      const [policyId, itemId] = val('source').split('|');
      p = {
        ...p,
        gross: amt(p.gross),
        amount: amt(p.amount),
        policyId: policyId || '',
        itemId: itemId || '',
        transferId: policyId ? '' : p.transferId
      };
      if (p.proofTotal) p.proofTotal = amt(p.proofTotal);else delete p.proofTotal;
      if (p.proofGross) p.proofGross = amt(p.proofGross);else delete p.proofGross;
      delete p.source;
    } else if (op === 'newTransfer' || op === 'returnOrder' || op === 'settleExpense' || op === 'supplementExpense') {
      p.amount = amt(p.amount);
      if (op === 'settleExpense') p.final = p.final === '1';
    } else if (op === 'newOrder') p.gross = amt(p.gross);else if (op === 'attachProof') {
      p.proofTotal = amt(p.proofTotal);
      p.proofGross = amt(p.proofGross);
    } else if (op === 'settleRebate') p.itemId = diag.dataset.itemId;
    if (local.id) p.id = local.id;
    return p;
  }
  function handleSubmit(ev) {
    ev.preventDefault();
    const op = local.op;
    if (!op) return;
    const el = formEl(),
      error = $('#error'),
      submit = $('[type=submit]', el);
    if (!submit || submit.disabled) return;
    const p = payload(),
      orig = submit.textContent;
    submit.disabled = true;
    submit.textContent = '处理中…';
    error.textContent = '';
    window.setTimeout(() => {
      try {
        const result = op === 'resetDemo' ? {
          ok: !!TGX.reset()
        } : TGX.act({
          newPolicy: 'submitPolicy',
          newExpense: 'submitExpense',
          newTransfer: 'submitTransfer',
          newOrder: 'shipOrder'
        }[op] || op, p);
        if (!result.ok) {
          error.textContent = result.error || '操作未完成，请检查输入后重试。';
          error.scrollIntoView({
            block: 'nearest'
          });
          return;
        }
        close();
        const dest = {
          newPolicy: 'policies',
          newExpense: 'expenses',
          newTransfer: 'transfers',
          newOrder: 'orders'
        }[op];
        if (dest) {
          local.sector = '全部';
          go(dest);
        } else render();
        msg((dest ? '已提交并保存' : '已完成') + (result.id ? ' · ' + result.id : ''));
      } catch (err) {
        error.textContent = '操作未完成：' + err.message;
      } finally {
        submit.disabled = false;
        submit.textContent = orig;
      }
    }, 65);
  }
  function handleDo(action, id) {
    const s = get();
    switch (action) {
      case 'menu':
        document.body.classList.toggle('menuOpen');
        return;
      case 'close':
        close();
        return;
      case 'newPolicy':
      case 'newOrder':
      case 'newExpense':
      case 'newTransfer':
        formNew(action, id);
        return;
      case 'detailLedger':
      case 'detailPolicy':
      case 'detailExpense':
      case 'detailTransfer':
      case 'detailOrder':
        detail(action, id);
        return;
      case 'action':
        actionForm(id);
        return;
      case 'poolTab':
        local.poolTab = id;
        local.q = '';
        render(true);
        return;
      case 'policyTab':
        local.policyTab = id;
        local.q = '';
        render(true);
        return;
      case 'pending':
        go(id);
        local.status = 'pending';
        render(true);
        return;
      case 'allLedger':
        go('pools');
        local.poolTab = 'ledger';
        render(true);
        return;
      case 'poolHistory':
        local.poolTab = 'ledger';
        local.pool = id;
        local.q = '';
        render(true);
        return;
      case 'settings':
        show('演示设置', details([['当前业务日期', s.date], ['持久化方式', '本浏览器本地存储']]) + '<div class="inset">内置客户、订单、费率与金额为演示数据。业务动作仅影响本浏览器。</div>', actBtn('resetDemo', '') + actBtn('advanceDate', '', 'primary'));
        return;
    }
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-go],[data-do]');
    if (!b) return;
    if (b.dataset.go) go(b.dataset.go);else handleDo(b.dataset.do, b.dataset.id || '');
  });
  document.addEventListener('change', ev => {
    const e = ev.target;
    if (e.closest('#form')) {
      if (e.name === 'copyPolicy') copyCombo();
      refreshForm();
      return;
    }
    if (e.id === 'sector') {
      local.sector = e.value;
      local.pool = '';
    } else if (e.id === 'poolSel') local.pool = e.value;else if (e.id === 'statusSel') local.status = e.value;else if (e.id === 'expenseType') local.expenseType = e.value;else return;
    render(true);
  });
  document.addEventListener('input', ev => {
    const e = ev.target;
    if (e.id === 'search') {
      const at = e.selectionStart;
      local.q = e.value;
      render(true);
      $('#search').focus();
      $('#search').setSelectionRange(at, at);
    } else if (e.closest('#form') && ['text', 'number', 'date'].includes(e.type)) refreshForm();
  });
  document.addEventListener('submit', ev => {
    if (ev.target.id === 'form') handleSubmit(ev);
  });
  diag.addEventListener('cancel', ev => {
    ev.preventDefault();
    close();
  });
  diag.addEventListener('click', ev => {
    if (ev.target === diag) {
      const r = diag.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) close();
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') document.body.classList.remove('menuOpen');
  });
  document.querySelector('aside').insertAdjacentHTML('afterend', '<button class="mobileShade" aria-label="收起导航" data-do="menu"></button>');
  const initial = location.hash.slice(1);
  if (nav[initial]) local.view = initial;
  render();
})();
