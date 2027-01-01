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

  var SETTINGS = { theme: 'system', currency: 'toman', pin: '', active: '', fontScale: 0, privacy: false, bio: false, notify: false, notifyHour: 9, dlBackup: true, lastBackup: '', smsUnit: 'rial', hideSetup: {} };
  var CHARGE = { base: 0, perM2: 0, perPerson: 0, perParking: 0, emptyPercent: 50, round: 1000, dueDay: 10, method: '', total: 0, basis: 'area', tag: true };
  var LATE = { on: false, mode: 'percent', value: 2, grace: 5, repeat: false };
  var BUILDING_LISTS = ['units', 'tx', 'batches', 'notices', 'tasks', 'contacts', 'accounts', 'plans', 'bills', 'polls', 'warnings', 'meetings', 'log'];

  function emptyData() {
    return { v: 2, createdAt: Date.now(), settings: U.clone(SETTINGS), buildings: [] };
  }

  function newBuilding(o) {
    o = o || {};
    return {
      id: U.uid(), name: o.name || 'ساختمان من', address: o.address || '', createdAt: Date.now(),
      manager: o.manager || '', managerPhone: o.managerPhone || '',
      card: '', sheba: '', cardOwner: '', payLink: '', fundOpening: +o.fundOpening || 0, mainAccount: 'صندوق اصلی',
      charge: U.clone(CHARGE), late: U.clone(LATE), seq: { receipt: 0 }, budgets: {}, rules: '', reminderTpl: '', readonly: null,
      categories: U.clone(DEFAULT_CATEGORIES),
      units: [], tx: [], batches: [], notices: [], tasks: [], contacts: [], accounts: [], plans: [], bills: [], polls: [], warnings: [], meetings: [], log: []
    };
  }

  function newUnit(o) {
    o = o || {};
    return {
      id: U.uid(), no: String(o.no || ''), floor: o.floor == null ? '' : String(o.floor), area: +o.area || 0,
      persons: o.persons == null ? 1 : +o.persons, parking: o.parking == null ? 1 : +o.parking,
      status: o.status || 'owner', owner: { name: (o.owner && o.owner.name) || '', phone: (o.owner && o.owner.phone) || '' },
      tenant: { name: (o.tenant && o.tenant.name) || '', phone: (o.tenant && o.tenant.phone) || '' },
      opening: +o.opening || 0, note: o.note || '', code: +o.code || 0,
      plate: o.plate || '', parkingNo: o.parkingNo || '', storageNo: o.storageNo || '', history: o.history || []
    };
  }

  function byDate(x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : (x.createdAt || 0) - (y.createdAt || 0); }
  function fill(obj, defs) { for (var k in defs) if (obj[k] === undefined) obj[k] = U.clone(defs[k]); return obj; }
  var CASH_IN = { payment: 1, income: 1 }, CASH_OUT = { expense: 1 };

  var S = {
    data: null,
    native: native,
    METHODS: METHODS,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    listeners: [],
    rev: 0,

    load: function () {
      var raw = '';
      try { raw = native ? native.loadData() : localStorage.getItem(KEY); } catch (e) { raw = ''; }
      var d = null;
      if (raw) { try { d = JSON.parse(raw); } catch (e) { d = null; } }
      S.data = S.migrate(d || emptyData());
      return S.data;
    },
    /* داده‌های نسخه‌ی ۱ را به ساختار تازه می‌رساند؛ چند بار اجرا شدنش بی‌خطر است */
    migrate: function (d) {
      if (!d || typeof d !== 'object') d = emptyData();
      d.settings = fill(d.settings || {}, SETTINGS);
      if (!Array.isArray(d.buildings)) d.buildings = [];
      d.buildings.forEach(function (b) { S.migrateBuilding(b); });
      if (d.buildings.length && !S.findBuilding(d, d.settings.active)) d.settings.active = d.buildings[0].id;
      d.v = 2;
      return d;
    },
    migrateBuilding: function (b) {
      BUILDING_LISTS.forEach(function (k) { if (!Array.isArray(b[k])) b[k] = []; });
      if (!b.categories || !b.categories.length) b.categories = U.clone(DEFAULT_CATEGORIES);
      b.charge = fill(b.charge || {}, CHARGE);
      b.late = fill(b.late || {}, LATE);
      if (!b.seq) b.seq = { receipt: 0 };
      if (!b.budgets || typeof b.budgets !== 'object') b.budgets = {};
      ['payLink', 'rules', 'reminderTpl', 'card', 'sheba', 'cardOwner', 'address', 'manager', 'managerPhone'].forEach(function (k) { if (b[k] == null) b[k] = ''; });
      if (!b.mainAccount) b.mainAccount = 'صندوق اصلی';
      if (b.readonly === undefined) b.readonly = null;
      b.units.forEach(function (u) {
        fill(u, { plate: '', parkingNo: '', storageNo: '', history: [], note: '', opening: 0 });
        if (!u.owner) u.owner = { name: '', phone: '' };
        if (!u.tenant) u.tenant = { name: '', phone: '' };
      });
      // کد شناسایی واحدها (برای تشخیص خودکار واریزی‌ها)
      var used = {};
      b.units.forEach(function (u) { if (u.code > 0 && !used[u.code]) used[u.code] = true; else u.code = 0; });
      S.unitsSorted(b).forEach(function (u) { if (!u.code) u.code = S.nextCode(b, used); used[u.code] = true; });
      // شماره‌ی رسید پرداخت‌ها
      var pays = b.tx.filter(function (t) { return t.type === 'payment'; });
      var maxNo = 0;
      pays.forEach(function (t) { if (t.no > maxNo) maxNo = t.no; });
      pays.filter(function (t) { return !t.no; }).sort(function (x, y) { return (x.createdAt || 0) - (y.createdAt || 0); }).forEach(function (t) { t.no = ++maxNo; });
      b.seq.receipt = Math.max(b.seq.receipt || 0, maxNo);
      b.tx.forEach(function (t) { if (!t.att) t.att = []; if (t.account == null) t.account = ''; });
      b.batches.forEach(function (bt) { if (!bt.due) bt.due = S.defaultDue(bt.date, bt.period, b); });
      return b;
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
    touch: function () { S.rev++; S._cache = {}; },   // پس از هر تغییر داده، محاسبه‌های نگه‌داشته باطل شوند
    commit: function () { S.touch(); S.save(); S.listeners.forEach(function (f) { try { f(); } catch (e) { /* */ } }); },
    replaceAll: function (d) { S.data = S.migrate(d); S.rev++; S._cache = {}; S.saveNow(); },
    _cache: {},
    memo: function (key, b, fn) {   // نتیجه‌ی محاسبه‌های سنگین تا تغییر بعدی داده نگه داشته می‌شود
      var k = key + ':' + (b ? b.id : '') + ':' + S.rev;
      if (!(k in S._cache)) S._cache[k] = fn();
      return S._cache[k];
    },

    get b() { return S.findBuilding(S.data, S.data.settings.active); },
    setActive: function (id) { S.data.settings.active = id; S.commit(); },
    addBuilding: function (o) {
      var b = newBuilding(o); S.data.buildings.push(b); S.data.settings.active = b.id; return b;
    },
    newUnit: newUnit,
    addUnit: function (o, b) {
      b = b || S.b;
      var u = newUnit(o);
      if (!u.code || b.units.some(function (x) { return x.code === u.code; })) u.code = S.nextCode(b);
      b.units.push(u);
      S.touch();
      return u;
    },
    nextCode: function (b, used) {
      if (!used) { used = {}; b.units.forEach(function (u) { if (u.code) used[u.code] = true; }); }
      for (var c = 1; c < 1000; c++) if (!used[c]) return c;
      return 0;
    },
    removeBuilding: function (id) {
      S.data.buildings = S.data.buildings.filter(function (b) { return b.id !== id; });
      S.data.settings.active = S.data.buildings.length ? S.data.buildings[0].id : '';
    },
    isRO: function (b) { b = b || S.b; return !!(b && b.readonly); },

    /* ---------- گزارش فعالیت‌ها ---------- */
    log: function (text, b) {
      b = b || S.b; if (!b || b.readonly) return;
      b.log.unshift({ t: Date.now(), a: String(text) });
      if (b.log.length > 400) b.log.length = 400;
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
    byId: function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; },
    account: function (id, b) {
      b = b || S.b;
      if (!id) return { id: '', name: b.mainAccount || 'صندوق اصلی', opening: b.fundOpening || 0 };
      return S.byId(b.accounts, id) || { id: id, name: 'حساب حذف‌شده', opening: 0 };
    },
    accountsAll: function (b) { b = b || S.b; return [S.account('', b)].concat(b.accounts); },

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
    // نوع‌ها: payment (پرداخت واحد، ورود به صندوق)، charge (بدهی/شارژ واحد)، credit (بستانکاری/تخفیف واحد، بدون گردش صندوق)
    //         expense (هزینه)، income (درآمد متفرقه)، transfer (انتقال بین حساب‌ها)
    addTx: function (t, b) {
      b = b || S.b;
      var tx = {
        id: U.uid(), type: t.type, date: t.date || J.today(), amount: Math.round(+t.amount || 0),
        unitId: t.unitId || '', title: t.title || '', category: t.category || '', method: t.method || '',
        ref: t.ref || '', note: t.note || '', payer: t.payer || 'resident', batchId: t.batchId || '',
        expenseId: t.expenseId || '', account: t.account || '', att: t.att || [], createdAt: Date.now()
      };
      if (t.vendor) tx.vendor = t.vendor;
      if (t.kind) tx.kind = t.kind;
      if (t.late) tx.late = t.late;
      if (t.plan) tx.plan = t.plan;
      if (t.sms) tx.sms = t.sms;
      if (t.to != null && t.type === 'transfer') tx.to = t.to;
      if (t.billRef) tx.billRef = t.billRef;
      if (tx.type === 'payment') tx.no = ++b.seq.receipt;
      b.tx.push(tx);
      S.touch();
      return tx;
    },
    removeTx: function (id, b) {
      b = b || S.b;
      var t = S.txById(id, b);
      if (!t) return;
      // هزینه‌ای که بین واحدها سرشکن شده، شارژهایش را هم ببرد
      if (t.type === 'expense' && t.batchId) S.removeBatch(t.batchId, b);
      b.tx = b.tx.filter(function (x) { return x.id !== id; });
      if (t.batchId && t.type === 'charge') {
        var bt = S.batch(t.batchId, b);
        if (bt && !b.tx.some(function (x) { return x.batchId === bt.id && x.type === 'charge'; })) S.dropBatch(bt.id, b);
      }
      if (t.att && t.att.length && window.App && window.App.att) t.att.forEach(function (a) { window.App.att.remove(a); });
      S.touch();
    },
    removeBatch: function (id, b) {   // شارژهای یک صدور (و جریمه‌های دیرکرد آن) حذف می‌شوند؛ هزینه‌ی مرتبط (اگر باشد) می‌ماند
      b = b || S.b;
      b.tx = b.tx.filter(function (x) { return !((x.batchId === id && x.type === 'charge') || (x.late && x.late.b === id)); });
      b.tx.forEach(function (x) { if (x.batchId === id) x.batchId = ''; });
      S.dropBatch(id, b);
    },
    dropBatch: function (id, b) {
      S.touch();
      b.batches = b.batches.filter(function (x) { return x.id !== id; });
      b.plans.forEach(function (p) { p.issued = (p.issued || []).filter(function (i) { return i.batchId !== id; }); });
    },
    txSorted: function (filter, b) {
      b = b || S.b;
      return b.tx.filter(filter || function () { return true; }).sort(function (x, y) {
        return x.date < y.date ? 1 : x.date > y.date ? -1 : (y.createdAt || 0) - (x.createdAt || 0);
      });
    },
    smsUsed: function (key, b) { b = b || S.b; return b.tx.some(function (t) { return t.sms === key; }); },

    /* ---------- مانده‌ها ---------- */
    // مانده‌ی مثبت = بدهکار، منفی = بستانکار
    balances: function (b) {
      b = b || S.b;
      return S.memo('bal', b, function () {
        var res = {};
        b.units.forEach(function (u) { res[u.id] = { total: u.opening || 0, owner: 0, resident: u.opening || 0, charged: 0, paid: 0, credit: 0 }; });
        b.tx.forEach(function (t) {
          var r = res[t.unitId]; if (!r) return;
          var side = t.payer === 'owner' ? 'owner' : 'resident';
          if (t.type === 'charge') { r.total += t.amount; r[side] += t.amount; r.charged += t.amount; }
          else if (t.type === 'payment') { r.total -= t.amount; r[side] -= t.amount; r.paid += t.amount; }
          else if (t.type === 'credit') { r.total -= t.amount; r[side] -= t.amount; r.credit += t.amount; }
        });
        return res;
      });
    },
    balance: function (unitId, b) { var r = S.balances(b)[unitId]; return r ? r.total : 0; },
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
    /* موجودی صندوق: جمع همه‌ی حساب‌ها (یا یک حساب) */
    fund: function (b, accountId) {
      b = b || S.b;
      if (accountId !== undefined) return S.accountBalances(b)[accountId || ''] || 0;
      var s = b.fundOpening || 0;
      b.accounts.forEach(function (a) { s += a.opening || 0; });
      b.tx.forEach(function (t) {
        if (CASH_IN[t.type]) s += t.amount;
        else if (CASH_OUT[t.type]) s -= t.amount;
      });
      return s;
    },
    accountBalances: function (b) {
      b = b || S.b;
      return S.memo('acc', b, function () {
        var r = { '': b.fundOpening || 0 };
        b.accounts.forEach(function (a) { r[a.id] = a.opening || 0; });
        function add(id, v) { if (!(id in r)) id = ''; r[id] += v; }
        b.tx.forEach(function (t) {
          if (CASH_IN[t.type]) add(t.account || '', t.amount);
          else if (CASH_OUT[t.type]) add(t.account || '', -t.amount);
          else if (t.type === 'transfer') { add(t.account || '', -t.amount); add(t.to || '', t.amount); }
        });
        return r;
      });
    },
    /* دفتر حساب یک واحد به ترتیب تاریخ با مانده‌ی جاری */
    ledger: function (unitId, b) {
      b = b || S.b;
      var u = S.unit(unitId, b), run = u ? u.opening || 0 : 0, rows = [];
      b.tx.filter(function (t) { return t.unitId === unitId && (t.type === 'charge' || t.type === 'payment' || t.type === 'credit'); })
        .sort(byDate).forEach(function (t) { run += t.type === 'charge' ? t.amount : -t.amount; rows.push({ t: t, run: run }); });
      return { u: u, rows: rows, balance: run };
    },

    /* تخصیص پرداخت‌ها به قدیمی‌ترین بدهی‌ها (FIFO) → وضعیت پرداخت هر شارژ */
    allocation: function (b) {
      b = b || S.b;
      return S.memo('alloc', b, function () {
        var paidOf = {}, perUnit = {};
        b.units.forEach(function (u) { perUnit[u.id] = { charges: [], credit: 0 }; });
        b.units.forEach(function (u) {
          if ((u.opening || 0) > 0) perUnit[u.id].charges.push({ id: '__open_' + u.id, amount: u.opening, date: '0000' });
          else perUnit[u.id].credit += -(u.opening || 0);
        });
        b.tx.forEach(function (t) {
          var p = perUnit[t.unitId]; if (!p) return;
          if (t.type === 'charge') p.charges.push(t);
          else if (t.type === 'payment' || t.type === 'credit') p.credit += t.amount;
        });
        Object.keys(perUnit).forEach(function (k) {
          var p = perUnit[k];
          p.charges.sort(byDate);
          p.charges.forEach(function (c) { var v = Math.min(p.credit, c.amount); paidOf[c.id] = v; p.credit -= v; });
        });
        return paidOf;
      });
    },
    batchStats: function (batch, b, alloc) {
      b = b || S.b; alloc = alloc || S.allocation(b);
      var total = 0, paid = 0, units = 0, fullyPaid = 0;
      b.tx.forEach(function (t) {
        if (t.batchId !== batch.id || t.type !== 'charge') return;
        total += t.amount; paid += alloc[t.id] || 0; units++;
        if ((alloc[t.id] || 0) >= t.amount) fullyPaid++;
      });
      return { total: total, paid: paid, units: units, fullyPaid: fullyPaid, percent: total ? Math.floor(paid * 100 / total) : 0 };
    },
    batchesSorted: function (b) {
      b = b || S.b;
      return b.batches.slice().sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : (y.createdAt || 0) - (x.createdAt || 0); });
    },
    /* سن بدهی: بدهی هر واحد به تفکیک قدمت (۰–۳۰، ۳۱–۶۰، ۶۱–۹۰، بیش از ۹۰ روز) */
    aging: function (b, today) {
      b = b || S.b; today = today || J.today();
      var alloc = S.allocation(b), res = {}, tot = [0, 0, 0, 0];
      b.units.forEach(function (u) { res[u.id] = [0, 0, 0, 0]; });
      function add(uid, date, v) {
        if (!res[uid] || v <= 0) return;
        var age = date === '0000' ? 999 : J.diffDays(date, today), k = age <= 30 ? 0 : age <= 60 ? 1 : age <= 90 ? 2 : 3;
        res[uid][k] += v; tot[k] += v;
      }
      b.units.forEach(function (u) { if ((u.opening || 0) > 0) add(u.id, '0000', u.opening - (alloc['__open_' + u.id] || 0)); });
      b.tx.forEach(function (t) { if (t.type === 'charge') add(t.unitId, t.date, t.amount - (alloc[t.id] || 0)); });
      return { units: res, total: tot };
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
    /* افزودن کد واحد به انتهای مبلغ (مثلاً ۱٬۲۵۰٬۰۰۷ برای واحدی با کد ۷) تا واریزی‌ها خودکار شناخته شوند */
    canTag: function (b) { b = b || S.b; return b.units.length > 0 && b.units.length < 1000; },
    tagAmount: function (amount, u) {
      if (!(amount >= 1000) || !u || !(u.code > 0) || u.code >= 1000) return amount;
      return Math.round(amount / 1000) * 1000 + u.code;
    },
    defaultDue: function (date, period, b) {
      b = b || S.b;
      var day = (b && b.charge && b.charge.dueDay) || 10, p = J.periodParts(period || J.period(date));
      var due = J.make(p.jy, p.jm, Math.min(day, J.monthLength(p.jy, p.jm)));
      if (due < date) due = J.addDays(date, 10);
      return due;
    },
    issueBatch: function (o, b) {   // {kind, title, date, period, payer, due, rows:[{unitId, amount}], meta, plan, n, tagged}
      b = b || S.b;
      var batch = {
        id: U.uid(), kind: o.kind || 'monthly', title: o.title, date: o.date, period: o.period || J.period(o.date), payer: o.payer || 'resident',
        due: o.due || S.defaultDue(o.date, o.period, b), tagged: !!o.tagged, meta: o.meta || {}, createdAt: Date.now()
      };
      if (o.plan) { batch.plan = o.plan; batch.n = o.n; }
      b.batches.push(batch);
      o.rows.forEach(function (r) {
        if (!(r.amount > 0)) return;
        S.addTx({ type: 'charge', unitId: r.unitId, amount: r.amount, date: o.date, title: o.title, payer: o.payer, batchId: batch.id, expenseId: o.expenseId || '', kind: o.plan ? 'plan' : '', plan: o.plan || '' }, b);
      });
      return batch;
    },

    /* ---------- جریمه‌ی دیرکرد ---------- */
    lateCandidates: function (b, today) {
      b = b || S.b; today = today || J.today();
      var cfg = b.late || {};
      if (!cfg.on || !(cfg.value > 0)) return [];
      var alloc = S.allocation(b), done = {}, out = [];
      b.tx.forEach(function (t) { if (t.late) done[t.unitId + '|' + t.late.b + '|' + t.late.n] = true; });
      b.batches.forEach(function (bt) {
        var due = bt.due || S.defaultDue(bt.date, bt.period, b), deadline = J.addDays(due, +cfg.grace || 0);
        if (today <= deadline) return;
        var months = cfg.repeat ? Math.floor(J.diffDays(deadline, today) / 30) + 1 : 1;
        b.tx.forEach(function (t) {
          if (t.batchId !== bt.id || t.type !== 'charge' || !S.unit(t.unitId, b)) return;
          var unpaid = t.amount - (alloc[t.id] || 0);
          if (unpaid <= 0) return;
          for (var n = 1; n <= months; n++) {
            if (done[t.unitId + '|' + bt.id + '|' + n]) continue;
            var fee = cfg.mode === 'fixed' ? +cfg.value : unpaid * cfg.value / 100;
            fee = fee >= 10000 ? Math.round(fee / 1000) * 1000 : Math.round(fee);
            if (fee <= 0) continue;
            out.push({ unitId: t.unitId, batchId: bt.id, n: n, unpaid: unpaid, fee: fee, due: due,
              title: 'جریمه‌ی دیرکرد ' + bt.title + (n > 1 ? ' (ماه ' + n + ')' : '') });
          }
        });
      });
      return out;
    },
    issueLate: function (cands, date, b) {
      b = b || S.b; date = date || J.today();
      return cands.map(function (c) {
        return S.addTx({ type: 'charge', kind: 'late', unitId: c.unitId, amount: c.fee, date: date, title: c.title, late: { b: c.batchId, n: c.n }, note: 'بدهی معوق: ' + c.unpaid }, b);
      });
    },

    /* ---------- شارژ فوق‌العاده‌ی قسطی ---------- */
    createPlan: function (o, b) {
      b = b || S.b;
      var rows = S.computeShares({ mode: 'split', total: o.total, basis: o.basis, exclude: o.exclude || {}, emptyPercent: o.emptyPercent == null ? 100 : o.emptyPercent, round: 1000 }, b);
      var shares = {};
      rows.forEach(function (r) { if (r.amount > 0) shares[r.unit.id] = r.amount; });
      var plan = { id: U.uid(), title: o.title, total: Math.round(o.total), basis: o.basis, payer: o.payer || 'resident', count: Math.max(1, Math.min(36, Math.round(o.count) || 1)),
        start: o.start || J.currentPeriod(), shares: shares, issued: [], note: o.note || '', createdAt: Date.now() };
      b.plans.push(plan);
      return plan;
    },
    planPart: function (plan, unitId, n) {   // مبلغ قسط n ام یک واحد؛ باقی‌مانده در قسط آخر
      var share = plan.shares[unitId] || 0, c = plan.count;
      var base = c > 1 ? Math.floor(share / c / 1000) * 1000 : share;
      if (c > 1 && base <= 0) base = Math.floor(share / c);
      return n < c ? base : share - base * (c - 1);
    },
    planNext: function (plan) { var n = (plan.issued || []).length + 1; return n <= plan.count ? n : 0; },
    planNextPeriod: function (plan) { var n = S.planNext(plan); return n ? J.periodShift(plan.start, n - 1) : ''; },
    planDue: function (b, period) {   // قسط‌هایی که موعد صدورشان رسیده
      b = b || S.b; period = period || J.currentPeriod();
      return b.plans.filter(function (p) { var np = S.planNextPeriod(p); return np && np <= period; });
    },
    issuePlanPart: function (plan, date, b) {
      b = b || S.b; date = date || J.today();
      var n = S.planNext(plan); if (!n) return null;
      var tag = b.charge.tag && S.canTag(b);
      var rows = Object.keys(plan.shares).filter(function (id) { return S.unit(id, b); }).map(function (id) {
        var a = S.planPart(plan, id, n);
        return { unitId: id, amount: tag ? S.tagAmount(a, S.unit(id, b)) : a };
      });
      var bt = S.issueBatch({ kind: 'plan', title: plan.title + (plan.count > 1 ? ' — قسط ' + n + ' از ' + plan.count : ''), date: date, period: J.period(date), payer: plan.payer,
        rows: rows, plan: plan.id, n: n, tagged: tag, due: J.addDays(date, 10), meta: { desc: 'شارژ فوق‌العاده: ' + plan.title } }, b);
      plan.issued.push({ n: n, batchId: bt.id });
      return bt;
    },
    planStats: function (plan, b) {
      b = b || S.b;
      var alloc = S.allocation(b), total = 0, paid = 0;
      (plan.issued || []).forEach(function (i) { var bt = S.batch(i.batchId, b); if (bt) { var st = S.batchStats(bt, b, alloc); total += st.total; paid += st.paid; } });
      return { issued: (plan.issued || []).length, total: total, paid: paid, percent: total ? Math.floor(paid * 100 / total) : 0 };
    },

    /* ---------- بودجه‌ی سالانه ---------- */
    budget: function (jy, b) {
      b = b || S.b;
      var k = String(jy);
      if (!b.budgets[k]) b.budgets[k] = { lines: {}, reserve: 10, basis: 'area', note: '' };
      return b.budgets[k];
    },
    hasBudget: function (jy, b) { b = b || S.b; var x = b.budgets[String(jy)]; return !!x && Object.keys(x.lines).some(function (k) { return x.lines[k] > 0; }); },
    budgetTotals: function (jy, b) {
      b = b || S.b;
      var bg = b.budgets[String(jy)] || { lines: {}, reserve: 0 };
      var base = 0; for (var k in bg.lines) base += +bg.lines[k] || 0;
      var total = Math.round(base * (1 + (+bg.reserve || 0) / 100));
      var rg = S.yearRange(jy), sm = S.summary(rg.from, rg.to, b);
      var cur = J.parse(J.today()), elapsed = cur.jy > jy ? 12 : cur.jy < jy ? 0 : cur.jm - 1 + cur.jd / J.monthLength(cur.jy, cur.jm);
      return { base: base, total: total, monthly: Math.ceil(total / 12 / 1000) * 1000, actual: sm.expense, byCat: sm.byCat, pace: Math.round(base * elapsed / 12), elapsed: elapsed };
    },
    budgetSuggest: function (jy, inflation, b) {   // از هزینه‌های واقعی سال قبل + تورم
      b = b || S.b;
      var rg = S.yearRange(jy - 1), sm = S.summary(rg.from, rg.to, b), lines = {};
      for (var k in sm.byCat) lines[k] = Math.round(sm.byCat[k] * (1 + (+inflation || 0) / 100) / 100000) * 100000;
      return lines;
    },
    yearResult: function (jy, b) {   // نتیجه‌ی مالی سال برای تسویه‌ی پایان سال
      b = b || S.b;
      var rg = S.yearRange(jy), charged = 0, income = 0, expense = 0, credits = 0, settled = false;
      b.tx.forEach(function (t) {
        if (!S.inRange(t, rg.from, rg.to) && !(t.kind === 'settle' && t.title.indexOf(String(jy)) >= 0)) return;
        if (t.kind === 'settle') { settled = true; return; }
        if (t.type === 'charge' && t.kind !== 'late') charged += t.amount;
        else if (t.type === 'income') income += t.amount;
        else if (t.type === 'expense' && !t.batchId) expense += t.amount;
        else if (t.type === 'credit') credits += t.amount;
      });
      // هزینه‌هایی که جدا بین واحدها سرشکن شده‌اند، با شارژ همان سرشکن پوشش داده شده‌اند
      var splitCharges = 0;
      b.tx.forEach(function (t) { if (t.type === 'charge' && t.batchId && S.inRange(t, rg.from, rg.to)) { var bt = S.batch(t.batchId, b); if (bt && bt.kind === 'split') splitCharges += t.amount; } });
      charged -= splitCharges;
      return { charged: charged, income: income, expense: expense, credits: credits, result: charged + income - credits - expense, settled: settled };
    },
    settleYear: function (jy, basis, b) {   // مازاد → بستانکاری واحدها، کسری → شارژ اضافه
      b = b || S.b;
      var r = S.yearResult(jy, b), amt = Math.abs(r.result);
      if (!amt) return null;
      var date = J.make(jy, 12, J.monthLength(jy, 12));
      var rows = S.computeShares({ mode: 'split', total: amt, basis: basis || 'area', emptyPercent: b.charge.emptyPercent, round: 1000 }, b);
      if (r.result > 0) {
        rows.forEach(function (x) { if (x.amount > 0) S.addTx({ type: 'credit', kind: 'settle', unitId: x.unit.id, amount: x.amount, date: date, title: 'برگشت مازاد سال ' + jy }, b); });
        return { kind: 'credit', amount: amt };
      }
      var bt = S.issueBatch({ kind: 'settle', title: 'تسویه‌ی کسری سال ' + jy, date: date, period: J.period(date), rows: rows.map(function (x) { return { unitId: x.unit.id, amount: x.amount }; }), meta: { desc: 'کسری هزینه‌های سال ' + jy } }, b);
      b.tx.forEach(function (t) { if (t.batchId === bt.id) t.kind = 'settle'; });
      return { kind: 'charge', amount: amt, batch: bt };
    },

    /* ---------- قبوض مشاع ---------- */
    BILL_KINDS: { water: ['آب', 'droplet', 'water'], power: ['برق', 'zap', 'power'], gas: ['گاز', 'flame', 'gas'], phone: ['تلفن', 'phone', 'office'], city: ['عوارض شهرداری', 'landmark', 'office'], other: ['سایر', 'file-text', 'office'] },
    billPaid: function (bill, b) { return !!(bill.paidTx && S.txById(bill.paidTx, b || S.b)); },
    billsOpen: function (b) {
      b = b || S.b;
      return b.bills.filter(function (x) { return !S.billPaid(x, b); }).sort(function (x, y) { return (x.due || '9') < (y.due || '9') ? -1 : 1; });
    },
    payBill: function (bill, date, account, b) {
      b = b || S.b;
      var k = S.BILL_KINDS[bill.kind] || S.BILL_KINDS.other, cat = S.byId(b.categories, k[2]) ? k[2] : (b.categories[0] && b.categories[0].id);
      var tx = S.addTx({ type: 'expense', category: cat, title: bill.title || ('قبض ' + k[0]), amount: bill.amount, date: date || J.today(), account: account || '', billRef: bill.id,
        note: bill.billId ? 'شناسه‌ی قبض ' + bill.billId + (bill.payId ? '، شناسه‌ی پرداخت ' + bill.payId : '') : '' }, b);
      bill.paidTx = tx.id;
      return tx;
    },

    /* ---------- نظرسنجی ---------- */
    pollResults: function (poll, b) {
      b = b || S.b;
      var opts = poll.options.map(function (o) { return { label: o, count: 0, area: 0 }; });
      var totalUnits = b.units.length, totalArea = U.sum(b.units, function (u) { return u.area || 0; }), votedUnits = 0, votedArea = 0;
      Object.keys(poll.votes || {}).forEach(function (uid) {
        var u = S.unit(uid, b), i = poll.votes[uid];
        if (!u || !opts[i]) return;
        opts[i].count++; opts[i].area += u.area || 0; votedUnits++; votedArea += u.area || 0;
      });
      opts.forEach(function (o) {
        o.pct = votedUnits ? Math.round(o.count * 100 / votedUnits) : 0;
        o.pctArea = votedArea ? Math.round(o.area * 100 / votedArea) : 0;
      });
      var key = poll.weight === 'area' ? 'area' : 'count', winner = -1, best = -1, tie = false;
      opts.forEach(function (o, i) { if (o[key] > best) { best = o[key]; winner = i; tie = false; } else if (o[key] === best && best > 0) tie = true; });
      return { options: opts, votedUnits: votedUnits, totalUnits: totalUnits, votedArea: votedArea, totalArea: totalArea, winner: best > 0 && !tie ? winner : -1,
        participation: totalUnits ? Math.round(votedUnits * 100 / totalUnits) : 0, participationArea: totalArea ? Math.round(votedArea * 100 / totalArea) : 0 };
    },

    /* ---------- حضور در مجمع: تعداد و مساحت ---------- */
    quorum: function (presentIds, b) {
      b = b || S.b;
      var set = {}; (presentIds || []).forEach(function (id) { set[id] = true; });
      var n = 0, area = 0, tArea = 0;
      b.units.forEach(function (u) { tArea += u.area || 0; if (set[u.id]) { n++; area += u.area || 0; } });
      return { present: n, total: b.units.length, area: area, totalArea: tArea, pct: b.units.length ? Math.round(n * 100 / b.units.length) : 0, pctArea: tArea ? Math.round(area * 100 / tArea) : 0,
        majority: n * 2 > b.units.length && (tArea ? area * 2 > tArea : true) };
    },

    /* ---------- اخطارها ---------- */
    warningsOf: function (unitId, b) { b = b || S.b; return b.warnings.filter(function (w) { return w.unitId === unitId; }).sort(function (x, y) { return x.date < y.date ? 1 : -1; }); },

    /* ---------- نسخه‌ی فقط‌خواندنی برای هیئت مدیره و بازرس ---------- */
    snapshot: function (b) {
      b = b || S.b;
      var c = U.clone(b);
      c.readonly = null;
      // عکس‌ها فقط روی گوشی مدیر هستند و در نسخه‌ی فقط‌خواندنی نمی‌آیند
      c.tx.forEach(function (t) { t.att = []; });
      c.bills.forEach(function (x) { x.att = []; });
      return { kind: 'sarayar-snapshot', v: 2, at: Date.now(), from: b.manager || '', building: c };
    },
    importSnapshot: function (snap) {
      var src = snap.building; if (!src || !src.id) return null;
      var nb = S.migrateBuilding(U.clone(src));
      nb.readonly = { from: snap.from || '', at: snap.at || Date.now(), srcId: src.id };
      var old = S.data.buildings.filter(function (x) { return x.readonly && x.readonly.srcId === src.id; })[0];
      nb.id = old ? old.id : U.uid();
      if (S.findBuilding(S.data, src.id) && !old && nb.id === src.id) nb.id = U.uid();
      if (old) S.data.buildings[S.data.buildings.indexOf(old)] = nb; else S.data.buildings.push(nb);
      S.data.settings.active = nb.id;
      return nb;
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
      var opening = b.fundOpening || 0;
      b.accounts.forEach(function (a) { opening += a.opening || 0; });
      var r = { payments: 0, income: 0, expense: 0, charged: 0, late: 0, credits: 0, byCat: {}, count: 0, opening: opening };
      b.tx.forEach(function (t) {
        var delta = CASH_IN[t.type] ? t.amount : CASH_OUT[t.type] ? -t.amount : 0;
        if (t.date < from) { r.opening += delta; return; }
        if (t.date > to) return;
        if (t.type !== 'transfer') r.count++;
        if (t.type === 'payment') r.payments += t.amount;
        else if (t.type === 'income') r.income += t.amount;
        else if (t.type === 'charge') { r.charged += t.amount; if (t.kind === 'late') r.late += t.amount; }
        else if (t.type === 'credit') r.credits += t.amount;
        else if (t.type === 'expense') { r.expense += t.amount; r.byCat[t.category || 'other'] = (r.byCat[t.category || 'other'] || 0) + t.amount; }
      });
      r.net = r.payments + r.income - r.expense;
      r.closing = r.opening + r.net;
      return r;
    },
    monthly: function (n, b, end) {   // n ماه اخیر
      var out = [], p = end || J.currentPeriod();
      for (var i = n - 1; i >= 0; i--) {
        var per = J.periodShift(p, -i), rg = S.periodRange(per), s = S.summary(rg.from, rg.to, b);
        out.push({ period: per, inflow: s.payments + s.income, outflow: s.expense, charged: s.charged, payments: s.payments });
      }
      return out;
    },

    /* ---------- کارها ---------- */
    dueTasks: function (days, b) {
      b = b || S.b; var today = J.today();
      return b.tasks.filter(function (t) { return !t.done && t.due && J.diffDays(today, t.due) <= days; })
        .sort(function (x, y) { return x.due < y.due ? -1 : 1; });
    },

    /* ---------- جست‌وجوی سراسری ---------- */
    search: function (q, b) {
      b = b || S.b;
      q = U.toLatin(String(q || '')).trim();
      var res = { units: [], tx: [], contacts: [], notices: [] };
      if (!q) return res;
      var qn = q.replace(/[,٬\s]/g, ''), isNum = /^\d{3,}$/.test(qn), amt = isNum ? parseInt(qn, 10) : 0;
      function has(s) { return String(s || '').indexOf(q) >= 0; }
      b.units.forEach(function (u) {
        if (has(u.no) || has(u.owner.name) || has(u.owner.phone) || has(u.tenant.name) || has(u.tenant.phone) || has(u.plate) || has(u.note)) res.units.push(u);
      });
      b.tx.forEach(function (t) {
        var u = t.unitId ? S.unit(t.unitId, b) : null;
        if (has(t.title) || has(t.note) || has(t.ref) || has(t.vendor) || (u && (has(u.owner.name) || has(u.tenant.name))) ||
          (isNum && (t.amount === amt || (window.App && window.App.toDisplay(t.amount) === amt) || String(t.no) === qn))) res.tx.push(t);
      });
      b.contacts.forEach(function (c) { if (has(c.name) || has(c.role) || has(c.phone)) res.contacts.push(c); });
      b.notices.forEach(function (n) { if (has(n.title) || has(n.body)) res.notices.push(n); });
      res.tx.sort(function (x, y) { return x.date < y.date ? 1 : -1; });
      return res;
    },
    /* ---------- داده‌ی نمونه ---------- */
    demo: function () {
      var today = J.today(), per = J.currentPeriod();
      function clamp(d) { return d > today ? today : d; }
      var b = S.addBuilding({ name: 'مجتمع مسکونی یاس (نمونه)', address: 'تهران، خیابان نمونه، پلاک ۱۲', manager: 'مدیر ساختمان', managerPhone: '09120000000', fundOpening: 12000000 });
      b.card = '6037991234567893'; b.cardOwner = 'صندوق ساختمان یاس'; b.sheba = 'IR050170000000123456789012'; b.mainAccount = 'حساب بانکی صندوق';
      b.charge = fill({ base: 400000, perM2: 6000, perPerson: 150000, perParking: 0, emptyPercent: 50, round: 10000, dueDay: 10, method: 'formula', tag: true }, CHARGE);
      b.late = { on: true, mode: 'percent', value: 2, grace: 5, repeat: false };
      var cash = { id: U.uid(), name: 'صندوق نقدی', opening: 1500000 };
      b.accounts.push(cash);
      var names = [['علی رضایی', '09121111111'], ['مریم احمدی', '09122222222'], ['حسین کریمی', '09123333333'], ['زهرا محمدی', '09124444444'],
        ['رضا حسینی', '09125555555'], ['فاطمه موسوی', '09126666666'], ['محمد جعفری', '09127777777'], ['سارا نوری', '09128888888']];
      var tenants = { 2: ['امیر صادقی', '09131111111'], 5: ['نگار کاظمی', '09132222222'] };
      for (var i = 0; i < 8; i++) {
        var st = tenants[i] ? 'tenant' : i === 7 ? 'empty' : 'owner';
        S.addUnit({
          no: i + 1, floor: Math.floor(i / 2) + 1, area: [85, 92, 85, 110, 92, 85, 120, 92][i], persons: [3, 4, 2, 5, 3, 1, 4, 0][i], parking: i === 6 ? 2 : 1,
          status: st, owner: { name: names[i][0], phone: names[i][1] }, tenant: tenants[i] ? { name: tenants[i][0], phone: tenants[i][1] } : null,
          parkingNo: String(i + 1), storageNo: i % 2 ? '' : String(i / 2 + 1), plate: i === 0 ? '۱۲ ب ۳۴۵ ایران ۱۰' : ''
        }, b);
      }
      var units = S.unitsSorted(b);
      // سه ماه شارژ (با کد واحد در مبلغ)
      for (var m = 2; m >= 0; m--) {
        var p = J.periodShift(per, -m), pp = J.periodParts(p), date = clamp(J.make(pp.jy, pp.jm, 1));
        var rows = S.computeShares({ mode: 'formula', base: b.charge.base, perM2: b.charge.perM2, perPerson: b.charge.perPerson, emptyPercent: 50, round: 10000 }, b)
          .map(function (r) { return { unitId: r.unit.id, amount: S.tagAmount(r.amount, r.unit) }; });
        S.issueBatch({ kind: 'monthly', title: 'شارژ ' + J.periodLabel(p), date: date, period: p, rows: rows, tagged: true, meta: { desc: 'روش محاسبه: فرمول ترکیبی' } }, b);
        rows.forEach(function (r, idx) {
          if (m === 0 && idx % 3 === 1) return;      // این ماه چند واحد هنوز نداده‌اند
          if (idx === 3 && m < 2) return;             // یک واحد بدهکار قدیمی
          if (idx === 7) return;
          var d = clamp(J.addDays(date, 2 + idx));
          S.addTx({ type: 'payment', unitId: r.unitId, amount: r.amount, date: d, method: idx === 4 ? 'cash' : idx % 2 ? 'card' : 'bank', account: idx === 4 ? cash.id : '', title: 'پرداخت شارژ' }, b);
        });
        var ex = [['clean', 'حقوق نظافتچی', 3500000], ['power', 'قبض برق مشاع', 1250000], ['elevator', 'سرویس ماهانه آسانسور', 1800000]];
        ex.forEach(function (e, k) {
          S.addTx({ type: 'expense', category: e[0], title: e[1], amount: e[2], date: clamp(J.addDays(date, 5 + k * 6)), vendor: k === 2 ? 'شرکت آسانسور البرز' : '' }, b);
        });
      }
      S.addTx({ type: 'expense', category: 'repair', title: 'تعمیر پمپ آب', amount: 2700000, date: J.addDays(today, -12), account: cash.id, vendor: 'آقای مرادی' }, b);
      S.addTx({ type: 'income', title: 'اجاره‌ی پشت‌بام (آنتن)', amount: 3000000, date: J.addDays(today, -20) }, b);
      S.addTx({ type: 'transfer', amount: 1000000, date: J.addDays(today, -9), account: cash.id, to: '', title: 'واریز پول نقد به حساب بانکی' }, b);
      // شارژ فوق‌العاده‌ی قسطی
      var plan = S.createPlan({ title: 'نوسازی آسانسور', total: 96000000, basis: 'area', count: 4, start: J.periodShift(per, -1), payer: 'owner', note: 'مصوب مجمع عمومی' }, b);
      S.issuePlanPart(plan, clamp(J.make(J.periodParts(J.periodShift(per, -1)).jy, J.periodParts(J.periodShift(per, -1)).jm, 3)), b);
      b.tx.forEach(function (t) {
        if (t.plan === plan.id && ['1', '2', '5', '7'].indexOf(String((S.unit(t.unitId, b) || {}).no)) >= 0)
          S.addTx({ type: 'payment', unitId: t.unitId, amount: t.amount, date: clamp(J.addDays(t.date, 4)), method: 'card', payer: 'owner', title: 'قسط آسانسور' }, b);
      });
      // قبوض
      b.bills.push({ id: U.uid(), kind: 'water', title: 'قبض آب مشاع', billId: '952248766418', payId: '456750259', amount: 456700, due: J.addDays(today, 6), paidTx: '', note: '', createdAt: Date.now() });
      var gas = { id: U.uid(), kind: 'gas', title: 'قبض گاز موتورخانه', billId: '307051027831', payId: '9876550204', amount: 9876500, due: J.addDays(today, -15), paidTx: '', note: '', createdAt: Date.now() };
      b.bills.push(gas); S.payBill(gas, J.addDays(today, -16), '', b);
      // نظرسنجی
      b.polls.push({ id: U.uid(), title: 'رنگ‌آمیزی راه‌پله و لابی', question: 'با رنگ‌آمیزی راه‌پله و لابی با هزینه‌ی تقریبی ۴۰ میلیون تومان موافقید؟', options: ['موافقم', 'مخالفم', 'ممتنع'],
        weight: 'unit', date: J.addDays(today, -4), closed: false, votes: (function () { var v = {}; [0, 0, 1, 0, 2].forEach(function (o, k) { v[units[k].id] = o; }); return v; })(), note: '' });
      // بودجه‌ی امسال
      var bg = S.budget(J.parse(today).jy, b);
      bg.lines = { clean: 42000000, power: 16000000, elevator: 22000000, repair: 15000000, water: 8000000, gas: 30000000, insurance: 6000000 };
      bg.reserve = 10; bg.basis = 'area';
      // اخطار به بدهکار قدیمی
      b.warnings.push({ id: U.uid(), unitId: units[3].id, date: J.addDays(today, -4), amount: S.balance(units[3].id, b), kind: 'first' });
      b.tasks.push({ id: U.uid(), title: 'تمدید بیمه‌ی آسانسور', due: J.addDays(today, 5), repeat: 12, done: false, note: '' });
      b.tasks.push({ id: U.uid(), title: 'شارژ کپسول‌های آتش‌نشانی', due: J.addDays(today, 24), repeat: 12, done: false, note: '' });
      b.tasks.push({ id: U.uid(), title: 'سرویس موتورخانه', due: J.addDays(today, -2), repeat: 6, done: false, note: '' });
      b.contacts.push({ id: U.uid(), name: 'شرکت آسانسور البرز', role: 'آسانسور', phone: '02100000000' });
      b.contacts.push({ id: U.uid(), name: 'آقای مرادی', role: 'لوله‌کش', phone: '09350000000' });
      b.notices.push({ id: U.uid(), title: 'قطعی آب', body: 'ساکنین محترم، به اطلاع می‌رساند فردا از ساعت ۱۰ تا ۱۴ به دلیل تعمیر لوله‌ی اصلی، آب ساختمان قطع خواهد بود.', date: J.addDays(today, -3) });
      S.log('ساخت داده‌های نمونه', b);
      S.touch();
      return b;
    }
  };
  S.save = U.debounce(S.saveNow, 250);
  window.addEventListener('pagehide', function () { if (S.data) S.saveNow(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S.data) S.saveNow(); });

  window.S = S;
})();
