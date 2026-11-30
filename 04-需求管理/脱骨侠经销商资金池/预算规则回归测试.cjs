// 用 Node.js 执行本文件即可测试随包引擎；不连接网络或生产系统。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const enginePath = path.resolve(__dirname, '../../09-设计与原型/脱骨侠经销商资金池/源码/ledger.js');
const code = fs.readFileSync(enginePath, 'utf8');
function fixture() {
  const storage = new Map();
  const window = {localStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)}};
  vm.runInNewContext(code, {window});
  const api = window.TGX;
  const state = () => api.getState();
  const pool = id => state().pools.find(p => p.id === id);
  function run(name, payload) {
    const result = api.act(name,payload);
    assert.equal(result.ok, true, name+' / '+(result.error || ''));
    return result.id;
  }
  function deny(name,payload,reason) {
    const before = JSON.stringify(state());
    const res = api.act(name,payload);
    assert.equal(res.ok,false,name);
    assert.match(res.error,reason);
    assert.equal(JSON.stringify(state()),before,'被拒绝的事务必须保持原账');
  }
  return {state,pool,run,deny};
}
let passed = 0;
function test(name, fn) {fn(fixture()); console.log('PASS '+name); passed++;}
function independent(fact, gross, amount=gross) {
  return {customerId:'C03', type:'促销费用', fact, gross, amount, proof:'凭证-'+fact};
}
function grant(f,customer,items,end='2026-12-31') {
  const id = f.run('submitPolicy',{customerId:customer, start:'2026-11-30',end,items});
  f.run('approvePolicy',{id});
  return f.state().policies.find(p=>p.id===id);
}

test('四板块和13个池',f=>{
  assert.equal(f.state().customers.length,4);
  assert.equal(f.state().pools.length,13);
});
test('发货入池、消息幂等与部分退货',f=>{
  const payload={customerId:'C03',gross:10000000,reference:'SO-T01',requestId:'S1'};
  const id=f.run('shipOrder',payload);
  const after=f.state().ledger.length;
  assert.equal(f.run('shipOrder',payload),id);
  assert.equal(f.state().ledger.length,after);
  let order=f.state().orders.find(o=>o.id===id);
  assert.equal(order.allocation.map(a=>a.amount).join(','),'30000,60000,90000,120000');
  f.run('returnOrder',{id,amount:2000000,reference:'RT1'});
  order=f.state().orders.find(o=>o.id===id);
  assert.equal(order.allocation.map(a=>a.returned).join(','),'6000,12000,18000,24000');
});
test('组合开通失败不部分冻结及跨板块选用模板',f=>{
  const b=f.pool('PR2').available;
  const id=f.run('submitPolicy',{customerId:'C02',start:'2026-11-30',end:'2026-12-31',items:[{templateId:'first',cap:b},{templateId:'display',cap:100}]});
  f.deny('approvePolicy',{id},/不足/);
  assert.equal(f.pool('PR2').available,b);
  grant(f,'C03',[{templateId:'display',cap:90000}]);
  assert.equal(f.state().policies.filter(p=>p.status==='active' && p.items.some(i=>i.templateId==='display')).length,2);
});
test('末次核销、单据越额与来源余额',f=>{
  const base=f.pool('PR3').available;
  const id=f.run('submitExpense',independent('M1',150000)); 
  f.run('approveExpense',{id}); f.run('settleExpense',{id,amount:70000});
  assert.equal(f.pool('PR3').frozen,80000);
  f.deny('settleExpense',{id,amount:90000,final:true},/超出/);
  f.run('settleExpense',{id,amount:50000,final:true});
  assert.equal(f.pool('PR3').available,base-120000);assert.equal(f.pool('PR3').frozen,0);
});
test('重复事项不能换入口，独立活动可提交',f=>{
  const orig=f.state().expenses.find(e=>e.policyId);
  f.deny('submitExpense',{...independent(orig.fact,80000,40000),customerId:orig.customerId},/事项已登记/);
  f.run('submitExpense',{...independent('独立试吃',70000),customerId:orig.customerId});
});
test('凭证通过费用原值分摊，不能用补贴额代替',f=>{
  const p=grant(f,'C03',[{templateId:'display',cap:90000}]);
  const base={...independent('M2',60000,30000),type:'陈列费用',shop:'A',period:'2026-11',policyId:p.id,itemId:p.items[0].id,proof:'PZ-1000',proofTotal:100000};
  f.run('submitExpense',base);
  f.run('submitExpense',{...independent('M3',40000,20000),proof:'PZ-1000',proofTotal:100000});
  f.deny('submitExpense',{...independent('M4',10000,5000),proof:'PZ-1000',proofTotal:100000},/超过面额/);
});
test('到期补证、末次差额及不可新增',f=>{
  const p=grant(f,'C03',[{templateId:'display',cap:60000}],'2026-12-01');
  const input={customerId:'C03',type:'陈列费用',shop:'门店A',period:'2026-11',gross:80000,amount:40000,fact:'临期陈列',policyId:p.id,itemId:p.items[0].id};
  const id=f.run('submitExpense',input);
  f.run('approveExpense',{id});f.run('advanceDate',{date:'2026-12-03'});
  f.deny('submitExpense',{...input,fact:'新活动'},/未生效/);
  f.run('attachProof',{id,proof:'晚到凭证',proofTotal:70000,proofGross:70000});
  f.deny('settleExpense',{id,amount:40000,final:true},/可核金额/);
  f.run('settleExpense',{id,amount:35000,final:true});
  f.run('closePolicy',{id:p.id});assert.equal(f.pool('PR3').frozen,0);
  assert.equal(f.pool('PR3').used,35000);
});
test('一般与专项、在途阻断及专项原路退余',f=>{
  const initial=f.pool('CO').available;
  const id=f.run('submitTransfer',{fromId:'CO',toId:'PR3',mode:'special',purpose:'项目A',amount:1000000});
  f.run('approveTransfer',{id});
  assert.equal(f.pool('PR3').restricted,1000000);
  const exp=f.run('submitExpense',{...independent('专项试吃',700000),transferId:id});
  f.deny('recoverTransfer',{id},/待结清/);
  f.run('approveExpense',{id:exp});f.run('settleExpense',{id:exp,amount:700000,final:true});
  f.run('recoverTransfer',{id});assert.equal(f.pool('CO').available,initial-700000);
  const normal=f.run('submitTransfer',{fromId:'CO',toId:'PR3',mode:'general',purpose:'普通预算',amount:300000});
  f.run('approveTransfer',{id:normal});f.deny('recoverTransfer',{id:normal},/专项/);
});
test('季度限额、新周期重新占用、已付追回',f=>{
  f.deny('submitPolicy',{customerId:'C03',start:'2026-11-30',end:'2027-01-02',items:[{templateId:'quarter',cap:300000}]},/自然季度/);
  const p=grant(f,'C03',[{templateId:'quarter',cap:300000,rate:200,threshold:1000000}]);
  const id=f.run('shipOrder',{customerId:'C03',gross:1200000,policyId:p.id,rebateItemId:p.items[0].id});
  f.run('advanceDate',{date:'2026-12-31'});f.run('settleRebate',{id:p.id,itemId:p.items[0].id});
  assert.equal(f.pool('PR3').used,24000);
  f.run('returnOrder',{id,amount:300000});
  assert.equal(f.pool('PR3').used,24000);
  const claim=f.state().recoveries.find(r=>r.policyId===p.id);
  f.run('advanceDate',{date:'2027-01-01'});
  f.deny('closePolicy',{id:p.id},/待追回/);
  f.run('confirmRecovery',{id:claim.id});assert.equal(f.pool('PR3').used,0);
  f.run('closePolicy',{id:p.id});
});
test('已开季返自动累计，无需销售逐单勾选',f=>{
  const p=grant(f,'C03',[{templateId:'quarter',cap:100000,rate:200,threshold:900000}]);
  const id=f.run('shipOrder',{customerId:'C03',gross:950000});
  let pol=f.state().policies.find(row=>row.id===p.id);
  assert.equal(pol.items[0].held,19000);
  f.run('returnOrder',{id,amount:60000});
  pol=f.state().policies.find(row=>row.id===p.id);
  assert.equal(pol.items[0].held,0);
});
test('普通经费不足不可借用受限专项',f=>{
  const regular=f.pool('PR3').free;
  const id=f.run('submitTransfer',{fromId:'CO',toId:'PR3',mode:'special',purpose:'仅项目A',amount:300000});
  f.run('approveTransfer',{id});
  assert.equal(f.pool('PR3').free,regular);
  f.deny('submitExpense',independent('普通事项',regular+100),/普通预算不足/);
});
test('政策外支出须经例外复核',f=>{
  const ex={...independent('线下陈列专项合同',80000,40000),customerId:'C01',type:'陈列费用'};
  f.deny('submitExpense',ex,/例外审批依据/);
  const id=f.run('submitExpense',{...ex,overrideReason:'另有联展合同'});
  f.deny('approveExpense',{id},/例外依据/);
  f.run('approveExpense',{id,exceptionConfirmed:true});
  assert.equal(f.state().expenses.find(e=>e.id===id).exceptionConfirmed,true);
});
console.log(passed+' 项通过');

