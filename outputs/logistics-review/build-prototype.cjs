const fs=require('fs'),dir=__dirname,data=JSON.parse(fs.readFileSync(dir+'/extracted.json','utf8'));
function rows(file,sheet){return data[file].find(s=>s.sheet===sheet).rows.map(r=>Object.fromEntries(r.map(c=>[c.cell.replace(/\d/g,''),c.value])))}
let db={};
for(let [key,file,sheet,kind] of [['kyLand','跨越物流.xlsx','陆运件','ky'],['kyNext','跨越物流.xlsx','省内次日','ky'],['sfNormal','顺丰常温.xlsx','Sheet1','sf']]){let province='';db[key]=[];for(let r of rows(file,sheet)){let isKy=kind==='ky';if((isKy?r.F:r.D)!=='对段加首重')continue;province=(isKy?r.C:r.B)||province;let cities=isKy?r.D:r.C;for(let city of cities.split('/'))db[key].push([province,city,...(isKy?[r.G,r.M,r.N,r.H,r.I,r.J,r.K,r.L]:[r.E,r.K,null,r.F,r.G,r.H,r.I,r.J])].map(x=>typeof x==='number'?+x.toFixed(6):x))}}
for(let [key,sheet] of [['sfCold','大件标快'],['sfPort','大件到港']])db[key]=rows('顺丰冷运.xlsx',sheet).filter(r=>r.L==='阶梯累计计价').map(r=>[r.C,r.D,r.F,r.G,r.H,r.I,r.J,r.K]);
db.sfDelivery=rows('顺丰冷运.xlsx','大件到港 提送货').filter(r=>typeof r.D==='number').map(r=>[r.A,r.B,r.C,r.D,Number(r.E),r.F,r.G,r.I]);
let province='';db.ztoPort=rows('中通冷链.xlsx','港到港').filter(r=>typeof r.D==='number').map(r=>{province=r.A||province;return[province,r.B,r.C,r.D,r.E,r.F]});
db.ztoDelivery=rows('中通冷链.xlsx','港到门').filter(r=>typeof r.D==='number').map(r=>[r.A,r.B,r.C,r.D,r.E,r.F]);
const read=name=>fs.readFileSync(dir+'/'+name,'utf8');
const css=['prototype.css','workspace-layout.css','freight-rules.css'].map(read).join('\n');
const boot='render();setInterval(';
const prototype=read('prototype.js');
const bootAt=prototype.lastIndexOf(boot);
if(bootAt<0)throw Error('未找到原型启动入口');
const js=prototype.slice(0,bootAt)+['workspace-layout.js','freight-rules.js'].map(read).join('\n')+'\n'+prototype.slice(bootAt);
new Function('const RATE_DB='+JSON.stringify(db)+';'+js);
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>计划发货管理 · 职责分工版</title><style>${css}</style></head><body><aside class="workspace-sidebar">
  <div class="brand"><span class="brandmark" aria-hidden="true">履</span>履约工作台</div>
  <nav class="workspace-nav" aria-label="工作台菜单">
    <button type="button" id="nav-plans" class="nav active" aria-current="page" onclick="go('plans')">发货计划</button>
    <button type="button" id="nav-orders" class="nav" onclick="go('orders')">订单准备</button>
    <button type="button" id="nav-rules" class="nav" onclick="go('rules')">运费规则</button>
  </nav>
</aside><div class="shell"><header><span id="crumb">履约管理 / 发货计划</span><div class="row"><span class="pill">本地交互原型</span><label for="role">当前角色</label><select id="role" onchange="switchRole(this.value)"><option value="planner">计划部</option><option value="warehouse">仓库（查看结果）</option></select></div></header><main id="app"></main></div><dialog id="modal" aria-labelledby="modalTitle"><div class="modalhead"><div><h2 id="modalTitle"></h2><small id="modalSub"></small></div><button class="icon" aria-label="关闭弹窗" onclick="closeModal()">✕</button></div><div class="modalbody" id="modalBody"></div><div class="modalfoot" id="modalFoot"></div></dialog><div id="toast" role="status" aria-live="polite" hidden></div><script>const RATE_DB=${JSON.stringify(db).replace(/</g,'\\u003c')};\n${js}</script></body></html>`;
fs.writeFileSync('E:/cxy/09-设计与原型/计划发货管理-交互原型.html',html);console.log('已生成单文件HTML',Buffer.byteLength(html),'bytes；线路数据',Object.fromEntries(Object.entries(db).map(([k,v])=>[k,v.length])));
