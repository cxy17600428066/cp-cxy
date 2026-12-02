// 兼容旧版浏览器中的预约类型名称。
let pickupTypesUpdated=false;
rows.forEach(r=>{if(['取货入仓','提货出仓'].includes(r.type)){r.type='到仓取货';pickupTypesUpdated=true}});
if(pickupTypesUpdated)save();
// 调度测试批次：只补充一次，保留用户后续流转结果。
if(!localStorage.getItem(key+'-dispatch-demo-v2')){
 const samples=[
 ['YCTEST201','沪A·59327','郑师傅','排队中','采购入仓'],
 ['YCTEST202','苏F·82761','吴师傅','排队中','到仓取货'],
 ['YCTEST203','浙B·21685','孙师傅','待离场','采购入仓'],
 ['YCTEST204','皖K·63918','马师傅','异常','采购入仓'],
 ['YCTEST205','沪C·78256','何师傅','待到仓','到仓取货'],
 ['YCTEST206','苏D·45192','高师傅','已叫号','采购入仓'],
 ['YCTEST207','浙F·90835','罗师傅','作业中','到仓取货'],
 ['YCTEST208','皖B·37529','梁师傅','待审核','采购入仓']
 ];
 const w=warehouses.find(w=>w.id==='east');
 samples.forEach(([id,plate,driver,status,type],i)=>{
  if(rows.some(r=>r.id===id))return;
  let dock='未分配';
  if(['已叫号','作业中'].includes(status)){
   const free=w&&Array.from({length:w.docks},(_,j)=>String(j+1).padStart(2,'0')+'号月台').find(d=>!maintenance['eastD'+d.slice(0,2)]&&!warehouseRows(w).some(r=>r.dock===d&&['已叫号','作业中'].includes(r.status)));
   if(free)dock=free;else status='排队中';
  }
  rows.push({id,plate,driver,type,status,dock,warehouse:'east',company:'调度测试企业（示例）',phone:'',goods:'无骨鸡爪测试货物 · '+(i+2)+'托盘',date:'2026-11-06',slot:i%2?'14:00–15:00':'15:00–16:00',logs:['调度测试数据（非真实预约）','当前状态：'+status,...(status==='异常'?['测试异常：单据信息待核验，可恢复排队']:[])]});
 });
 save();localStorage.setItem(key+'-dispatch-demo-v2','1');
}
// 一次性补充等候区演示预约，沿用真实调度流程与统计口径。
if(!localStorage.getItem(key+'-waiting-demo-v1')){
 const demos=[['YCDEMO001','沪F·52683','陈师傅'],['YCDEMO002','苏B·31976','刘师傅'],['YCDEMO003','浙C·85726','周师傅']];
 demos.forEach(([id,plate,driver],i)=>{if(!rows.some(r=>r.id===id))rows.push({id,type:i===1?'到仓取货':'采购入仓',company:'等候区演示企业',warehouse:'east',plate,driver,phone:'',goods:'演示货物',date:'2026-10-30',slot:'10:00–11:00',status:'排队中',dock:'未分配',logs:['示例车辆已签到，等待叫号']})});
 save();localStorage.setItem(key+'-waiting-demo-v1','1');
}
let dispatchFilter='';
function truck(){return `<svg viewBox="0 0 64 140" aria-hidden="true"><defs><linearGradient id="trailer" x2="1" y2="0"><stop stop-color="#8b9aa5"/><stop offset=".18" stop-color="#eef1f2"/><stop offset=".7" stop-color="#cbd3d8"/><stop offset="1" stop-color="#71838e"/></linearGradient></defs><rect x="12" y="6" width="44" height="125" rx="5" fill="#000" opacity=".3"/><path d="M8 28v16m48-16v16M8 83v18m48-18v18M10 114v13m44-13v13" stroke="#101820" stroke-width="7"/><rect x="11" y="5" width="42" height="94" rx="2" fill="url(#trailer)" stroke="#667782"/><path d="M15 13h34M15 23h34M15 33h34M15 43h34M15 53h34M15 63h34M15 73h34M15 83h34M15 93h34" stroke="#899aa6" stroke-width=".7"/><path d="M15 9v84M49 9v84" stroke="#fff" opacity=".6"/><rect x="21" y="100" width="22" height="7" fill="#293a46"/><rect x="13" y="106" width="38" height="29" rx="6" fill="currentColor" stroke="#1e4558"/><path d="M18 111h28l-2 10H20z" fill="#173447"/><path d="M20 112h23" stroke="#c1e1ef" stroke-width="2"/><rect x="22" y="125" width="20" height="6" rx="2" fill="currentColor" stroke="#ffffff55"/><path d="M15 131h7m20 0h7" stroke="#fff1c2" stroke-width="3"/><path d="M9 114H5m50 0h4" stroke="#667d8a" stroke-width="2"/></svg>`}
function fullScreen(){if(!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>msg('当前浏览器不支持全屏，可使用 F11'));else document.exitFullscreen()}
menus.splice(0,menus.length,'调度中心','预约管理','时段与规则');
page='调度中心';
content=originalContent;
const originalButtons=buttons;buttons=function(r){if(mode==='pc'&&page==='预约管理'&&r.status!=='待审核')return '';return originalButtons(r)};
const baseRender=render;render=function(){document.body.classList.toggle('mobile-mode',mode==='mobile');const big=mode==='pc'&&page==='调度中心';document.body.classList.toggle('screen-mode',big);baseRender();if(big){const root=document.querySelector('main');root.innerHTML=dispatchScreen()}};
function dispatchScreen(){let w=warehouses.find(x=>x.id===warehouseId),s=spaces(w),n=summary(w),list=warehouseRows(w),onsite=list.filter(r=>['待到仓','已到仓','排队中','已叫号','作业中','待离场','异常'].includes(r.status));let cell=x=>`<button class="yard-slot ${x.r?'has-truck':x.blocked?'off':''}" onclick="spaceDetail('${x.code}')" aria-label="${x.code} ${x.r?esc(x.r.plate):x.blocked?'停用':'空闲'}"><span>${x.code}</span>${x.r?`<em class="slot-status ${x.r.status==='异常'?'is-alert':x.r.status==='作业中'?'is-working':''}">${esc(x.r.status)}</em>`:''}${x.r?truck():''}<small>${x.r?esc(x.r.plate):x.blocked?'⊘ 停用':'空闲'}</small></button>`;return `<div class="screen-title"><div><span class="live-dot"></span> 仿真调度 / 本地示例</div><h1>脱骨侠 · 卓希工厂调度中心</h1><div><time id="screen-time"></time><button onclick="nav('预约管理')">预约管理</button><button onclick="fullScreen()">全屏显示 ⛶</button></div></div><div class="screen-tabs"><span>车辆位置为示意，未接入 GPS / 道闸设备</span></div><div class="screen-kpis">${[['现场车辆',onsite.filter(r=>r.status!=='待到仓').length,'辆'],['剩余停车位',s.filter(x=>x.kind==='停车位'&&!x.r&&!x.blocked).length,'个'],['可用月台',s.filter(x=>x.kind==='装卸月台'&&!x.r&&!x.blocked).length,'个'],['待审核预约',list.filter(r=>r.status==='待审核').length,'单'],['停用位置',n.blocked,'个']].map(([t,v,u])=>`<div><span>${t}</span><strong>${v}<small>${u}</small></strong></div>`).join('')}</div><div class="dispatch-grid"><section class="screen-panel"><h2>各仓运行概览 <small>WAREHOUSES</small></h2>${warehouses.map(x=>{let a=summary(x);return `<button class="warehouse-tile ${w.id===x.id?'chosen':''}" onclick="selectWarehouse('${x.id}')"><b>▥ ${x.name}</b><span>${x.enabled===false?'仓库已停用':x.id==='east'?'示例预约已关联':'未接入 · 空仓示例'}</span><div class="capacity"><strong>${a.free}<small>剩余 / ${a.total}</small></strong><em>${Math.round(a.used/a.total*100)}% 占用</em></div><div class="screen-bar"><i style="width:${a.used/a.total*100}%"></i></div></button>`}).join('')}<h2 style="margin-top:24px">预约类型分布</h2>${['采购入仓','到仓取货'].map(t=>`<div class="type-line"><span>${t}</span><b>${list.filter(r=>r.type===t).length} 单</b></div>`).join('')}<p class="screen-hint">口径：当前本地全部示例预约<br>位置数 = 停车位 + 装卸月台</p></section><section class="screen-panel map-panel"><div class="map-heading"><h2>${w.name} · 场区调度图</h2><span>● 占用　<span style="color:#63bdb9">□ 空闲</span>　⊘ 停用</span></div><div class="yard-map"><div class="yard-building"><div>▥</div><strong>${w.name}</strong><span>WAREHOUSE / 装卸作业区</span><div class="roof-lines"><i></i><i></i><i></i><i></i></div><div class="building-facade">装卸作业区　/　LOADING BAY</div></div><div class="dock-apron"><span>月台前沿 · 倒车入位 / 保持安全距离</span><div class="dock-slots">${s.filter(x=>x.kind==='装卸月台').map(cell).join('')}</div></div><div class="yard-road"><span>入口 →</span><b>→　→　→　→　→</b><span>出口 →</span></div><div class="parking-label">P　车辆等候区 <small>车头方向 ↓ · 点击车辆查看调度详情</small></div><div class="parking-slots">${s.filter(x=>x.kind==='停车位').map(cell).join('')}</div><div class="yard-footer"><span class="gate-house">门岗<br><small>车辆核验</small></span><span class="crosswalk"></span><span class="gate-barrier">入口 ↓</span><span class="exit-sign">出口 ↑</span></div></div><div class="map-caption">场区布局示意 · 车辆按队列映射车位，非实际定位；月台关联作业分配记录。</div></section><section class="screen-panel"><h2>车辆调度 <small>${onsite.length} 辆（含待到仓）</small></h2><select aria-label="调度状态筛选" class="dispatch-filter" onchange="dispatchFilter=this.value;render()"><option value="">全部现场流程</option>${['待到仓','已到仓','排队中','已叫号','作业中','待离场','异常'].map(t=>`<option ${dispatchFilter===t?'selected':''}>${t}</option>`).join('')}</select>${onsite.filter(r=>!dispatchFilter||r.status===dispatchFilter).map((r,i)=>`<button class="dispatch-vehicle" onclick="detail('${r.id}')"><div><span class="queue-index">${String(i+1).padStart(2,'0')}</span><b>${esc(r.plate)}</b><span class="vehicle-state">${r.status}</span></div><p>${esc(r.type)} · ${esc(r.driver)}</p><small>${r.status==='待到仓'?'等待到仓签到':r.dock==='未分配'?'等候区 / 待调度':r.dock}　查看处理 →</small></button>`).join('')||'<div class="empty">暂无符合条件的车辆</div>'}<h2 style="margin-top:24px">调度提示</h2>${dispatchPendingReviews(list)}<div class="dispatch-alert">${n.free?'✓ 场区仍有可用位置。':'⚠ 场区无可用位置，请协调接待。'}</div><p class="screen-hint">点击车辆可叫号、开始作业、完成装卸及确认离场。离场后同步释放示意位置。</p></section></div>`}
setInterval(()=>{const el=document.querySelector('#screen-time');if(el)el.textContent=new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})},1000);render();

function dispatchPendingReviews(list){
 const pending=list.filter(r=>r.status==='待审核'&&r.type!=='物资调拨');
 if(!pending.length)return '<div class="dispatch-alert">✓ 当前仓库暂无待审核预约。</div>';
 return `<details class="dispatch-alert dispatch-review" open>
  <summary>待审核预约 · ${pending.length} 单</summary>
  ${pending.map(r=>`<article>
   <b>${esc(r.plate||r.id)}</b> · ${esc(r.type)}
   <div>${esc(r.driver)} · ${esc(r.date)} ${esc(r.slot)}</div>
   <button type="button" onclick="reviewDispatchBooking(${rows.indexOf(r)})">查看并审核</button>
  </article>`).join('')}
 </details>`;
}

function reviewDispatchBooking(index){
 const booking=rows[index];
 if(!booking||booking.status!=='待审核'||(booking.warehouse||'east')!==warehouseId){
  msg('预约状态已更新，请重新选择。');
  render();
  return;
 }
 detail(booking.id);
}
