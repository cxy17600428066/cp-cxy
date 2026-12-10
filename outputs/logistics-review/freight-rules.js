const freightRulePage = {product:'sfNormal', city:'上海市', district:'闵行区', gross:50, volume:0.16, warehouse:false, filter:'all'};
const rateTable = {scope:'city', search:'', page:1, edit:null};
const rateTablePageSize = 8;
const freightRuleFamilies = {
  normal:{formula:'首重费 + 超出首重的重量 × 对应重量段单价', entry:'60 元 / 票 / 地址'},
  sfCold:{formula:'标快运输费 × 0.62', entry:'0.2 元/kg，最低 100 元、最高 800 元'},
  sfPort:{formula:'到港运输费 × 0.62 + 区县配送费', entry:'0.2 元/kg，最低 100 元、最高 800 元'},
  zto:{formula:'港到港运输费 + 区县配送费', entry:'100 元/吨'}
};
const freightRuleOptions = {
  kyMode:['起重与首重', {first50:'50 kg 作为首重', first1:'1 kg 首重，起重为最低计费重量'}],
  sfMode:['起重与首重', {first50:'50 kg 作为首重', first1:'1 kg 首重，起重为最低计费重量'}],
  rounding:['计费重进位', {ceil:'向上进位至 1 kg', exact:'按原始重量计算'}],
  discountFloor:['折扣与最低运费', {before:'先取最低运费，再乘 0.62', after:'先乘 0.62，再取最低运费'}],
  entryBasis:['入仓费计重', {actual:'按实际重量', bill:'按计费重量'}],
  ztoEntry:['不足一吨的入仓费', {proportional:'按吨数比例计费', ceil:'不足一吨按一吨'}]
};

function rateCityKey(city) {
  return String(city || '').trim().replace(/市$/, '');
}

function rateRouteKey(city, district = '') {
  return JSON.stringify([rateCityKey(city),district]);
}

function rateProductConfig(w, product) {
  const base = state.config;
  const profile = base.rateProducts?.[product.id];
  const routeHours = profile?.routes?.[rateRouteKey(w.city, w.district)]?.hours ??
    profile?.routes?.[rateRouteKey(w.city)]?.hours;
  return {...base, ...profile?.options, transit:{
    ...base.transit, [product.id]:routeHours ?? profile?.hours ?? base.transit?.[product.id]
  }};
}

function rateWorkbookRow(product, city, district) {
  return rateWorkbookRows(product, !!district).find(r => same(r[1],city) && (!district || r[2] === district));
}

function rateWorkbookRows(product, local) {
  const key = local ? (product.id === 'sfPort' ? 'sfDelivery' : 'ztoDelivery') :
    product.id === 'zto' ? 'ztoPort' : product.id;
  return RATE_DB[key];
}

function rateSavedRow(product, city, district) {
  const source = rateWorkbookRow(product, city, district);
  if (!source) return undefined;
  const saved = state.config.rateProducts?.[product.id]?.routes?.[rateRouteKey(city, district)]?.fields;
  if (!saved) return source;
  const row = [...source];
  for (const [i,value] of Object.entries(saved)) row[i] = value;
  return row;
}

function rateHasDistrict(product) {
  return ['sfPort','zto'].includes(product.id);
}

function rateProduct() {
  return PRODUCTS.find(p => p.id === freightRulePage.product);
}

function rateVisibleProducts() {
  return PRODUCTS.filter(p => freightRulePage.filter === 'all' || p.temp === freightRulePage.filter);
}

function rateDestinationCities() {
  const names = new Map();
  for (const product of PRODUCTS) for (const row of RATE_DB[product.id === 'zto' ? 'ztoPort' : product.id]) {
    const name = row[1].trim();
    const key = rateCityKey(name);
    if (!names.has(key) || name.endsWith('市')) names.set(key, name);
  }
  return [...names.values()].sort((a,b) => a.localeCompare(b,'zh'));
}

function rateChangeProduct(id) {
  if (rateTable.edit) {
    toast('请先保存或取消正在编辑的报价');
    return;
  }
  if (id !== freightRulePage.product) {
    rateTable.page = 1;
    if (!rateHasDistrict(PRODUCTS.find(p => p.id === id))) rateTable.scope = 'city';
  }
  freightRulePage.product = id;
  const region = $('rate-inspector');
  region.innerHTML = rateInspector();
  for (const button of $('rate-catalog').querySelectorAll('[data-rate-product]')) {
    button.setAttribute('aria-pressed', String(button.dataset.rateProduct === id));
  }
}

function rateChangeFilter(value) {
  if (rateTable.edit) {
    $('rate-catalog').querySelector('select').value = freightRulePage.filter;
    toast('请先保存或取消正在编辑的报价');
    return;
  }
  freightRulePage.filter = value;
  const list = rateVisibleProducts();
  if (!list.some(p => p.id === freightRulePage.product)) rateChangeProduct(list[0].id);
  $('rate-products').innerHTML = rateProductList();
}

function rateChangeCity(value) {
  const match = rateDestinationCities().find(city => same(city,value.trim()));
  if (!match) {
    const input = $('rate-city');
    input.setCustomValidity('请从城市列表选择收货城市');
    input.reportValidity();
    input.setCustomValidity('');
    $('rate-result').innerHTML = '<div class="rate-no-result"><b>请选择有效的收货城市</b><span>输入城市名称后，从候选列表中选择。</span></div>';
    return;
  }
  if (!same(match, freightRulePage.city)) freightRulePage.district = '';
  freightRulePage.city = match;
  $('rate-city').value = match;
  if ($('rate-district')) $('rate-district').innerHTML = rateDistrictOptions();
  rateUpdateResult();
}

function rateDistrictOptions() {
  return '<option value="">请选择区县</option>' + districts(freightRulePage.city).map(d =>
    `<option ${d === freightRulePage.district ? 'selected' : ''}>${esc(d)}</option>`).join('');
}

function rateProductList() {
  return rateVisibleProducts().map(p => `<button class="rate-product" type="button" data-rate-product="${p.id}"
    aria-pressed="${p.id === freightRulePage.product}" onclick="rateChangeProduct('${p.id}')">
    <b>${esc(p.name)}</b><small>${p.temp === 'normal' ? '常温' : '冷藏 / 冷冻'}</small></button>`).join('');
}

function rateInspector() {
  const p = rateProduct();
  const terms = freightRuleFamilies[p.temp === 'normal' ? 'normal' : p.id];
  const profile = state.config.rateProducts?.[p.id];
  const updated = profile?.updatedAt ? `<small>配置更新 ${fmt(profile.updatedAt)}</small>` : '';
  const district = rateHasDistrict(p) ? `<label>收货区县<select id="rate-district" onchange="freightRulePage.district=this.value;rateUpdateResult()">
    ${rateDistrictOptions()}</select></label>` : '';
  return `<div class="rate-product-head"><div><h2>${esc(p.name)}</h2><span class="muted">马鞍山市始发</span> ${updated}</div>
    <button onclick="openRateProductEditor()">维护产品参数</button></div>
    <div class="rate-contract">
      <div><small>运输计费</small><b>${terms.formula}</b></div>
      <div><small>体积重</small><b>体积（cm³）÷ ${p.divisor}</b></div>
      <div><small>入仓费</small><b>${terms.entry}</b></div>
    </div>
    ${rateTablePanel(p)}
    <section class="rate-trial" aria-label="线路试算">
      <div class="rate-section-title"><h3>线路试算</h3><small>计费重取实际重和体积重的较大值</small></div>
      <form class="rate-trial-fields" onsubmit="event.preventDefault();rateChangeCity(this.querySelector('#rate-city').value)">
        <label>收货城市<input id="rate-city" list="rate-cities" value="${esc(freightRulePage.city)}" required onchange="rateChangeCity(this.value)"></label>
        <datalist id="rate-cities">${rateDestinationCities().map(c => `<option value="${esc(c)}"></option>`).join('')}</datalist>
        ${district}
        <label>毛重（kg）<input id="rate-gross" type="number" min="0.01" step="any" value="${esc(freightRulePage.gross)}" oninput="rateTrialInput('gross',this)"></label>
        <label>体积（m³）<input id="rate-volume" type="number" min="0" step="any" value="${esc(freightRulePage.volume)}" oninput="rateTrialInput('volume',this)"></label>
        <label>配送要求<select id="rate-entry" onchange="freightRulePage.warehouse=this.value==='yes';rateUpdateResult()">
          <option value="no" ${freightRulePage.warehouse ? '' : 'selected'}>普通配送</option><option value="yes" ${freightRulePage.warehouse ? 'selected' : ''}>指定仓库入仓</option>
        </select></label>
      </form>
      <div id="rate-result" aria-live="polite">${rateTrialResult()}</div>
    </section>`;
}

function rateTrialInput(field, input) {
  freightRulePage[field] = input.value;
  rateUpdateResult();
}

function rateUpdateResult() {
  const result = $('rate-result');
  if (!result) return;
  result.innerHTML = same($('rate-city').value.trim(),freightRulePage.city) ? rateTrialResult() :
    '<div class="rate-no-result"><b>请选择有效的收货城市</b><span>输入城市名称后，从候选列表中选择。</span></div>';
}

function rateTrialResult() {
  const p = rateProduct();
  const {city,district,gross,volume,warehouse} = freightRulePage;
  const route = rateWorkbookRow(p,city);
  if (!route) return `<div class="rate-no-result"><b>无法配送</b><span>${esc(city)}未列入该产品的合作线路。</span></div>`;
  if (rateHasDistrict(p) && !district) return '<div class="rate-no-result"><b>请选择收货区县</b><span>该产品的配送费按区县计算。</span></div>';
  if (gross === '' || volume === '' || !(Number(gross) > 0) || !(Number(volume) >= 0)) {
    return '<div class="rate-no-result"><b>请填写有效的毛重和体积</b><span>毛重须大于零，体积可为零。</span></div>';
  }
  const q = orderBaseQuoteProducts({city,district,temp:p.temp,warehouse,totalGross:Number(gross),totalVolumeCm3:Number(volume)*1e6})
    .find(quote => quote.id === p.id);
  if (!q?.support) return `<div class="rate-no-result"><b>无法配送</b><span>${esc(q?.pending[0] || '合作配送表未覆盖该区县。')}</span></div>`;
  const parts = [['运输费',q.transport],['配送费',q.delivery],['入仓费',q.entry]];
  return `<div class="rate-result-top">
      <div class="rate-price"><small>预估总运费</small><strong>${money(q.total)}</strong>${q.demoPrice ? '<small>含演示计费参数</small>' : ''}</div>
      <div class="rate-result-parts">${parts.map(([name,value]) => `<div><small>${name}</small><b>${money(value)}</b></div>`).join('')}
      <div><small>预计运输</small><b>${q.transit} 小时${q.demoTransit ? ' <small>模拟</small>' : ''}</b></div></div>
    </div>
    <div class="rate-result-foot"><span>体积重 ${formatWeight(q.vol)} kg · 计费重 ${formatWeight(q.bill)} kg</span></div>
    <details class="workspace-disclosure rate-sources"><summary>计费依据</summary>
      <div>业务规则《物流计费明细.docx》<br>线路报价 ${esc(p.source)}
        ${state.config.rateProducts?.[p.id]?.routes?.[rateRouteKey(city)]?.fields ? '<br>本地维护过该城市运价' : ''}
        ${rateHasDistrict(p) && state.config.rateProducts?.[p.id]?.routes?.[rateRouteKey(city,district)]?.fields ? '<br>本地维护过该区县配送费' : ''}
        ${q.rows.map(([name,value]) => `<p>${esc(name)} · ${esc(value)}</p>`).join('')}</div></details>`;
}

function rateNumberField(key, label, value, attributes = '') {
  return `<label>${label}<input name="${key}" type="number" step="any" value="${esc(value ?? '')}" ${attributes} ${attributes.includes('min=') ? '' : 'min="0"'}></label>`;
}

function rateOptionKeys(product) {
  if (product.temp === 'normal') return [product.company === 'ky' ? 'kyMode' : 'sfMode','rounding'];
  return product.company === 'sf' ? ['rounding','discountFloor','entryBasis'] : ['entryBasis','ztoEntry'];
}

function saveRateProfile(productId, profile, message) {
  state.config.rateProducts ||= {};
  state.config.rateProducts[productId] = {...profile, updatedAt:now()};
  save();
  closeModal();
  rateChangeProduct(productId);
  toast(message);
}

function openRateProductEditor() {
  const p = rateProduct();
  const profile = state.config.rateProducts?.[p.id] || {};
  const keys = rateOptionKeys(p);
  const fields = keys.map(key => {
    const [label, choices] = freightRuleOptions[key];
    const inherited = choices[prototypeRateConfig(state.config)[key]];
    const current = profile.options?.[key] || '';
    return `<label>${label}<select name="${key}">
      <option value="">沿用当前默认 · ${esc(inherited)}</option>
      ${Object.entries(choices).map(([v,text]) => `<option value="${v}" ${v === current ? 'selected' : ''}>${text}</option>`).join('')}
    </select></label>`;
  }).join('');
  showModal('维护产品参数',p.name,
    `<form id="rate-edit" class="rate-edit-form" onsubmit="saveRateProductEditor(event,'${p.id}')">
      ${fields}${rateNumberField('hours','默认运输时长（小时）',profile.hours,
        `min="1" max="720" placeholder="${state.config.transit?.[p.id] || demoTransitHours[p.id]} 小时"`)}
      <p class="muted full">单独维护的线路时长优先。留空时沿用现有产品时长或演示值。</p>
    </form>`,
    '<button onclick="closeModal()">取消</button><button class="primary" type="submit" form="rate-edit">保存产品参数</button>');
}

function saveRateProductEditor(event,id) {
  event.preventDefault();
  if (!planner()) return;
  const p = PRODUCTS.find(p => p.id === id);
  const data = new FormData(event.currentTarget);
  const options = {...state.config.rateProducts?.[id]?.options};
  for (const key of rateOptionKeys(p)) {
    const value = data.get(key);
    if (value) options[key] = value;
    else delete options[key];
  }
  const hours = Number(data.get('hours')) || null;
  saveRateProfile(id,{...state.config.rateProducts?.[id],options,hours},'产品参数已保存，试算已更新');
}

function rateEditableFields(p, district) {
  if (district) {
    const base = [[3,'配送单价（元/kg）'],[4,'配送最低收费（元）'],[5,'2 吨内配送封顶（元）']];
    return p.id === 'sfPort' ? [...base,[6,'6 吨内配送封顶（元）']] : base;
  }
  if (p.temp === 'normal') return [[2,'首重价格（元）'],[3,'起重（kg）'],[4,'最低运费（元）'],
    ...['100 kg 及以下','100–300 kg','300–500 kg','500–1000 kg','1000 kg 以上'].map((name,i) => [i+5,name+'（元/kg）'])];
  const bands = p.id === 'sfCold' ? ['200 kg 及以下','200–500 kg','500 kg 以上'] : ['1 吨及以下','1–3 吨','3 吨以上'];
  const base = [[2,'最低运费（元）'], ...bands.map((name,i) => [i+3,name+'（元/kg）'])];
  return p.id === 'zto' ? base : [...base,[6,'第二档速算系数（元）'],[7,'第三档速算系数（元）']];
}

function openRateRouteEditor() {
  const p = rateProduct();
  const {city,district} = freightRulePage;
  const hasDistrict = rateHasDistrict(p);
  const route = rateSavedRow(p,city);
  const local = hasDistrict ? rateSavedRow(p,city,district) : null;
  if (!route || (hasDistrict && !local)) return;
  const profile = state.config.rateProducts?.[p.id];
  const routeTarget = hasDistrict ? district : '';
  const savedHours = profile?.routes?.[rateRouteKey(city,routeTarget)]?.hours;
  const fields = (scope,row,d) => rateEditableFields(p,d)
    .map(([i,title]) => rateNumberField(scope+i,title,row[i],i === 4 && !d && p.temp === 'normal' ? '' : 'required')).join('');
  showModal('维护线路报价',p.name+' · 马鞍山市至'+city+routeTarget,
    `<form id="rate-edit" onsubmit="saveRateRouteEditor(event)">
      <section class="rate-edit-section"><h3>${esc(city)} · 城市运输费</h3>
        ${hasDistrict ? '<p class="muted">城市运输费适用于该城市下的全部区县。</p>' : ''}
        <div class="rate-edit-form">${fields('city',route,'')}</div></section>
      ${local ? `<section class="rate-edit-section"><h3>${esc(district)} · 区县配送费</h3><div class="rate-edit-form">${fields('district',local,district)}</div></section>` : ''}
      <div class="rate-edit-form">${rateNumberField('hours','线路运输时长（小时）',savedHours,'min="1" max="720" placeholder="留空沿用产品默认"')}</div>
      <p id="rate-edit-error" class="err" role="alert"></p>
    </form>`,
    '<button onclick="closeModal()">取消</button><button class="primary" type="submit" form="rate-edit">保存线路报价</button>');
}

function saveRateRouteEditor(event) {
  event.preventDefault();
  if (!planner()) return;
  const p = rateProduct();
  const {city,district} = freightRulePage;
  const data = new FormData(event.currentTarget);
  const routeTarget = rateHasDistrict(p) ? district : '';
  const profile = state.config.rateProducts?.[p.id] || {};
  const routes = {...profile.routes};
  const cityKey = rateRouteKey(city);
  const targetKey = rateRouteKey(city,routeTarget);
  const collect = (scope,d) => Object.fromEntries(rateEditableFields(p,d).map(([i]) => {
    const value = data.get(scope+i);
    return [i,value === '' ? null : Number(value)];
  }));
  const cityFields = collect('city','');
  if (routeTarget) {
    const local = collect('district',routeTarget);
    if (!(local[3] > 0) || local[5] < local[4] || (p.id === 'sfPort' && local[6] < local[5])) {
      $('rate-edit-error').textContent = '配送单价须大于零，配送封顶须不低于最低收费，并随重量档位递增。';
      return;
    }
    routes[targetKey] = {...routes[targetKey],fields:local};
  }
  routes[cityKey] = {...routes[cityKey],fields:cityFields};
  routes[targetKey] = {...routes[targetKey],hours:Number(data.get('hours')) || null};
  saveRateProfile(p.id,{...profile,routes},'线路报价已保存，试算已更新');
}

function openRateTimingEditor() {
  const timing = [['process','仓库处理时间（小时）'],['buffer','到货安全缓冲（小时）'],['warn','提前预警时间（小时）']];
  showModal('发货时效设置','适用于所有物流产品',
    `<form id="rate-edit" class="rate-edit-form" onsubmit="saveRateTimingEditor(event)">
      ${timing.map(([key,label]) => rateNumberField(key,label,state.config[key],'max="720" required')).join('')}
      <p class="muted full">最晚发货时间按客户到货时间减去运输时长和安全缓冲计算。</p>
    </form>`,
    '<button onclick="closeModal()">取消</button><button class="primary" type="submit" form="rate-edit">保存时效设置</button>');
}

function saveRateTimingEditor(event) {
  event.preventDefault();
  if (!planner()) return;
  const data = new FormData(event.currentTarget);
  for (const key of ['process','buffer','warn']) state.config[key] = Number(data.get(key));
  save();
  closeModal();
  toast('发货时效设置已保存');
}

rulesView = function() {
  return workspaceHeading('运费规则', '按物流产品查看规则、维护参数并验证报价。',
    '<button onclick="openRateTimingEditor()">发货时效设置</button>') + `
    <div class="rate-workspace">
      <section id="rate-catalog" class="panel rate-catalog" aria-label="物流产品">
        <div class="rate-catalog-head"><h2>物流产品</h2>${workspaceSelect('筛选物流温层',freightRulePage.filter,[['all','全部温层'],['normal','常温'],['cold','冷运']],'rateChangeFilter(this.value)')}</div>
        <div id="rate-products" class="rate-products">${rateProductList()}</div>
      </section>
      <section id="rate-inspector" class="panel rate-inspector" aria-label="计费规则与试算">${rateInspector()}</section>
    </div>
    <footer class="rate-page-footer"><span>Word 业务规则优先，线路单价取合作报价表，缺省参数标记为演示值。</span>
      <button class="link" onclick="resetAsk()">重置演示数据</button></footer>`;
};
