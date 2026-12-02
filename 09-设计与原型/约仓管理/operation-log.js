let operationQuery='', operationCategory='';
menus.push('操作日志');

function operationActor(){
 if(mode==='pc')return '仓库管理员（演示）';
 return window.internalPortal?'内部人员（演示）':role+'（演示）';
}

const saveBeforeOperationLog=save;
const knownOperationCounts=new Map(rows.map(r=>[r.id,(r.logs||[]).length]));
save=function(){
 const changed=[];
 for(const r of rows){
  const start=knownOperationCounts.get(r.id)||0;
  if(start>=(r.logs||[]).length)continue;
  r.logMeta ||= {};
  for(let i=start;i<r.logs.length;i++){
   r.logMeta[i]={time:new Date().toISOString(),actor:operationActor()};
  }
  changed.push(r);
 }
 saveBeforeOperationLog();
 changed.forEach(r=>knownOperationCounts.set(r.id,r.logs.length));
};

function recordConfigOperation(action){
 try{
  const entries=JSON.parse(localStorage.getItem('warehouse-config-operations')||'[]');
  entries.unshift({action,actor:operationActor(),time:new Date().toISOString()});
  localStorage.setItem('warehouse-config-operations',JSON.stringify(entries));
 }catch{msg('配置已保存，操作日志写入失败。')}
}

function operationEntries(){
 const bookings=rows.flatMap(r=>(r.logs||[]).map((action,index)=>({
  ...r.logMeta?.[index],id:r.id,action,category:'预约处理'
 })));
 const gate=gateRecords().map(r=>({
  id:r.id,action:gateStageLabel(r),actor:r.guard,time:r.time,category:'门卫核验'
 }));
 let configs=[];
 try{configs=JSON.parse(localStorage.getItem('warehouse-config-operations')||'[]')}catch{}
 return [...bookings,...gate,...configs.map(r=>({...r,category:'配置变更'}))]
  .sort((a,b)=>(b.time||'').localeCompare(a.time||''));
}

const beforeOperationContent=content;
content=function(){
 if(page!=='操作日志')return beforeOperationContent();
 const matches=operationEntries().filter(r=>
  (!operationCategory||r.category===operationCategory)&&
  [r.id,r.action,r.actor].some(value=>String(value||'').toLowerCase().includes(operationQuery.toLowerCase()))
 );
 return `<div class="panel"><div class="heading"><h2>操作记录</h2><span class="muted">${matches.length} 条</span></div>
 <form class="toolbar" onsubmit="event.preventDefault();operationQuery=this.elements.term.value.trim();operationCategory=this.elements.category.value;render()">
 <input name="term" aria-label="搜索操作日志" placeholder="预约编号、操作内容或操作人" value="${esc(operationQuery)}">
 <select name="category" aria-label="日志类别"><option value="">全部类别</option>${['预约处理','门卫核验','配置变更'].map(t=>`<option ${t===operationCategory?'selected':''}>${t}</option>`).join('')}</select>
 <button class="primary">查询</button><button type="button" onclick="operationQuery='';operationCategory='';render()">重置</button>
 </form><div class="tablewrap"><table><thead><tr><th>时间</th><th>类别</th><th>操作内容</th><th>操作人</th><th>关联预约</th></tr></thead><tbody>
 ${matches.map(r=>`<tr><td>${r.time?esc(gateTime(r.time)):'未记录'}</td><td>${r.category}</td><td style="white-space:normal;overflow-wrap:anywhere">${esc(r.action)}</td><td>${esc(r.actor||'未记录')}</td><td>${rows.some(b=>b.id===r.id)?`<button type="button" data-operation-booking="${esc(r.id)}">${esc(r.id)}</button>`:esc(r.id||'—')}</td></tr>`).join('')}
 </tbody></table>${matches.length?'':'<div class="empty">暂无符合条件的日志。</div>'}</div></div>`;
};
const beforeOperationRender=render;
render=function(){
 beforeOperationRender();
 if(mode!=='pc'||page!=='操作日志')return;
 const heading=document.querySelector('main>.heading');
 heading.innerHTML='<div><h1>操作日志</h1><span class="muted">查看当前浏览器记录的业务操作</span></div>';
 document.querySelectorAll('[data-operation-booking]').forEach(button=>{
  button.onclick=()=>detail(button.dataset.operationBooking);
 });
};
window.addEventListener('storage',event=>{
 if(event.key===key)rows.forEach(r=>knownOperationCounts.set(r.id,(r.logs||[]).length));
 if(mode==='pc'&&page==='操作日志'&&['warehouse-gate-records','warehouse-config-operations'].includes(event.key))render();
});
render();
