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

function appendReservationOperations(id){
 const reservation=rows.find(r=>r.id===id);
 if(!reservation)return;
 const modal=document.querySelector('#modal');
 const section=document.createElement('section');
 section.className='booking-gate-records';
 const actions=(reservation.logs||[]).map((action,index)=>({
  ...reservation.logMeta?.[index],action,index
 }));
 for(const record of gateRecords().filter(r=>r.id===id)){
  actions.push({action:gateStageLabel(record),actor:record.guard,time:record.time});
 }
 actions.sort((a,b)=>(b.time||'').localeCompare(a.time||'')||(b.index??0)-(a.index??0));
 section.innerHTML=`<h2>操作日志 <small>${actions.length} 条</small></h2>${actions.length?`<ol class="booking-flow">${actions.map(entry=>`<li><strong>${esc(entry.action)}</strong><br><span class="muted">${esc(entry.actor||'操作人未记录')} · ${entry.time?esc(gateTime(entry.time)):'时间未记录'}</span></li>`).join('')}</ol>`:'<p>暂无操作日志</p>'}`;
 modal.insertBefore(section,modal.querySelector('.actions'));
}

const detailBeforeOperations=detail;
detail=function(id){
 detailBeforeOperations(id);
 if(mode==='pc')appendReservationOperations(id);
};

window.addEventListener('storage',event=>{
 if(event.key!==key)return;
 rows.forEach(r=>knownOperationCounts.set(r.id,(r.logs||[]).length));
});
