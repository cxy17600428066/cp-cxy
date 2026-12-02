function appendBookingProgress(id){
 const r=rows.find(row=>row.id===id);
 const transfer=r.type==='物资调拨';
 const stages=transfer?['待入园','已入园','已出库']:['待审核','待到仓','已到仓','作业中','待离场','已离场'];
 const actions={
  待审核:'等待仓库审核。',待到仓:'到仓后向门卫出示二维码。',已到仓:'等待仓库叫号。',排队中:'等待仓库叫号。',
  已叫号:'请前往指定月台。',作业中:'等待仓库完成装卸。',待离场:'向门卫出示同一张二维码，登记照片后离场。',
  已离场:'离场核验已完成。',待入园:'请向门卫出示调拨二维码。',已入园:'物资出库时再次向门卫出示同一张二维码。',
  已出库:'出库核验已完成。',异常:'请联系仓库处理异常。',已驳回:'请查看处理记录中的驳回原因。'
 };
 const current=r.status==='已叫号'?'作业中':r.status==='排队中'?'已到仓':r.status==='已完成'&&!transfer?'已离场':r.status;
 const position=stages.indexOf(current);
 const records=gateRecords().filter(record=>record.id===id);
 const gateStages={已到仓:'到仓核验',已离场:'离场核验',已入园:'入园核验',已出库:'出库核验'};
 const section=document.createElement('section');
 section.className='booking-gate-records';
 section.innerHTML='<h2>办理进度</h2><p><strong>'+esc(r.status)+'</strong> · '+esc(actions[r.status]||'请查看预约处理记录。')+'</p>';
 if(position>=0){
  const list=document.createElement('ol');
  list.className='booking-flow';
  stages.forEach((stage,index)=>{
   const item=document.createElement('li');
   const record=records.find(record=>record.stage===gateStages[stage]&&gateStages[stage]);
   if(index===position)item.setAttribute('aria-current','step');
   item.textContent=stage+' · '+(index===position?'当前':index<position?'已完成':'未开始');
   if(record)item.append(document.createElement('br'),escProgressText(record));
   list.append(item);
  });
  section.append(list);
 }
 const modal=document.querySelector('#modal');
 const host=modal.querySelector('.mobile-dialog-body')||modal;
 host.insertBefore(section,host.querySelector('.actions'));
}
function escProgressText(record){return document.createTextNode(record.guard+' · '+gateTime(record.time))}
const detailBeforeProgress=detail;
detail=function(id){detailBeforeProgress(id);appendBookingProgress(id)};
const passBeforeProgress=driverDetail;
driverDetail=function(id){passBeforeProgress(id);appendBookingProgress(id)};
