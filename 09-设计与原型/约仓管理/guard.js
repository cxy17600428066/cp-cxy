const key='warehouse-prototype-v1',out=document.querySelector('#result'),err=document.querySelector('#error');let current=null,photos=[];
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function show(r){photos=[];current=r;err.textContent='';const active=(r.status==='待离场'||(r.type==='物资调拨'&&r.status==='已入园'));out.innerHTML=`<section><h2>预约信息</h2><p>请核对车牌、司机和货物后再登记出库。</p><dl>${[['预约编号',r.id],['预约仓库',guardWarehouseName(r)],['预约类型',r.type],['车牌',r.plate],['司机',r.driver],['预约时间',r.date+' '+r.slot],['预约状态',r.status],['货物',r.goods||'请现场核对']].map(([k,v])=>'<dt>'+k+'</dt><dd>'+safe(v)+'</dd>').join('')}</dl><p class="notice">${active?'可登记出库核验':'当前预约尚未完成作业，暂不能提交出库核验。请联系仓库处理。'}</p></section><section><h2>出库照片</h2><p>上传车牌、货物或装车情况照片，最多 4 张。</p><label>拍照<input id="camera" type="file" accept="image/*" capture="environment" ${active?'':'disabled'}></label><label>从相册选择<input id="files" type="file" accept="image/*" multiple ${active?'':'disabled'}></label><div id="previews"></div><p id="photo-error" role="alert"></p><button type="button" id="clear">清空照片</button><form id="verify"><label>核验人<input name="guard" required maxlength="40" autocomplete="name"></label><label>备注<textarea name="note" maxlength="500" placeholder="选填，记录现场情况"></textarea></label><label><input type="checkbox" required style="width:auto;min-height:24px"> 已核对车辆与预约信息一致</label><button ${active?'':'disabled'}>提交核验记录</button><p id="submit-result" role="status"></p></form></section>`;for(const id of ['camera','files'])document.getElementById(id).onchange=selectPhotos;document.querySelector('#clear').onclick=()=>{photos=[];preview()};document.querySelector('#verify').onsubmit=submit;}
function preview(){document.querySelector('#previews').innerHTML=photos.map((p,i)=>'<img src="'+p+'" alt="出库照片 '+(i+1)+'">').join('')}
async function selectPhotos(e){const message=document.querySelector('#photo-error');message.textContent='';try{for(const file of e.target.files){if(photos.length>=4)throw Error('最多上传 4 张，请清空后重新选择。');if(!file.type.startsWith('image/')||file.size>15*1024*1024)throw Error('请选择小于 15MB 的图片。');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('图片读取失败，请重选。'));r.readAsDataURL(file)});const compressed=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(img.width,img.height));c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d').drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.75))};img.onerror=()=>reject(Error('图片格式无法读取，请改用 JPG 或 PNG。'));img.src=data});photos.push(compressed)}}catch(x){message.textContent=x.message}preview();e.target.value=''}
function submit(e){e.preventDefault();const result=document.querySelector('#submit-result');if(!photos.length){result.textContent='请至少上传一张出库照片。';return}try{const records=JSON.parse(localStorage.getItem('warehouse-gate-records')||'[]');records.push({id:current.id,guard:e.target.guard.value.trim(),note:e.target.note.value,photos,stage:current.type==='物资调拨'?'出库核验':'离场核验',time:new Date().toISOString()});if(!e.target.guard.value.trim())throw Error('请填写核验人。');localStorage.setItem('warehouse-gate-records',JSON.stringify(records));result.className='success';result.textContent='核验记录和照片已保存到当前浏览器。此原型尚未跨设备回传。';e.target.querySelector('button').disabled=true}catch(x){result.textContent='保存失败：'+x.message+'。请保留页面和照片，清理浏览器存储后重试。'}}
document.querySelector('#lookup').onsubmit=e=>{e.preventDefault();try{const rows=JSON.parse(localStorage.getItem(key)||'[]'),r=rows.find(r=>r.id===document.querySelector('#booking-id').value.trim());if(!r)throw Error('未找到本机预约，请扫描预约二维码进入。');show(r)}catch(x){err.textContent=x.message;out.innerHTML=''}};
// 分步展示，切换步骤只隐藏节点，不销毁照片与表单。
const lookupPanel=document.querySelector('#lookup').closest('section');
const progress=document.createElement('nav');progress.className='gate-progress';progress.setAttribute('aria-label','核验步骤');lookupPanel.before(progress);
function step(n){
 progress.innerHTML=['查找预约','核对信息','照片登记','完成'].map((t,i)=>`<span class="${i+1===n?'current':i+1<n?'done':''}" ${i+1===n?'aria-current="step"':''}><b>${i+1<n?'✓':i+1}</b>${t}</span>`).join('');
 lookupPanel.hidden=n!==1;
 const panels=out.querySelectorAll(':scope>section');if(panels[0])panels[0].hidden=n!==2;if(panels[1])panels[1].hidden=n!==3;
 const finish=document.querySelector('#finish');if(finish)finish.hidden=n!==4;
 window.scrollTo({top:0,behavior:'instant'});
 const title=n===1?lookupPanel.querySelector('h1'):n===4?finish?.querySelector('h2'):panels[n-2]?.querySelector('h2');if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
}
const baseShow=show;show=function(r){
 document.querySelector('#finish')?.remove();baseShow(r);
 const panels=out.querySelectorAll(':scope>section'),info=panels[0],upload=panels[1];
 info.querySelector('h2').textContent='核对车辆与预约';
 const hero=document.createElement('div');hero.className='vehicle-summary';hero.innerHTML=`<small>本次核验车辆</small><strong>${safe(r.plate)}</strong><span>${safe(r.driver)} · ${safe(r.status)}</span>`;info.querySelector('h2').after(hero);
 const details=info.querySelector('dl');const fold=document.createElement('details');fold.innerHTML='<summary>查看完整预约信息</summary>';details.before(fold);fold.append(details);
 const actions=document.createElement('div');actions.className='step-actions';actions.innerHTML='<button type="button" class="secondary" id="change-booking">返回查找</button><button type="button" id="next-step">信息一致，下一步</button>';info.append(actions);
 document.querySelector('#change-booking').onclick=()=>step(1);
 const next=document.querySelector('#next-step');next.disabled=!(r.status==='待离场'||(r.type==='物资调拨'&&r.status==='已入园'));next.onclick=()=>step(3);
 const back=document.createElement('button');back.type='button';back.className='back-link';back.textContent='‹ 返回核对信息';back.onclick=()=>step(2);upload.prepend(back);
 document.querySelector('#clear').className='secondary';
 step(2);
};
const baseSubmit=submit;submit=function(e){
 baseSubmit(e);
 if(!e.target.querySelector('button').disabled)return;
 const finish=document.createElement('section');finish.id='finish';finish.innerHTML=`<div class="finish-icon">✓</div><h2>核验记录已保存</h2><p>车辆 ${safe(current.plate)}</p><p>本次登记 ${photos.length} 张出库照片</p><p class="notice">记录仅保存在当前浏览器，尚未回传到仓库系统。</p><button id="next-vehicle">核验下一辆车</button>`;out.append(finish);
 document.querySelector('#next-vehicle').onclick=()=>{photos=[];current=null;out.innerHTML='';document.querySelector('#lookup').reset();history.replaceState(null,'',location.pathname+location.search);step(1)};step(4);
};
step(1);
try{if(location.hash){const payload=JSON.parse(decodeURIComponent(location.hash.slice(1)));if(!payload.id||(!payload.plate&&payload.type!=='物资调拨'))throw Error('二维码缺少预约信息。');const local=JSON.parse(localStorage.getItem(key)||'[]').find(r=>r.id===payload.id);show(local||payload)}}catch(x){err.textContent='二维码无效，请重新扫描。'}
// 扫码为独立界面；离开页面立即关闭摄像头。
const scanner=document.createElement('section');scanner.id='scanner';scanner.hidden=true;scanner.innerHTML='<button type="button" class="back-link" id="scan-back">‹ 返回查找预约</button><h2>扫描预约二维码</h2><p>请将司机预约凭证上的二维码放入取景框。</p><div class="scan-view"><video id="scan-video" playsinline muted></video><div class="scan-frame" aria-hidden="true"></div></div><p id="scan-message" role="status">点击下方按钮开启摄像头</p><button id="scan-start" type="button">开启摄像头扫码</button><p>请在 HTTPS 或本机 localhost 环境下使用，并允许摄像头权限。</p>';lookupPanel.after(scanner);
const field=document.querySelector('#booking-id'),wrap=document.createElement('div');wrap.className='scan-input';field.before(wrap);wrap.append(field);const scanButton=document.createElement('button');scanButton.type='button';scanButton.className='scan-trigger';scanButton.setAttribute('aria-label','扫描预约二维码');scanButton.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M3 12h18"/></svg>';wrap.append(scanButton);
let scanStream=null,scanRun=0;
function stopScan(){scanRun++;if(scanStream)scanStream.getTracks().forEach(t=>t.stop());scanStream=null;document.querySelector('#scan-video').srcObject=null}
function closeScan(){stopScan();scanner.hidden=true;step(1)}
scanButton.onclick=()=>{lookupPanel.hidden=true;scanner.hidden=false;document.querySelector('#scan-start').focus()};document.querySelector('#scan-back').onclick=closeScan;
function acceptScan(raw){let payload;try{const u=new URL(raw);const expected=new URL('guard.html',location.href);if(u.origin!==expected.origin||u.pathname!==expected.pathname)throw Error();payload=JSON.parse(decodeURIComponent(u.hash.slice(1)));if(!payload.id||(!payload.plate&&payload.type!=='物资调拨')||typeof payload.id!=='string')throw Error()}catch{throw Error('不是本园区预约二维码，请使用司机预约凭证重试。')}
 const local=JSON.parse(localStorage.getItem(key)||'[]').find(r=>r.id===payload.id);stopScan();scanner.hidden=true;show(local||payload);
}
document.querySelector('#scan-start').onclick=async()=>{const button=document.querySelector('#scan-start'),message=document.querySelector('#scan-message');stopScan();const run=scanRun;button.disabled=true;message.textContent='正在启动摄像头…';try{
 if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('当前环境无法使用摄像头，请通过 HTTPS 打开，或返回输入预约编号。');
 if(!('BarcodeDetector' in window))throw Error('当前浏览器不支持内置扫码，请使用手机系统扫一扫打开预约二维码，或返回输入编号。');
 const formats=await BarcodeDetector.getSupportedFormats();if(!formats.includes('qr_code'))throw Error('当前浏览器不支持二维码识别，请使用系统扫一扫或手动查询。');
 const detector=new BarcodeDetector({formats:['qr_code']});const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(run!==scanRun){stream.getTracks().forEach(t=>t.stop());return}scanStream=stream;const video=document.querySelector('#scan-video');video.srcObject=stream;await video.play();message.textContent='请对准预约二维码，识别后自动进入核对页。';
 async function detect(){if(run!==scanRun)return;try{const codes=await detector.detect(video);if(run!==scanRun)return;if(codes.length){try{acceptScan(codes[0].rawValue);return}catch(x){message.textContent=x.message}}}catch{message.textContent='暂未识别，请保持画面清晰并调整距离。'}if(run===scanRun)setTimeout(detect,300)}detect();
 }catch(x){if(run===scanRun){stopScan();message.textContent=x.name==='NotAllowedError'?'摄像头权限未开启，请允许权限后重试，或返回输入编号。':x.name==='NotFoundError'?'未找到摄像头，请换用手机或手动查询。':x.message}}finally{button.disabled=false;button.textContent='重新开启扫码'}};
window.addEventListener('pagehide',stopScan);document.addEventListener('visibilitychange',()=>{if(document.hidden){stopScan();document.querySelector('#scan-message').textContent='扫码已暂停，请重新开启。'}});
const showWithDocuments=show;show=function(r){showWithDocuments(r);const info=out.querySelector('section'),area=document.createElement('details');area.innerHTML='<summary>送货单 / 采购订单凭证</summary>';if(!r.documents?.length){const p=document.createElement('p');p.textContent='暂无本机单据。跨设备扫码的单据读取需接入后端，请现场核对纸质或电子单据。';area.append(p)}else{for(const src of r.documents){if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src))continue;const img=document.createElement('img');img.src=src;img.alt='预约单据凭证';img.style='width:100%;height:auto;margin:8px 0';area.append(img)}}info.querySelector('.step-actions').before(area)};
if(current)show(current);
function transferGateStage(id,status){
 const records=JSON.parse(localStorage.getItem('warehouse-gate-records')||'[]').filter(r=>r.id===id);
 if(['已核验','已出库'].includes(status)||records.some(r=>r.stage==='出库核验'||!r.stage))return '已出库';
 if(records.some(r=>r.stage==='入园核验'))return '已入园';
 return ['待审核','待到仓','待核验','待入园'].includes(status)?'待入园':status;
}
const showBeforeTransferStages=show;
show=function(r){
 if(r.type!=='物资调拨'){showVehicleGate(r);return}
 const status=transferGateStage(r.id,r.status);
 showBeforeTransferStages({...r,status});
 const info=out.querySelector('section');
 info.querySelector('h2').textContent=status==='待入园'?'入园核验':status==='已入园'?'出库核验':'调拨核验记录';
 info.querySelector('p').textContent='请核对经办人及物资调拨信息。';
 info.querySelector('.vehicle-summary').innerHTML='<small>内部调拨单</small><strong>'+safe(r.transferNo||r.id)+'</strong><span>'+safe(r.department)+' · '+safe(r.operator)+'</span>';
 info.querySelector('details').open=true;
 info.querySelector('dl').innerHTML=[['预约编号',r.id],['调出仓库',r.sourceWarehouse],['调入仓库',r.warehouse],['物资明细',r.goods],['状态',status]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+safe(v)+'</dd>').join('');
 info.querySelectorAll('summary')[1]?.replaceChildren('内部调拨凭证');
 info.querySelector('.notice').textContent=status==='待入园'?'核对人员后确认入园。出库时请再次扫描同一二维码。':status==='已入园'?'清点出库物资后，上传出库照片。':'当前状态：'+status;
 const next=info.querySelector('#next-step');
 next.disabled=status!=='已入园'; showLatestGateRecord(info,r.id); if(status!=='待入园')return;
 next.replaceWith(document.createRange().createContextualFragment('<form id="gate-entry"><label>核验人<input name="guard" required maxlength="40"></label><label><input type="checkbox" required style="width:auto;min-height:24px"> 已核对人员及调拨信息</label><button>确认入园</button><p role="alert"></p></form>'));
 info.querySelector('#gate-entry').onsubmit=e=>{
  e.preventDefault();
  const form=e.currentTarget,guard=form.elements.guard.value.trim();
  try{
   if(!guard)throw Error('请填写核验人。');
   if(transferGateStage(r.id,r.status)!=='待入园')throw Error('核验状态已更新，请重新扫码。');
   const records=JSON.parse(localStorage.getItem('warehouse-gate-records')||'[]');
   records.push({id:r.id,guard,stage:'入园核验',time:new Date().toISOString(),photos:[]});
   localStorage.setItem('warehouse-gate-records',JSON.stringify(records));
   out.innerHTML='<section id="finish"><h2>入园确认成功</h2><p>出库时请再次扫描同一张二维码。</p><button id="entry-done">返回扫码入口</button></section>';
   document.querySelector('#entry-done').onclick=()=>{out.innerHTML='';current=null;history.replaceState(null,'',location.pathname+location.search);step(1)};
   step(4);
  }catch(x){form.querySelector('[role=alert]').textContent=x.message}
 };
};
const submitBeforeTransferStages=submit;
submit=function(e){
 if(current?.type==='物资调拨'&&transferGateStage(current.id,current.status)!=='已入园'){e.preventDefault();document.querySelector('#submit-result').textContent='当前调拨不可重复核验，请重新扫码。';return}
 submitBeforeTransferStages(e);
 const title=document.querySelector('#finish h2');
 if(current?.type==='物资调拨'&&title){title.textContent='出库核验完成';document.querySelector('#finish>p').textContent='调拨单 '+(current.transferNo||current.id)}
};
if(current)show(current);
function currentVehicleGateStatus(id){
 const booking=JSON.parse(localStorage.getItem(key)||'[]').find(r=>r.id===id);
 if(!booking)return '';
 const records=JSON.parse(localStorage.getItem('warehouse-gate-records')||'[]');
 if(records.some(r=>r.id===id&&r.stage==='离场核验'))return '已离场';
 if(booking.status==='待到仓'&&records.some(r=>r.id===id&&r.stage==='到仓核验'))return '已到仓';
 return booking.status;
}
function showLatestGateRecord(info,id){
 const records=JSON.parse(localStorage.getItem('warehouse-gate-records')||'[]');
 const record=records.filter(record=>record.id===id).at(-1);
 if(!record)return;
 const note=document.createElement('p');
 const time=new Date(record.time).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
 note.textContent='最近核验：'+(record.stage||'出库核验')+' · '+record.guard+' · '+time;
 info.querySelector('.notice').after(note);
}
function showVehicleGate(r){
 const status=currentVehicleGateStatus(r.id);
 showBeforeTransferStages({...r,status:status||'无法读取预约'});
 const info=out.querySelector('section');
 const next=info.querySelector('#next-step');
 if(status!=='待到仓'){
  info.querySelector('h2').textContent=status==='待离场'?'离场核验':'预约核验';
  info.querySelector('.notice').textContent=status==='待离场'?'作业已完成，请核对车辆与货物并登记离场照片。':status==='已离场'?'车辆已完成离场核验。':!status?'本机未找到预约，无法确认最新审批或作业状态。':'当前状态：'+status+'。审批通过后可确认到仓，作业完成后可确认离场。';
  next.disabled=status!=='待离场';
  showLatestGateRecord(info,r.id);
  return;
 }
 info.querySelector('h2').textContent='到仓核验';
 info.querySelector('.notice').textContent='预约已通过审批。核对车辆和司机后确认到仓。';
 const form=document.createElement('form');
 form.innerHTML='<label>核验人<input name="guard" required maxlength="40"></label><label><input type="checkbox" required style="width:auto;min-height:24px"> 已核对司机和车牌</label><button>确认到仓</button><p role="alert"></p>';
 next.replaceWith(form);
 form.onsubmit=e=>{
  e.preventDefault();
  try{
   const guard=form.elements.guard.value.trim();
   if(!guard)throw Error('请填写核验人。');
   if(currentVehicleGateStatus(r.id)!=='待到仓')throw Error('状态已更新，请重新扫码。');
   const records=JSON.parse(localStorage.getItem('warehouse-gate-records')||'[]');
   records.push({id:r.id,guard,stage:'到仓核验',time:new Date().toISOString(),photos:[]});
   localStorage.setItem('warehouse-gate-records',JSON.stringify(records));
   out.innerHTML='<section id="finish"><h2>已确认到仓</h2><p>请等待仓库叫号。作业完成后再次扫码办理离场。</p><a href="guard.html">返回扫码入口</a></section>';
   step(4);
  }catch(error){form.querySelector('[role=alert]').textContent=error.message}
 };
}
const submitBeforeVehicleGate=submit;
submit=function(e){
 if(current&&current.type!=='物资调拨'&&currentVehicleGateStatus(current.id)!=='待离场'){
  e.preventDefault();document.querySelector('#submit-result').textContent='当前预约不可办理离场，请重新扫码。';return;
 }
 submitBeforeVehicleGate(e);
 const title=document.querySelector('#finish h2');
 if(title&&current?.type!=='物资调拨')title.textContent='已确认离场';
};

function guardWarehouseName(r){
 const config=JSON.parse(localStorage.getItem('warehouse-config-v1')||'[]');
 return config.find(w=>w.id===(r.warehouse||'east'))?.name||r.warehouseName||r.warehouse||'卓希工厂';
}
