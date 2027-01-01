/* آزمون‌های لایه‌ی داده: مهاجرت، مانده‌ها، جریمه، قسط، بودجه، حساب‌ها، نظرسنجی، نسخه‌ی فقط‌خواندنی */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

function fresh() {
  const w = load(['util.js', 'bank.js', 'store.js'], { today: '2027-01-01' });   // ۱۱ دی ۱۴۰۵
  w.S.data = w.S.migrate(null);
  return w;
}
function building(w, n) {
  const S = w.S, b = S.addBuilding({ name: 'آزمون' });
  for (let i = 1; i <= (n || 4); i++) S.addUnit({ no: i, area: 100 * i, persons: i }, b);
  S.touch();
  return b;
}

test('مهاجرت داده‌ی نسخه‌ی ۱', () => {
  const w = fresh(), S = w.S;
  const v1 = {
    v: 1, settings: { theme: 'dark', currency: 'toman', pin: '', active: 'B1' },
    buildings: [{
      id: 'B1', name: 'قدیمی', fundOpening: 1000, charge: { base: 10, perM2: 0, perPerson: 0, perParking: 0, emptyPercent: 50, round: 1000, dueDay: 12 },
      units: [{ id: 'u2', no: '2', owner: { name: 'ب', phone: '' }, tenant: { name: '', phone: '' }, status: 'owner', area: 90, persons: 2, parking: 1, opening: 0 },
        { id: 'u1', no: '1', owner: { name: 'الف', phone: '' }, tenant: { name: '', phone: '' }, status: 'owner', area: 80, persons: 1, parking: 1, opening: 500 }],
      tx: [{ id: 't1', type: 'payment', unitId: 'u1', amount: 200, date: '1405/09/05', createdAt: 5 }, { id: 't2', type: 'payment', unitId: 'u2', amount: 300, date: '1405/09/01', createdAt: 2 }],
      batches: [{ id: 'bt', kind: 'monthly', title: 'شارژ آذر', date: '1405/09/01', period: '1405-09' }], notices: [], tasks: [], contacts: []
    }]
  };
  const d = S.migrate(JSON.parse(JSON.stringify(v1)));
  const b = d.buildings[0];
  assert.equal(d.v, 2);
  assert.equal(d.settings.theme, 'dark');
  assert.equal(d.settings.fontScale, 0);   // ۰ یعنی مطابق اندازه‌ی متن گوشی
  assert.deepEqual(Array.from(S.unitsSorted(b), (u) => u.code), [1, 2]);
  assert.equal(b.tx.find((t) => t.id === 't2').no, 1);   // بر اساس زمان ثبت
  assert.equal(b.tx.find((t) => t.id === 't1').no, 2);
  assert.equal(b.seq.receipt, 2);
  assert.equal(b.batches[0].due, '1405/09/12');
  assert.equal(b.late.on, false);
  assert.equal(b.charge.tag, true);
  assert.ok(Array.isArray(b.plans) && Array.isArray(b.log));
  // دوباره اجرا شدن مهاجرت چیزی را خراب نکند
  const again = S.migrate(JSON.parse(JSON.stringify(d)));
  assert.equal(JSON.stringify(again.buildings[0].units), JSON.stringify(b.units));
});

test('کد واحد و مبلغ برچسب‌دار', () => {
  const w = fresh(), S = w.S, b = building(w, 3);
  assert.deepEqual(Array.from(b.units, (u) => u.code), [1, 2, 3]);
  b.units.splice(1, 1);
  const u = S.addUnit({ no: 9 }, b);
  assert.equal(u.code, 2);   // کد آزاد دوباره استفاده می‌شود
  assert.equal(S.tagAmount(1250000, { code: 7 }), 1250007);
  assert.equal(S.tagAmount(1254321, { code: 7 }), 1254007);
  assert.equal(S.tagAmount(500, { code: 7 }), 500);
});

test('مانده، بستانکاری و تخصیص FIFO', () => {
  const w = fresh(), S = w.S, b = building(w, 2), [u1] = S.unitsSorted(b);
  S.addTx({ type: 'charge', unitId: u1.id, amount: 1000, date: '1405/08/01' }, b);
  S.addTx({ type: 'charge', unitId: u1.id, amount: 1000, date: '1405/09/01' }, b);
  S.addTx({ type: 'payment', unitId: u1.id, amount: 700, date: '1405/09/05' }, b);
  S.addTx({ type: 'credit', unitId: u1.id, amount: 500, date: '1405/09/06' }, b);
  assert.equal(S.balance(u1.id, b), 800);
  const alloc = S.allocation(b), ch = b.tx.filter((t) => t.type === 'charge');
  assert.equal(alloc[ch[0].id], 1000);
  assert.equal(alloc[ch[1].id], 200);
  assert.equal(S.fund(b), 700);                          // بستانکاری پول نقد نیست
  const sm = S.summary('1405/09/01', '1405/09/30', b);
  assert.equal(sm.credits, 500); assert.equal(sm.payments, 700);
  const ag = S.aging(b, '1405/10/11');
  assert.equal(ag.units[u1.id][1], 800);                 // ۴۰ روز
});

test('جریمه‌ی دیرکرد: مهلت، ارفاق، تکرار و جلوگیری از تکرار', () => {
  const w = fresh(), S = w.S, b = building(w, 2), [u1, u2] = S.unitsSorted(b);
  b.late = { on: true, mode: 'percent', value: 10, grace: 5, repeat: false };
  const bt = S.issueBatch({ title: 'شارژ مهر', date: '1405/07/01', period: '1405-07', due: '1405/07/10', rows: [{ unitId: u1.id, amount: 1000000 }, { unitId: u2.id, amount: 1000000 }] }, b);
  S.addTx({ type: 'payment', unitId: u2.id, amount: 1000000, date: '1405/07/08' }, b);
  assert.equal(S.lateCandidates(b, '1405/07/15').length, 0);    // هنوز در مهلت ارفاق
  let c = S.lateCandidates(b, '1405/07/16');
  assert.equal(c.length, 1); assert.equal(c[0].unitId, u1.id); assert.equal(c[0].fee, 100000);
  S.issueLate(c, '1405/07/16', b);
  assert.equal(S.lateCandidates(b, '1405/07/20').length, 0);    // دوباره صادر نشود
  assert.equal(S.balance(u1.id, b), 1100000);
  b.late.repeat = true; S.touch();
  c = S.lateCandidates(b, '1405/09/20');                        // ۶۵ روز پس از پایان ارفاق → ماه ۲ و ۳
  assert.deepEqual(Array.from(c, (x) => x.n), [2, 3]);
  b.late.mode = 'fixed'; b.late.value = 50000; S.touch();
  assert.equal(S.lateCandidates(b, '1405/09/20')[0].fee, 50000);
  S.removeBatch(bt.id, b);                                      // با حذف صدور، جریمه‌هایش هم حذف شوند
  assert.equal(b.tx.filter((t) => t.kind === 'late').length, 0);
});

test('شارژ فوق‌العاده‌ی قسطی', () => {
  const w = fresh(), S = w.S, b = building(w, 3);
  b.charge.tag = false;
  const plan = S.createPlan({ title: 'آسانسور', total: 10000000, basis: 'equal', count: 3, start: '1405-09' }, b);
  const ids = Object.keys(plan.shares);
  assert.equal(ids.length, 3);
  ids.forEach((id) => {
    const parts = [1, 2, 3].map((n) => S.planPart(plan, id, n));
    assert.equal(parts.reduce((a, x) => a + x, 0), plan.shares[id]);
  });
  assert.equal(Object.values(plan.shares).reduce((a, x) => a + x, 0), 10000000);
  assert.equal(S.planDue(b, '1405-10').length, 1);
  S.issuePlanPart(plan, '1405/09/03', b);
  S.issuePlanPart(plan, '1405/10/03', b);
  assert.equal(S.planNext(plan), 3);
  assert.equal(S.planDue(b, '1405-10').length, 0);              // قسط ۳ برای بهمن است
  assert.equal(S.planDue(b, '1405-11').length, 1);
  const st = S.planStats(plan, b);
  assert.equal(st.issued, 2); assert.equal(st.percent, 0);
  S.removeBatch(plan.issued[1].batchId, b);
  assert.equal(plan.issued.length, 1);
});

test('حساب‌ها و انتقال', () => {
  const w = fresh(), S = w.S, b = building(w, 1), u = b.units[0];
  b.fundOpening = 1000; b.accounts.push({ id: 'cash', name: 'نقدی', opening: 500 });
  S.addTx({ type: 'payment', unitId: u.id, amount: 300, account: 'cash' }, b);
  S.addTx({ type: 'expense', amount: 200 }, b);
  S.addTx({ type: 'transfer', amount: 400, account: 'cash', to: '' }, b);
  const ab = S.accountBalances(b);
  assert.equal(ab[''], 1200); assert.equal(ab.cash, 400);
  assert.equal(S.fund(b), 1600);
  assert.equal(S.fund(b, 'cash'), 400);
});

test('بودجه و تسویه‌ی پایان سال', () => {
  const w = fresh(), S = w.S, b = building(w, 2);
  const bg = S.budget(1405, b); bg.lines = { clean: 1200000, power: 600000 }; bg.reserve = 10;
  const t = S.budgetTotals(1405, b);
  assert.equal(t.base, 1800000); assert.equal(t.total, 1980000); assert.equal(t.monthly, 165000);
  const [u1, u2] = S.unitsSorted(b);
  S.issueBatch({ title: 'شارژ', date: '1405/05/01', rows: [{ unitId: u1.id, amount: 600000 }, { unitId: u2.id, amount: 600000 }] }, b);
  S.addTx({ type: 'expense', category: 'clean', amount: 1000000, date: '1405/05/10' }, b);
  let r = S.yearResult(1405, b);
  assert.equal(r.result, 200000);
  const out = S.settleYear(1405, 'equal', b);
  assert.equal(out.kind, 'credit');
  assert.equal(b.tx.filter((x) => x.type === 'credit').reduce((a, x) => a + x.amount, 0), 200000);
  r = S.yearResult(1405, b);
  assert.equal(r.settled, true);
  const sug = S.budgetSuggest(1406, 20, b);
  assert.equal(sug.clean, 1200000);
});

test('نظرسنجی و حد نصاب', () => {
  const w = fresh(), S = w.S, b = building(w, 4), us = S.unitsSorted(b);
  const poll = { options: ['بله', 'خیر'], weight: 'area', votes: { [us[0].id]: 0, [us[1].id]: 0, [us[3].id]: 1 } };
  const r = S.pollResults(poll, b);
  assert.equal(r.options[0].count, 2); assert.equal(r.options[1].area, 400);
  assert.equal(r.winner, 1);          // با وزن متراژ: ۴۰۰ در برابر ۳۰۰
  poll.weight = 'unit';
  assert.equal(S.pollResults(poll, b).winner, 0);
  const q = S.quorum([us[2].id, us[3].id], b);
  assert.equal(q.present, 2); assert.equal(q.pctArea, 70); assert.equal(q.majority, false);
});

test('نسخه‌ی فقط‌خواندنی: افزودن و به‌روزرسانی', () => {
  const w = fresh(), S = w.S, b = building(w, 2);
  const snap = JSON.parse(JSON.stringify(S.snapshot(b)));
  const ro = S.importSnapshot(snap);
  assert.notEqual(ro.id, b.id);
  assert.equal(S.isRO(ro), true); assert.equal(S.isRO(b), false);
  assert.equal(S.data.buildings.length, 2);
  snap.building.name = 'تغییر کرد';
  const ro2 = S.importSnapshot(snap);
  assert.equal(S.data.buildings.length, 2);
  assert.equal(ro2.id, ro.id); assert.equal(ro2.name, 'تغییر کرد');
});

test('جست‌وجوی سراسری', () => {
  const w = fresh(), S = w.S, b = building(w, 2), u = b.units[0];
  u.owner.name = 'کاوه آهنگر';
  S.addTx({ type: 'expense', title: 'تعمیر موتورخانه', amount: 2500000 }, b);
  const p = S.addTx({ type: 'payment', unitId: u.id, amount: 1250007 }, b);
  assert.equal(S.search('کاوه', b).units.length, 1);
  assert.equal(S.search('موتورخانه', b).tx.length, 1);
  assert.equal(S.search('۱,۲۵۰,۰۰۷', b).tx[0].id, p.id);
});

test('داده‌ی نمونه سالم است', () => {
  const w = fresh(), S = w.S;
  const b = S.demo();
  assert.equal(b.units.length, 8);
  assert.ok(b.tx.length > 30);
  assert.ok(S.totalDebt(b) > 0);
  assert.ok(S.lateCandidates(b).length > 0);
  assert.equal(b.plans[0].issued.length, 1);
  assert.equal(S.billsOpen(b).length, 1);
  const codes = new Set(b.units.map((u) => u.code));
  assert.equal(codes.size, 8);
  b.tx.filter((t) => t.type === 'charge' && t.batchId && S.batch(t.batchId, b).kind === 'monthly').forEach((t) => {
    assert.equal(t.amount % 1000, S.unit(t.unitId, b).code);
  });
});
