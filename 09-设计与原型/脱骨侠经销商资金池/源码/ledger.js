/* 脱骨侠经销商预算原型。金额单位为分，比例单位为基点。 */
(function (host) {
  "use strict";

  const STORAGE_KEY = "tgx.offline.budget.v2.0";
  const TYPES = ["促销费用", "陈列费用", "经销商返利", "价格促销", "进场费用"];
  const copy = value => JSON.parse(JSON.stringify(value));
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const amount = (n, title = "金额", allowZero = false) => {
    assert(Number.isSafeInteger(n) && n >= (allowZero ? 0 : 1) && n <= 1e12, title + "请填写有效金额");
    return n;
  };
  const find = (list, id, title) => {
    const value = list.find(row => row.id === id);
    assert(value, "未找到" + title);
    return value;
  };
  const dateValid = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
  const afterDays = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
  const normalized = value => String(value || "").trim().replace(/\s+/g, " ").toLowerCase();
  const next = (s, prefix) => prefix + "-" + String(++s.sequence).padStart(5, "0");
  function base() {
    const s = {
      version: 4,
      date: "2026-11-30",
      sequence: 0,
      customers: [],
      pools: [],
      templates: [],
      policies: [],
      expenses: [],
      transfers: [],
      orders: [],
      ledger: [],
      recoveries: [],
      events: {},
      opening: []
    };
    s.templates = [{
      id: "first",
      name: "首单进货优惠",
      type: "discount",
      rate: 500,
      threshold: 0
    }, {
      id: "quarter",
      name: "季度累计采购返利",
      type: "rebate",
      rate: 200,
      threshold: 900000
    }, {
      id: "display",
      name: "门店陈列补贴",
      type: "display",
      rate: 5000,
      threshold: 0,
      shopCap: 50000
    }];
    const addPool = (id, name, sector, level, balance) => {
      s.pools.push({
        id,
        name,
        sector,
        level,
        available: balance,
        frozen: 0,
        used: 0,
        restricted: 0,
        free: balance
      });
      s.opening.push({
        id,
        balance
      });
    };
    addPool("CO", "公司统筹池", "公司", "公司", 18000000);
    const names = ["江苏悦食商贸", "江苏丰味餐饮供应链", "江苏汇采商贸", "江苏邻里优选"];
    ["休食", "餐饮", "大客", "私域"].forEach((sector, i) => {
      const key = String(i + 1);
      const centerPoolId = "CT" + key,
        regionPoolId = "RG" + key,
        provincePoolId = "PR" + key;
      addPool(centerPoolId, sector + "中心池", sector, "中心", 2200000 + i * 250000);
      addPool(regionPoolId, sector + "华东大区池", sector, "大区", 1500000 + i * 100000);
      addPool(provincePoolId, sector + "江苏省区池", sector, "省区", 900000 + i * 80000);
      s.customers.push({
        id: "C0" + key,
        name: names[i],
        sector,
        centerPoolId,
        regionPoolId,
        provincePoolId,
        region: "华东",
        province: "江苏"
      });
    });
    return s;
  }
  function pool(s, id) {
    return find(s.pools, id, "资金池");
  }
  function customer(s, id) {
    return find(s.customers, id, "经销商");
  }
  function policy(s, id) {
    return find(s.policies, id, "政策开通单");
  }
  function expense(s, id) {
    return find(s.expenses, id, "费用单");
  }
  function transfer(s, id) {
    return find(s.transfers, id, "调拨单");
  }
  function itemOf(p, id) {
    return find(p.items, id, "政策项目");
  }
  function open(p) {
    return p.status === "active";
  }
  function refresh(s) {
    s.pools.forEach(p => {
      p.restricted = s.transfers.filter(t => t.mode === "special" && t.status === "approved" && t.toId === p.id).reduce((a, t) => a + t.remaining, 0);
      p.free = p.available - p.restricted;
    });
  }
  function post(s, id, da, df, du, kind, sourceId, note, refs = {}) {
    const p = pool(s, id);
    const before = {
      available: p.available,
      frozen: p.frozen,
      used: p.used
    };
    p.available += da;
    p.frozen += df;
    p.used += du;
    assert(p.frozen >= 0 && p.used >= 0, "流水异常：冻结或已用为负");
    s.ledger.push({
      id: next(s, "L"),
      date: s.date,
      kind,
      sourceId,
      poolId: id,
      note: note || "",
      deltaAvailable: da,
      deltaFrozen: df,
      deltaUsed: du,
      available: p.available,
      frozen: p.frozen,
      used: p.used,
      before,
      ...refs
    });
  }
  function reserve(s, poolId, value, grantId, sourceId, reason) {
    refresh(s);
    const p = pool(s, poolId);
    if (grantId) {
      const t = transfer(s, grantId);
      assert(t.mode === "special" && t.status === "approved" && t.toId === poolId, "专项调拨与出资池不匹配");
      assert(t.remaining >= value, "专项未用额度不足");
      assert(p.available >= value, "资金池可用额不足");
      t.remaining -= value;
    } else assert(p.free >= value, "普通预算不足，缺口 " + ((value - p.free) / 100).toFixed(2) + " 元");
    post(s, poolId, -value, value, 0, reason, sourceId, "冻结预算", {
      transferId: grantId || ""
    });
  }
  function release(s, poolId, value, grantId, sourceId, reason) {
    if (!value) return;
    if (grantId) {
      const t = transfer(s, grantId);
      assert(t.status === "approved", "专项调拨已关闭");
      t.remaining += value;
    }
    post(s, poolId, value, -value, 0, reason, sourceId, "原路释放", {
      transferId: grantId || ""
    });
  }
  function internal(s, p, it, sourceId, kind, value) {
    post(s, p.poolId, 0, 0, 0, kind, sourceId, "子项金额 " + (value / 100).toFixed(2) + " 元，池内原冻结保持", {
      policyId: p.id,
      itemId: it.id,
      innerAmount: value
    });
  }
  function freezeItem(s, p, it, n, source, kind) {
    assert(it.available >= n, "政策子额度不足，缺口 " + ((n - it.available) / 100).toFixed(2) + " 元");
    it.available -= n;
    it.held += n;
    internal(s, p, it, source, kind, n);
  }
  function unhold(s, p, it, n, source) {
    if (!n) return;
    it.held -= n;
    it.available += n;
    internal(s, p, it, source, "退回政策子额度", n);
  }
  function useItem(s, p, it, n, source) {
    assert(n <= it.held, "超出原预留权益");
    it.held -= n;
    it.used += n;
    post(s, p.poolId, 0, -n, n, "政策兑现", source, it.name, {
      policyId: p.id,
      itemId: it.id
    });
  }
  function syncDates(s) {
    for (const p of s.policies) {
      if (p.status === "scheduled" && p.start <= s.date) p.status = "active";
      if (p.status === "active" && p.end < s.date) p.status = "expired";
    }
  }
  const ops = {};
  ops.submitPolicy = (s, b) => {
    const c = customer(s, b.customerId);
    const poolId = b.poolId || c.provincePoolId;
    assert([c.provincePoolId, c.regionPoolId, c.centerPoolId, "CO"].includes(poolId), "出资池与客户归属不符");
    assert(dateValid(b.start) && dateValid(b.end) && b.start <= b.end && b.end >= s.date, "请检查有效期");
    assert(Array.isArray(b.items) && b.items.length, "至少选择一项政策");
    assert(new Set(b.items.map(x => x.templateId)).size === b.items.length, "同一模板不可重复选取");
    const id = next(s, "POL");
    const items = b.items.map((v, i) => {
      const tpl = find(s.templates, v.templateId, "模板"),
        cap = amount(v.cap, "子额度");
      const rate = v.rate ?? tpl.rate;
      assert(Number.isInteger(rate) && rate > 0 && rate <= 10000, "比例须大于0且不超过100%");
      const threshold = amount(v.threshold ?? tpl.threshold, "门槛", true);
      const shopCap = tpl.type === "display" ? amount(v.shopCap ?? tpl.shopCap, "单店上限") : 0;
      return {
        id: id + "-" + (i + 1),
        templateId: tpl.id,
        name: tpl.name,
        type: tpl.type,
        cap,
        rate,
        threshold,
        shopCap,
        available: 0,
        held: 0,
        used: 0,
        released: 0,
        periods: {}
      };
    });
    if (items.some(item => item.type === "rebate")) {
      assert(quarter(b.start) === quarter(b.end), "季返须按自然季度开通，下季度请重新申请并锁定额度");
    }
    const graceDays = b.graceDays ?? 7;
    assert(Number.isInteger(graceDays) && graceDays >= 0 && graceDays <= 90, "宽限期应为0至90天");
    s.policies.push({
      id,
      name: String(b.name || items.map(i => i.name).join("＋")),
      date: s.date,
      customerId: c.id,
      poolId,
      status: "pending",
      start: b.start,
      end: b.end,
      graceDays,
      transferId: b.transferId || "",
      cap: items.reduce((a, i) => a + i.cap, 0),
      items
    });
    return id;
  };
  ops.approvePolicy = (s, b) => {
    const p = policy(s, b.id);
    assert(p.status === "pending" && s.date <= p.end, "只有有效期内的待审单可以批准");
    for (const other of s.policies) {
      if (other.id !== p.id && other.customerId === p.customerId && ["scheduled", "active"].includes(other.status) && other.start <= p.end && p.start <= other.end) assert(!other.items.some(i => p.items.some(j => j.templateId === i.templateId)), "同客户、同模板有效期重叠，请调整条件");
    }
    reserve(s, p.poolId, p.cap, p.transferId, p.id, "开通政策");
    p.items.forEach(i => i.available = i.cap);
    p.status = p.start > s.date ? "scheduled" : "active";
    return p.id;
  };
  ops.rejectPolicy = (s, b) => {
    const p = policy(s, b.id);
    assert(p.status === "pending", "单据状态不支持驳回");
    p.status = "rejected";
    return p.id;
  };
  ops.expirePolicy = (s, b) => {
    const p = policy(s, b.id);
    assert(["active", "scheduled"].includes(p.status), "当前政策不可终止");
    p.end = s.date;
    p.status = "expired";
    return p.id;
  };
  ops.closePolicy = (s, b) => {
    const p = policy(s, b.id);
    assert(p.status === "expired", "请先终止政策或等待到期");
    assert(p.items.every(i => i.held === 0), "尚有费用或返利待结算，请先核销或撤销");
    assert(!s.recoveries.some(row => row.policyId === p.id && row.status === "pending"), "尚有待追回款项，请完成财务确认后再结案");
    const n = p.items.reduce((a, i) => a + i.available, 0);
    release(s, p.poolId, n, p.transferId, p.id, "政策结案");
    p.items.forEach(i => {
      i.released += i.available;
      i.available = 0;
    });
    p.status = "closed";
    return p.id;
  };
  ops.advanceDate = (s, b) => {
    assert(dateValid(b.date) && b.date >= s.date, "演示日期只允许前进");
    s.date = b.date;
    syncDates(s);
    return b.date;
  };
  ops.submitTransfer = (s, b) => {
    pool(s, b.fromId);
    pool(s, b.toId);
    assert(b.fromId !== b.toId, "来源和目标池必须不同");
    assert(["general", "special"].includes(b.mode), "请选择调拨类型");
    const n = amount(b.amount);
    assert(String(b.purpose || "").trim(), "请填写调拨用途");
    const t = {
      id: next(s, "TR"),
      date: s.date,
      fromId: b.fromId,
      toId: b.toId,
      mode: b.mode,
      purpose: b.purpose,
      amount: n,
      status: "pending",
      remaining: 0,
      recovered: 0
    };
    s.transfers.push(t);
    return t.id;
  };
  ops.approveTransfer = (s, b) => {
    const t = transfer(s, b.id);
    assert(t.status === "pending", "当前调拨单不可审批");
    refresh(s);
    assert(pool(s, t.fromId).free >= t.amount, "来源池可调出余额不足");
    t.status = "approved";
    t.remaining = t.mode === "special" ? t.amount : 0;
    post(s, t.fromId, -t.amount, 0, 0, "调拨转出", t.id, t.purpose);
    post(s, t.toId, t.amount, 0, 0, "调拨转入", t.id, t.purpose);
    return t.id;
  };
  ops.rejectTransfer = (s, b) => {
    const t = transfer(s, b.id);
    assert(t.status === "pending", "当前调拨单不可驳回");
    t.status = "rejected";
    return t.id;
  };
  ops.recoverTransfer = (s, b) => {
    const t = transfer(s, b.id);
    assert(t.mode === "special" && t.status === "approved", "仅已批准的专项可收回");
    assert(!s.policies.some(p => p.transferId === t.id && !["closed", "rejected"].includes(p.status)), "专项仍有关联政策待结案");
    assert(!s.expenses.some(e => e.transferId === t.id && !["settled", "rejected"].includes(e.status)), "专项仍有关联费用待结清");
    const linkedPolicyIds = new Set(s.policies.filter(p => p.transferId === t.id).map(p => p.id));
    assert(!s.recoveries.some(row => linkedPolicyIds.has(row.policyId) && row.status === "pending"), "专项仍有关联款项待追回");
    const n = t.remaining;
    assert(pool(s, t.toId).available >= n, "目标池有缺口，须补足再收回");
    t.status = "recovered";
    t.remaining = 0;
    t.recovered = n;
    post(s, t.toId, -n, 0, 0, "专项结余退回", t.id, t.purpose);
    post(s, t.fromId, n, 0, 0, "专项结余收回", t.id, t.purpose);
    return t.id;
  };
  function receiptOK(s, e) {
    if (!e.proof) return;
    amount(e.proofGross, "本笔凭证分摊的费用原值");
    assert(e.proofGross <= e.gross, "本笔凭证分摊原值超过所报费用原额");
    const same = s.expenses.filter(row => row.id !== e.id && row.status !== "rejected" && normalized(row.proof) === normalized(e.proof));
    assert(!same.some(row => row.proofTotal !== e.proofTotal), "该凭证已登记，面额不一致");
    const allocated = same.reduce((sum, row) => sum + row.proofGross, 0);
    assert(allocated + e.proofGross <= e.proofTotal, "同一凭证累计费用原值超过面额，请核对已分摊事项");
  }
  ops.submitExpense = (s, b) => {
    const c = customer(s, b.customerId),
      n = amount(b.amount),
      gross = amount(b.gross ?? n, "原费用");
    assert(TYPES.includes(b.type), "费用类型无效");
    assert(n <= gross, "公司承担额超过费用原额");
    const fact = normalized(b.fact);
    assert(fact, "请填写实际事项唯一编号");
    const prev = s.expenses.find(x => x.status !== "rejected" && normalized(x.fact) === fact);
    assert(!prev, "事项已登记" + (prev ? "：" + prev.id : ""));
    assert(!s.orders.some(o => normalized(o.id) === fact || normalized(o.reference) === fact), "原订单已记录优惠，请核对来源");
    assert(!s.policies.some(p => p.items.some(i => Object.values(i.periods).some(q => normalized(q.settlementId) === fact))), "返利已生成结算明细");
    const receipt = String(b.proof || "").trim(),
      period = String(b.period || s.date.slice(0, 7));
    const shop = String(b.shop || "").trim(),
      id = next(s, "EXP");
    const e = {
      id,
      date: s.date,
      customerId: c.id,
      poolId: b.poolId || c.provincePoolId,
      type: b.type,
      amount: n,
      gross,
      held: n,
      used: 0,
      status: "pending",
      fact: String(b.fact).trim(),
      proof: receipt,
      proofGross: amount(b.proofGross ?? gross, "本笔凭证费用原值"),
      proofTotal: amount(b.proofTotal ?? gross, "凭证面额"),
      shop,
      period,
      policyId: b.policyId || "",
      itemId: b.itemId || "",
      transferId: b.transferId || "",
      overrideReason: String(b.overrideReason || "").trim(),
      supplement: "",
      released: 0
    };
    if (e.policyId) {
      const p = policy(s, e.policyId),
        it = itemOf(p, e.itemId);
      assert(open(p) && p.customerId === c.id, "引用政策未生效或与客户不匹配");
      assert(e.type === "陈列费用" && it.type === "display", "该政策仅支持陈列费用申请");
      e.poolId = p.poolId;
      e.transferId = p.transferId;
      assert(shop, "请填写门店名称或编号");
      assert(n <= Math.round(gross * it.rate / 10000), "申请超过按政策比例计算的可支持额");
      const taken = s.expenses.filter(x => x.itemId === it.id && normalized(x.shop) === normalized(shop) && x.period === period).reduce((a, x) => a + x.used + x.held, 0);
      assert(n + taken <= it.shopCap, "该门店本期累计超出支持上限");
      freezeItem(s, p, it, n, id, "政策内申请");
    } else {
      assert(!e.itemId, "请选择关联政策");
      assert([c.provincePoolId, c.regionPoolId, c.centerPoolId, "CO"].includes(e.poolId), "出资池与客户归属不符");
      const matched = e.type === "陈列费用" && s.policies.find(p =>
        p.customerId === c.id && open(p) && p.items.some(item => item.type === "display")
      );
      if (matched) {
        assert(e.overrideReason, "已命中陈列政策。独立出资须填写例外审批依据");
        e.exceptionPolicyId = matched.id;
      }
      reserve(s, e.poolId, n, e.transferId, id, "独立费用提交");
    }
    receiptOK(s, e);
    s.expenses.push(e);
    return id;
  };
  ops.approveExpense = (s, b) => {
    const e = expense(s, b.id);
    assert(e.status === "pending", "只有待审费用可以批准");
    if (e.exceptionPolicyId) {
      assert(b.exceptionConfirmed === true, "请先复核原政策及独立出资的例外依据");
      e.exceptionConfirmed = true;
    }
    e.status = "approved";
    return e.id;
  };
  function releaseExpense(s, e, n) {
    if (!n) return;
    if (e.policyId) {
      const p = policy(s, e.policyId);
      unhold(s, p, itemOf(p, e.itemId), n, e.id);
    } else release(s, e.poolId, n, e.transferId, e.id, "费用解冻");
    e.held -= n;
    e.released += n;
  }
  ops.rejectExpense = (s, b) => {
    const e = expense(s, b.id);
    assert(["pending", "approved", "partial"].includes(e.status), "当前费用已完结");
    releaseExpense(s, e, e.held);
    e.status = e.used ? "settled" : "rejected";
    return e.id;
  };
  ops.attachProof = (s, b) => {
    const e = expense(s, b.id);
    assert(["pending", "approved", "partial"].includes(e.status), "当前单据不可补证");
    if (e.policyId) {
      const p = policy(s, e.policyId);
      assert(s.date <= afterDays(p.end, p.graceDays), "已超补证宽限期，须处理原在途责任");
    }
    assert(!e.used, "已核销的凭证不可替换");
    assert(String(b.proof || "").trim(), "请填写凭证编号");
    e.proof = String(b.proof).trim();
    e.proofGross = amount(b.proofGross ?? e.proofGross, "本笔凭证费用原值");
    e.proofTotal = amount(b.proofTotal ?? e.proofTotal, "凭证面额");
    receiptOK(s, e);
    return e.id;
  };
  ops.settleExpense = (s, b) => {
    const e = expense(s, b.id);
    assert(["approved", "partial"].includes(e.status), "仅已批准费用可核销");
    const n = amount(b.amount, "本次核销额", b.final === true);
    assert(n <= e.held, "超出剩余预留，须补批差额");
    if (n) assert(e.proof, "请先补齐凭证");
    if (n) {
      const item = e.policyId ? itemOf(policy(s, e.policyId), e.itemId) : null;
      const limit = item ? Math.round(e.proofGross * item.rate / 10000) : e.proofGross;
      assert(e.used + n <= limit, "超过本笔凭证可核金额，按实际分摊费用及支持比例最多核销 " + (limit / 100).toFixed(2) + " 元");
    }
    if (n && e.policyId) {
      const p = policy(s, e.policyId);
      useItem(s, p, itemOf(p, e.itemId), n, e.id);
    } else if (n) post(s, e.poolId, 0, -n, n, "独立费用核销", e.id, e.type);
    e.held -= n;
    e.used += n;
    if (b.final === true) releaseExpense(s, e, e.held);
    e.status = e.held ? "partial" : "settled";
    return e.id;
  };
  ops.supplementExpense = (s, b) => {
    const e = expense(s, b.id);
    assert(["approved", "partial"].includes(e.status), "仅未结清费用可申请补批");
    assert(!e.supplement, "已有待审批追加额");
    const n = amount(b.amount);
    assert(n + e.amount <= e.gross, "累计超过原费用，须复核原单");
    e.supplement = {
      amount: n,
      reason: String(b.reason || "金额追加")
    };
    return e.id;
  };
  ops.approveSupplement = (s, b) => {
    const e = expense(s, b.id);
    assert(e.supplement && ["approved", "partial"].includes(e.status), "无有效待补批申请");
    const n = e.supplement.amount;
    if (e.policyId) {
      const p = policy(s, e.policyId),
        it = itemOf(p, e.itemId);
      assert(open(p), "政策已到期，不能新增支持额");
      const taken = s.expenses.filter(x => x.itemId === it.id && normalized(x.shop) === normalized(e.shop) && x.period === e.period).reduce((a, x) => a + x.used + x.held, 0);
      assert(e.amount + n <= Math.round(e.gross * it.rate / 10000) && taken + n <= it.shopCap, "追加后超过政策支持上限");
      freezeItem(s, p, it, n, e.id, "政策费用追加");
    } else reserve(s, e.poolId, n, e.transferId, e.id, "独立费用追加");
    e.amount += n;
    e.held += n;
    e.supplement = "";
    receiptOK(s, e);
    return e.id;
  };
  function entitlement(s, customerId, pId, iId, type) {
    if (!iId) return null;
    const p = policy(s, pId),
      it = itemOf(p, iId);
    assert(open(p) && p.customerId === customerId && it.type === type, "所选政策与订单不匹配或已到期");
    return {
      p,
      it
    };
  }
  function quarter(date) {
    return date.slice(0, 4) + "Q" + Math.ceil(Number(date.slice(5, 7)) / 3);
  }
  function applyRebate(s, p, it, period, source) {
    const sales = s.orders.filter(o => o.rebateItemId === it.id && o.quarter === period).reduce((a, o) => a + o.net - o.returnedNet, 0);
    const rec = it.periods[period] || (it.periods[period] = {
      period,
      held: 0,
      used: 0,
      base: 0,
      settlementId: ""
    });
    const outstanding = s.recoveries.find(x => x.itemId === it.id && x.period === period && x.status === "pending");
    const otherCommitted = Object.values(it.periods).filter(q => q !== rec).reduce((a, q) => a + q.held + q.used, 0);
    const target = sales >= it.threshold ? Math.min(Math.max(0, it.cap - otherCommitted), Math.round(sales * it.rate / 10000)) : 0;
    rec.base = sales;
    const hold = Math.max(0, target - rec.used),
      delta = hold - rec.held;
    if (delta > 0) {
      assert(!["closed", "rejected"].includes(p.status), "已结案政策不能新增预留");
      freezeItem(s, p, it, delta, source, "累计采购返利预提");
    }
    if (delta < 0) unhold(s, p, it, -delta, source);
    rec.held = hold;
    const excess = Math.max(0, rec.used - target);
    if (outstanding) {
      outstanding.amount = excess;
      if (!excess) outstanding.status = "cancelled";
    } else if (excess) s.recoveries.push({
      id: next(s, "RC"),
      customerId: p.customerId,
      policyId: p.id,
      itemId: it.id,
      period,
      amount: excess,
      status: "pending",
      date: s.date,
      sourceId: source
    });
  }
  ops.shipOrder = (s, b) => {
    const c = customer(s, b.customerId),
      gross = amount(b.gross, "订单金额"),
      id = next(s, "ORD");
    if (b.reference) assert(!s.orders.some(o => normalized(o.reference) === normalized(b.reference)), "该发货来源单号已经入账");
    const disc = entitlement(s, c.id, b.policyId, b.discountItemId, "discount");
    // 本地样例中的季度政策覆盖该客户全部适用商品，满足条件的发货自动累计。
    const quarterlyPolicies = s.policies.filter(policy => policy.customerId === c.id && open(policy));
    const rebateGrant = quarterlyPolicies.find(policy => policy.items.some(item => item.type === "rebate" && (!b.rebateItemId || item.id === b.rebateItemId)));
    if (b.rebateItemId) assert(rebateGrant, "指定季度返利已失效或与客户不符");
    const rebateItem = rebateGrant?.items.find(item => item.type === "rebate");
    const rebate = rebateItem ? {
      p: rebateGrant,
      it: rebateItem
    } : null;
    let discount = 0;
    if (disc) {
      assert(!s.orders.some(o => o.customerId === c.id), "客户已有发货记录，不符合首单资格");
      assert(gross >= disc.it.threshold, "订单未达到首单优惠门槛");
      discount = Math.round(gross * disc.it.rate / 10000);
      if (discount) {
        freezeItem(s, disc.p, disc.it, discount, id, "订单优惠预留");
        useItem(s, disc.p, disc.it, discount, id);
      }
    }
    const net = gross - discount;
    const total = Math.round(net * 0.03),
      shares = [Math.round(total * .1), Math.round(total * .2), Math.round(total * .3)];
    shares.push(total - shares.reduce((a, x) => a + x, 0));
    const allocation = ["CO", c.centerPoolId, c.regionPoolId, c.provincePoolId].map((poolId, j) => ({
      poolId,
      amount: shares[j],
      returned: 0
    }));
    const o = {
      id,
      reference: String(b.reference || id),
      date: s.date,
      customerId: c.id,
      gross,
      net,
      discount,
      returned: 0,
      returnedNet: 0,
      returnedDiscount: 0,
      status: "shipped",
      policyId: b.policyId || "",
      discountItemId: b.discountItemId || "",
      rebatePolicyId: rebate?.p.id || "",
      rebateItemId: rebate?.it.id || "",
      quarter: quarter(s.date),
      allocation,
      returns: []
    };
    s.orders.push(o);
    allocation.forEach(a => post(s, a.poolId, a.amount, 0, 0, "订单入池", id, "发货净额×3%"));
    if (rebate) applyRebate(s, rebate.p, rebate.it, o.quarter, id);
    return id;
  };
  function undoUse(s, p, it, n, source, kind) {
    if (!n) return;
    assert(it.used >= n, "冲回额超过已用");
    it.used -= n;
    if (p.status === "closed") {
      it.released += n;
      const t = p.transferId ? transfer(s, p.transferId) : null;
      post(s, p.poolId, n, 0, -n, kind, source, "已结案权益冲回", {
        policyId: p.id,
        itemId: it.id
      });
      if (t && t.status === "approved") t.remaining += n;else if (t && t.status === "recovered") {
        post(s, p.poolId, -n, 0, 0, "专项追加退回", source, t.purpose);
        post(s, t.fromId, n, 0, 0, "专项追加收回", source, t.purpose);
        t.recovered += n;
      }
    } else {
      it.available += n;
      post(s, p.poolId, 0, n, -n, kind, source, "退回原政策子项", {
        policyId: p.id,
        itemId: it.id
      });
    }
  }
  ops.returnOrder = (s, b) => {
    const o = find(s.orders, b.id, "订单"),
      n = amount(b.amount, "本次原价退货");
    assert(o.returned + n <= o.gross, "超过订单剩余可退金额");
    if (b.reference) assert(!s.orders.some(x => x.returns.some(y => y.reference === b.reference)), "该退货来源单已处理");
    const rid = next(s, "RET"),
      sum = o.returned + n;
    const net = Math.round(o.net * sum / o.gross),
      discount = sum - net,
      undo = discount - o.returnedDiscount;
    o.returned = sum;
    o.returnedNet = net;
    o.returnedDiscount = discount;
    o.status = sum === o.gross ? "returned" : "partial";
    o.returns.push({
      id: rid,
      date: s.date,
      amount: n,
      reference: b.reference || rid
    });
    o.allocation.forEach(a => {
      const cumulative = Math.round(a.amount * sum / o.gross),
        delta = cumulative - a.returned;
      a.returned = cumulative;
      post(s, a.poolId, -delta, 0, 0, "退货冲回", rid, "原发货 " + o.id, {
        orderId: o.id
      });
    });
    if (o.discountItemId) {
      const p = policy(s, o.policyId);
      undoUse(s, p, itemOf(p, o.discountItemId), undo, rid, "订单折让冲回");
    }
    if (o.rebateItemId) {
      const p = policy(s, o.rebatePolicyId || o.policyId);
      applyRebate(s, p, itemOf(p, o.rebateItemId), o.quarter, rid);
    }
    return rid;
  };
  ops.settleRebate = (s, b) => {
    const p = policy(s, b.id),
      it = itemOf(p, b.itemId);
    assert(it.type === "rebate", "请选择返利子项");
    const recs = Object.values(it.periods).filter(q => q.held > 0 && (!b.period || b.period === q.period));
    assert(recs.length, "没有待确认的返利");
    const id = next(s, "REB");
    const ready = recs.filter(q => q.period < quarter(s.date) || p.end <= s.date || p.status === "expired");
    assert(ready.length, "尚未到季度结算日或政策截止日");
    for (const q of ready) {
      const n = q.held;
      useItem(s, p, it, n, id);
      q.used += n;
      q.held = 0;
      q.settlementId = id;
    }
    return id;
  };
  ops.confirmRecovery = (s, b) => {
    const r = find(s.recoveries, b.id, "追回单");
    assert(r.status === "pending", "追回单已处理");
    const p = policy(s, r.policyId),
      it = itemOf(p, r.itemId);
    undoUse(s, p, it, r.amount, r.id, "返利追回确认");
    it.periods[r.period].used -= r.amount;
    r.status = "confirmed";
    return r.id;
  };
  function validate(s) {
    refresh(s);
    for (const p of s.pools) {
      const promised = s.policies.filter(x => x.poolId === p.id && ["active", "scheduled", "expired"].includes(x.status)).reduce((a, x) => a + x.items.reduce((v, i) => v + i.available + i.held, 0), 0);
      const direct = s.expenses.filter(x => x.poolId === p.id && !x.policyId).reduce((a, e) => a + e.held, 0);
      assert(p.frozen === promised + direct, "台账校验失败：冻结余额与未结责任不一致");
    }
    for (const p of s.policies.filter(x => !["pending", "rejected"].includes(x.status))) {
      for (const i of p.items) assert(Math.min(i.available, i.held, i.used, i.released) >= 0 && i.cap === i.available + i.held + i.used + i.released, "政策子项余额无法核平");
    }
  }
  function seed() {
    const s = base();
    for (const op of s.opening) {
      const p = pool(s, op.id);
      p.available = 0;
      post(s, p.id, op.balance, 0, 0, "期初建账", "OPEN-" + p.id, "试点期初预算");
    }
    const p = ops.submitPolicy(s, {
      name: "江苏悦食冬季合作政策",
      customerId: "C01",
      start: "2026-11-01",
      end: "2026-12-31",
      items: [{
        templateId: "first",
        cap: 80000
      }, {
        templateId: "quarter",
        cap: 100000
      }, {
        templateId: "display",
        cap: 60000
      }]
    });
    ops.approvePolicy(s, {
      id: p
    });
    const set = policy(s, p).items;
    ops.shipOrder(s, {
      customerId: "C01",
      gross: 1000000,
      policyId: p,
      discountItemId: set[0].id,
      rebateItemId: set[1].id,
      reference: "OMS-2601128"
    });
    const ex = ops.submitExpense(s, {
      customerId: "C01",
      type: "陈列费用",
      amount: 40000,
      gross: 80000,
      proof: "PZ-061",
      shop: "江苏悦食苏州一店",
      period: "2026-11",
      fact: "CL-SZ01-2611",
      policyId: p,
      itemId: set[2].id
    });
    ops.approveExpense(s, {
      id: ex
    });
    ops.submitExpense(s, {
      customerId: "C02",
      type: "进场费用",
      amount: 150000,
      gross: 200000,
      proof: "PZ-072",
      fact: "JC-HD-011",
      shop: "餐饮样板店"
    });
    ops.submitPolicy(s, {
      customerId: "C04",
      name: "私域冬季首单支持",
      start: "2026-11-30",
      end: "2026-12-31",
      items: [{
        templateId: "first",
        cap: 50000
      }]
    });
    ops.submitTransfer(s, {
      fromId: "CO",
      toId: "PR3",
      mode: "special",
      amount: 300000,
      purpose: "大客门店冬季进场支持"
    });
    validate(s);
    return s;
  }
  let persistentStorage = true;
  function read() {
    if (!persistentStorage) return null;
    try {
      const raw = host.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s.version === 4) {
          validate(s);
          return s;
        }
      }
    } catch (e) {/* File preview or private storage. */}
    return null;
  }
  let state = read() || seed();
  function write(s) {
    validate(s);
    try {
      if (host.localStorage) host.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch (error) {
      persistentStorage = false;
    }
    state = s;
  }
  function act(name, payload = {}) {
    try {
      assert(Object.prototype.hasOwnProperty.call(ops, name), "不支持的操作");
      const s = copy(read() || state);
      if (payload.requestId) {
        const k = name + ":" + payload.requestId,
          prior = s.events[k];
        if (prior) {
          assert(prior.payload === JSON.stringify(payload), "重复请求的内容不一致");
          return {
            ok: true,
            id: prior.id,
            data: copy(s)
          };
        }
      }
      syncDates(s);
      const id = ops[name](s, payload);
      if (payload.requestId) s.events[name + ":" + payload.requestId] = {
        id,
        payload: JSON.stringify(payload)
      };
      write(s);
      return {
        ok: true,
        id,
        data: copy(s)
      };
    } catch (error) {
      return {
        ok: false,
        error: error.message
      };
    }
  }
  const api = {
    getState: () => copy(read() || state),
    act,
    seed: () => copy(seed()),
    reset: () => {
      const s = seed();
      write(s);
      return copy(s);
    },
    expenseTypes: TYPES.slice()
  };
  host.TGX = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
