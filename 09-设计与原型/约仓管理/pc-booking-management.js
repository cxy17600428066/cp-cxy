let managedType='';
const beforeManagedContent=content;content=function(){if(page!=='预约管理')return beforeManagedContent();const list=rows.filter(r=>(!managedType||r.type===managedType)&&(!filter||r.status===filter)&&(!query||[r.id,r.plate,r.driver,r.transferNo,r.department,r.operator,r.goods].join(' ').toLowerCase().includes(query.toLowerCase())));const warehouseName=id=>warehouses.find(w=>w.id===id)?.name||id||'卓希工厂';return `<div class="notice">统一管理到仓预约与内部物资调拨。内部调拨由门卫分别确认入园和出库。</div><section class="panel"><div class="heading"><h2>预约与调拨记录</h2><span class="muted">${list.length} 条</span></div><div class="toolbar"><select aria-label="业务类型" onchange="managedType=this.value;filter='';render()"><option value="">全部业务</option>${['采购入仓','到仓取货','物资调拨'].map(t=>`<option ${managedType===t?'selected':''}>${t}</option>`).join('')}</select><input aria-label="搜索预约或调拨" placeholder="预约号 / 调拨单号 / 部门 / 经办人 / 车牌" value="${esc(query)}" onchange="query=this.value.trim();render()"><select aria-label="业务状态" onchange="filter=this.value;render()"><option value="">全部状态</option>${['待入园','已入园','已出库','待审核','待到仓','已到仓','排队中','已叫号','作业中','待离场','已离场','已完成','已取消','已驳回','异常'].map(t=>`<option ${filter===t?'selected':''}>${t}</option>`).join('')}</select><button onclick="managedType='';filter='';query='';render()">重置筛选</button><button onclick="refreshManagedRows()">刷新数据</button></div><div class="tablewrap"><table><thead><tr><th>预约编号 / 调拨单号</th><th>业务类型</th><th>仓库 / 调拨方向</th><th>人员信息</th><th>预约时间</th><th>状态</th><th>操作</th></tr></thead><tbody>${list.map((r,i)=>{const internal=r.type==='物资调拨';return `<tr><td><b>${esc(internal?r.transferNo||r.id:r.id)}</b>${internal?'<br><small>'+esc(r.id)+'</small>':''}</td><td>${esc(r.type)}</td><td>${internal?esc(warehouseName(r.sourceWarehouse))+' → '+esc(warehouseName(r.warehouse)):esc(warehouseName(r.warehouse))}</td><td>${internal?esc(r.department)+'<br>经办人：'+esc(r.operator):esc(r.plate)+'<br>'+esc(r.driver)}</td><td>${esc(r.date)}<br>${esc(r.slot)}</td><td>${badge(r.status)}</td><td><button data-managed-index="${i}">${internal?'调拨详情 / 核验码':'预约详情'}</button></td></tr>`}).join('')}</tbody></table>${list.length?'':'<div class="empty">暂无匹配记录。可调整筛选，或在内部入口提交物资调拨。</div>'}</div></section>`};
function refreshManagedRows(){try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(Array.isArray(saved))rows=saved;syncTransferStages();render()}catch{msg('读取失败，请重试')}}
const beforeManagedRender=render;render=function(){beforeManagedRender();if(mode==='pc'&&page==='预约管理'){const list=rows.filter(r=>(!managedType||r.type===managedType)&&(!filter||r.status===filter)&&(!query||[r.id,r.plate,r.driver,r.transferNo,r.department,r.operator,r.goods].join(' ').toLowerCase().includes(query.toLowerCase())));document.querySelectorAll('[data-managed-index]').forEach(button=>button.onclick=()=>detail(list[Number(button.dataset.managedIndex)].id));const subtitle=document.querySelector('main>.heading .muted');if(subtitle)subtitle.textContent='到仓预约与内部物资调拨统一管理'}};
window.addEventListener('storage',e=>{if(e.key===key&&mode==='pc')refreshManagedRows()});render();
function syncTransferStages(){
 const records=gateRecords();
 for(const r of rows.filter(r=>r.type!=='物资调拨')){
  if(records.some(record=>record.id===r.id&&record.stage==='离场核验'))r.status='已离场';
  else if(r.status==='待到仓'&&records.some(record=>record.id===r.id&&record.stage==='到仓核验'))r.status='已到仓';
 }
 for(const r of rows.filter(r=>r.type==='物资调拨')){
  const history=records.filter(record=>record.id===r.id);
  if(r.status==='已核验'||history.some(record=>record.stage==='出库核验'||!record.stage))r.status='已出库';
  else if(history.some(record=>record.stage==='入园核验'))r.status='已入园';
  else if(['待审核','待到仓','待核验'].includes(r.status))r.status='待入园';
 }
}
syncTransferStages();
window.addEventListener('storage',event=>{if(event.key==='warehouse-gate-records')refreshManagedRows()});
const transferDetailWithStages=internalTransferDetail;
internalTransferDetail=function(id){
 transferDetailWithStages(id);
 const history=gateRecords().map((record,index)=>({...record,index})).filter(record=>record.id===id);
 const host=document.querySelector('.mobile-dialog-body')||document.querySelector('#modal');
 const section=document.createElement('section');
 section.className='booking-gate-records';
 section.innerHTML='<h2>门卫核验记录</h2>'+['入园核验','出库核验'].map(stage=>{
  const record=history.find(r=>(r.stage||'出库核验')===stage);
  return '<div class="line"><b>'+stage+'</b><span>'+(record?esc(record.guard)+' · '+esc(gateTime(record.time)):'暂无记录')+'</span>'+(record&&mode==='pc'?'<button onclick="gateRecordDetail('+record.index+')">查看记录</button>':'')+'</div>';
 }).join('');
 host.insertBefore(section,host.querySelector('.actions'));
};
render();
