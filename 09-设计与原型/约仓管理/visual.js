const warehouses=JSON.parse(localStorage.getItem('warehouse-config-v1')||'null')||[{id:'east',name:'卓希工厂',parking:12,docks:3},{id:'cold',name:'卓希工厂 · 冷链仓',parking:8,docks:4},{id:'daily',name:'卓希工厂 · 日配仓',parking:6,docks:2}];let warehouseId='east';const maintenance=JSON.parse(localStorage.getItem('warehouse-maintenance')||'{}');
function warehouseRows(w){return rows.filter(r=>(r.warehouse||'east')===w.id)}
function spaces(w){let list=warehouseRows(w),waiting=list.filter(r=>['已到仓','排队中','待离场','异常'].includes(r.status)),working=list.filter(r=>['已叫号','作业中'].includes(r.status));let make=(kind,count,cars)=>Array.from({length:count},(_,i)=>{let code=(kind==='停车位'?'P':'D')+String(i+1).padStart(2,'0'),r=kind==='停车位'?cars[i]:cars.find(r=>r.dock===String(i+1).padStart(2,'0')+'号月台');return {code,kind,r,blocked:!r&&maintenance[w.id+code]}});return [...make('装卸月台',w.docks,working),...make('停车位',w.parking,waiting)]}
function summary(w){let s=spaces(w);return {free:s.filter(x=>!x.r&&!x.blocked).length,used:s.filter(x=>x.r).length,blocked:s.filter(x=>x.blocked).length,total:s.length}}
function selectWarehouse(id){warehouseId=id;render()}
function visualContent(){const w=warehouses.find(w=>w.id===warehouseId),s=spaces(w),sum=summary(w),list=warehouseRows(w);return `<div class="notice">可视化演示 · 卓希工厂关联现有预约；冷链仓、日配仓为未接入数据的空仓示例。停车位按现场队列自动展示示意位置，实际定位需门岗分配或设备接入。统计为当前快照。</div><div class="warehouse-switch">${warehouses.map(x=>{let n=summary(x);return `<button class="${x.id===w.id?'active':''}" onclick="selectWarehouse('${x.id}')"><b>${x.name}</b><span>停车位 ${x.parking} · 月台 ${x.docks}</span><strong>可用 ${n.free} / ${n.total}</strong></button>`}).join('')}</div><div class="stats">${[['停车位剩余',s.filter(x=>x.kind==='停车位'&&!x.r&&!x.blocked).length],['月台可用',s.filter(x=>x.kind==='装卸月台'&&!x.r&&!x.blocked).length],['现场车辆',list.filter(r=>['已到仓','排队中','已叫号','作业中','待离场','异常'].includes(r.status)).length],['停用位置',sum.blocked]].map(([t,n])=>`<div class="card"><span class="muted">${t}</span><b class="number">${n}</b></div>`).join('')}</div>${page==='数据统计'?`<div class="panel"><h2>各仓位置使用情况</h2><p>使用率 = 已占用位置 ÷ 全部位置；停用位置单列，非剩余可用位置。</p>${warehouses.map(x=>{let n=summary(x);return `<div class="line"><b>${x.name}</b><span>占用 ${n.used} · 空闲 ${n.free} · 停用 ${n.blocked} / 总计 ${n.total}</span></div><div class="progress"><i style="width:${n.used/n.total*100}%"></i></div>`}).join('')}</div>`:''}<div class="visual-layout"><div class="panel"><div class="heading"><div><h2>${w.name} · ${page==='月台作业'?'装卸作业图':'现场位置图'}</h2><span class="muted">点击位置查看车辆或调整可用状态</span></div><div class="legend">□ 空闲　▣ 占用　⊘ 停用</div></div><div class="warehouse-building">▥ ${w.name} / 装卸作业区</div>${['装卸月台','停车位'].map(kind=>`<h2 style="margin-top:24px">${kind} <small>剩余 ${s.filter(x=>x.kind===kind&&!x.r&&!x.blocked).length} / ${s.filter(x=>x.kind===kind).length}</small></h2><div class="space-grid">${s.filter(x=>x.kind===kind).map(x=>`<button class="space ${x.r?'occupied':x.blocked?'blocked':'free'}" onclick="spaceDetail('${x.code}')"><strong>${x.code}</strong><span>${x.r?esc(x.r.plate):x.blocked?'⊘ 已停用':'□ 空闲'}</span><small>${x.r?esc(x.r.status):x.blocked?'暂不可分配':'可分配'}</small></button>`).join('')}</div>${kind==='装卸月台'?'<div class="driveway">← 行车通道 · 保持畅通 →</div>':''}`).join('')}</div><div class="panel"><h2>现场车辆队列</h2>${list.filter(r=>['已到仓','排队中','已叫号','作业中','待离场','异常'].includes(r.status)).map(r=>`<div class="queue-item"><div class="line"><b>${esc(r.plate)}</b>${badge(r.status)}</div><p>${esc(r.type)} · ${esc(r.driver)}<br>${r.dock}</p><button onclick="detail('${r.id}')">查看 / 处理</button></div>`).join('')||'<div class="empty">暂无现场车辆</div>'}<p>采购入仓、到仓取货均展示；完成离场后释放位置。</p></div></div>`}
function spaceDetail(code){let w=warehouses.find(w=>w.id===warehouseId),x=spaces(w).find(x=>x.code===code);if(x.r){detail(x.r.id);return}if(x.kind==='装卸月台'&&!x.blocked&&w.enabled!==false){openDockCall(w,code);return}open(`<h2>${w.name} · ${x.kind} ${code}</h2><div class="notice">${x.blocked?'停用中，暂不可使用':'位置空闲，可用于后续车辆调度'}</div><p>停用可用于维修、封闭等情况。已有车辆的位置需先完成车辆处理后才能停用。</p><div class="actions"><button onclick="closeModal()">关闭</button><button class="primary" onclick="toggleSpace('${code}')">${x.blocked?'恢复可用':'停用位置'}</button></div>`)}
function toggleSpace(code){let k=warehouseId+code;maintenance[k]=!maintenance[k];localStorage.setItem('warehouse-maintenance',JSON.stringify(maintenance));if(typeof recordConfigOperation==='function')recordConfigOperation((maintenance[k]?'停用位置：':'恢复位置：')+warehouseId+' '+code);closeModal();render();msg('位置状态已更新')}
const originalContent=content;content=function(){if(['今日工作台','月台作业','数据统计'].includes(page))return visualContent();return originalContent()};render();

function openDockCall(warehouse,code){
 const dock=code.slice(1)+'号月台';
 const candidates=warehouseRows(warehouse).filter(r=>r.type!=='物资调拨'&&['已到仓','排队中'].includes(r.status));
 open(`<h2>${esc(warehouse.name)} · ${esc(dock)}</h2>
 <p class="notice">月台空闲，可选择现场车辆叫号。</p>
 <form id="dock-call-form">
 ${candidates.length?`<label>选择车辆<select name="vehicle" required>
 <option value="">请选择已到仓或排队中的车辆</option>
 ${candidates.map(r=>`<option value="${esc(r.id)}">${esc(r.plate)} · ${esc(r.driver)} · ${esc(r.status)}</option>`).join('')}
 </select></label>`:'<p>当前仓库暂无可叫号车辆。车辆到仓后可在此分配月台。</p>'}
 <p id="dock-call-error" class="error" role="alert"></p>
 <div class="actions"><button type="button" onclick="closeModal()">关闭</button><button type="button" id="disable-empty-dock">停用月台</button>${candidates.length?'<button class="primary">确认叫号</button>':''}</div>
 </form>`);
 $('#disable-empty-dock').onclick=()=>{
  const slot=spaces(warehouse).find(x=>x.code===code);
  if(warehouseId!==warehouse.id||!slot||slot.r||slot.blocked){
   $('#dock-call-error').textContent='月台状态已变化，请关闭后重试。';return;
  }
  toggleSpace(code);
 };
 $('#dock-call-form').onsubmit=event=>{
  event.preventDefault();
  if(!candidates.length)return;
  const id=event.currentTarget.elements.vehicle.value;
  if(warehouseId!==warehouse.id||!warehouseRows(warehouse).some(r=>r.id===id)){
   $('#dock-call-error').textContent='请选择当前仓库的车辆。';return;
  }
  assign(id,dock);
 };
}
