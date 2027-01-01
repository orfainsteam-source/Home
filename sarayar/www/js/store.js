/* سرایار — داده‌ها: نگهداری، محاسبه‌ی مانده‌ها، صندوق، گزارش‌ها */
(function () {
  'use strict';
  var U = window.U, J = U.J;
  var KEY = 'sarayar.data.v1';
  var native = window.SarayarNative || null;

  var DEFAULT_CATEGORIES = [
    { id: 'water', name: 'آب', icon: 'droplet', color: '#2F80ED' },
    { id: 'power', name: 'برق مشاع', icon: 'zap', color: '#F2A93B' },
    { id: 'gas', name: 'گاز', icon: 'flame', color: '#EB5757' },
    { id: 'clean', name: 'نظافت', icon: 'sparkles', color: '#27AE60' },
    { id: 'elevator', name: 'آسانسور', icon: 'layers', color: '#9B51E0' },
    { id: 'repair', name: 'تعمیرات', icon: 'wrench', color: '#E67E22' },
    { id: 'guard', name: 'نگهبانی و سرایداری', icon: 'shield-check', color: '#34495E' },
    { id: 'garden', name: 'فضای سبز', icon: 'trees', color: '#16A085' },
    { id: 'insurance', name: 'بیمه', icon: 'shield', color: '#2D9CDB' },
    { id: 'office', name: 'اداری و متفرقه', icon: 'clipboard-list', color: '#7F8C8D' }
  ];

  var METHODS = { cash: 'نقدی', card: 'کارت به کارت', bank: 'واریز بانکی', pos: 'کارتخوان', online: 'درگاه آنلاین', other: 'سایر' };

  function emptyData() {
    return { v: 1, createdAt: Date.now(), settings: { theme: 'system', currency: 'toman', pin: '', active: '' }, buildings: [] };
  }

  function newBuilding(o) {
    o = o || {};
    return {
      id: U.uid(), name: o.name || 'ساختمان من', address: o.address || '', createdAt: Date.now(),
      manager: o.manager || '', managerPhone: o.managerPhone || '',
      card: '', sheba: '', cardOwner: '', fundOpening: +o.fundOpening || 0,
      charge: { base: 0, perM2: 0, perPerson: 0, perParking: 0, emptyPercent: 50, round: 1000, dueDay: 10 },
      categories: U.clone(DEFAULT_CATEGORIES),
      units: [], tx: [], batches: [], notices: [], tasks: [], contacts: []
    };
  }

  function newUnit(o) {
    o = o || {};
    return {
      id: U.uid(), no: String(o.no || ''), floor: o.floor == null ? '' : String(o.floor), area: +o.area || 0,
      persons: o.persons == null ? 1 : +o.persons, parking: o.parking == null ? 1 : +o.parking,
      status: o.status || 'owner', owner: { name: (o.owner && o.owner.name) || '', phone: (o.owner && o.owner.phone) || '' },
      tenant: { name: (o.tenant && o.tenant.name) || '', phone: (o.tenant && o.tenant.phone) || '' },
      opening: +o.opening || 0, note: o.note || ''
    };
  }

  var S = {
    data: null,
    native: native,
    METHODS: METHODS,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    listeners: [],

    load: function () {
      var raw = '';
      try { raw = native ? native.loadData() : localStorage.getItem(KEY); } catch (e) { raw = ''; }
      var d = null;
      if (raw) { try { d = JSON.parse(raw); } catch (e) { d = null; } }
      S.data = S.migrate(d || emptyData());
      return S.data;
    },
    migrate: function (d) {
      if (!d.settings) d.settings = emptyData().settings;
      if (!d.buildings) d.buildings = [];
      d.buildings.forEach(function (b) {
        ['units', 'tx', 'batches', 'notices', 'tasks', 'contacts'].forEach(function (k) { if (!b[k]) b[k] = []; });
        if (!b.categories || !b.categories.length) b.categories = U.clone(DEFAULT_CATEGORIES);
        if (!b.charge) b.charge = newBuilding().charge;
      });
      if (d.buildings.length && !S.findBuilding(d, d.settings.active)) d.settings.active = d.buildings[0].id;
      return d;
    },
    findBuilding: function (d, id) { for (var i = 0; i < d.buildings.length; i++) if (d.buildings[i].id === id) return d.buildings[i]; return null; },
    saveNow: function () {
      var raw = JSON.stringify(S.data);
      try {
        if (native) { if (native.saveData(raw) === false) throw new Error('native save failed'); }
        else localStorage.setItem(KEY, raw);
        return true;
      } catch (e) {
        if (window.App) window.App.toast('ذخیره‌ی اطلاعات ناموفق بود!', 'error');
        return false;
      }
    },
    save: null,   // پایین‌تر: نسخه‌ی تأخیری
    commit: function () { S.save(); S.listeners.forEach(function (f) { f(); }); },
    replaceAll: function (d) { S.data = S.migrate(d); S.saveNow(); },

    get b() { return S.findBuilding(S.data, S.data.settings.active); },
    setActive: function (id) { S.data.settings.active = id; S.commit(); },
    addBuilding: function (o) {
      var b = newBuilding(o); S.data.buildings.push(b); S.data.settings.active = b.id; return b;
    },
    newUnit: newUnit,
    removeBuilding: function (id) {
      S.data.buildings = S.data.buildings.filter(function (b) { return b.id !== id; });
      S.data.settings.active = S.data.buildings.length ? S.data.buildings[0].id : '';
    },

    /* ---------- جست‌وجو ---------- */
    unit: function (id, b) { b = b || S.b; if (!b) return null; for (var i = 0; i < b.units.length; i++) if (b.units[i].id === id) return b.units[i]; return null; },
    cat: function (id, b) {
      b = b || S.b; if (!b) return null;
      for (var i = 0; i < b.categories.length; i++) if (b.categories[i].id === id) return b.categories[i];
      return { id: id || 'other', name: 'سایر', icon: 'tag', color: '#7F8C8D' };
    },
    batch: function (id, b) { b = b || S.b; for (var i = 0; i < b.batches.length; i++) if (b.batches[i].id === id) return b.batches[i]; return null; },
    txById: function (id, b) { b = b || S.b; for (var i = 0; i < b.tx.length; i++) if (b.tx[i].id === id) return b.tx[i]; return null; },

    occupant: function (u) {   // ساکن فعلی واحد
      if (u.status === 'tenant' && (u.tenant.name || u.tenant.phone)) return { name: u.tenant.name, phone: u.tenant.phone, role: 'مستأجر' };
      if (u.status === 'empty') return { name: u.owner.name, phone: u.owner.phone, role: 'مالک (خالی)' };
      return { name: u.owner.name, phone: u.owner.phone, role: 'مالک' };
    },
    unitTitle: function (u) { return 'واحد ' + u.no; },
    unitsSorted: function (b) {
      b = b || S.b;
      return b.units.slice().sort(function (x, y) {
        var a = parseFloat(U.toLatin(x.no)), c = parseFloat(U.toLatin(y.no));
        if (isFinite(a) && isFinite(c) && a !== c) return a - c;
        return String(x.no).localeCompare(String(y.no), 'fa');
      });
    },

    /* ---------- تراکنش‌ها ---------- */
    addTx: function (t) {
      var tx = {
        id: U.uid(), type: t.type, date: t.date || J.today(), amount: Math.round(+t.amount || 0),
        unitId: t.unitId || '', title: t.title || '', category: t.category || '', method: t.method || '',
        ref: t.ref || '', note: t.note || '', payer: t.payer || 'resident', batchId: t.batchId || '',
        expenseId: t.expenseId || '', createdAt: Date.now()
      };
      S.b.tx.push(tx);
      return tx;
    },
    removeTx: function (id) {
      var b = S.b, t = S.txById(id);
      if (!t) return;
      // هزینه‌ای که بین واحدها سرشکن شده، شارژهایش را هم ببرد
      if (t.type === 'expense' && t.batchId) S.removeBatch(t.batchId);
      b.tx = b.tx.filter(function (x) { return x.id !== id; });
      if (t.batchId && t.type === 'charge') {
        var bt = S.batch(t.batchId);
        if (bt && !b.tx.some(function (x) { return x.batchId === bt.id && x.type === 'charge'; })) b.batches = b.batches.filter(function (x) { return x.id !== bt.id; });
      }
    },
    removeBatch: function (id) {   // شارژهای یک صدور حذف می‌شوند؛ هزینه‌ی مرتبط (اگر باشد) می‌ماند
      var b = S.b;
      b.tx = b.tx.filter(function (x) { return !(x.batchId === id && x.type === 'charge'); });
      b.tx.forEach(function (x) { if (x.batchId === id) x.batchId = ''; });
      b.batches = b.batches.filter(function (x) { return x.id !== id; });
    },
    txSorted: function (filter, b) {
      b = b || S.b;
      return b.tx.filter(filter || function () { return true; }).sort(function (x, y) {
        return x.date < y.date ? 1 : x.date > y.date ? -1 : (y.createdAt || 0) - (x.createdAt || 0);
      });
    },

    /* ---------- مانده‌ها ---------- */
    // مانده‌ی مثبت = بدهکار، منفی = بستانکار
    balances: function (b) {
      b = b || S.b;
      var res = {};
      b.units.forEach(function (u) { res[u.id] = { total: u.opening || 0, owner: 0, resident: u.opening || 0, charged: 0, paid: 0 }; });
      b.tx.forEach(function (t) {
        var r = res[t.unitId]; if (!r) return;
        var side = t.payer === 'owner' ? 'owner' : 'resident';
        if (t.type === 'charge') { r.total += t.amount; r[side] += t.amount; r.charged += t.amount; }
        else if (t.type === 'payment') { r.total -= t.amount; r[side] -= t.amount; r.paid += t.amount; }
      });
      return res;
    },
    balance: function (unitId) { var r = S.balances()[unitId]; return r ? r.total : 0; },
    totalDebt: function (b) {
      var bal = S.balances(b), s = 0;
      for (var k in bal) if (bal[k].total > 0) s += bal[k].total;
      return s;
    },
    debtors: function (b) {
      b = b || S.b;
      var bal = S.balances(b);
      return S.unitsSorted(b).filter(function (u) { return bal[u.id].total > 0; })
        .map(function (u) { return { unit: u, amount: bal[u.id].total }; })
        .sort(function (x, y) { return y.amount - x.amount; });
    },
    fund: function (b) {
      b = b || S.b;
      var s = b.fundOpening || 0;
      b.tx.forEach(function (t) {
        if (t.type === 'payment' || t.type === 'income') s += t.amount;
        else if (t.type === 'expense') s -= t.amount;
      });
      return s;
    },

    /* تخصیص پرداخت‌ها به قدیمی‌ترین بدهی‌ها (FIFO) → وضعیت پرداخت هر شارژ */
    allocation: function (b) {
      b = b || S.b;
      var paidOf = {};
      b.units.forEach(function (u) {
        var charges = [], credit = 0;
        if ((u.opening || 0) > 0) charges.push({ id: '__open_' + u.id, amount: u.opening, date: '0000' });
        else credit += -(u.opening || 0);
        b.tx.forEach(function (t) {
          if (t.unitId !== u.id) return;
          if (t.type === 'charge') charges.push(t);
          else if (t.type === 'payment') credit += t.amount;
        });
        charges.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : (x.createdAt || 0) - (y.createdAt || 0); });
        charges.forEach(function (c) {
          var p = Math.min(credit, c.amount); paidOf[c.id] = p; credit -= p;
        });
      });
      return paidOf;
    },
    batchStats: function (batch, b, alloc) {
      b = b || S.b; alloc = alloc || S.allocation(b);
      var total = 0, paid = 0, units = 0, fullyPaid = 0;
      b.tx.forEach(function (t) {
        if (t.batchId !== batch.id || t.type !== 'charge') return;
        total += t.amount; paid += alloc[t.id] || 0; units++;
        if ((alloc[t.id] || 0) >= t.amount) fullyPaid++;
      });
      return { total: total, paid: paid, units: units, fullyPaid: fullyPaid, percent: total ? Math.round(paid * 100 / total) : 0 };
    },
    batchesSorted: function (b) {
      b = b || S.b;
      return b.batches.slice().sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : (y.createdAt || 0) - (x.createdAt || 0); });
    },

    /* ---------- محاسبه‌ی سهم واحدها ---------- */
    // mode: 'formula' (پایه + متراژ + نفر + پارکینگ) یا 'split' (تقسیم مبلغ کل با وزن)
    weight: function (u, basis) {
      if (basis === 'area') return u.area || 0;
      if (basis === 'persons') return u.persons || 0;
      if (basis === 'parking') return u.parking || 0;
      if (basis === 'mix') return (u.area || 0) / 100 + (u.persons || 0);
      return 1;
    },
    computeShares: function (opt, b) {
      b = b || S.b;
      var units = S.unitsSorted(b).filter(function (u) { return !opt.exclude || !opt.exclude[u.id]; });
      var emptyF = opt.emptyPercent == null ? 100 : +opt.emptyPercent;
      var round = +opt.round || 1;
      var rows = [];
      if (opt.mode === 'split') {
        var ws = units.map(function (u) {
          var w = S.weight(u, opt.basis);
          if (u.status === 'empty') w = w * emptyF / 100;
          return w;
        });
        var tw = U.sum(ws), maxI = -1;
        units.forEach(function (u, i) {
          rows.push({ unit: u, amount: tw ? U.roundTo(opt.total * ws[i] / tw, round) : 0 });
          if (ws[i] > 0 && (maxI < 0 || ws[i] > ws[maxI])) maxI = i;
        });
        // اختلاف ناشی از گرد کردن به بزرگ‌ترین سهم اضافه شود تا جمع دقیقاً برابر مبلغ کل باشد
        if (maxI >= 0 && opt.exact !== false) rows[maxI].amount += Math.round(opt.total) - U.sum(rows, function (r) { return r.amount; });
      } else {
        units.forEach(function (u) {
          var a = (+opt.base || 0) + (+opt.perM2 || 0) * (u.area || 0) + (+opt.perPerson || 0) * (u.persons || 0) + (+opt.perParking || 0) * (u.parking || 0);
          if (u.status === 'empty') a = a * emptyF / 100;
          rows.push({ unit: u, amount: U.roundTo(a, round) });
        });
      }
      return rows;
    },
    issueBatch: function (o) {   // {kind, title, date, period, payer, rows:[{unitId, amount}], meta}
      var b = S.b;
      var batch = { id: U.uid(), kind: o.kind || 'monthly', title: o.title, date: o.date, period: o.period || J.period(o.date), payer: o.payer || 'resident', meta: o.meta || {}, createdAt: Date.now() };
      b.batches.push(batch);
      o.rows.forEach(function (r) {
        if (!(r.amount > 0)) return;
        S.addTx({ type: 'charge', unitId: r.unitId, amount: r.amount, date: o.date, title: o.title, payer: o.payer, batchId: batch.id, expenseId: o.expenseId || '' });
      });
      return batch;
    },

    /* ---------- گزارش ---------- */
    inRange: function (t, from, to) { return t.date >= from && t.date <= to; },
    periodRange: function (period) {
      var p = J.periodParts(period);
      return { from: J.make(p.jy, p.jm, 1), to: J.make(p.jy, p.jm, J.monthLength(p.jy, p.jm)) };
    },
    yearRange: function (jy) { return { from: J.make(jy, 1, 1), to: J.make(jy, 12, J.monthLength(jy, 12)) }; },
    summary: function (from, to, b) {
      b = b || S.b;
      var r = { payments: 0, income: 0, expense: 0, charged: 0, byCat: {}, count: 0, opening: b.fundOpening || 0 };
      b.tx.forEach(function (t) {
        var delta = t.type === 'payment' || t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0;
        if (t.date < from) { r.opening += delta; return; }
        if (t.date > to) return;
        r.count++;
        if (t.type === 'payment') r.payments += t.amount;
        else if (t.type === 'income') r.income += t.amount;
        else if (t.type === 'charge') r.charged += t.amount;
        else if (t.type === 'expense') { r.expense += t.amount; r.byCat[t.category || 'other'] = (r.byCat[t.category || 'other'] || 0) + t.amount; }
      });
      r.net = r.payments + r.income - r.expense;
      r.closing = r.opening + r.net;
      return r;
    },
    monthly: function (n, b) {   // n ماه اخیر
      var out = [], p = J.currentPeriod();
      for (var i = n - 1; i >= 0; i--) {
        var per = J.periodShift(p, -i), rg = S.periodRange(per), s = S.summary(rg.from, rg.to, b);
        out.push({ period: per, inflow: s.payments + s.income, outflow: s.expense, charged: s.charged });
      }
      return out;
    },

    /* ---------- کارها ---------- */
    dueTasks: function (days, b) {
      b = b || S.b; var today = J.today();
      return b.tasks.filter(function (t) { return !t.done && t.due && J.diffDays(today, t.due) <= days; })
        .sort(function (x, y) { return x.due < y.due ? -1 : 1; });
    },

    /* ---------- داده‌ی نمونه ---------- */
    demo: function () {
      var today = J.today(), per = J.currentPeriod();
      var b = S.addBuilding({ name: 'مجتمع مسکونی یاس (نمونه)', address: 'تهران، خیابان نمونه، پلاک ۱۲', manager: 'مدیر ساختمان', managerPhone: '09120000000', fundOpening: 12000000 });
      b.card = '6037991234567890'; b.cardOwner = 'صندوق ساختمان یاس';
      b.charge = { base: 400000, perM2: 6000, perPerson: 150000, perParking: 0, emptyPercent: 50, round: 10000, dueDay: 10 };
      var names = [['علی رضایی', '09121111111'], ['مریم احمدی', '09122222222'], ['حسین کریمی', '09123333333'], ['زهرا محمدی', '09124444444'],
        ['رضا حسینی', '09125555555'], ['فاطمه موسوی', '09126666666'], ['محمد جعفری', '09127777777'], ['سارا نوری', '09128888888']];
      var tenants = { 2: ['امیر صادقی', '09131111111'], 5: ['نگار کاظمی', '09132222222'] };
      for (var i = 0; i < 8; i++) {
        var st = tenants[i] ? 'tenant' : i === 7 ? 'empty' : 'owner';
        b.units.push(newUnit({
          no: i + 1, floor: Math.floor(i / 2) + 1, area: [85, 92, 85, 110, 92, 85, 120, 92][i], persons: [3, 4, 2, 5, 3, 1, 4, 0][i], parking: i === 6 ? 2 : 1,
          status: st, owner: { name: names[i][0], phone: names[i][1] }, tenant: tenants[i] ? { name: tenants[i][0], phone: tenants[i][1] } : null
        }));
      }
      // سه ماه شارژ
      for (var m = 2; m >= 0; m--) {
        var p = J.periodShift(per, -m), pp = J.periodParts(p), date = J.make(pp.jy, pp.jm, 1);
        if (date > today) date = today;
        var rows = S.computeShares({ mode: 'formula', base: b.charge.base, perM2: b.charge.perM2, perPerson: b.charge.perPerson, emptyPercent: 50, round: 10000 }, b);
        S.issueBatch({ kind: 'monthly', title: 'شارژ ' + J.periodLabel(p), date: date, period: p, rows: rows.map(function (r) { return { unitId: r.unit.id, amount: r.amount }; }) });
        // پرداخت‌ها
        rows.forEach(function (r, idx) {
          if (m === 0 && idx % 3 === 1) return;      // این ماه چند واحد هنوز نداده‌اند
          if (idx === 3 && m < 2) return;             // یک واحد بدهکار قدیمی
          if (idx === 7) return;
          var d = J.addDays(date, 2 + idx);
          if (d > today) d = today;
          S.addTx({ type: 'payment', unitId: r.unit.id, amount: r.amount, date: d, method: idx % 2 ? 'card' : 'bank', title: 'پرداخت شارژ' });
        });
        // هزینه‌ها
        var ex = [['clean', 'حقوق نظافتچی', 3500000], ['power', 'قبض برق مشاع', 1250000], ['elevator', 'سرویس ماهانه آسانسور', 1800000]];
        ex.forEach(function (e, k) {
          var d2 = J.addDays(date, 5 + k * 6); if (d2 > today) d2 = today;
          S.addTx({ type: 'expense', category: e[0], title: e[1], amount: e[2], date: d2 });
        });
      }
      S.addTx({ type: 'expense', category: 'repair', title: 'تعمیر پمپ آب', amount: 2700000, date: J.addDays(today, -12) });
      S.addTx({ type: 'income', title: 'اجاره‌ی پشت‌بام (آنتن)', amount: 3000000, date: J.addDays(today, -20) });
      b.tasks.push({ id: U.uid(), title: 'تمدید بیمه‌ی آسانسور', due: J.addDays(today, 5), repeat: 12, done: false, note: '' });
      b.tasks.push({ id: U.uid(), title: 'شارژ کپسول‌های آتش‌نشانی', due: J.addDays(today, 24), repeat: 12, done: false, note: '' });
      b.tasks.push({ id: U.uid(), title: 'سرویس موتورخانه', due: J.addDays(today, -2), repeat: 6, done: false, note: '' });
      b.contacts.push({ id: U.uid(), name: 'شرکت آسانسور البرز', role: 'آسانسور', phone: '02100000000' });
      b.contacts.push({ id: U.uid(), name: 'آقای مرادی', role: 'لوله‌کش', phone: '09350000000' });
      b.notices.push({ id: U.uid(), title: 'قطعی آب', body: 'ساکنین محترم، به اطلاع می‌رساند فردا از ساعت ۱۰ تا ۱۴ به دلیل تعمیر لوله‌ی اصلی، آب ساختمان قطع خواهد بود.', date: J.addDays(today, -3) });
      return b;
    }
  };
  S.save = U.debounce(S.saveNow, 250);
  window.addEventListener('pagehide', function () { if (S.data) S.saveNow(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S.data) S.saveNow(); });

  window.S = S;
})();
