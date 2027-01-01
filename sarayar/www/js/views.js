/* سرایار — صفحه‌ها */
(function () {
  'use strict';
  var U = window.U, J = U.J, S = window.S, App = window.App, esc = U.esc, I = App.icon;
  var V = App.views;

  /* ---------- اجزای مشترک ---------- */
  function emptyState(icon, title, text, btn) {
    return '<div class="empty"><div class="ic-soft c-primary">' + I(icon) + '</div><b>' + esc(title) + '</b>' + esc(text || '') +
      (btn ? '<div style="margin-top:16px">' + btn + '</div>' : '') + '</div>';
  }
  App.emptyState = emptyState;

  function txIcon(t) {
    if (t.type === 'payment') return '<span class="ic-soft c-success">' + I(t.sms ? 'message-square-text' : 'hand-coins', 'sm') + '</span>';
    if (t.type === 'income') return '<span class="ic-soft c-info">' + I('banknote', 'sm') + '</span>';
    if (t.type === 'charge') return '<span class="ic-soft ' + (t.kind === 'late' ? 'c-danger' : 'c-muted') + '">' + I(t.kind === 'late' ? 'timer' : t.kind === 'plan' ? 'layers' : 'receipt-text', 'sm') + '</span>';
    if (t.type === 'credit') return '<span class="ic-soft c-info">' + I('badge-percent', 'sm') + '</span>';
    if (t.type === 'transfer') return '<span class="ic-soft c-muted">' + I('arrow-left-right', 'sm') + '</span>';
    var c = S.cat(t.category);
    return '<span class="ic-soft" style="background:' + c.color + '1f;color:' + c.color + '">' + I(c.icon || 'tag', 'sm') + '</span>';
  }
  function txTitle(t) {
    var u = t.unitId ? S.unit(t.unitId) : null;
    if (t.type === 'payment') return 'پرداخت ' + (u ? S.unitTitle(u) : 'واحد حذف‌شده');
    if (t.type === 'charge') return (t.title || 'بدهی') + (u ? ' — ' + S.unitTitle(u) : '');
    if (t.type === 'credit') return (t.title || 'بستانکاری') + (u ? ' — ' + S.unitTitle(u) : '');
    if (t.type === 'transfer') return t.title || 'انتقال بین حساب‌ها';
    return t.title || (t.type === 'expense' ? S.cat(t.category).name : 'درآمد');
  }
  function txSub(t) {
    var parts = [];
    if (t.type === 'payment') {
      var u = S.unit(t.unitId); if (u) { var oc = S.occupant(u); if (oc.name) parts.push(oc.name); }
      if (t.method) parts.push(S.METHODS[t.method] || t.method);
      if (t.no) parts.push('رسید ' + U.toFa(t.no));
    } else if (t.type === 'expense') { parts.push(S.cat(t.category).name); if (t.vendor) parts.push(t.vendor); }
    else if (t.type === 'charge' && t.payer === 'owner') parts.push('سهم مالک');
    else if (t.type === 'credit') parts.push('بستانکاری واحد');
    if (S.b.accounts.length && (t.type === 'payment' || t.type === 'expense' || t.type === 'income') && t.account) parts.push(S.account(t.account).name);
    parts.push(J.short(t.date));
    return parts.join('، ');
  }
  function txRow(t) {
    var sign = t.type === 'payment' || t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '';
    var cls = t.type === 'payment' || t.type === 'income' ? 'pos' : t.type === 'expense' ? 'neg' : t.type === 'credit' ? 'info' : '';
    return '<button class="item" data-act="tx" data-id="' + t.id + '">' + txIcon(t) + '<span class="grow"><span class="t ellipsis" style="display:block">' + esc(txTitle(t)) +
      (t.att && t.att.length ? ' ' + I('paperclip', 'xs') : '') + '</span><span class="s ellipsis" style="display:block">' + esc(txSub(t)) + '</span></span><span class="amt ' + cls + '">' + sign + App.money(t.amount) + '</span></button>';
  }
  App.txRow = txRow; App.txTitle = txTitle;

  function txList(list, grouped) {
    if (!grouped) return '<div class="list">' + list.map(txRow).join('') + '</div>';
    var out = '', last = null, buf = [];
    list.forEach(function (t) {
      if (t.date !== last) {
        if (buf.length) out += '<div class="list">' + buf.join('') + '</div>';
        buf = []; last = t.date;
        out += '<div class="group-h">' + esc(J.label(t.date, true)) + '</div>';
      }
      buf.push(txRow(t));
    });
    if (buf.length) out += '<div class="list">' + buf.join('') + '</div>';
    return out;
  }

  function txHandlers() { return { tx: function (el, id) { App.forms.txDetail(id); } }; }

  function bars(data) {
    var max = 1;
    data.forEach(function (d) { max = Math.max(max, d.inflow, d.outflow); });
    return '<div class="bars">' + data.map(function (d) {
      var p = J.periodParts(d.period);
      return '<div class="col"><div class="pair"><i style="height:' + Math.round(d.inflow * 100 / max) + '%"></i><i class="out" style="height:' + Math.round(d.outflow * 100 / max) + '%"></i></div><span>' +
        J.MONTHS[p.jm - 1].slice(0, data.length > 7 ? 3 : 10) + '</span></div>';
    }).join('') + '</div><div class="legend"><span><i style="background:var(--primary)"></i>دریافتی</span><span><i style="background:var(--accent)"></i>هزینه</span></div>';
  }
  App.bars = bars;

  function unitRow(u, bal) {
    var oc = S.occupant(u), b = bal[u.id].total;
    var chip = u.status === 'tenant' ? '<span class="chip info">مستأجر</span>' : u.status === 'empty' ? '<span class="chip">خالی</span>' : '';
    var info = [];
    if (u.floor !== '') info.push('طبقه ' + u.floor);
    if (u.area) info.push(u.area + ' متر');
    info.push(u.persons + ' نفر');
    return '<button class="item" data-act="unit" data-id="' + u.id + '"><span class="unit-badge ' + (b > 0 ? 'debt' : u.status === 'empty' ? 'empty' : '') + '">' + esc(u.no) + '</span>' +
      '<span class="grow"><span class="row" style="gap:6px"><span class="t ellipsis">' + esc(oc.name || 'بدون نام') + '</span>' + chip + '</span><span class="s">' + esc(info.join('، ')) + '</span></span>' +
      '<span class="amt ' + (b > 0 ? 'neg' : b < 0 ? 'pos' : 'faint') + '">' + (b ? App.money(Math.abs(b)) + '<br><span class="s">' + (b > 0 ? 'بدهکار' : 'بستانکار') + '</span>' : '<span class="s">تسویه</span>') + '</span></button>';
  }

  /* ================= خانه ================= */
  V.home = {
    def: function () {
      return {
        tab: 'home',
        header: '<button class="building-switch" data-switch><span class="t">' + esc(S.b.name) + '</span>' + I('chevron-down', 'sm') + '</button>',
        actions: [{ id: 'search', icon: 'search', label: 'جست‌وجو', ro: true, run: function () { App.go('search'); } },
          { id: 'set', icon: 'settings', label: 'تنظیمات', ro: true, run: function () { App.go('settings'); } }]
      };
    },
    render: function () {
      var b = S.b, fund = S.fund(), debt = S.totalDebt(), per = J.currentPeriod(), rg = S.periodRange(per), sm = S.summary(rg.from, rg.to), ro = App.ro();
      var priv = !!S.data.settings.privacy;
      var h = '<div class="hero"><div class="lbl">' + I('piggy-bank', 'sm') + 'موجودی صندوق ساختمان<button class="hero-eye" data-act="priv" aria-label="' + (priv ? 'نمایش مبالغ' : 'پنهان کردن مبالغ') + '">' + I(priv ? 'eye-off' : 'eye', 'sm') + '</button></div><div class="big' + (fund < 0 ? ' neg-hero' : '') + '">' + App.money(fund) + '</div>' +
        (b.accounts.length ? '<div class="acc-line">' + S.accountsAll().map(function (a) { return esc(a.name) + ': ' + App.money(S.accountBalances()[a.id] || 0, true); }).join(' · ') + '</div>' : '') +
        '<div class="split"><div><span>مطالبات از واحدها</span><b>' + App.money(debt) + '</b></div><div><span>هزینه‌های ' + J.MONTHS[J.periodParts(per).jm - 1] + '</span><b>' + App.money(sm.expense) + '</b></div></div></div>';
      if (!ro) h += '<div class="quick">' +
        '<button data-act="pay"><span class="ic c-success">' + I('hand-coins') + '</span>ثبت پرداخت</button>' +
        '<button data-act="sms"><span class="ic c-info">' + I('message-square-text') + '</span>از پیامک بانک</button>' +
        '<button data-act="expense"><span class="ic c-danger">' + I('receipt-text') + '</span>ثبت هزینه</button>' +
        '<button data-act="charge"><span class="ic c-primary">' + I('calculator') + '</span>صدور شارژ</button></div>';
      h += App.setupCard ? App.setupCard() : '';

      if (!b.units.length) {
        h += '<div class="card" style="margin-top:16px">' + emptyState('building-2', 'واحدهای ساختمان را تعریف کنید', 'برای شروع، واحدها و ساکنین را وارد کنید.',
          '<div class="btn-row"><button class="btn" data-act="bulk">' + I('layers', 'sm') + 'ساخت گروهی واحدها</button></div>') + '</div>';
        return h;
      }

      // وصول شارژ ماه
      var alloc = S.allocation(), monthly = S.batchesSorted().filter(function (x) { return x.kind === 'monthly'; });
      var cur = monthly.filter(function (x) { return x.period === per; })[0];
      if (cur) {
        var st = S.batchStats(cur, null, alloc);
        h += '<div class="section-title"><h2>وصول ' + esc(cur.title) + '</h2><button class="link" data-act="batch" data-id="' + cur.id + '">جزئیات</button></div>' +
          '<button class="card" data-act="batch" data-id="' + cur.id + '" style="display:block;width:100%;border:0;text-align:right">' +
          '<div class="row between"><span class="bold" style="font-size:22px">' + st.percent + '٪</span><span class="small muted">' + st.fullyPaid + ' از ' + st.units + ' واحد تسویه کرده‌اند</span></div>' +
          '<div class="progress" style="margin:10px 0 8px"><i style="width:' + st.percent + '%"></i></div>' +
          '<div class="row between small"><span class="muted">وصول‌شده: <b class="pos">' + App.money(st.paid) + '</b></span><span class="muted">مانده: <b class="neg">' + App.money(st.total - st.paid) + '</b></span></div></button>';
      } else {
        h += '<div class="card" style="margin-top:16px"><div class="row"><span class="ic-soft c-accent">' + I('calendar-clock') + '</span><span class="grow"><b>شارژ ' + J.periodLabel(per) + ' هنوز صادر نشده</b><br><span class="small muted">با چند لمس، شارژ همه‌ی واحدها را محاسبه و صادر کنید.</span></span></div>' +
          '<button class="btn block" style="margin-top:12px" data-act="charge">' + I('calculator', 'sm') + 'صدور شارژ ' + J.MONTHS[J.periodParts(per).jm - 1] + '</button></div>';
      }

      // نیاز به توجه
      var alerts = [];
      var lc = S.lateCandidates();
      if (lc.length && !ro) alerts.push(['timer', 'c-danger', 'جریمه‌ی دیرکرد ' + U.toFa(lc.length) + ' مورد آماده‌ی ثبت', App.moneyText(U.sum(lc, function (c) { return c.fee; })), 'late']);
      S.planDue().forEach(function (pl) { if (!ro) alerts.push(['layers', 'c-accent', 'قسط ' + U.toFa(S.planNext(pl)) + ' «' + pl.title + '» آماده‌ی صدور', J.periodLabel(S.planNextPeriod(pl)), 'plan:' + pl.id]); });
      S.billsOpen().forEach(function (x) {
        if (!x.due) return; var d = J.diffDays(J.today(), x.due);
        if (d <= 5) alerts.push(['zap', d < 0 ? 'c-danger' : 'c-accent', (x.title || 'قبض') + (d < 0 ? ' — سررسید گذشته' : d === 0 ? ' — سررسید امروز' : ' — ' + U.toFa(d) + ' روز تا سررسید'), App.moneyText(x.amount), 'bills']);
      });
      b.warnings.forEach(function (w) {
        var due = w.due || J.addDays(w.date, 10), u = S.unit(w.unitId);
        if (u && J.today() > due && J.diffDays(due, J.today()) <= 30 && S.balance(w.unitId) > 0 && S.warningsOf(w.unitId)[0] === w) alerts.push(['mail-warning', 'c-danger', 'مهلت اخطار واحد ' + u.no + ' تمام شده', 'بدهی: ' + App.moneyText(S.balance(w.unitId)), 'unit:' + u.id]);
      });
      var jy = J.parse(J.today()).jy;
      if (S.hasBudget(jy)) { var T = S.budgetTotals(jy); if (T.elapsed > 1 && T.actual > T.pace * 1.15) alerts.push(['chart-pie', 'c-accent', 'هزینه‌ها از بودجه جلوتر است', App.moneyText(T.actual) + ' در برابر ' + App.moneyText(T.pace), 'budget']); }
      if (alerts.length) h += '<div class="section-title"><h2>نیاز به توجه</h2></div><div class="list">' + alerts.slice(0, 6).map(function (a) {
        return '<button class="item" data-act="alert" data-id="' + esc(a[4]) + '"><span class="ic-soft ' + a[1] + '">' + I(a[0], 'sm') + '</span><span class="grow"><span class="t">' + esc(a[2]) + '</span><br><span class="s">' + esc(a[3]) + '</span></span>' + I('chevron-left', 'sm') + '</button>';
      }).join('') + '</div>';

      // سررسیدها
      var due = S.dueTasks(7);
      if (due.length) {
        h += '<div class="section-title"><h2>سررسیدهای نزدیک</h2><button class="link" data-act="go" data-id="tasks">همه</button></div><div class="list">' +
          due.slice(0, 4).map(function (t) {
            var d = J.diffDays(J.today(), t.due);
            return '<div class="item"><span class="ic-soft ' + (d < 0 ? 'c-danger' : 'c-accent') + '">' + I('clock', 'sm') + '</span><span class="grow"><span class="t">' + esc(t.title) + '</span><br><span class="s ' + (d < 0 ? 'neg' : '') + '">' +
              (d < 0 ? (-d) + ' روز گذشته' : J.relative(t.due)) + '</span></span>' + (ro ? '' : '<button class="btn sm soft" data-act="taskdone" data-id="' + t.id + '">' + I('check', 'xs') + 'انجام شد</button>') + '</div>';
          }).join('') + '</div>';
      }

      // بدهکاران
      var debtors = S.debtors();
      h += '<div class="section-title"><h2>بدهکاران</h2>' + (debtors.length ? '<button class="link" data-act="go" data-id="debtors">همه (' + debtors.length + ')</button>' : '') + '</div>';
      if (debtors.length) {
        h += '<div class="list">' + debtors.slice(0, 5).map(function (d) {
          var oc = S.occupant(d.unit);
          return '<div class="item"><span class="unit-badge debt">' + esc(d.unit.no) + '</span><button class="grow" data-act="unit" data-id="' + d.unit.id + '" style="border:0;background:none;text-align:right;padding:0"><span class="t">' + esc(oc.name || S.unitTitle(d.unit)) +
            '</span><br><span class="s neg bold">' + App.money(d.amount) + '</span></button>' + (ro ? '' : '<button class="icon-btn" data-act="remind" data-id="' + d.unit.id + '" aria-label="یادآوری">' + I('message-square-text', 'sm') + '</button>') + '</div>';
        }).join('') + '</div>';
      } else h += '<div class="card center muted small" style="padding:18px">' + I('circle-check', 'sm') + ' همه‌ی واحدها تسویه هستند</div>';

      // نمودار
      h += '<div class="section-title"><h2>ورودی و خروجی صندوق</h2><button class="link" data-act="go" data-id="reports">گزارش‌ها</button></div><div class="card">' + bars(S.monthly(6)) + '</div>';

      // آخرین تراکنش‌ها
      var recent = S.txSorted(function (t) { return t.type !== 'charge' && t.type !== 'credit'; }).slice(0, 5);
      h += '<div class="section-title"><h2>آخرین تراکنش‌ها</h2>' + (recent.length ? '<button class="link" data-act="go" data-id="finance">همه</button>' : '') + '</div>';
      h += recent.length ? txList(recent) : '<div class="card center muted small" style="padding:18px">هنوز تراکنشی ثبت نشده است</div>';
      return h;
    },
    handlers: function () {
      var h = txHandlers();
      h.pay = function () { App.forms.payment({}); };
      h.expense = function () { App.forms.expense({}); };
      h.charge = function () { App.go('charge'); };
      h.notice = function () { App.forms.notice(null); };
      h.sms = function () { App.go('smsmatch'); };
      h.priv = function () {
        var st = S.data.settings; st.privacy = !st.privacy; S.save(); App.applyPrivacy(); App.refresh();
        App.toast(st.privacy ? 'مبالغ پنهان شد؛ برای دیدن، روی هر مبلغ بزنید' : 'مبالغ نمایش داده می‌شود');
      };
      h.bulk = function () { App.forms.bulkUnits(); };
      h.alert = function (el, id) {
        var p = id.split(':');
        if (p[0] === 'plan') App.go('plan', { id: p[1] }); else if (p[0] === 'unit') App.go('unit', { id: p[1] }); else App.go(p[0]);
      };
      h.setup = function (el, i) { App.setupSteps()[+i].run(); };
      h.hidesetup = function () { var st = S.data.settings; st.hideSetup = st.hideSetup || {}; st.hideSetup[S.b.id] = true; S.commit(); App.refresh(); };
      h.batch = function (el, id) { App.go('batch', { id: id }); };
      h.unit = function (el, id) { App.go('unit', { id: id }); };
      h.remind = function (el, id) { App.forms.remind(id); };
      h.go = function (el, id) { if (['finance', 'reports'].indexOf(id) >= 0) App.tab(id); else App.go(id); };
      h.taskdone = function (el, id) { App.forms.taskDone(id); };
      return h;
    }
  };

  /* ================= واحدها ================= */
  V.units = {
    def: function () {
      return {
        tab: 'units', title: 'واحدها', sub: S.b.units.length + ' واحد',
        actions: S.b.units.length ? [{ id: 'bulk', icon: 'layers', label: 'افزودن گروهی', run: function () { App.forms.bulkUnits(); } }] : [],
        fab: S.b.units.length ? { icon: 'plus', label: 'واحد جدید', run: function () { App.forms.unit(null); } } : null
      };
    },
    render: function () {
      var b = S.b;
      if (!b.units.length) return '<div class="card">' + emptyState('building-2', 'هنوز واحدی تعریف نشده', 'می‌توانید همه‌ی واحدها را یک‌جا بسازید و بعد مشخصات هرکدام را کامل کنید.',
        '<div class="stack"><button class="btn block" data-act="bulk">' + I('layers', 'sm') + 'ساخت گروهی واحدها</button><button class="btn block soft" data-act="add">' + I('plus', 'sm') + 'افزودن تک واحد</button></div>') + '</div>';
      var f = App.state.unitFilter || 'all', q = App.state.unitQuery || '', bal = S.balances();
      var all = S.unitsSorted();
      var counts = {
        all: all.length,
        debt: all.filter(function (u) { return bal[u.id].total > 0; }).length,
        tenant: all.filter(function (u) { return u.status === 'tenant'; }).length,
        empty: all.filter(function (u) { return u.status === 'empty'; }).length
      };
      var h = all.length > 6 ? '<div class="search">' + I('search', 'sm') + '<input placeholder="جست‌وجوی شماره، نام یا تلفن…" id="uq" value="' + esc(q) + '"></div>' : '';
      h += '<div class="filters">' + [['all', 'همه'], ['debt', 'بدهکار'], ['tenant', 'مستأجر'], ['empty', 'خالی']].map(function (x) {
        return '<button data-act="filter" data-id="' + x[0] + '" class="' + (f === x[0] ? 'on' : '') + '">' + x[1] + '<span class="n">' + counts[x[0]] + '</span></button>';
      }).join('') + '</div><div id="ulist"></div>';
      return h;
    },
    after: function (main) {
      var bal = S.balances();
      function draw() {
        var f = App.state.unitFilter || 'all', q = U.toLatin(App.state.unitQuery || '').trim();
        var list = S.unitsSorted().filter(function (u) {
          if (f === 'debt' && !(bal[u.id].total > 0)) return false;
          if (f === 'tenant' && u.status !== 'tenant') return false;
          if (f === 'empty' && u.status !== 'empty') return false;
          if (q) {
            var hay = [u.no, u.owner.name, u.owner.phone, u.tenant.name, u.tenant.phone, u.note, u.plate, u.parkingNo].join(' ');
            if (hay.indexOf(q) < 0) return false;
          }
          return true;
        });
        var total = U.sum(list, function (u) { return Math.max(0, bal[u.id].total); });
        main.querySelector('#ulist').innerHTML = list.length ? ((f === 'debt' ? '<div class="total-bar" style="background:var(--danger-soft);color:var(--danger)"><span>جمع بدهی</span><span>' + App.money(total) + '</span></div>' : '') +
          '<div class="list">' + list.map(function (u) { return unitRow(u, bal); }).join('') + '</div>') : '<div class="empty">موردی پیدا نشد</div>';
      }
      var inp = main.querySelector('#uq');
      if (inp) inp.addEventListener('input', function () { App.state.unitQuery = inp.value; draw(); });
      if (main.querySelector('#ulist')) draw();
    },
    handlers: function () {
      return {
        unit: function (el, id) { App.go('unit', { id: id }); },
        filter: function (el, id) { App.state.unitFilter = id; App.refresh(); },
        bulk: function () { App.forms.bulkUnits(); },
        add: function () { App.forms.unit(null); }
      };
    }
  };

  /* ================= جزئیات واحد ================= */
  V.unit = {
    def: function (p) {
      var u = S.unit(p.id);
      if (!u) return { title: 'واحد' };
      return {
        title: S.unitTitle(u), sub: S.occupant(u).role,
        actions: [
          { id: 'edit', icon: 'pencil', label: 'ویرایش', run: function () { App.forms.unit(u.id); } },
          { id: 'more', icon: 'ellipsis-vertical', label: 'بیشتر', ro: true, run: function () {
            var ro = App.ro(), bal = S.balance(u.id);
            var items = [
              { icon: 'file-text', label: 'صورتحساب واحد (چاپ / PDF)', run: function () { App.print.statement(u.id); } },
              { icon: 'share-2', label: 'اشتراک صورتحساب به‌صورت متن', run: function () { App.shareText(App.print.statementText(u.id)); } }
            ];
            if (bal <= 0) items.push({ icon: 'badge-check', label: 'مفاصاحساب (گواهی تسویه)', run: function () { App.forms.settlement(u.id); } });
            if (!ro) {
              items.push({ icon: 'badge-percent', label: 'بستانکاری یا تخفیف', run: function () { App.forms.charge({ unitId: u.id, credit: true }); } });
              if (bal > 0) items.push({ icon: 'mail-warning', label: 'اخطار کتبی پرداخت', run: function () { App.forms.warning(u.id); } });
              items.push({ icon: 'trash-2', label: 'حذف واحد', danger: true, run: function () { App.forms.deleteUnit(u.id); } });
            }
            App.menu(S.unitTitle(u), items);
          } }
        ]
      };
    },
    render: function (p) {
      var u = S.unit(p.id);
      if (!u) return emptyState('door-open', 'این واحد پیدا نشد', '');
      var bals = S.balances(), r = bals[u.id], b = r.total, oc = S.occupant(u);
      var h = '<div class="card"><div class="row between"><span class="muted small">' + (b > 0 ? 'بدهی فعلی' : b < 0 ? 'بستانکار (پیش‌پرداخت)' : 'وضعیت حساب') + '</span>' +
        (b > 0 ? '<span class="chip danger">بدهکار</span>' : b < 0 ? '<span class="chip success">بستانکار</span>' : '<span class="chip success">تسویه</span>') + '</div>' +
        '<div class="bold ' + (b > 0 ? 'neg' : b < 0 ? 'pos' : '') + '" style="font-size:28px;margin-top:2px">' + App.money(Math.abs(b)) + '</div>' +
        (b ? '<div class="small muted">' + esc(App.wordsText(Math.abs(b))) + '</div>' : '');
      if (u.status === 'tenant' && r.owner !== 0) {
        h += '<div class="row small" style="margin-top:10px;gap:16px"><span class="muted">سهم ساکن: <b>' + App.money(r.resident) + '</b></span><span class="muted">سهم مالک: <b>' + App.money(r.owner) + '</b></span></div>';
      }
      var A = S.aging().units[u.id], oldest = A ? (A[3] ? 3 : A[2] ? 2 : A[1] ? 1 : A[0] ? 0 : -1) : -1;
      if (b > 0 && oldest > 0) h += '<div class="small" style="margin-top:6px"><span class="age a' + oldest + '">' + ['', 'بدهی ۳۱ تا ۶۰ روزه', 'بدهی ۶۱ تا ۹۰ روزه', 'بدهی بیش از ۹۰ روزه'][oldest] + '</span></div>';
      var lastW = S.warningsOf(u.id)[0];
      if (lastW && b > 0) h += '<div class="small muted" style="margin-top:6px">' + I('mail-warning', 'xs') + ' اخطار ' + (lastW.kind === 'final' ? 'نهایی' : 'اول') + ': ' + esc(J.label(lastW.date)) + (J.today() > (lastW.due || J.addDays(lastW.date, 10)) ? ' — <b class="neg">مهلت تمام شده</b>' : '') + '</div>';
      h += App.ro() ? '<div class="actions-grid"><button data-act="stmt">' + I('file-text') + 'صورتحساب</button></div></div>' :
        '<div class="actions-grid"><button data-act="pay">' + I('hand-coins') + 'پرداخت</button><button data-act="debit">' + I('receipt-text') + 'ثبت بدهی</button>' +
        '<button data-act="remind">' + I('message-square-text') + 'یادآوری</button><button data-act="stmt">' + I('file-text') + 'صورتحساب</button></div></div>';

      // افراد
      function person(role, p) {
        if (!p.name && !p.phone) return '';
        return '<div class="item"><span class="ic-soft c-primary">' + I('user-round', 'sm') + '</span><span class="grow"><span class="t">' + esc(p.name || '—') + '</span><br><span class="s">' + esc(role) +
          (p.phone ? '، <span class="ltr">' + esc(p.phone) + '</span>' : '') + '</span></span>' +
          (p.phone ? '<button class="icon-btn" data-act="call" data-id="' + esc(p.phone) + '">' + I('phone', 'sm') + '</button><button class="icon-btn" data-act="sms" data-id="' + esc(p.phone) + '">' + I('message-square-text', 'sm') + '</button>' : '') + '</div>';
      }
      var people = (u.status === 'tenant' ? person('مستأجر (ساکن)', u.tenant) : '') + person(u.status === 'empty' ? 'مالک — واحد خالی' : 'مالک', u.owner);
      h += '<div class="section-title"><h2>ساکنین</h2></div>' + (people ? '<div class="list">' + people + '</div>' : '<button class="card center muted small" data-act="edit" style="width:100%;border:0">نام و شماره‌ی ساکن را وارد کنید</button>');

      // مشخصات
      h += '<div class="section-title"><h2>مشخصات</h2></div><div class="card"><dl class="kv">' +
        (u.floor !== '' ? '<dt>طبقه</dt><dd>' + esc(u.floor) + '</dd>' : '') +
        '<dt>متراژ</dt><dd>' + (u.area ? u.area + ' متر مربع' : '—') + '</dd><dt>تعداد نفرات</dt><dd>' + u.persons + ' نفر</dd><dt>پارکینگ</dt><dd>' + u.parking + '</dd>' +
        '<dt>وضعیت</dt><dd>' + (u.status === 'tenant' ? 'مستأجر' : u.status === 'empty' ? 'خالی' : 'مالک‌نشین') + '</dd>' +
        (u.parkingNo ? '<dt>شماره‌ی پارکینگ</dt><dd>' + esc(u.parkingNo) + '</dd>' : '') + (u.storageNo ? '<dt>انباری</dt><dd>' + esc(u.storageNo) + '</dd>' : '') +
        (u.plate ? '<dt>پلاک خودرو</dt><dd>' + esc(u.plate) + '</dd>' : '') +
        (u.opening ? '<dt>مانده‌ی اول دوره</dt><dd>' + App.money(Math.abs(u.opening)) + (u.opening > 0 ? ' بدهکار' : ' بستانکار') + '</dd>' : '') +
        (u.code ? '<dt>کد واحد</dt><dd>' + U.toFa(u.code) + ' <span class="tiny muted">(سه رقم آخر مبلغ شارژ)</span></dd>' : '') +
        '</dl>' + (u.note ? '<div class="small muted" style="margin-top:10px;white-space:pre-wrap">' + esc(u.note) + '</div>' : '') + '</div>';
      if (u.history && u.history.length) h += '<details class="card flat"><summary class="small muted">' + I('history', 'xs') + ' سابقه‌ی ساکنین (' + U.toFa(u.history.length) + ')</summary><div class="small" style="margin-top:8px;line-height:2">' +
        u.history.map(function (x) { return esc(x.role) + ': ' + esc(x.name) + (x.phone ? ' <span class="ltr muted">' + esc(x.phone) + '</span>' : '') + ' <span class="muted">— تا ' + esc(J.label(x.to)) + '</span>'; }).join('<br>') + '</div></details>';

      // گردش حساب
      var L = S.ledger(u.id), rows = L.rows.slice(), txs = rows;
      h += '<div class="section-title"><h2>گردش حساب</h2><span class="small muted">' + txs.length + ' مورد</span></div>';
      if (!rows.length) h += '<div class="card center muted small" style="padding:18px">هنوز شارژ یا پرداختی برای این واحد ثبت نشده</div>';
      else h += '<div class="list">' + rows.reverse().map(function (x) {
        var t = x.t, pay = t.type !== 'charge', cr = t.type === 'credit';
        return '<button class="item" data-act="tx" data-id="' + t.id + '">' + (cr ? '<span class="ic-soft c-info">' + I('badge-percent', 'sm') + '</span>' : pay ? '<span class="ic-soft c-success">' + I('arrow-down-left', 'sm') + '</span>' : '<span class="ic-soft c-danger">' + I(t.kind === 'late' ? 'timer' : 'arrow-up-right', 'sm') + '</span>') +
          '<span class="grow"><span class="t ellipsis" style="display:block">' + esc(cr ? (t.title || 'بستانکاری') : pay ? 'پرداخت' + (t.method ? ' (' + (S.METHODS[t.method] || '') + ')' : '') : t.title || 'بدهی') + (t.payer === 'owner' ? ' <span class="chip">مالک</span>' : '') +
          '</span><span class="s">' + J.label(t.date) + '</span></span><span class="amt ' + (pay ? 'pos' : 'neg') + '">' + (pay ? '−' : '+') + App.money(t.amount) + '<br><span class="s">مانده: ' + App.money(x.run, true) + '</span></span></button>';
      }).join('') + '</div>';
      return h;
    },
    handlers: function (p) {
      return {
        pay: function () { App.forms.payment({ unitId: p.id }); },
        debit: function () { App.forms.charge({ unitId: p.id }); },
        remind: function () { App.forms.remind(p.id); },
        stmt: function () {
          App.menu('صورتحساب واحد', [
            { icon: 'printer', label: 'چاپ یا ذخیره به‌صورت PDF', run: function () { App.print.statement(p.id); } },
            { icon: 'share-2', label: 'اشتراک متنی (پیام‌رسان‌ها)', run: function () { App.shareText(App.print.statementText(p.id)); } }
          ]);
        },
        call: function (el, id) { App.dial(id); },
        sms: function (el, id) { App.sms(id, ''); },
        edit: function () { App.forms.unit(p.id); },
        tx: function (el, id) { App.forms.txDetail(id); }
      };
    }
  };

  /* ================= امور مالی ================= */
  V.finance = {
    def: function () {
      return {
        tab: 'finance', title: 'امور مالی', sub: 'دریافت‌ها، هزینه‌ها و شارژها',
        actions: [{ id: 'search', icon: 'search', label: 'جست‌وجو', ro: true, run: function () { App.go('search'); } }],
        fab: { icon: 'plus', label: 'ثبت', run: function () { App.forms.addMenu(); } }
      };
    },
    render: function () {
      var per = App.state.finPeriod || J.currentPeriod(), f = App.state.finFilter || 'all', rg = S.periodRange(per), sm = S.summary(rg.from, rg.to);
      var h = '<div class="month-nav"><button class="icon-btn" data-act="prev">' + I('chevron-right') + '</button><button class="m" data-act="month">' + J.periodLabel(per) + ' ' + I('chevron-down', 'xs') +
        '</button><button class="icon-btn" data-act="next">' + I('chevron-left') + '</button></div>';
      h += '<div class="stats" style="grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px">' +
        '<div class="stat"><div class="l">دریافتی</div><div class="v pos" style="font-size:15px">' + App.moneyShort(sm.payments + sm.income) + '</div></div>' +
        '<div class="stat"><div class="l">هزینه</div><div class="v neg" style="font-size:15px">' + App.moneyShort(sm.expense) + '</div></div>' +
        '<div class="stat"><div class="l">شارژ صادره</div><div class="v" style="font-size:15px">' + App.moneyShort(sm.charged) + '</div></div></div>';
      h += '<div class="filters">' + [['all', 'همه'], ['payment', 'پرداخت‌ها'], ['expense', 'هزینه‌ها'], ['charge', 'شارژها'], ['income', 'درآمدها']].concat(S.b.accounts.length ? [['transfer', 'انتقال‌ها']] : []).map(function (x) {
        return '<button data-act="filter" data-id="' + x[0] + '" class="' + (f === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
      }).join('') + '</div>';

      if (f === 'charge') {
        var alloc = S.allocation();
        var batches = S.batchesSorted().filter(function (x) { return x.period === per || J.period(x.date) === per; });
        var singles = S.txSorted(function (t) { return (t.type === 'charge' || t.type === 'credit') && !t.batchId && S.inRange(t, rg.from, rg.to); });
        if (!batches.length && !singles.length) return h + emptyState('receipt-text', 'شارژی در این ماه صادر نشده', '', App.ro() ? '' : '<button class="btn" data-act="wizard">' + I('calculator', 'sm') + 'صدور شارژ ماهانه</button>');
        if (batches.length) h += '<div class="list">' + batches.map(function (bt) {
          var st = S.batchStats(bt, null, alloc), icn = { monthly: 'calculator', split: 'split', plan: 'layers', settle: 'scale' }[bt.kind] || 'calculator';
          return '<button class="item" data-act="batch" data-id="' + bt.id + '"><span class="ic-soft ' + (bt.kind === 'monthly' ? 'c-primary' : 'c-accent') + '">' + I(icn, 'sm') + '</span><span class="grow"><span class="t">' + esc(bt.title) +
            '</span><br><span class="s">' + st.units + ' واحد، ' + J.short(bt.date) + '</span><div class="progress" style="margin-top:6px;height:6px"><i style="width:' + st.percent + '%"></i></div></span><span class="amt">' + App.money(st.total) + '<br><span class="s">' + st.percent + '٪ وصول</span></span></button>';
        }).join('') + '</div>';
        if (singles.length) h += '<div class="group-h">بدهی‌ها و بستانکاری‌های تکی</div>' + txList(singles);
        return h;
      }
      var list = S.txSorted(function (t) {
        if (!S.inRange(t, rg.from, rg.to)) return false;
        if (f === 'all') return t.type !== 'charge' && t.type !== 'credit';
        return t.type === f;
      });
      if (!list.length) return h + emptyState('wallet', 'تراکنشی در این ماه نیست', App.ro() ? '' : 'با دکمه‌ی «ثبت» پرداخت یا هزینه‌ی جدید ثبت کنید.');
      return h + txList(list, true);
    },
    handlers: function () {
      var h = txHandlers();
      h.prev = function () { App.state.finPeriod = J.periodShift(App.state.finPeriod || J.currentPeriod(), -1); App.refresh(); };
      h.next = function () { App.state.finPeriod = J.periodShift(App.state.finPeriod || J.currentPeriod(), 1); App.refresh(); };
      h.month = function () { App.monthPicker(App.state.finPeriod || J.currentPeriod()).then(function (p) { if (p) { App.state.finPeriod = p; App.refresh(); } }); };
      h.filter = function (el, id) { App.state.finFilter = id; App.refresh(); };
      h.batch = function (el, id) { App.go('batch', { id: id }); };
      h.wizard = function () { App.go('charge'); };
      return h;
    }
  };

  /* ================= جزئیات صدور شارژ ================= */
  V.batch = {
    def: function (p) {
      var bt = S.batch(p.id);
      return {
        title: bt ? bt.title : 'شارژ', sub: bt ? J.label(bt.date) : '',
        actions: bt ? [{ id: 'more', icon: 'ellipsis-vertical', run: function () {
          App.menu(bt.title, [
            { icon: 'printer', label: 'چاپ / PDF فهرست شارژ', run: function () { App.print.batch(bt.id); } },
            { icon: 'share-2', label: 'اشتراک متنی', run: function () { App.shareText(App.print.batchText(bt.id)); } },
            { icon: 'trash-2', label: 'حذف این صدور شارژ', sub: 'شارژهای همه‌ی واحدها حذف می‌شود', danger: true, run: function () {
              if (!App.guard()) return;
              App.confirm('حذف صدور شارژ', 'شارژ «' + bt.title + '» از حساب همه‌ی واحدها حذف می‌شود' + (S.b.tx.some(function (t) { return t.late && t.late.b === bt.id; }) ? ' (جریمه‌های دیرکرد آن هم حذف می‌شود)' : '') + '. پرداخت‌های ثبت‌شده باقی می‌مانند.', 'حذف', true).then(function (ok) {
                if (!ok) return;
                App.back();
                App.undoable('صدور شارژ حذف شد', function () { S.log('حذف «' + bt.title + '»'); S.removeBatch(bt.id); });
              });
            } }
          ].filter(function (x) { return !App.ro() || x.icon !== 'trash-2'; }));
        }, ro: true }] : []
      };
    },
    render: function (p) {
      var bt = S.batch(p.id);
      if (!bt) return emptyState('receipt-text', 'پیدا نشد', '');
      var alloc = S.allocation(), st = S.batchStats(bt, null, alloc);
      var rows = S.b.tx.filter(function (t) { return t.batchId === bt.id && t.type === 'charge'; }).map(function (t) { return { t: t, u: S.unit(t.unitId), paid: alloc[t.id] || 0 }; })
        .sort(function (a, b) { return (parseFloat(U.toLatin(a.u ? a.u.no : 0)) || 0) - (parseFloat(U.toLatin(b.u ? b.u.no : 0)) || 0); });
      var unpaid = rows.filter(function (r) { return r.paid < r.t.amount; });
      var kindName = { monthly: 'شارژ ماهانه', split: 'سرشکن هزینه', plan: 'قسط فوق‌العاده', settle: 'تسویه‌ی سال' }[bt.kind] || 'شارژ';
      var h = '<div class="card"><div class="row between"><span class="muted small">مبلغ کل' + (bt.due ? ' — مهلت پرداخت ' + esc(J.label(bt.due)) : '') + '</span><span class="chip ' + (bt.kind === 'monthly' ? 'primary' : 'accent') + '">' + kindName + '</span></div>' +
        '<div class="bold" style="font-size:24px">' + App.money(st.total) + '</div><div class="progress" style="margin:12px 0 8px"><i style="width:' + st.percent + '%"></i></div>' +
        '<div class="row between small"><span class="muted">وصول: <b class="pos">' + App.money(st.paid) + '</b>، ' + st.percent + '٪</span><span class="muted">مانده: <b class="neg">' + App.money(st.total - st.paid) + '</b></span></div>' +
        (bt.payer === 'owner' ? '<div class="small muted" style="margin-top:8px">' + I('info', 'xs') + ' پرداخت این شارژ بر عهده‌ی مالکین است.</div>' : '') +
        (unpaid.length && !App.ro() ? '<button class="btn block soft" style="margin-top:14px" data-act="remindall">' + I('send', 'sm') + 'یادآوری به ' + unpaid.length + ' واحد پرداخت‌نکرده</button>' : '') + '</div>';
      h += '<div class="section-title"><h2>واحدها</h2><span class="small muted">' + st.fullyPaid + ' از ' + st.units + ' تسویه</span></div><div class="list">' + rows.map(function (r) {
        var u = r.u, oc = u ? S.occupant(u) : { name: '' }, full = r.paid >= r.t.amount, part = r.paid > 0 && !full;
        return '<button class="item" data-act="unit" data-id="' + (u ? u.id : '') + '"><span class="unit-badge ' + (full ? '' : 'debt') + '">' + esc(u ? u.no : '?') + '</span><span class="grow"><span class="t">' + esc(oc.name || (u ? S.unitTitle(u) : 'واحد حذف‌شده')) +
          '</span><br><span class="s">' + (full ? '<span class="pos">' + I('check', 'xs') + ' پرداخت شده</span>' : part ? '<span style="color:var(--accent)">پرداخت ناقص: ' + App.money(r.paid, true) + '</span>' : '<span class="neg">پرداخت نشده</span>') +
          '</span></span><span class="amt">' + App.money(r.t.amount) + '</span></button>';
      }).join('') + '</div>';
      if (bt.meta && bt.meta.desc) h += '<div class="small muted center" style="margin-top:12px">' + esc(bt.meta.desc) + '</div>';
      return h;
    },
    handlers: function (p) {
      return {
        unit: function (el, id) { if (id) App.go('unit', { id: id }); },
        remindall: function () {
          var bt = S.batch(p.id), alloc = S.allocation();
          var ids = S.b.tx.filter(function (t) { return t.batchId === bt.id && t.type === 'charge' && (alloc[t.id] || 0) < t.amount; }).map(function (t) { return t.unitId; });
          App.forms.remindMany(ids);
        }
      };
    }
  };

  /* ================= گزارش‌ها ================= */
  V.reports = {
    def: function () { return { tab: 'reports', title: 'گزارش‌ها', sub: 'وضعیت مالی ساختمان' }; },
    render: function () {
      var mode = App.state.repMode || 'month', per = App.state.repPeriod || J.currentPeriod(), year = App.state.repYear || J.periodParts(J.currentPeriod()).jy;
      var rg = mode === 'month' ? S.periodRange(per) : S.yearRange(year), sm = S.summary(rg.from, rg.to);
      var h = '<div class="segmented" style="margin-bottom:12px"><button data-act="mode" data-id="month" class="' + (mode === 'month' ? 'on' : '') + '">ماهانه</button><button data-act="mode" data-id="year" class="' + (mode === 'year' ? 'on' : '') + '">سالانه</button></div>';
      h += '<div class="month-nav"><button class="icon-btn" data-act="prev">' + I('chevron-right') + '</button><button class="m" data-act="pick">' + (mode === 'month' ? J.periodLabel(per) : 'سال ' + year) + (mode === 'month' ? ' ' + I('chevron-down', 'xs') : '') +
        '</button><button class="icon-btn" data-act="next">' + I('chevron-left') + '</button></div>';
      h += '<div class="stats">' +
        '<div class="stat"><div class="l">' + I('hand-coins', 'xs') + 'دریافتی از واحدها</div><div class="v pos">' + App.money(sm.payments) + '</div></div>' +
        '<div class="stat"><div class="l">' + I('receipt-text', 'xs') + 'هزینه‌ها</div><div class="v neg">' + App.money(sm.expense) + '</div></div>' +
        '<div class="stat"><div class="l">' + I('banknote', 'xs') + 'درآمد متفرقه</div><div class="v">' + App.money(sm.income) + '</div></div>' +
        '<div class="stat"><div class="l">' + I('calculator', 'xs') + 'شارژ صادرشده</div><div class="v">' + App.money(sm.charged) + '</div></div></div>';
      h += '<div class="card"><dl class="kv"><dt>موجودی صندوق در ابتدای دوره</dt><dd>' + App.money(sm.opening) + '</dd><dt>تراز دوره (ورودی − خروجی)</dt><dd class="' + (sm.net < 0 ? 'neg' : 'pos') + '">' + App.money(sm.net) + '</dd>' +
        '<dt>موجودی صندوق در پایان دوره</dt><dd>' + App.money(sm.closing) + '</dd>' + (sm.charged ? '<dt>نسبت وصول به شارژ</dt><dd>' + Math.round(sm.payments * 100 / sm.charged) + '٪</dd>' : '') + '</dl></div>';
      if (mode === 'year') {
        var data = [];
        for (var m = 1; m <= 12; m++) { var r2 = S.periodRange(J.periodOf(year, m)), s2 = S.summary(r2.from, r2.to); data.push({ period: J.periodOf(year, m), inflow: s2.payments + s2.income, outflow: s2.expense }); }
        h += '<div class="section-title"><h2>روند ماه‌به‌ماه</h2></div><div class="card">' + bars(data) + '</div>';
      }
      var cats = Object.keys(sm.byCat).map(function (k) { return { c: S.cat(k), v: sm.byCat[k] }; }).sort(function (a, b) { return b.v - a.v; });
      h += '<div class="section-title"><h2>هزینه‌ها به تفکیک</h2></div>';
      if (cats.length) h += '<div class="card">' + cats.map(function (x, i) {
        var pct = sm.expense ? Math.round(x.v * 100 / sm.expense) : 0;
        return '<div class="hbar" style="' + (i ? '' : 'margin-top:0') + '"><div class="row between"><span class="row" style="gap:8px">' + '<span style="color:' + x.c.color + '">' + I(x.c.icon || 'tag', 'sm') + '</span><b>' + esc(x.c.name) +
          '</b></span><span><b>' + App.money(x.v) + '</b> <span class="muted small">' + pct + '٪</span></span></div><div class="progress"><i style="width:' + pct + '%;background:' + x.c.color + '"></i></div></div>';
      }).join('') + '</div>';
      else h += '<div class="card center muted small" style="padding:18px">هزینه‌ای در این دوره ثبت نشده</div>';

      h += '<div class="section-title"><h2>خروجی و اشتراک</h2></div><div class="list">' +
        '<button class="item" data-act="print"><span class="ic-soft c-primary">' + I('printer', 'sm') + '</span><span class="grow"><span class="t">گزارش مالی (چاپ / PDF)</span><br><span class="s">مناسب نصب در تابلو یا ارسال به ساکنین</span></span>' + I('chevron-left', 'sm') + '</button>' +
        '<button class="item" data-act="share"><span class="ic-soft c-info">' + I('share-2', 'sm') + '</span><span class="grow"><span class="t">خلاصه‌ی متنی گزارش</span><br><span class="s">ارسال در گروه ساختمان</span></span>' + I('chevron-left', 'sm') + '</button>' +
        '<button class="item" data-act="csv"><span class="ic-soft c-success">' + I('file-spreadsheet', 'sm') + '</span><span class="grow"><span class="t">خروجی اکسل (CSV)</span><br><span class="s">همه‌ی تراکنش‌های این دوره</span></span>' + I('chevron-left', 'sm') + '</button>' +
        '<button class="item" data-act="debtors"><span class="ic-soft c-danger">' + I('users', 'sm') + '</span><span class="grow"><span class="t">فهرست بدهکاران</span><br><span class="s">' + App.money(S.totalDebt(), false) + ' مطالبات</span></span>' + I('chevron-left', 'sm') + '</button>' +
        '<button class="item" data-act="balances"><span class="ic-soft c-accent">' + I('list-checks', 'sm') + '</span><span class="grow"><span class="t">مانده‌حساب همه‌ی واحدها (چاپ)</span><br><span class="s">جدول کامل بدهی و بستانکاری</span></span>' + I('chevron-left', 'sm') + '</button></div>';
      h += '<div class="section-title"><h2>گزارش‌های ویژه</h2></div><div class="list">' +
        '<button class="item" data-act="img"><span class="ic-soft c-primary">' + I('image', 'sm') + '</span><span class="grow"><span class="t">تصویر خلاصه‌ی گزارش</span><br><span class="s">یک عکس شکیل برای گروه ساختمان</span></span>' + I('chevron-left', 'sm') + '</button>' +
        '<button class="item" data-act="go" data-id="transparency"><span class="ic-soft c-success">' + I('receipt', 'sm') + '</span><span class="grow"><span class="t">گزارش شفافیت با عکس فاکتورها</span><br><span class="s">هر هزینه همراه با مستندش</span></span>' + I('chevron-left', 'sm') + '</button>' +
        '<button class="item" data-act="go" data-id="aging"><span class="ic-soft c-danger">' + I('hourglass', 'sm') + '</span><span class="grow"><span class="t">سن بدهی</span><br><span class="s">قدمت مطالبات هر واحد</span></span>' + I('chevron-left', 'sm') + '</button>' +
        '<button class="item" data-act="go" data-id="budget"><span class="ic-soft c-accent">' + I('chart-pie', 'sm') + '</span><span class="grow"><span class="t">بودجه و عملکرد</span><br><span class="s">مقایسه‌ی هزینه‌ها با برنامه‌ی سال</span></span>' + I('chevron-left', 'sm') + '</button>' +
        '<button class="item" data-act="go" data-id="log"><span class="ic-soft c-muted">' + I('history', 'sm') + '</span><span class="grow"><span class="t">گزارش فعالیت‌ها</span><br><span class="s">چه کسی، چه زمانی، چه چیزی ثبت شد</span></span>' + I('chevron-left', 'sm') + '</button></div>';
      return h;
    },
    handlers: function () {
      function range() {
        var mode = App.state.repMode || 'month';
        if (mode === 'month') { var p = App.state.repPeriod || J.currentPeriod(), r = S.periodRange(p); r.label = J.periodLabel(p); return r; }
        var y = App.state.repYear || J.periodParts(J.currentPeriod()).jy, r2 = S.yearRange(y); r2.label = 'سال ' + y; return r2;
      }
      function shift(n) {
        if ((App.state.repMode || 'month') === 'month') App.state.repPeriod = J.periodShift(App.state.repPeriod || J.currentPeriod(), n);
        else App.state.repYear = (App.state.repYear || J.periodParts(J.currentPeriod()).jy) + n;
        App.refresh();
      }
      return {
        mode: function (el, id) { App.state.repMode = id; App.refresh(); },
        prev: function () { shift(-1); },
        next: function () { shift(1); },
        pick: function () {
          if ((App.state.repMode || 'month') !== 'month') return;
          App.monthPicker(App.state.repPeriod || J.currentPeriod()).then(function (p) { if (p) { App.state.repPeriod = p; App.refresh(); } });
        },
        print: function () { var r = range(); App.print.report(r.from, r.to, r.label); },
        share: function () { var r = range(); App.shareText(App.print.reportText(r.from, r.to, r.label)); },
        csv: function () { var r = range(); App.print.csv(r.from, r.to, r.label); },
        debtors: function () { App.go('debtors'); },
        balances: function () { App.print.balances(); },
        img: function () { var r = range(); App.print.shareReportImage(r.from, r.to, r.label); },
        go: function (el, id) { App.go(id); }
      };
    }
  };

  /* ================= بدهکاران ================= */
  V.debtors = {
    def: function () {
      return {
        title: 'بدهکاران', sub: 'جمع: ' + App.moneyText(S.totalDebt()),
        actions: [{ id: 'aging', icon: 'hourglass', label: 'سن بدهی', ro: true, run: function () { App.go('aging'); } }, { id: 'print', icon: 'printer', ro: true, run: function () { App.print.debtors(); } }, { id: 'share', icon: 'share-2', ro: true, run: function () { App.shareText(App.print.debtorsText()); } }]
      };
    },
    render: function () {
      var d = S.debtors();
      if (!d.length) return emptyState('circle-check', 'بدهکاری وجود ندارد', 'همه‌ی واحدها حساب خود را تسویه کرده‌اند.');
      var A = S.aging().units;
      return '<div class="total-bar" style="background:var(--danger-soft);color:var(--danger)"><span>' + d.length + ' واحد بدهکار</span><span>' + App.money(S.totalDebt()) + '</span></div>' +
        (App.ro() ? '' : '<button class="btn block soft" style="margin-bottom:14px" data-act="all">' + I('send', 'sm') + 'ارسال یادآوری به همه</button>') + '<div class="list">' + d.map(function (x) {
          var a = A[x.unit.id] || [0, 0, 0, 0], old = a[3] ? 3 : a[2] ? 2 : a[1] ? 1 : 0;
          var oc = S.occupant(x.unit);
          return '<div class="item"><span class="unit-badge debt">' + esc(x.unit.no) + '</span><button class="grow" data-act="unit" data-id="' + x.unit.id + '" style="border:0;background:none;text-align:right;padding:0"><span class="t">' + esc(oc.name || S.unitTitle(x.unit)) + '</span><br><span class="s">' + esc(oc.role) +
            (oc.phone ? '، <span class="ltr">' + esc(oc.phone) + '</span>' : '') + (old ? ' <span class="age a' + old + '">' + ['', '+۳۰ روز', '+۶۰ روز', '+۹۰ روز'][old] + '</span>' : '') + '</span></button><span class="amt neg">' + App.money(x.amount) + '</span>' + (App.ro() ? '' : '<button class="icon-btn" data-act="remind" data-id="' + x.unit.id + '">' + I('message-square-text', 'sm') + '</button>') + '</div>';
        }).join('') + '</div>';
    },
    handlers: function () {
      return {
        unit: function (el, id) { App.go('unit', { id: id }); },
        remind: function (el, id) { App.forms.remind(id); },
        all: function () { App.forms.remindMany(S.debtors().map(function (d) { return d.unit.id; })); }
      };
    }
  };

  /* ================= بیشتر ================= */
  V.more = {
    def: function () { return { tab: 'more', title: 'بیشتر', noBanner: false }; },
    render: function () {
      function it(act, icon, cls, t, sub, badge) {
        return '<button class="item" data-act="go" data-id="' + act + '"><span class="ic-soft ' + cls + '">' + I(icon, 'sm') + '</span><span class="grow"><span class="t">' + t + '</span>' + (badge ? ' <span class="chip danger">' + badge + '</span>' : '') +
          (sub ? '<br><span class="s">' + sub + '</span>' : '') + '</span>' + I('chevron-left', 'sm') + '</button>';
      }
      var b = S.b, due = S.dueTasks(7).length, lc = S.lateCandidates().length, bills = S.billsOpen().length, pd = S.planDue().length, ro = App.ro();
      return '<div class="group-h">ابزارهای مالی</div><div class="list">' +
        (ro ? '' : it('smsmatch', 'message-square-text', 'c-success', 'ثبت از پیامک بانک', 'تشخیص خودکار واریزی‌ها و واحد پرداخت‌کننده')) +
        it('late', 'timer', 'c-danger', 'جریمه‌ی دیرکرد', b.late.on ? (lc ? U.toFa(lc) + ' مورد آماده‌ی ثبت' : 'فعال') : 'غیرفعال', lc && !ro ? U.toFa(lc) : '') +
        it('plans', 'layers', 'c-accent', 'شارژ فوق‌العاده و اقساط', b.plans.length ? U.toFa(b.plans.length) + ' طرح' + (pd ? '، ' + U.toFa(pd) + ' قسط آماده‌ی صدور' : '') : 'هزینه‌های بزرگ در چند قسط', pd && !ro ? U.toFa(pd) : '') +
        it('budget', 'chart-pie', 'c-primary', 'بودجه‌ی سالانه', S.hasBudget(J.parse(J.today()).jy) ? 'مقایسه با هزینه‌های واقعی' : 'برنامه‌ریزی هزینه‌ها و شارژ منصفانه') +
        it('bills', 'zap', 'c-accent', 'قبوض مشاع', bills ? U.toFa(bills) + ' قبض پرداخت‌نشده' : 'آب، برق، گاز با شناسه‌ی قبض', bills ? U.toFa(bills) : '') +
        it('accounts', 'wallet', 'c-info', 'حساب‌ها و صندوق‌ها', b.accounts.length ? U.toFa(b.accounts.length + 1) + ' حساب' : 'صندوق نقدی، حساب دوم') +
        it('paylink', 'qr-code', 'c-primary', 'پرداخت آسان (کارت، شبا، QR)', 'پوستر تابلو و لینک پرداخت') + '</div>' +
        '<div class="group-h">ساکنین و مجمع</div><div class="list">' +
        it('notices', 'megaphone', 'c-accent', 'اطلاعیه‌ها', b.notices.length ? U.toFa(b.notices.length) + ' اطلاعیه' : 'نوشتن و ارسال اطلاعیه به ساکنین') +
        it('polls', 'vote', 'c-primary', 'نظرسنجی', b.polls.length ? U.toFa(b.polls.length) + ' نظرسنجی' : 'رأی‌گیری بر اساس واحد یا متراژ') +
        it('meetings', 'users', 'c-info', 'مجمع عمومی و صورتجلسه', 'حضور و غیاب و صورتجلسه‌ی آماده‌ی امضا') +
        it('docs', 'folder-open', 'c-muted', 'اسناد و نامه‌ها', 'مفاصاحساب، اخطار، مقررات داخلی') + '</div>' +
        '<div class="group-h">مدیریت</div><div class="list">' +
        it('tasks', 'list-todo', 'c-primary', 'سررسیدها و کارها', due ? U.toFa(due) + ' مورد نزدیک یا گذشته' : 'بیمه، سرویس‌ها، بازدیدهای دوره‌ای', due ? U.toFa(due) : '') +
        it('contacts', 'contact', 'c-info', 'دفترچه تلفن', 'شماره‌های ضروری ساختمان') +
        (ro ? '' : it('snapshot', 'eye', 'c-accent', 'نسخه‌ی هیئت مدیره و بازرس', 'ارسال نسخه‌ی فقط‌خواندنی حساب‌ها')) +
        it('log', 'history', 'c-muted', 'گزارش فعالیت‌ها', 'سابقه‌ی ثبت‌ها و تغییرات') + '</div>' +
        '<div class="group-h">برنامه</div><div class="list">' +
        it('buildings', 'building-2', 'c-muted', 'ساختمان‌ها', U.toFa(S.data.buildings.length) + ' ساختمان') +
        it('settings', 'settings', 'c-muted', 'تنظیمات', 'حساب، شارژ، ظاهر، رمز، یادآورها') +
        it('backup', 'database', 'c-muted', 'پشتیبان‌گیری و بازیابی', S.data.settings.lastBackup ? 'آخرین پشتیبان: ' + J.label(S.data.settings.lastBackup) : 'هنوز پشتیبان نگرفته‌اید') +
        it('help', 'circle-help', 'c-muted', 'راهنمای استفاده', '') +
        it('about', 'info', 'c-muted', 'درباره‌ی سرایار', 'نسخه‌ی ' + U.toFa(App.version)) + '</div>';
    },
    handlers: function () { return { go: function (el, id) { if (id === 'snapshot') App.forms.shareSnapshot(); else App.go(id); } }; }
  };

  /* ================= اطلاعیه‌ها ================= */
  V.notices = {
    def: function () { return { title: 'اطلاعیه‌ها', fab: { icon: 'plus', label: 'اطلاعیه‌ی جدید', run: function () { App.forms.notice(null); } } }; },
    render: function () {
      var list = S.b.notices.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      if (!list.length) return emptyState('megaphone', 'اطلاعیه‌ای ندارید', 'اطلاعیه بنویسید و با پیامک یا پیام‌رسان برای همه‌ی ساکنین بفرستید. چند قالب آماده هم هست.');
      return list.map(function (n) {
        return '<div class="card"><div class="row between"><b>' + esc(n.title) + '</b><span class="small faint">' + J.label(n.date) + '</span></div><div class="notice-body muted" style="margin-top:6px">' + esc(n.body) + '</div>' +
          '<div class="row" style="margin-top:12px;gap:8px"><button class="btn sm soft" data-act="send" data-id="' + n.id + '">' + I('send', 'xs') + 'ارسال</button><button class="btn sm line" data-act="print" data-id="' + n.id + '">' + I('printer', 'xs') + 'چاپ</button>' +
          '<span class="grow"></span><button class="icon-btn" data-act="edit" data-id="' + n.id + '">' + I('pencil', 'sm') + '</button><button class="icon-btn" data-act="del" data-id="' + n.id + '">' + I('trash-2', 'sm') + '</button></div></div>';
      }).join('');
    },
    handlers: function () {
      function find(id) { return S.b.notices.filter(function (n) { return n.id === id; })[0]; }
      return {
        send: function (el, id) { App.forms.sendNotice(find(id)); },
        print: function (el, id) { App.print.notice(find(id)); },
        edit: function (el, id) { App.forms.notice(id); },
        del: function (el, id) { App.undoable('اطلاعیه حذف شد', function () { S.b.notices = S.b.notices.filter(function (n) { return n.id !== id; }); }); }
      };
    }
  };

  /* ================= سررسیدها ================= */
  V.tasks = {
    def: function () { return { title: 'سررسیدها و کارها', fab: { icon: 'plus', label: 'مورد جدید', run: function () { App.forms.task(null); } } }; },
    render: function () {
      var open = S.b.tasks.filter(function (t) { return !t.done; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
      var done = S.b.tasks.filter(function (t) { return t.done; });
      if (!S.b.tasks.length) return emptyState('list-todo', 'فهرست کارها خالی است', 'تمدید بیمه‌ی آسانسور، سرویس موتورخانه، شارژ کپسول‌ها… را با تاریخ سررسید ثبت کنید تا به موقع یادتان بیاید.');
      function row(t) {
        var d = t.due ? J.diffDays(J.today(), t.due) : null;
        var rep = t.repeat ? (t.repeat === 12 ? 'سالانه' : t.repeat === 1 ? 'ماهانه' : 'هر ' + t.repeat + ' ماه') : '';
        return '<div class="item"><button class="check ' + (t.done ? 'on' : '') + '" data-act="toggle" data-id="' + t.id + '">' + (t.done ? I('check', 'xs') : '') + '</button><button class="grow" data-act="edit" data-id="' + t.id + '" style="border:0;background:none;text-align:right;padding:0"><span class="t" style="' + (t.done ? 'text-decoration:line-through;opacity:.6' : '') + '">' + esc(t.title) +
          '</span><br><span class="s ' + (!t.done && d != null && d < 0 ? 'neg' : '') + '">' + (t.due ? J.label(t.due) + (t.done ? '' : ' (' + (d < 0 ? (-d) + ' روز گذشته' : J.relative(t.due)) + ')') : 'بدون تاریخ') + (rep ? '، ' + I('repeat', 'xs') + ' ' + rep : '') + '</span></button></div>';
      }
      return (open.length ? '<div class="list">' + open.map(row).join('') + '</div>' : '') + (done.length ? '<div class="group-h">انجام‌شده</div><div class="list">' + done.map(row).join('') + '</div>' : '');
    },
    handlers: function () {
      return {
        toggle: function (el, id) {
          var t = S.b.tasks.filter(function (x) { return x.id === id; })[0];
          if (!t.done) App.forms.taskDone(id);
          else { t.done = false; S.commit(); App.refresh(); }
        },
        edit: function (el, id) { App.forms.task(id); }
      };
    }
  };

  /* ================= دفترچه تلفن ================= */
  V.contacts = {
    def: function () { return { title: 'دفترچه تلفن', fab: { icon: 'plus', label: 'شماره‌ی جدید', run: function () { App.forms.contact(null); } } }; },
    render: function () {
      var list = S.b.contacts.slice().sort(function (a, b) { return (a.role + a.name).localeCompare(b.role + b.name, 'fa'); });
      var h = '';
      if (S.b.manager || S.b.managerPhone) h += '<div class="group-h">مدیریت</div><div class="list"><div class="item"><span class="ic-soft c-primary">' + I('user-round', 'sm') + '</span><span class="grow"><span class="t">' + esc(S.b.manager || 'مدیر ساختمان') + '</span><br><span class="s">مدیر ساختمان</span></span>' +
        (S.b.managerPhone ? '<button class="icon-btn" data-act="call" data-id="' + esc(S.b.managerPhone) + '">' + I('phone', 'sm') + '</button>' : '') + '</div></div>';
      if (!list.length) return h + emptyState('contact', 'شماره‌ای ثبت نشده', 'شماره‌ی تعمیرکار آسانسور، لوله‌کش، برق‌کار، نگهبان و… را اینجا نگه دارید.');
      return h + '<div class="group-h">شماره‌های ضروری</div><div class="list">' + list.map(function (c) {
        return '<div class="item"><span class="ic-soft c-info">' + I('wrench', 'sm') + '</span><button class="grow" data-act="edit" data-id="' + c.id + '" style="border:0;background:none;text-align:right;padding:0"><span class="t">' + esc(c.name) + '</span><br><span class="s">' + esc(c.role || '') + (c.phone ? '، <span class="ltr">' + esc(c.phone) + '</span>' : '') + '</span></button>' +
          (c.phone ? '<button class="icon-btn" data-act="call" data-id="' + esc(c.phone) + '">' + I('phone', 'sm') + '</button>' : '') + '</div>';
      }).join('') + '</div>';
    },
    handlers: function () {
      return { call: function (el, id) { App.dial(id); }, edit: function (el, id) { App.forms.contact(id); } };
    }
  };

  /* ================= تنظیمات ================= */
  V.settings = {
    def: function () { return { title: 'تنظیمات', noBanner: true }; },
    render: function () {
      var b = S.b, st = S.data.settings, ro = App.ro();
      function it(act, icon, t, sub, cls) {
        return '<button class="item" data-act="' + act + '"><span class="ic-soft ' + (cls || 'c-muted') + '">' + I(icon, 'sm') + '</span><span class="grow"><span class="t">' + t + '</span>' + (sub ? '<br><span class="s">' + esc(sub) + '</span>' : '') + '</span>' + I('chevron-left', 'sm') + '</button>';
      }
      function sw(name, icon, t, sub, on, disabled) {
        return '<label class="item sw-item' + (disabled ? ' disabled' : '') + '"><span class="ic-soft c-muted">' + I(icon, 'sm') + '</span><span class="grow"><span class="t">' + t + '</span>' + (sub ? '<br><span class="s">' + esc(sub) + '</span>' : '') + '</span>' +
          '<span class="switch"><input type="checkbox" data-sw="' + name + '"' + (on ? ' checked' : '') + (disabled ? ' disabled' : '') + '><i></i></span></label>';
      }
      var scaleName = { 0: 'مطابق تنظیمات گوشی', 1: 'معمولی', 1.12: 'بزرگ', 1.25: 'خیلی بزرگ' }[st.fontScale || 0] || 'معمولی';
      var h = '';
      if (!ro) h += '<div class="group-h">ساختمان</div><div class="list">' +
        it('building', 'building-2', 'اطلاعات ساختمان و مدیر', b.name) +
        it('bank', 'credit-card', 'اطلاعات حساب صندوق', b.card ? U.cardFmt(b.card) + (window.Bank.cardBank(b.card) ? ' — ' + window.Bank.cardBank(b.card) : '') : 'شماره کارت، شبا و لینک پرداخت') +
        it('charge', 'calculator', 'تنظیمات پیش‌فرض شارژ', 'فرمول، مهلت پرداخت، کد واحد در مبلغ') +
        it('late', 'timer', 'جریمه‌ی دیرکرد', b.late.on ? 'فعال' : 'غیرفعال') +
        it('accounts', 'wallet', 'حساب‌ها و صندوق‌ها', b.accounts.length ? U.toFa(b.accounts.length + 1) + ' حساب' : b.mainAccount) +
        it('cats', 'tag', 'دسته‌بندی هزینه‌ها', U.toFa(b.categories.length) + ' دسته') +
        it('tpl', 'message-square-text', 'متن پیامک یادآوری بدهی', 'قابل شخصی‌سازی') + '</div>';
      h += '<div class="group-h">ظاهر و دسترسی</div><div class="list">' +
        it('theme', 'sun-moon', 'ظاهر', st.theme === 'dark' ? 'تیره' : st.theme === 'light' ? 'روشن' : 'مطابق سیستم') +
        it('scale', 'a-large-small', 'اندازه‌ی متن', scaleName) +
        it('currency', 'coins', 'واحد پول', st.currency === 'rial' ? 'ریال' : 'تومان') +
        sw('privacy', 'eye-off', 'پنهان کردن مبالغ', 'برای وقتی که دیگران صفحه را می‌بینند؛ با لمس هر مبلغ نمایش داده می‌شود', st.privacy) + '</div>';
      h += '<div class="group-h">امنیت</div><div class="list">' +
        it('pin', st.pin ? 'lock' : 'lock-open', 'رمز ورود', st.pin ? 'فعال' : 'غیرفعال') +
        (App.bioSupported() ? sw('bio', 'fingerprint', 'ورود با اثر انگشت', st.pin ? 'به جای وارد کردن رمز' : 'اول رمز ورود را فعال کنید', st.bio && st.pin, !st.pin) : '') + '</div>';
      h += '<div class="group-h">یادآورها و پشتیبان</div><div class="list">' +
        (App.notifySupported() ? sw('notify', 'bell-ring', 'یادآور اعلانی', 'سررسید کارها، قبوض، اقساط، صدور شارژ و مهلت‌ها', st.notify) + (st.notify ? it('hour', 'clock', 'ساعت یادآورها', U.toFa(U.pad(st.notifyHour || 9)) + ':۰۰') : '') :
          '<div class="item"><span class="ic-soft c-muted">' + I('bell-off', 'sm') + '</span><span class="grow"><span class="t">یادآور اعلانی</span><br><span class="s">در نسخه‌ی اندروید در دسترس است</span></span></div>') +
        (App.dlSupported() ? sw('dl', 'hard-drive-download', 'پشتیبان روزانه در حافظه‌ی گوشی', 'در پوشه‌ی Download/Sarayar؛ با حذف برنامه پاک نمی‌شود', st.dlBackup) : '') +
        it('backup', 'database', 'پشتیبان‌گیری و بازیابی', st.lastBackup ? 'آخرین پشتیبان: ' + J.label(st.lastBackup) : 'هنوز پشتیبان نگرفته‌اید') +
        it('sms', 'message-square-text', 'واحد مبالغ پیامک بانک', st.smsUnit === 'toman' ? 'تومان' : 'ریال (بیشتر بانک‌ها)') + '</div>';
      h += '<div class="group-h">خطرناک</div><div class="list">' +
        it('delb', 'trash-2', ro ? 'حذف این نسخه‌ی فقط‌خواندنی' : 'حذف این ساختمان', 'همه‌ی اطلاعات «' + b.name + '» از این گوشی پاک می‌شود', 'c-danger') + '</div>';
      return h;
    },
    after: function (main) {
      main.addEventListener('change', function (e) {
        var k = e.target.dataset && e.target.dataset.sw; if (!k) return;
        var st = S.data.settings, on = e.target.checked;
        if (k === 'privacy') { st.privacy = on; S.commit(); App.applyPrivacy(); }
        else if (k === 'bio') { e.target.checked = !!st.bio; App.forms.bioToggle(on); }
        else if (k === 'notify') {
          st.notify = on; S.commit();
          if (on) { try { S.native.requestNotify(); } catch (x) { App.scheduleReminders(); } } else { App.scheduleReminders(); App.toast('یادآورها خاموش شد'); }
          App.refresh();
        } else if (k === 'dl') { st.dlBackup = on; S.commit(); if (on) App.autoDownloadBackup(true); }
      });
    },
    handlers: function () {
      var F = App.forms;
      return {
        building: function () { F.building(S.b.id); },
        bank: function () { F.bank(); },
        charge: function () { F.chargeDefaults(); },
        late: function () { App.go('late'); },
        accounts: function () { App.go('accounts'); },
        cats: function () { App.go('categories'); },
        tpl: function () { F.reminderTemplate(); },
        theme: function () {
          App.menu('ظاهر برنامه', [['system', 'مطابق تنظیمات گوشی', 'smartphone'], ['light', 'روشن', 'sun'], ['dark', 'تیره', 'moon']].map(function (x) {
            return { icon: x[2], label: x[1], cls: S.data.settings.theme === x[0] ? 'c-primary' : 'c-muted', run: function () { S.data.settings.theme = x[0]; S.commit(); App.applyTheme(); App.refresh(); } };
          }));
        },
        scale: function () {
          App.menu('اندازه‌ی متن', [[0, 'مطابق تنظیمات گوشی'], [1, 'معمولی'], [1.12, 'بزرگ'], [1.25, 'خیلی بزرگ']].map(function (x) {
            return { icon: 'a-large-small', label: x[1], cls: (S.data.settings.fontScale || 0) === x[0] ? 'c-primary' : 'c-muted', run: function () { S.data.settings.fontScale = x[0]; S.commit(); App.applyScale(); App.refresh(); } };
          }));
        },
        currency: function () {
          App.menu('واحد پول نمایش', [['toman', 'تومان'], ['rial', 'ریال']].map(function (x) {
            return { icon: 'coins', label: x[1], cls: S.data.settings.currency === x[0] ? 'c-primary' : 'c-muted', run: function () { S.data.settings.currency = x[0]; S.commit(); App.refresh(); } };
          }));
        },
        hour: function () {
          App.menu('ساعت یادآورها', [8, 9, 10, 12, 17, 19, 21].map(function (hh) {
            return { icon: 'clock', label: 'ساعت ' + U.toFa(hh), cls: (S.data.settings.notifyHour || 9) === hh ? 'c-primary' : 'c-muted', run: function () { S.data.settings.notifyHour = hh; S.commit(); App.scheduleReminders(); App.refresh(); } };
          }));
        },
        sms: function () {
          App.menu('مبالغ پیامک‌های بانک', [['rial', 'ریال', 'بیشتر بانک‌ها مبلغ را به ریال می‌فرستند'], ['toman', 'تومان', '']].map(function (x) {
            return { icon: 'coins', label: x[1], sub: x[2], cls: S.data.settings.smsUnit === x[0] ? 'c-primary' : 'c-muted', run: function () { S.data.settings.smsUnit = x[0]; S.commit(); App.refresh(); } };
          }));
        },
        pin: function () { F.pin(); },
        backup: function () { App.go('backup'); },
        delb: function () { F.deleteBuilding(); }
      };
    }
  };

  /* ================= دسته‌بندی‌ها ================= */
  V.categories = {
    def: function () { return { title: 'دسته‌بندی هزینه‌ها', fab: { icon: 'plus', label: 'دسته‌ی جدید', run: function () { App.forms.category(null); } } }; },
    render: function () {
      return '<div class="list">' + S.b.categories.map(function (c) {
        return '<button class="item" data-act="edit" data-id="' + c.id + '"><span class="ic-soft" style="background:' + c.color + '1f;color:' + c.color + '">' + I(c.icon || 'tag', 'sm') + '</span><span class="grow t">' + esc(c.name) + '</span>' + I('pencil', 'sm') + '</button>';
      }).join('') + '</div>';
    },
    handlers: function () { return { edit: function (el, id) { App.forms.category(id); } }; }
  };

  /* ================= پشتیبان ================= */
  V.backup = {
    def: function () { return { title: 'پشتیبان‌گیری و بازیابی', noBanner: true }; },
    render: function () {
      var auto = [];
      try { if (S.native && S.native.listBackups) auto = JSON.parse(S.native.listBackups() || '[]'); } catch (e) { auto = []; }
      var last = S.data.settings.lastBackup;
      var h = '<div class="note-box">' + I('triangle-alert', 'sm') + '<span>همه‌ی اطلاعات فقط روی همین گوشی نگهداری می‌شود. اگر برنامه حذف شود یا گوشی عوض شود، بدون فایل پشتیبان اطلاعات از دست می‌رود. ماهی یک بار پشتیبان بگیرید و آن را در تلگرام، گوگل درایو یا ایمیل خودتان نگه دارید.</span></div>' +
        '<div class="card" style="margin-top:14px"><div class="row"><span class="ic-soft c-primary">' + I('download') + '</span><span class="grow"><b>گرفتن پشتیبان</b><br><span class="small muted">' + (last ? 'آخرین پشتیبان: ' + J.label(last) : 'هنوز پشتیبانی نگرفته‌اید') + '</span></span></div>' +
        '<div class="btn-row" style="margin-top:14px"><button class="btn" data-act="save">' + I('save', 'sm') + 'ذخیره در گوشی</button><button class="btn soft" data-act="share">' + I('share-2', 'sm') + 'ارسال</button></div>' +
        (App.fullBackupSupported() ? '<div class="small muted" style="margin-top:10px;line-height:1.9">' + I('info', 'xs') + ' این فایل فقط اطلاعات است. برای انتقال به گوشی دیگر همراه با عکس فاکتورها، «پشتیبان کامل» بگیرید.</div>' : '') + '</div>' +
        (App.fullBackupSupported() ? '<div class="card"><div class="row"><span class="ic-soft c-info">' + I('image') + '</span><span class="grow"><b>پشتیبان کامل همراه با عکس‌ها</b><br><span class="small muted">یک فایل ZIP شامل اطلاعات و ' + (App.attCount() ? U.toFa(App.attCount()) + ' عکس فاکتور و رسید' : 'همه‌ی عکس‌های فاکتور و رسید') + '؛ برای عوض کردن گوشی</span></span></div>' +
          '<div class="btn-row" style="margin-top:12px"><button class="btn line" data-act="fullsave">' + I('save', 'sm') + 'ذخیره</button><button class="btn line" data-act="fullshare">' + I('share-2', 'sm') + 'ارسال</button></div></div>' : '') +
        (App.dlSupported() ? '<div class="card"><div class="row"><span class="ic-soft c-success">' + I('hard-drive-download') + '</span><span class="grow"><b>پشتیبان خودکار در حافظه‌ی گوشی</b><br><span class="small muted">' +
          (S.data.settings.dlBackup ? 'روشن — هر روز در پوشه‌ی Download/Sarayar' + (S.data.settings.lastDl ? '، آخرین: ' + J.label(S.data.settings.lastDl) : '') : 'خاموش') + '</span></span></div>' +
          '<button class="btn block line" style="margin-top:12px" data-act="dlnow">' + I('hard-drive-download', 'sm') + 'ذخیره‌ی همین حالا در Download</button></div>' : '') +
        '<div class="card"><div class="row"><span class="ic-soft c-accent">' + I('upload') + '</span><span class="grow"><b>بازیابی یا باز کردن فایل</b><br><span class="small muted">فایل پشتیبان (جایگزین اطلاعات فعلی) یا نسخه‌ی فقط‌خواندنی هیئت مدیره</span></span></div>' +
        (App.pickRestoreSupported() ? '<button class="btn block line" style="margin-top:14px" data-act="pick">' + I('upload', 'sm') + 'انتخاب فایل (JSON یا ZIP)</button></div>' :
          '<label class="btn block line" style="margin-top:14px">' + I('upload', 'sm') + 'انتخاب فایل<input type="file" accept=".json,application/json,text/plain,*/*" id="restoreFile" hidden></label></div>');
      if (auto.length) {
        h += '<div class="section-title"><h2>پشتیبان‌های خودکار</h2></div><div class="small muted" style="margin:-4px 4px 10px">برنامه هر روز یک نسخه از اطلاعات را در حافظه‌ی داخلی نگه می‌دارد.</div><div class="list">' + auto.map(function (a) {
          return '<button class="item" data-act="auto" data-id="' + esc(a.name) + '"><span class="ic-soft c-muted">' + I('history', 'sm') + '</span><span class="grow"><span class="t">' + esc(a.time ? J.label(J.fromDate(new Date(a.time)), true) : a.name) + '</span><br><span class="s">' + (a.time ? U.pad(new Date(a.time).getHours()) + ':' + U.pad(new Date(a.time).getMinutes()) + '، ' : '') + Math.max(1, Math.round(a.size / 1024)) + ' کیلوبایت</span></span>' + I('chevron-left', 'sm') + '</button>';
        }).join('') + '</div>';
      }
      return h;
    },
    after: function (main) {
      var inp = main.querySelector('#restoreFile');
      if (inp) inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { App.forms.openData(String(rd.result), f.name); inp.value = ''; };
        rd.readAsText(f);
      });
    },
    handlers: function () {
      function payload() { S.data.settings.lastBackup = J.today(); S.saveNow(); return JSON.stringify(S.data); }
      function fname() { return 'sarayar-backup-' + J.today().replace(/\//g, '-') + '.json'; }
      return {
        dlnow: function () { App.autoDownloadBackup(true); setTimeout(App.refresh, 800); },
        fullsave: function () { App.fullBackup('save'); },
        fullshare: function () { App.fullBackup('share'); },
        pick: function () { App.pickRestore(); },
        save: function () { App.saveFile(fname(), 'application/json', payload()); setTimeout(App.refresh, 800); },
        share: function () { App.shareFile(fname(), 'application/json', payload()); setTimeout(App.refresh, 800); },
        auto: function (el, id) {
          var raw = ''; try { raw = S.native.readBackup(id); } catch (e) { raw = ''; }
          if (raw) App.forms.restore(raw); else App.toast('خواندن پشتیبان ناموفق بود', 'error');
        }
      };
    }
  };

  /* ================= راهنما و درباره ================= */
  V.help = {
    def: function () { return { title: 'راهنمای استفاده', noBanner: true }; },
    render: function () {
      var items = [
        ['building-2', 'تعریف واحدها', 'از «واحدها» با «ساخت گروهی» همه‌ی واحدها را یک‌جا بسازید، بعد روی هر واحد بزنید و نام، شماره‌ی تماس، متراژ و تعداد نفرات را کامل کنید. اگر واحدی از قبل بدهی یا طلب دارد، آن را در «مانده‌ی اول دوره» وارد کنید.'],
        ['calculator', 'صدور شارژ ماهانه', 'از خانه «صدور شارژ» را بزنید. روش محاسبه (مبلغ ثابت، متراژ، نفرات، فرمول ترکیبی یا تقسیم مبلغ کل) را انتخاب کنید، سهم هر واحد را ببینید و مهلت پرداخت را تعیین کنید. با روشن بودن «کد واحد در مبلغ»، سه رقم آخر مبلغ هر واحد کد همان واحد است (مثلاً ۱٬۲۵۰٬۰۰۷ برای واحد با کد ۷).'],
        ['message-square-text', 'ثبت خودکار از پیامک بانک', 'پیامک‌های واریز را کپی کنید و در «ثبت از پیامک بانک» بچسبانید، یا پیامک را از برنامه‌ی پیام‌ها «اشتراک‌گذاری» کنید و سرایار را انتخاب کنید. مبلغ، تاریخ و واحد پرداخت‌کننده تشخیص داده می‌شود و پس از تأیید شما ثبت می‌شود. پیامک تکراری دوباره ثبت نمی‌شود.'],
        ['hand-coins', 'ثبت پرداخت و رسید', 'پرداخت‌ها به قدیمی‌ترین بدهی‌ها اختصاص پیدا می‌کنند. هر پرداخت شماره‌ی رسید دارد و رسید تصویری را می‌توانید برای ساکن بفرستید. عکس رسید کارت‌به‌کارت را هم می‌شود پیوست کرد.'],
        ['receipt-text', 'هزینه‌ها و عکس فاکتور', 'هنگام ثبت هزینه، از فاکتور عکس بگیرید تا در «گزارش شفافیت» کنار هر هزینه نمایش داده شود. هزینه‌ای که باید جدا بین واحدها تقسیم شود را با «سرشکن بین واحدها» ثبت کنید.'],
        ['timer', 'جریمه‌ی دیرکرد', 'اگر مجمع ساختمان جریمه‌ی دیرکرد تصویب کرده، آن را در «جریمه‌ی دیرکرد» فعال کنید (درصدی یا مبلغ ثابت، با روزهای ارفاق). جریمه‌ها فقط پس از تأیید شما ثبت می‌شوند.'],
        ['layers', 'شارژ فوق‌العاده و اقساط', 'برای هزینه‌های بزرگ (آسانسور، نما، موتورخانه) مبلغ کل را تعیین کنید تا بین واحدها تقسیم و در چند قسط ماهانه صادر شود. موعد هر قسط در خانه یادآوری می‌شود.'],
        ['chart-pie', 'بودجه‌ی سالانه', 'هزینه‌های سال را پیش‌بینی کنید تا شارژ ماهانه‌ی منصفانه پیشنهاد شود و در طول سال ببینید هزینه‌ها از برنامه جلو افتاده یا نه. در پایان سال، مازاد را به حساب واحدها برگردانید یا کسری را سرشکن کنید.'],
        ['badge-percent', 'بستانکاری و تخفیف', 'برای تخفیف، بخشودگی جریمه یا هزینه‌ای که ساکن از جیب خودش برای ساختمان داده، «بستانکاری» ثبت کنید؛ از بدهی واحد کم می‌شود ولی پولی وارد صندوق نمی‌شود.'],
        ['mail-warning', 'اسناد و پیگیری قانونی', 'مفاصاحساب، اخطار کتبی با مهلت ۱۰ روزه، متن پیشنهادی اظهارنامه بر اساس ماده‌ی ۱۰ مکرر قانون تملک آپارتمان‌ها، اعلام قطع خدمات، صورتجلسه‌ی مجمع و مقررات داخلی در «اسناد و نامه‌ها» آماده است. متن‌ها نمونه‌اند و جایگزین مشاوره‌ی حقوقی نیستند.'],
        ['eye', 'نسخه‌ی هیئت مدیره و بازرس', 'از «بیشتر» یک فایل فقط‌خواندنی بسازید و برای اعضای هیئت مدیره یا بازرس بفرستید. آن‌ها با باز کردن فایل در سرایار، همه‌ی گزارش‌ها را می‌بینند ولی نمی‌توانند چیزی را تغییر دهند.'],
        ['bell-ring', 'یادآورها', 'با روشن کردن «یادآور اعلانی» در تنظیمات، برای سررسید کارها، قبوض، اقساط، پایان مهلت پرداخت و صدور شارژ ماه جدید اعلان می‌گیرید.'],
        ['database', 'پشتیبان', 'اطلاعات فقط روی گوشی شماست. برنامه هر روز یک نسخه در حافظه‌ی داخلی و (در صورت روشن بودن) در پوشه‌ی Download/Sarayar نگه می‌دارد. با این حال ماهی یک بار فایل پشتیبان را در جای امنی مثل تلگرام یا ایمیل خودتان هم ذخیره کنید.']
      ];
      return items.map(function (x) {
        return '<div class="card"><div class="row top"><span class="ic-soft c-primary">' + I(x[0], 'sm') + '</span><span class="grow"><b>' + x[1] + '</b><div class="small muted" style="margin-top:4px;line-height:1.9">' + x[2] + '</div></span></div></div>';
      }).join('');
    }
  };
  V.about = {
    def: function () { return { title: 'درباره‌ی سرایار', noBanner: true }; },
    render: function () {
      return '<div class="card center"><img class="about-logo" src="img/logo.svg" alt=""><b style="font-size:22px">سرایار</b><div class="muted">دستیار هوشمند مدیر ساختمان</div><div class="small faint" style="margin-top:4px">نسخه‌ی ' + App.version + '</div>' +
        '<p class="small muted" style="line-height:2;margin:16px 0 0">سرایار برای مدیران ساختمان و مجتمع‌های مسکونی ساخته شده تا محاسبه‌ی شارژ، ثبت پرداخت‌ها و هزینه‌ها، یادآوری بدهی و گزارش‌دهی شفاف به ساکنین ساده و سریع باشد. همه‌ی اطلاعات فقط روی گوشی خود شما نگهداری می‌شود.</p></div>' +
        '<div class="card small muted" style="line-height:2">قلم «وزیرمتن» اثر صابر راستی‌کردار (مجوز OFL)، آیکن‌ها از Lucide (مجوز ISC)، تولید کد QR با کتابخانه‌ی QR Code Generator اثر Kazuhiko Arase (مجوز MIT). «QR Code» نشان تجاری ثبت‌شده‌ی DENSO WAVE است.</div>';
    }
  };

  /* ================= شروع ================= */
  V.welcome = function (root) {
    root.innerHTML = '<div class="welcome"><img class="logo" src="img/logo.svg" alt=""><h1>سرایار</h1><div class="tag">دستیار هوشمند مدیر ساختمان</div>' +
      [['calculator', 'محاسبه‌ی خودکار شارژ', 'متراژ، نفرات، مبلغ ثابت، فرمول یا بودجه‌ی سالانه'],
        ['message-square-text', 'ثبت خودکار از پیامک بانک', 'واریزی‌ها و واحد پرداخت‌کننده خودکار تشخیص داده می‌شوند'],
        ['bell-ring', 'یادآوری و پیگیری', 'پیامک یادآوری، جریمه‌ی دیرکرد، اخطار و اسناد حقوقی آماده'],
        ['receipt', 'گزارش شفاف با عکس فاکتور', 'گزارش ماهانه و سالانه، PDF، اکسل و تصویر برای گروه'],
        ['shield-check', 'امن و آفلاین', 'اطلاعات فقط روی گوشی شما، با رمز و اثر انگشت']].map(function (f) {
        return '<div class="feat"><span class="ic-soft c-primary">' + I(f[0], 'sm') + '</span><span><b>' + f[1] + '</b><span>' + f[2] + '</span></span></div>';
      }).join('') +
      '<div class="spacer"></div><button class="btn block" id="w-new">' + I('plus', 'sm') + 'تعریف ساختمان</button>' +
      '<button class="btn block soft" id="w-demo" style="margin-top:10px">' + I('eye', 'sm') + 'دیدن نسخه‌ی نمایشی با داده‌ی نمونه</button>' +
      '<label class="btn block ghost" style="margin-top:6px">' + I('upload', 'sm') + 'بازیابی پشتیبان یا باز کردن نسخه‌ی هیئت مدیره<input type="file" id="w-restore" accept=".json,application/json,text/plain,*/*" hidden></label></div>';
    root.querySelector('#w-new').onclick = function () { App.forms.building(null); };
    root.querySelector('#w-demo').onclick = function () { S.demo(); S.commit(); App.tab('home'); App.toast('داده‌های نمونه ساخته شد؛ هر وقت خواستید از تنظیمات حذفش کنید'); };
    var inp = root.querySelector('#w-restore');
    if (App.pickRestoreSupported()) inp.parentNode.addEventListener('click', function (e) { e.preventDefault(); App.pickRestore(); });
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var rd = new FileReader(); rd.onload = function () { App.forms.openData(String(rd.result), f.name); inp.value = ''; }; rd.readAsText(f);
    });
  };
})();
