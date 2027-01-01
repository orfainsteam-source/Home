/* سرایار — ابزارهای مالی: ثبت از پیامک بانک، جریمه‌ی دیرکرد، شارژ فوق‌العاده‌ی قسطی، بودجه، قبوض، حساب‌ها، سن بدهی، جست‌وجو، گزارش فعالیت */
(function () {
  'use strict';
  var U = window.U, J = U.J, S = window.S, App = window.App, esc = U.esc, I = App.icon, Bk = window.Bank;
  var V = App.views, F = App.forms;
  function mt(v) { return App.moneyText(v); }
  function unitName(id) { var u = S.unit(id); return u ? S.unitTitle(u) : 'واحد حذف‌شده'; }
  function who(id) { var u = S.unit(id); if (!u) return ''; var oc = S.occupant(u); return oc.name || ''; }
  function fa(n) { return U.toFa(n); }
  function bottomBar(main, html) {
    var bar = document.createElement('div');
    bar.className = 'bottom-bar';
    bar.innerHTML = html;
    main.appendChild(bar);
    return bar;
  }

  /* =====================================================================
     ثبت پرداخت از پیامک بانک
     ===================================================================== */
  function matchCtx() {
    var b = S.b, bal = {}, charges = {}, B = S.balances();
    b.units.forEach(function (u) { bal[u.id] = B[u.id].total; charges[u.id] = []; });
    S.txSorted(function (t) { return t.type === 'charge'; }).forEach(function (t) { if (charges[t.unitId]) charges[t.unitId].push(t.amount); });
    return { units: b.units, bal: bal, charges: charges, tagged: true };
  }
  function parseInto(st) {
    var res = Bk.parseSms(st.text, { today: J.today(), unit: S.data.settings.smsUnit || 'rial' });
    var ctx = matchCtx(), seen = {};
    st.items = res.filter(function (x) { return x.kind === 'deposit'; }).map(function (x) {
      var m = Bk.matchDeposit(x, ctx), dup = S.smsUsed(x.key) || !!seen[x.key];
      seen[x.key] = true;
      return { it: x, unitId: m.unitId, why: m.unitId ? m.why : [], alts: m.alts, on: !dup && !!m.unitId, dup: dup };
    });
    st.other = res.filter(function (x) { return x.kind !== 'deposit' && x.kind !== 'balance'; });
    st.parsed = true;
  }
  V.smsmatch = {
    def: function () {
      return {
        title: 'ثبت از پیامک بانک', sub: 'تشخیص خودکار واریزی‌ها',
        actions: [{ id: 'help', icon: 'circle-help', label: 'راهنما', run: function () {
          App.alert('ثبت خودکار از پیامک', 'پیامک‌های واریز بانک را (یکی یا چند تا با هم) کپی کنید و اینجا بچسبانید؛ یا در برنامه‌ی پیامک، پیام را «اشتراک‌گذاری» کنید و سرایار را انتخاب کنید.\n\nسرایار مبلغ و تاریخ را می‌خواند و واحد پرداخت‌کننده را از روی «کد واحد در مبلغ»، برابری با بدهی یا شارژ، و نام پرداخت‌کننده حدس می‌زند. پیش از ثبت، همه‌چیز را ببینید و در صورت نیاز اصلاح کنید. پیامک‌های تکراری دوباره ثبت نمی‌شوند.');
        } }]
      };
    },
    render: function (p) {
      var st = App.state.sms;
      if (!st || (p.text && st.src !== p.text)) {
        st = App.state.sms = { text: p.text || '', src: p.text || '', items: null, parsed: false };
        if (p.text) parseInto(st);
      }
      if (!S.b.units.length) return App.emptyState('building-2', 'اول واحدها را تعریف کنید', '');
      var unitSel = App.choice('smsUnit', [['rial', 'ریال'], ['toman', 'تومان']], S.data.settings.smsUnit || 'rial', 'compact');
      if (!st.parsed) {
        return '<div class="info-box" style="margin-bottom:12px">' + I('sparkles', 'sm') + '<span>پیامک‌های واریز بانک را کپی کنید و اینجا بچسبانید؛ چند پیامک را هم می‌شود یک‌جا چسباند. سرایار مبلغ، تاریخ و واحد واریزکننده را پیدا می‌کند.</span></div>' +
          '<label class="field"><span class="l">متن پیامک‌ها</span><textarea name="smstext" rows="9" dir="auto" placeholder="مثلاً:\nبانک ملت\nواریز: ۱,۲۵۰,۰۰۷ ریال\n۱۴۰۵/۱۰/۰۳ ۱۲:۴۵">' + esc(st.text) + '</textarea></label>' +
          '<div class="row" style="gap:8px;margin:-4px 0 14px"><button class="btn sm soft" data-act="paste">' + I('clipboard-paste', 'xs') + 'چسباندن</button><button class="btn sm line" data-act="clear">' + I('x', 'xs') + 'پاک کردن</button></div>' +
          '<div class="row" style="gap:10px;margin:0 0 12px"><span class="small muted grow">مبالغ پیامک‌های بانک به:</span>' + unitSel + '</div>' +
          (S.b.charge.tag === false ? '<div class="note-box">' + I('lightbulb', 'sm') + '<span>برای تشخیص دقیق‌تر، در «تنظیمات شارژ» گزینه‌ی «کد واحد در سه رقم آخر مبلغ» را روشن کنید.</span></div>' : '');
      }
      var sel = st.items.filter(function (x) { return x.on && x.unitId; });
      var h = '<div class="total-bar"><span>' + fa(st.items.length) + ' واریزی پیدا شد</span><span>انتخاب‌شده: ' + fa(sel.length) + ' — ' + App.money(U.sum(sel, function (x) { return x.it.amount; })) + '</span></div>';
      if (!st.items.length) h += App.emptyState('search-x', 'واریزی پیدا نشد', 'در متن، پیامکی با عنوان واریز یا افزایش موجودی پیدا نشد. اگر واحد مبالغ درست نیست، آن را تغییر دهید.');
      h += st.items.map(function (x, i) {
        var u = x.unitId ? S.unit(x.unitId) : null, oc = u ? S.occupant(u) : null;
        return '<div class="card sms-item' + (x.on ? ' on' : '') + (x.dup ? ' dup' : '') + '"><div class="row"><button class="check ' + (x.on ? 'on' : '') + '" data-act="tog" data-id="' + i + '">' + (x.on ? I('check', 'xs') : '') + '</button>' +
          '<span class="grow"><b style="font-size:17px">' + App.money(x.it.amount) + '</b><br><span class="small muted">' + (x.it.date ? esc(J.label(x.it.date)) : 'تاریخ نامشخص (امروز ثبت می‌شود)') + (x.it.time ? '، ساعت ' + fa(x.it.time) : '') + '</span></span>' +
          (x.dup ? '<span class="chip">قبلاً ثبت شده</span>' : x.it.odd ? '<span class="chip accent">ریال فرد</span>' : '') + '</div>' +
          '<button class="picker-btn" style="margin-top:10px" data-act="pick" data-id="' + i + '">' + I('door-open', 'sm') + '<span class="grow">' +
          (u ? esc(S.unitTitle(u)) + (oc.name ? ' <span class="muted small">— ' + esc(oc.name) + '</span>' : '') : '<span class="neg">واحد را انتخاب کنید</span>') + '</span>' + I('chevron-down', 'sm') + '</button>' +
          (x.why.length ? '<div class="why">' + x.why.map(function (w) { return '<span class="chip success">' + I('check', 'xs') + esc(w) + '</span>'; }).join('') + '</div>' :
            (!u && x.alts.length ? '<div class="why"><span class="tiny muted">پیشنهاد:</span>' + x.alts.slice(0, 3).map(function (a) { return '<button class="chip" data-act="alt" data-id="' + i + '" data-u="' + a.unitId + '">' + esc(unitName(a.unitId)) + '</button>'; }).join('') + '</div>' : '')) +
          '<div class="raw">' + esc(String(x.it.text || '').trim()) + '</div></div>';
      }).join('');
      if (st.other.length) {
        h += '<details class="card flat" style="margin-top:6px"><summary class="small muted">' + fa(st.other.length) + ' مورد برداشت یا نامشخص نادیده گرفته شد</summary><div style="margin-top:8px">' + st.other.map(function (x, i) {
          return '<div class="row small" style="padding:6px 0;border-top:1px solid var(--line)"><span class="grow">' + (x.kind === 'withdraw' ? 'برداشت' : 'نامشخص') + ' ' + App.money(x.amount) + '<br><span class="tiny muted">' + esc(x.line) + '</span></span>' +
            (x.kind === 'unknown' ? '<button class="btn sm soft" data-act="asdep" data-id="' + i + '">واریز است</button>' : '') + '</div>';
        }).join('') + '</div></details>';
      }
      return h;
    },
    after: function (main) {
      var st = App.state.sms; if (!st) return;
      var fab = document.getElementById('fab'); if (fab) fab.remove();
      if (!S.b.units.length) return;
      App.wireChoices(main, function (n, v) { if (n === 'smsUnit') { S.data.settings.smsUnit = v; S.save(); } });
      var ta = main.querySelector('[name=smstext]');
      if (ta) ta.addEventListener('input', function () { st.text = ta.value; });
      var sel = st.parsed ? st.items.filter(function (x) { return x.on && x.unitId; }).length : 0;
      bottomBar(main, st.parsed ? '<button class="btn line" data-b="edit" style="flex:none">' + I('pencil', 'sm') + 'ویرایش متن</button><button class="btn block" data-b="save"' + (sel ? '' : ' disabled') + '>' + I('check', 'sm') + 'ثبت ' + fa(sel) + ' پرداخت</button>' :
        '<button class="btn block" data-b="parse">' + I('scan-search', 'sm') + 'بررسی پیامک‌ها</button>').addEventListener('click', function (e) {
        var b = e.target.closest('[data-b]'); if (!b) return;
        if (b.dataset.b === 'parse') {
          if (!st.text.trim()) { App.toast('متن پیامک را بچسبانید', 'error'); return; }
          parseInto(st); App.refresh(); window.scrollTo(0, 0);
        } else if (b.dataset.b === 'edit') { st.parsed = false; App.refresh(); }
        else if (b.dataset.b === 'save') V.smsmatch.save();
      });
    },
    save: function () {
      if (!App.guard()) return;
      var st = App.state.sms, list = st.items.filter(function (x) { return x.on && x.unitId; });
      if (!list.length) return;
      var made = list.map(function (x) {
        return S.addTx({ type: 'payment', unitId: x.unitId, amount: x.it.amount, date: x.it.date || J.today(), method: 'card', sms: x.it.key, title: 'پرداخت',
          note: 'ثبت از پیامک بانک' + (x.it.time ? '، ساعت ' + x.it.time : '') });
      });
      S.log('ثبت ' + made.length + ' پرداخت از پیامک بانک، جمع ' + mt(U.sum(made, function (t) { return t.amount; })));
      S.commit();
      App.state.sms = null;
      App.back();
      V.smsmatch.receipts(made);
    },
    receipts: function (txs) {
      var ctl = App.sheet({
        title: fa(txs.length) + ' پرداخت ثبت شد',
        body: '<div class="small muted" style="margin:0 4px 10px">می‌توانید رسید هر پرداخت را برای ساکن بفرستید:</div><div class="list">' + txs.map(function (t) {
          var u = S.unit(t.unitId);
          return '<div class="item"><span class="unit-badge">' + esc(u ? u.no : '?') + '</span><span class="grow"><span class="t">' + esc(who(t.unitId) || unitName(t.unitId)) + '</span><br><span class="s pos">' + App.money(t.amount) + '</span></span>' +
            '<button class="btn sm soft" data-act="r" data-id="' + t.id + '">' + I('receipt-text', 'xs') + 'رسید</button></div>';
        }).join('') + '</div>',
        footer: '<div class="btn-row"><button class="btn" data-act="ok">' + I('check', 'sm') + 'تمام</button></div>',
        handlers: { r: function (el, id) { F.receipt(id); }, ok: function (el, i, e, c) { c.close(); } }
      });
      App.refresh();
      return ctl;
    },
    handlers: function () {
      var st = function () { return App.state.sms; };
      return {
        paste: function () {
          App.readClipboard().then(function (t) {
            if (!t) { App.toast('کلیپ‌بورد خالی است؛ متن را دستی بچسبانید'); return; }
            var s = st(); s.text = (s.text ? s.text.trim() + '\n\n' : '') + t; App.refresh();
          });
        },
        clear: function () { st().text = ''; App.refresh(); },
        tog: function (el, i) {
          var x = st().items[+i];
          if (!x.unitId && !x.on) { V.smsmatch.handlers().pick(el, i); return; }
          x.on = !x.on; App.refresh();
        },
        pick: function (el, i) {
          var x = st().items[+i];
          App.pickUnit(x.unitId).then(function (id) { if (!id) return; x.unitId = id; x.why = []; x.on = true; App.refresh(); });
        },
        alt: function (el, i) { var x = st().items[+i]; x.unitId = el.dataset.u; x.why = []; x.on = true; App.refresh(); },
        asdep: function (el, i) {
          var s = st(), it = s.other.splice(+i, 1)[0], m = Bk.matchDeposit(it, matchCtx());
          it.kind = 'deposit';
          s.items.push({ it: it, unitId: m.unitId, why: m.unitId ? m.why : [], alts: m.alts, on: !!m.unitId && !S.smsUsed(it.key), dup: S.smsUsed(it.key) });
          App.refresh();
        }
      };
    }
  };

  /* =====================================================================
     جریمه‌ی دیرکرد
     ===================================================================== */
  V.late = {
    def: function () { return { title: 'جریمه‌ی دیرکرد', actions: [{ id: 'set', icon: 'settings-2', label: 'تنظیمات', run: function () { F.lateSettings(); } }] }; },
    render: function () {
      var b = S.b, cfg = b.late;
      var h = '<div class="card"><div class="row"><span class="ic-soft ' + (cfg.on ? 'c-primary' : 'c-muted') + '">' + I('timer', 'sm') + '</span><span class="grow"><b>' + (cfg.on ? 'فعال' : 'غیرفعال') + '</b><br><span class="small muted">' +
        (cfg.on ? (cfg.mode === 'fixed' ? mt(cfg.value) + ' برای هر شارژ معوق' : fa(cfg.value) + '٪ مبلغ پرداخت‌نشده') + '، ' + fa(cfg.grace) + ' روز پس از مهلت' + (cfg.repeat ? '، تکرار ماهانه' : '') : 'برای محاسبه‌ی خودکار جریمه، آن را فعال کنید') +
        '</span></span><button class="btn sm soft" data-act="set">' + (cfg.on ? 'تغییر' : 'فعال‌سازی') + '</button></div></div>';
      h += '<div class="note-box" style="margin-top:12px">' + I('scale', 'sm') + '<span>دریافت جریمه‌ی دیرکرد باید در مجمع عمومی یا آیین‌نامه‌ی داخلی ساختمان تصویب شده باشد. جریمه فقط پس از تأیید شما ثبت می‌شود.</span></div>';
      if (cfg.on) {
        var cands = S.lateCandidates(b), sel = App.state.lateSel || (App.state.lateSel = {});
        h += '<div class="section-title"><h2>آماده‌ی ثبت</h2><span class="small muted">' + fa(cands.length) + ' مورد</span></div>';
        if (!cands.length) h += '<div class="card center muted small" style="padding:18px">' + I('circle-check', 'sm') + ' موردی برای جریمه نیست</div>';
        else h += '<div class="list">' + cands.map(function (c, i) {
          var k = c.unitId + c.batchId + c.n, off = sel[k] === false;
          var u = S.unit(c.unitId);
          return '<div class="item"><button class="check ' + (off ? '' : 'on') + '" data-act="tog" data-id="' + esc(k) + '">' + (off ? '' : I('check', 'xs')) + '</button><span class="unit-badge debt">' + esc(u ? u.no : '?') + '</span>' +
            '<span class="grow"><span class="t ellipsis" style="display:block">' + esc(c.title) + '</span><span class="s">معوق: ' + App.money(c.unpaid, true) + '، مهلت ' + esc(J.short(c.due)) + '</span></span><span class="amt neg">' + App.money(c.fee) + '</span></div>';
        }).join('') + '</div>';
      }
      var issued = S.txSorted(function (t) { return t.kind === 'late'; }).slice(0, 30);
      if (issued.length) h += '<div class="section-title"><h2>جریمه‌های ثبت‌شده</h2></div><div class="list">' + issued.map(App.txRow).join('') + '</div>';
      return h;
    },
    after: function (main) {
      var b = S.b; if (!b.late.on || App.ro()) return;
      var cands = S.lateCandidates(b), sel = App.state.lateSel || {};
      var pick = cands.filter(function (c) { return sel[c.unitId + c.batchId + c.n] !== false; });
      if (!cands.length) return;
      bottomBar(main, '<button class="btn block" data-b="go"' + (pick.length ? '' : ' disabled') + '>' + I('check', 'sm') + 'ثبت ' + fa(pick.length) + ' جریمه — ' + App.money(U.sum(pick, function (c) { return c.fee; })) + '</button>').addEventListener('click', function (e) {
        if (!e.target.closest('[data-b]') || !pick.length) return;
        App.confirm('ثبت جریمه‌ی دیرکرد', fa(pick.length) + ' جریمه به حساب واحدها اضافه می‌شود. ادامه می‌دهید؟', 'ثبت جریمه').then(function (ok) {
          if (!ok) return;
          S.issueLate(pick, J.today());
          S.log('ثبت ' + pick.length + ' جریمه‌ی دیرکرد، جمع ' + mt(U.sum(pick, function (c) { return c.fee; })));
          App.state.lateSel = {};
          F.done(fa(pick.length) + ' جریمه ثبت شد');
        });
      });
    },
    handlers: function () {
      return {
        set: function () { F.lateSettings(); },
        tog: function (el, k) { var s = App.state.lateSel || (App.state.lateSel = {}); s[k] = s[k] === false; App.refresh(); },
        tx: function (el, id) { F.txDetail(id); }
      };
    }
  };
  F.lateSettings = F.guarded(function () {
    var cfg = S.b.late;
    var ctl = App.sheet({
      title: 'تنظیمات جریمه‌ی دیرکرد',
      body: App.switchRow('on', 'محاسبه‌ی جریمه‌ی دیرکرد', cfg.on, 'برای شارژهایی که پس از مهلت پرداخت نشده‌اند') +
        '<div id="lateBox" class="' + (cfg.on ? '' : 'hidden') + '"><div class="field"><span class="l">نوع جریمه</span>' + App.choice('mode', [['percent', 'درصدی از بدهی'], ['fixed', 'مبلغ ثابت']], cfg.mode) + '</div>' +
        '<div id="valBox"></div>' +
        App.numField('grace', 'روزهای ارفاق پس از مهلت', cfg.grace, { hint: 'مثلاً ۵ یعنی تا ۵ روز بعد از مهلت، جریمه‌ای نیست' }) +
        App.switchRow('repeat', 'تکرار ماهانه', cfg.repeat, 'اگر تا یک ماه بعد هم پرداخت نشد، جریمه‌ی ماه بعد هم محاسبه شود') + '</div>',
      footer: F.saveFooter(),
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el, mode = App.val(r, 'mode');
          var v = mode === 'fixed' ? App.val(r, 'value') : Math.min(50, Math.max(0, App.num(r, 'value')));
          if (App.val(r, 'on') && !(v > 0)) return App.invalid(r, 'value', 'مقدار جریمه را وارد کنید');
          S.b.late = { on: App.val(r, 'on'), mode: mode, value: v || cfg.value, grace: Math.max(0, Math.min(60, Math.round(App.num(r, 'grace')))), repeat: App.val(r, 'repeat') };
          S.log('تنظیم جریمه‌ی دیرکرد: ' + (S.b.late.on ? 'فعال' : 'غیرفعال'));
          c.close(true); F.done('ذخیره شد');
        }
      }
    });
    function drawVal(mode) {
      var box = ctl.el.querySelector('#valBox');
      box.innerHTML = mode === 'fixed' ? App.moneyField('value', 'مبلغ جریمه برای هر شارژ معوق', cfg.mode === 'fixed' ? cfg.value : '') :
        App.numField('value', 'درصد جریمه از مبلغ پرداخت‌نشده', cfg.mode === 'percent' ? cfg.value : 2, { decimal: true, hint: 'مثلاً ۲ یعنی ۲ درصد بدهی معوق' });
      App.wire(box);
    }
    drawVal(cfg.mode);
    App.wireChoices(ctl.el, function (n, v) { if (n === 'mode') drawVal(v); });
    ctl.el.querySelector('[name=on]').addEventListener('change', function (e) { ctl.el.querySelector('#lateBox').classList.toggle('hidden', !e.target.checked); });
  });

  /* =====================================================================
     شارژ فوق‌العاده و اقساط
     ===================================================================== */
  var BASIS = [['equal', 'مساوی'], ['area', 'متراژ'], ['persons', 'نفرات'], ['mix', 'متراژ + نفرات']];
  function basisName(k) { for (var i = 0; i < BASIS.length; i++) if (BASIS[i][0] === k) return BASIS[i][1]; return k; }
  V.plans = {
    def: function () { return { title: 'شارژ فوق‌العاده و اقساط', fab: { icon: 'plus', label: 'طرح جدید', run: function () { F.plan(null); } } }; },
    render: function () {
      var list = S.b.plans.slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      if (!list.length) return App.emptyState('layers', 'طرح فوق‌العاده‌ای ندارید', 'برای هزینه‌های بزرگ (نوسازی آسانسور، نما، موتورخانه…) مبلغ کل را بین واحدها تقسیم و در چند قسط ماهانه دریافت کنید. سرایار موعد هر قسط را یادآوری می‌کند.');
      return '<div class="list">' + list.map(function (pl) {
        var st = S.planStats(pl), next = S.planNext(pl), np = S.planNextPeriod(pl), due = np && np <= J.currentPeriod();
        return '<button class="item" data-act="open" data-id="' + pl.id + '"><span class="ic-soft c-accent">' + I('layers', 'sm') + '</span><span class="grow"><span class="t">' + esc(pl.title) + '</span><br><span class="s">' +
          fa(st.issued) + ' از ' + fa(pl.count) + ' قسط صادر شده' + (due ? '، <b class="neg">قسط ' + fa(next) + ' آماده‌ی صدور</b>' : next ? '، قسط بعد: ' + esc(J.periodLabel(np)) : '، کامل') + '</span>' +
          '<div class="progress" style="margin-top:6px;height:6px"><i style="width:' + Math.round(st.issued * 100 / pl.count) + '%"></i></div></span><span class="amt">' + App.money(pl.total) + '<br><span class="s">' + fa(st.percent) + '٪ وصول</span></span></button>';
      }).join('') + '</div>';
    },
    handlers: function () { return { open: function (el, id) { App.go('plan', { id: id }); } }; }
  };
  V.plan = {
    def: function (p) {
      var pl = S.byId(S.b.plans, p.id);
      return {
        title: pl ? pl.title : 'طرح', sub: pl ? 'مصوب ' + mt(pl.total) : '',
        actions: pl ? [{ id: 'print', icon: 'printer', label: 'چاپ', ro: true, run: function () { App.print.plan(pl.id); } }, { id: 'more', icon: 'ellipsis-vertical', run: function () {
          App.menu(pl.title, [
            { icon: 'share-2', label: 'اشتراک متنی برای ساکنین', run: function () { App.shareText(App.print.planText(pl.id)); } },
            { icon: 'trash-2', label: 'حذف طرح', sub: 'قسط‌های صادرشده هم حذف می‌شوند', danger: true, run: function () { V.plan.remove(pl); } }
          ]);
        } }] : []
      };
    },
    remove: function (pl) {
      App.confirm('حذف «' + pl.title + '»', pl.issued.length ? fa(pl.issued.length) + ' قسط صادرشده هم از حساب واحدها حذف می‌شود. پرداخت‌های ثبت‌شده باقی می‌مانند.' : 'این طرح حذف می‌شود.', 'حذف', true).then(function (ok) {
        if (!ok) return;
        App.back();
        App.undoable('طرح حذف شد', function () {
          (pl.issued || []).slice().forEach(function (i) { S.removeBatch(i.batchId); });
          S.b.plans = S.b.plans.filter(function (x) { return x.id !== pl.id; });
          S.log('حذف طرح «' + pl.title + '»');
        });
      });
    },
    render: function (p) {
      var pl = S.byId(S.b.plans, p.id);
      if (!pl) return App.emptyState('layers', 'پیدا نشد', '');
      var st = S.planStats(pl), next = S.planNext(pl), np = S.planNextPeriod(pl), alloc = S.allocation();
      var h = '<div class="card"><div class="row between"><span class="muted small">مبلغ کل طرح</span><span class="chip accent">' + fa(pl.count) + ' قسط</span></div><div class="bold" style="font-size:24px">' + App.money(pl.total) + '</div>' +
        '<div class="small muted">تقسیم بر اساس ' + esc(basisName(pl.basis)) + '، بر عهده‌ی ' + (pl.payer === 'owner' ? 'مالکین' : 'ساکنین') + '، شروع ' + esc(J.periodLabel(pl.start)) + '</div>' +
        '<div class="progress" style="margin:12px 0 8px"><i style="width:' + st.percent + '%"></i></div><div class="row between small"><span class="muted">صادرشده: <b>' + App.money(st.total) + '</b></span><span class="muted">وصول: <b class="pos">' + App.money(st.paid) + '</b></span></div>' +
        (next && !App.ro() ? '<button class="btn block" style="margin-top:14px" data-act="issue">' + I('calculator', 'sm') + 'صدور قسط ' + fa(next) + ' از ' + fa(pl.count) + (np > J.currentPeriod() ? ' (زودتر از موعد ' + esc(J.periodLabel(np)) + ')' : '') + '</button>' : '') +
        (pl.note ? '<div class="small muted" style="margin-top:10px;white-space:pre-wrap">' + esc(pl.note) + '</div>' : '') + '</div>';
      h += '<div class="section-title"><h2>قسط‌ها</h2></div><div class="list">';
      for (var n = 1; n <= pl.count; n++) {
        var iss = (pl.issued || []).filter(function (i) { return i.n === n; })[0], bt = iss ? S.batch(iss.batchId) : null;
        if (bt) {
          var bs = S.batchStats(bt, null, alloc);
          h += '<button class="item" data-act="batch" data-id="' + bt.id + '"><span class="ic-soft c-primary">' + fa(n) + '</span><span class="grow"><span class="t">قسط ' + fa(n) + '</span><br><span class="s">' + esc(J.label(bt.date)) + '، ' + fa(bs.fullyPaid) + ' از ' + fa(bs.units) + ' واحد تسویه</span></span><span class="amt">' + App.money(bs.total) + '<br><span class="s">' + fa(bs.percent) + '٪</span></span></button>';
        } else {
          h += '<div class="item"><span class="ic-soft c-muted">' + fa(n) + '</span><span class="grow"><span class="t muted">قسط ' + fa(n) + '</span><br><span class="s">' + esc(J.periodLabel(J.periodShift(pl.start, n - 1))) + '</span></span><span class="s faint">صادر نشده</span></div>';
        }
      }
      h += '</div><div class="section-title"><h2>سهم واحدها</h2></div><div class="list">' + S.unitsSorted().filter(function (u) { return pl.shares[u.id]; }).map(function (u) {
        return '<div class="share-row"><span class="unit-badge" style="width:34px;height:34px;font-size:13px">' + esc(u.no) + '</span><span class="grow small">' + esc(S.occupant(u).name || S.unitTitle(u)) + '<br><span class="tiny muted">هر قسط حدود ' + App.money(S.planPart(pl, u.id, 1), true) + '</span></span><b class="small">' + App.money(pl.shares[u.id]) + '</b></div>';
      }).join('') + '</div>';
      return h;
    },
    handlers: function (p) {
      return {
        issue: function () {
          if (!App.guard()) return;
          var pl = S.byId(S.b.plans, p.id), n = S.planNext(pl);
          App.confirm('صدور قسط ' + fa(n), 'قسط ' + fa(n) + ' «' + pl.title + '» برای ' + fa(Object.keys(pl.shares).length) + ' واحد صادر می‌شود.', 'صدور').then(function (ok) {
            if (!ok) return;
            var bt = S.issuePlanPart(pl, J.today());
            S.log('صدور قسط ' + n + ' «' + pl.title + '»');
            F.done('قسط ' + fa(n) + ' صادر شد');
            if (bt) App.toast('قسط ' + fa(n) + ' صادر شد', '', { label: 'یادآوری', run: function () { F.remindMany(Object.keys(pl.shares)); } });
          });
        },
        batch: function (el, id) { App.go('batch', { id: id }); }
      };
    }
  };
  F.plan = F.guarded(function () {
    if (!S.b.units.length) { App.toast('اول واحدها را تعریف کنید'); return; }
    var ctl = App.sheet({
      title: 'شارژ فوق‌العاده‌ی جدید',
      body: App.field('title', 'عنوان', '', { placeholder: 'مثلاً نوسازی آسانسور' }) + App.moneyField('total', 'مبلغ کل', '') +
        '<div class="field"><span class="l">مبنای تقسیم</span>' + App.choice('basis', BASIS, 'area') + '</div>' +
        '<div class="grid2">' + App.numField('count', 'تعداد قسط', 1, { hint: '۱ یعنی یک‌جا' }) + '<div class="field"><span class="l">ماه اولین قسط</span><button type="button" class="picker-btn" data-act="month">' + I('calendar', 'sm') + '<span class="grow" id="startL">' + esc(J.periodLabel(J.currentPeriod())) + '</span></button></div></div>' +
        '<div class="field"><span class="l">بر عهده‌ی</span>' + App.choice('payer', [['owner', 'مالکین'], ['resident', 'ساکنین']], 'owner') + '</div>' +
        App.switchRow('empties', 'واحدهای خالی هم سهم کامل بپردازند', true) +
        App.textArea('note', 'توضیحات (مثلاً مصوبه‌ی مجمع)', '', { rows: 2 }) + '<div id="planPrev"></div>',
      footer: F.saveFooter('ساخت طرح'),
      handlers: {
        month: function () { App.monthPicker(ctl.start).then(function (p) { if (p) { ctl.start = p; ctl.el.querySelector('#startL').textContent = J.periodLabel(p); } }); },
        save: function (el, i, e, c) {
          var r = c.el, title = App.val(r, 'title'), total = App.val(r, 'total'), count = Math.round(App.num(r, 'count')) || 1;
          if (!title) return App.invalid(r, 'title', 'عنوان را وارد کنید');
          if (!(total > 0)) return App.invalid(r, 'total', 'مبلغ کل را وارد کنید');
          if (count < 1 || count > 36) return App.invalid(r, 'count', 'تعداد قسط بین ۱ تا ۳۶ باشد');
          var pl = S.createPlan({ title: title, total: total, basis: App.val(r, 'basis'), count: count, start: ctl.start, payer: App.val(r, 'payer'), note: App.val(r, 'note'), emptyPercent: App.val(r, 'empties') ? 100 : S.b.charge.emptyPercent });
          S.log('ساخت طرح «' + title + '» ' + mt(total) + ' در ' + count + ' قسط');
          c.close(true); S.commit();
          App.go('plan', { id: pl.id });
          if (ctl.start <= J.currentPeriod()) setTimeout(function () { App.toast('طرح ساخته شد؛ قسط اول را صادر کنید'); }, 300);
        }
      }
    });
    ctl.start = J.currentPeriod();
    function prev() {
      var r = ctl.el, total = App.val(r, 'total'), count = Math.max(1, Math.round(App.num(r, 'count')) || 1), box = r.querySelector('#planPrev');
      if (!(total > 0)) { box.innerHTML = ''; return; }
      var rows = S.computeShares({ mode: 'split', total: total, basis: App.val(r, 'basis'), emptyPercent: App.val(r, 'empties') ? 100 : S.b.charge.emptyPercent, round: 1000 });
      box.innerHTML = '<div class="small muted" style="margin:0 4px 6px">سهم هر واحد' + (count > 1 ? ' (و هر قسط)' : '') + ':</div><div class="list">' + rows.map(function (x) {
        return '<div class="share-row"><span class="unit-badge" style="width:34px;height:34px;font-size:13px">' + esc(x.unit.no) + '</span><span class="grow small">' + esc(S.occupant(x.unit).name || S.unitTitle(x.unit)) + '</span><b class="small">' + App.money(x.amount) +
          (count > 1 ? '<br><span class="tiny muted">' + App.money(Math.floor(x.amount / count / 1000) * 1000 || Math.floor(x.amount / count), true) + ' × ' + fa(count) + '</span>' : '') + '</b></div>';
      }).join('') + '</div>';
    }
    App.wireChoices(ctl.el, prev);
    ['total', 'count'].forEach(function (n) { ctl.el.querySelector('[name=' + n + ']').addEventListener('input', U.debounce(prev, 200)); });
    ctl.el.querySelector('[name=empties]').addEventListener('change', prev);
  });

  /* =====================================================================
     بودجه‌ی سالانه و تسویه‌ی پایان سال
     ===================================================================== */
  V.budget = {
    def: function () {
      var y = App.state.budYear || J.parse(J.today()).jy;
      return { title: 'بودجه‌ی سالانه', sub: 'سال ' + fa(y), actions: S.hasBudget(y) ? [{ id: 'print', icon: 'printer', label: 'چاپ', ro: true, run: function () { App.print.budget(y); } }] : [] };
    },
    render: function () {
      var b = S.b, y = App.state.budYear || J.parse(J.today()).jy;
      var h = '<div class="month-nav"><button class="icon-btn" data-act="y" data-id="-1">' + I('chevron-right') + '</button><span class="m">سال ' + fa(y) + '</span><button class="icon-btn" data-act="y" data-id="1">' + I('chevron-left') + '</button></div>';
      if (!S.hasBudget(y)) {
        var last = S.summary(S.yearRange(y - 1).from, S.yearRange(y - 1).to).expense;
        return h + App.emptyState('chart-pie', 'بودجه‌ی سال ' + fa(y) + ' تعریف نشده', 'با بودجه، هزینه‌های سال پیش‌بینی می‌شود، شارژ ماهانه‌ی منصفانه پیشنهاد می‌شود و در طول سال می‌بینید کدام هزینه از برنامه جلو افتاده است.' +
          (last ? ' هزینه‌های سال ' + fa(y - 1) + ': ' + mt(last) + '.' : ''), App.ro() ? '' : '<div class="stack"><button class="btn block" data-act="edit">' + I('pencil', 'sm') + 'تعریف بودجه</button>' +
          (last ? '<button class="btn block soft" data-act="suggest">' + I('sparkles', 'sm') + 'پیشنهاد از روی هزینه‌های سال قبل</button>' : '') + '</div>');
      }
      var T = S.budgetTotals(y), bg = S.budget(y);
      var over = T.actual > T.pace * 1.1 && T.elapsed > 0.5;
      h += '<div class="card"><div class="row between"><span class="muted small">بودجه‌ی کل (با ' + fa(bg.reserve || 0) + '٪ ذخیره)</span>' + (App.ro() ? '' : '<button class="link" data-act="edit">ویرایش</button>') + '</div>' +
        '<div class="bold" style="font-size:24px">' + App.money(T.total) + '</div><div class="small muted">ماهانه ' + App.money(T.monthly) + '</div>' +
        '<div class="progress" style="margin:12px 0 8px"><i style="width:' + Math.min(100, T.base ? Math.round(T.actual * 100 / T.base) : 0) + '%;' + (over ? 'background:var(--danger)' : '') + '"></i></div>' +
        '<div class="row between small"><span class="muted">هزینه‌ی واقعی تا امروز: <b class="' + (over ? 'neg' : '') + '">' + App.money(T.actual) + '</b></span><span class="muted">مطابق برنامه: <b>' + App.money(T.pace) + '</b></span></div>' +
        (over ? '<div class="small neg" style="margin-top:8px">' + I('triangle-alert', 'xs') + ' هزینه‌ها از برنامه جلوتر است.</div>' : '') + '</div>';
      // سطرها
      var cats = b.categories.filter(function (c) { return (bg.lines[c.id] || 0) > 0 || (T.byCat[c.id] || 0) > 0; });
      h += '<div class="section-title"><h2>بودجه و عملکرد هر دسته</h2></div><div class="card">' + (cats.length ? cats.map(function (c, i) {
        var plan = bg.lines[c.id] || 0, act = T.byCat[c.id] || 0, pct = plan ? Math.round(act * 100 / plan) : (act ? 100 : 0);
        return '<div class="hbar" style="' + (i ? '' : 'margin-top:0') + '"><div class="row between"><span class="row" style="gap:8px"><span style="color:' + c.color + '">' + I(c.icon || 'tag', 'sm') + '</span><b>' + esc(c.name) + '</b></span>' +
          '<span class="small"><b class="' + (act > plan ? 'neg' : '') + '">' + App.money(act, true) + '</b> <span class="muted">از ' + App.money(plan, true) + '</span></span></div>' +
          '<div class="progress"><i style="width:' + Math.min(100, pct) + '%;background:' + (act > plan ? 'var(--danger)' : c.color) + '"></i></div></div>';
      }).join('') : '<div class="center muted small">سطری تعریف نشده</div>') + '</div>';
      // شارژ پیشنهادی
      var rows = S.computeShares({ mode: 'split', total: T.monthly, basis: bg.basis || 'area', emptyPercent: b.charge.emptyPercent, round: 1000 });
      h += '<div class="section-title"><h2>شارژ ماهانه‌ی پیشنهادی</h2><span class="small muted">بر اساس ' + esc(basisName(bg.basis || 'area')) + '</span></div><div class="card">' +
        '<div class="list flat">' + rows.slice(0, 50).map(function (x) {
          return '<div class="share-row"><span class="unit-badge" style="width:32px;height:32px;font-size:12.5px">' + esc(x.unit.no) + '</span><span class="grow small">' + esc(S.occupant(x.unit).name || S.unitTitle(x.unit)) + '</span><b class="small">' + App.money(x.amount) + '</b></div>';
        }).join('') + '</div>' + (App.ro() ? '' : '<button class="btn block soft" style="margin-top:12px" data-act="use">' + I('calculator', 'sm') + 'صدور شارژ با همین مبلغ</button>') + '</div>';
      // پایان سال
      var cur = J.parse(J.today()).jy, R = S.yearResult(y);
      if (y <= cur) {
        h += '<div class="section-title"><h2>نتیجه‌ی سال و تسویه</h2></div><div class="card"><dl class="kv"><dt>شارژ دریافتنی سال</dt><dd>' + App.money(R.charged) + '</dd><dt>درآمد متفرقه</dt><dd>' + App.money(R.income) + '</dd>' +
          '<dt>هزینه‌های جاری</dt><dd>' + App.money(R.expense) + '</dd>' + (R.credits ? '<dt>تخفیف‌ها و بستانکاری‌ها</dt><dd>' + App.money(R.credits) + '</dd>' : '') +
          '<dt>' + (R.result >= 0 ? 'مازاد' : 'کسری') + '</dt><dd class="' + (R.result >= 0 ? 'pos' : 'neg') + '">' + App.money(Math.abs(R.result)) + '</dd></dl>' +
          (R.settled ? '<div class="chip success" style="margin-top:10px">' + I('check', 'xs') + 'تسویه‌ی این سال انجام شده</div>' :
            (y < cur || J.parse(J.today()).jm === 12) && R.result && !App.ro() ? '<button class="btn block line" style="margin-top:12px" data-act="settle">' + I('scale', 'sm') + (R.result > 0 ? 'برگشت مازاد به واحدها (بستانکاری)' : 'سرشکن کسری بین واحدها') + '</button>' :
              '<div class="small muted" style="margin-top:8px">تسویه‌ی پایان سال از اسفند فعال می‌شود.</div>') + '</div>';
      }
      return h;
    },
    handlers: function () {
      function y() { return App.state.budYear || J.parse(J.today()).jy; }
      return {
        y: function (el, d) { App.state.budYear = y() + (+d); App.refresh(); },
        edit: function () { F.budget(y()); },
        suggest: function () {
          App.dialog({ title: 'پیشنهاد بودجه', message: 'هزینه‌های هر دسته در سال ' + fa(y() - 1) + ' با چند درصد افزایش (تورم) پیشنهاد شود؟', html: '<input class="input" inputmode="numeric" value="30" style="margin-bottom:16px;text-align:center">', ok: 'پیشنهاد', read: function (el) { return U.parseNum(el.querySelector('input').value); } })
            .then(function (inf) { if (inf === false) return; F.budget(y(), S.budgetSuggest(y(), inf)); });
        },
        use: function () {
          var T = S.budgetTotals(y()), bg = S.budget(y());
          App.state.wizPreset = { method: 'split', total: T.monthly, basis: bg.basis || 'area' };
          App.go('charge'); App.state.wiz = null;
        },
        settle: function () {
          var R = S.yearResult(y());
          var ctl = App.sheet({
            title: R.result > 0 ? 'برگشت مازاد سال ' + fa(y()) : 'سرشکن کسری سال ' + fa(y()),
            body: '<div class="info-box" style="margin-bottom:14px">' + I('info', 'sm') + '<span>' + (R.result > 0 ? 'مازاد ' + esc(mt(R.result)) + ' به‌صورت بستانکاری به حساب واحدها برمی‌گردد و از شارژهای بعدی کم می‌شود. پولی از صندوق خارج نمی‌شود.' :
              'کسری ' + esc(mt(-R.result)) + ' به‌صورت شارژ تسویه بین واحدها سرشکن می‌شود.') + '</span></div>' +
              '<div class="field"><span class="l">مبنای تقسیم</span>' + App.choice('basis', BASIS, S.budget(y()).basis || 'area') + '</div>',
            footer: F.saveFooter('انجام تسویه'),
            handlers: {
              save: function (el, i, e, c) {
                var out = S.settleYear(y(), App.val(c.el, 'basis'));
                S.log('تسویه‌ی پایان سال ' + y() + ': ' + (out ? (out.kind === 'credit' ? 'برگشت مازاد ' : 'سرشکن کسری ') + mt(out.amount) : 'بدون مانده'));
                c.close(true); F.done('تسویه‌ی سال انجام شد');
              }
            }
          });
          App.wireChoices(ctl.el);
        }
      };
    }
  };
  F.budget = F.guarded(function (y, preset) {
    var b = S.b, bg = S.budget(y), lines = preset || bg.lines;
    var ctl = App.sheet({
      title: 'بودجه‌ی سال ' + fa(y), full: true,
      body: '<div class="small muted" style="margin:0 4px 12px;line-height:1.9">مبلغ پیش‌بینی‌شده‌ی هر دسته برای کل سال را وارد کنید. دسته‌هایی که لازم ندارید خالی بمانند.</div>' +
        b.categories.map(function (c) { return App.moneyField('c_' + c.id, c.name, lines[c.id] || '', { noWords: true }); }).join('') +
        '<div class="grid2">' + App.numField('reserve', 'ذخیره‌ی احتیاطی (٪)', bg.reserve == null ? 10 : bg.reserve) + '<div class="field"><span class="l">مبنای شارژ</span><select class="input" name="basis">' +
        BASIS.map(function (x) { return '<option value="' + x[0] + '"' + ((bg.basis || 'area') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div></div>' +
        App.textArea('note', 'یادداشت (مثلاً تاریخ تصویب در مجمع)', bg.note, { rows: 2 }) + '<div class="total-bar" id="budTot"></div>',
      footer: F.saveFooter('ذخیره‌ی بودجه'),
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el, nl = {};
          b.categories.forEach(function (x) { var v = App.val(r, 'c_' + x.id); if (v > 0) nl[x.id] = v; });
          if (!Object.keys(nl).length) return App.toast('حداقل یک سطر بودجه وارد کنید', 'error');
          bg.lines = nl; bg.reserve = Math.max(0, Math.min(100, App.num(r, 'reserve'))); bg.basis = r.querySelector('[name=basis]').value; bg.note = App.val(r, 'note');
          S.log('ثبت بودجه‌ی سال ' + y);
          c.close(true); App.state.budYear = y; F.done('بودجه ذخیره شد');
        }
      }
    });
    function tot() {
      var s = 0; b.categories.forEach(function (x) { s += App.val(ctl.el, 'c_' + x.id) || 0; });
      var t = Math.round(s * (1 + App.num(ctl.el, 'reserve') / 100));
      ctl.el.querySelector('#budTot').innerHTML = '<span>جمع با ذخیره</span><span>' + App.money(t) + ' — ماهانه ' + App.money(Math.round(t / 12), true) + '</span>';
    }
    ctl.el.addEventListener('input', U.debounce(tot, 150));
    tot();
  });

  /* =====================================================================
     قبوض مشاع
     ===================================================================== */
  V.bills = {
    def: function () { return { title: 'قبوض مشاع', fab: { icon: 'plus', label: 'قبض جدید', run: function () { F.bill(null); } } }; },
    render: function () {
      var b = S.b, open = S.billsOpen(), paid = b.bills.filter(function (x) { return S.billPaid(x); }).sort(function (x, y) { return (y.due || '') < (x.due || '') ? -1 : 1; });
      if (!b.bills.length) return App.emptyState('zap', 'قبضی ثبت نشده', 'قبض آب، برق، گاز و تلفن مشاع را با شناسه‌ی قبض و پرداخت ثبت کنید؛ مبلغ و نوع قبض خودکار خوانده می‌شود و سررسید یادآوری می‌شود.');
      function row(x) {
        var k = S.BILL_KINDS[x.kind] || S.BILL_KINDS.other, isPaid = S.billPaid(x), d = x.due ? J.diffDays(J.today(), x.due) : null;
        return '<button class="item" data-act="open" data-id="' + x.id + '"><span class="ic-soft ' + (isPaid ? 'c-muted' : d != null && d < 0 ? 'c-danger' : 'c-accent') + '">' + I(k[1], 'sm') + '</span><span class="grow"><span class="t">' + esc(x.title || 'قبض ' + k[0]) + '</span><br><span class="s ' + (!isPaid && d != null && d < 0 ? 'neg' : '') + '">' +
          (isPaid ? 'پرداخت شده' : x.due ? 'سررسید ' + esc(J.label(x.due)) + (d < 0 ? ' (' + fa(-d) + ' روز گذشته)' : d === 0 ? ' (امروز)' : '') : 'بدون سررسید') + '</span></span><span class="amt">' + App.money(x.amount) + '</span></button>';
      }
      return (open.length ? '<div class="total-bar" style="background:var(--accent-soft);color:var(--text)"><span>' + fa(open.length) + ' قبض پرداخت‌نشده</span><span>' + App.money(U.sum(open, function (x) { return x.amount; })) + '</span></div><div class="list">' + open.map(row).join('') + '</div>' : '<div class="card center muted small">' + I('circle-check', 'sm') + ' همه‌ی قبوض پرداخت شده‌اند</div>') +
        (paid.length ? '<div class="group-h">پرداخت‌شده</div><div class="list">' + paid.slice(0, 40).map(row).join('') + '</div>' : '');
    },
    handlers: function () { return { open: function (el, id) { F.billDetail(id); } }; }
  };
  F.billDetail = function (id) {
    var x = S.byId(S.b.bills, id); if (!x) return;
    var k = S.BILL_KINDS[x.kind] || S.BILL_KINDS.other, isPaid = S.billPaid(x), ro = App.ro();
    App.sheet({
      title: x.title || 'قبض ' + k[0],
      body: '<div class="center" style="margin:4px 0 14px"><div class="bold" style="font-size:26px">' + App.money(x.amount) + '</div><div class="small muted">' + (isPaid ? 'پرداخت شده' : x.due ? 'سررسید ' + esc(J.label(x.due, true)) : '') + '</div></div>' +
        (x.billId ? '<div class="copy-row"><span class="grow"><span class="tiny muted">شناسه‌ی قبض</span><br><b class="ltr">' + esc(x.billId) + '</b></span><button class="btn sm soft" data-act="copy" data-id="' + esc(x.billId) + '">' + I('copy', 'xs') + 'کپی</button></div>' : '') +
        (x.payId ? '<div class="copy-row"><span class="grow"><span class="tiny muted">شناسه‌ی پرداخت</span><br><b class="ltr">' + esc(x.payId) + '</b></span><button class="btn sm soft" data-act="copy" data-id="' + esc(x.payId) + '">' + I('copy', 'xs') + 'کپی</button></div>' : '') +
        (x.note ? '<div class="small muted" style="margin-top:10px">' + esc(x.note) + '</div>' : '') +
        (x.att && x.att.length ? '<div class="photos" style="margin-top:12px">' + x.att.map(function (a, i) { return '<button type="button" class="ph" data-act="photo" data-id="' + i + '" style="background-image:url(\'' + App.att.url(a) + '\')"></button>'; }).join('') + '</div>' : ''),
      footer: ro ? '' : '<div class="btn-row">' + (isPaid ? '<button class="btn soft" data-act="tx">' + I('receipt-text', 'sm') + 'هزینه‌ی ثبت‌شده</button>' : '<button class="btn" data-act="pay">' + I('check', 'sm') + 'پرداخت شد</button>') +
        '<button class="btn line" data-act="edit" style="flex:none">' + I('pencil', 'sm') + '</button><button class="btn danger-soft" data-act="del" style="flex:none">' + I('trash-2', 'sm') + '</button></div>',
      handlers: {
        copy: function (el, v) { App.copy(v); },
        photo: function (el, i) { App.att.view(x.att, +i); },
        tx: function (el, i, e, c) { c.close(true); F.txDetail(x.paidTx); },
        edit: function (el, i, e, c) { c.close(true); F.bill(x.id); },
        pay: function (el, i, e, c) {
          c.close(true);
          var ctl = App.sheet({
            title: 'ثبت پرداخت قبض',
            body: App.dateField('date', 'تاریخ پرداخت', J.today()) + F.accountField('account', 'پرداخت از حساب', ''),
            footer: F.saveFooter('ثبت به‌عنوان هزینه'),
            handlers: {
              save: function (el2, i2, e2, c2) {
                var tx = S.payBill(x, App.val(c2.el, 'date'), App.val(c2.el, 'account') || '');
                if (x.att && x.att.length) tx.att = x.att.slice();
                S.log('پرداخت قبض «' + (x.title || k[0]) + '» ' + mt(x.amount));
                c2.close(true); F.done('قبض پرداخت و به هزینه‌ها اضافه شد');
              }
            }
          });
          App.wireChoices(ctl.el);
        },
        del: function (el, i, e, c) {
          App.confirm('حذف قبض', isPaid ? 'قبض حذف می‌شود ولی هزینه‌ی ثبت‌شده باقی می‌ماند.' : 'این قبض حذف می‌شود.', 'حذف', true).then(function (ok) {
            if (!ok) return; c.close(true);
            App.undoable('قبض حذف شد', function () { S.b.bills = S.b.bills.filter(function (b2) { return b2.id !== x.id; }); S.log('حذف قبض «' + (x.title || k[0]) + '»'); });
          });
        }
      }
    });
  };
  F.bill = F.guarded(function (id) {
    var x = id ? S.byId(S.b.bills, id) : null;
    var kinds = Object.keys(S.BILL_KINDS).map(function (k) { return [k, S.BILL_KINDS[k][0], S.BILL_KINDS[k][1]]; });
    var ctl = App.sheet({
      title: x ? 'ویرایش قبض' : 'قبض جدید',
      body: App.field('bid', 'شناسه‌ی قبض', x ? x.billId : '', { digits: true, inputmode: 'numeric', placeholder: 'یا بارکد ۲۶ رقمی' }) + App.field('pid', 'شناسه‌ی پرداخت', x ? x.payId : '', { digits: true, inputmode: 'numeric' }) +
        '<div class="val-hint" id="billHint"></div>' +
        '<div class="field"><span class="l">نوع قبض</span>' + App.choice('kind', kinds, x ? x.kind : 'water', 'cats') + '</div>' +
        App.field('title', 'عنوان', x ? x.title : '', { placeholder: 'مثلاً قبض برق مشاع دی ماه' }) + App.moneyField('amount', 'مبلغ', x ? x.amount : '') +
        App.dateField('due', 'مهلت پرداخت', x && x.due ? x.due : J.addDays(J.today(), 10)) + App.field('note', 'توضیحات (اختیاری)', x ? x.note : '') + F.photoField(x ? x.att : []),
      footer: F.saveFooter(x ? 'ذخیره' : 'ثبت قبض'),
      onClose: function () { F.photosCancel(ctl.el); },
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el, bid = Bk.digits(App.val(r, 'bid')), pid = Bk.digits(App.val(r, 'pid')), amount = App.val(r, 'amount');
          if (bid.length === 26 && !pid) { pid = bid.slice(13); bid = bid.slice(0, 13); }
          if (bid || pid) { var info = Bk.bill(bid, pid); if (bid && !info.validId) return App.invalid(r, 'bid', 'شناسه‌ی قبض درست نیست'); if (pid && !info.validPay) return App.invalid(r, 'pid', 'شناسه‌ی پرداخت با شناسه‌ی قبض نمی‌خواند'); }
          if (!(amount > 0)) return App.invalid(r, 'amount', 'مبلغ را وارد کنید');
          var kind = App.val(r, 'kind');
          var data = { kind: kind, title: App.val(r, 'title') || 'قبض ' + S.BILL_KINDS[kind][0], billId: bid.replace(/^0+/, ''), payId: pid.replace(/^0+/, ''), amount: amount, due: App.val(r, 'due'), note: App.val(r, 'note'), att: F.photosOf(r) };
          if (x) { for (var k in data) x[k] = data[k]; } else { data.id = U.uid(); data.paidTx = ''; data.createdAt = Date.now(); S.b.bills.push(data); }
          F.photosCommit(r);
          S.log((x ? 'ویرایش قبض «' : 'ثبت قبض «') + data.title + '» ' + mt(amount));
          c.close(true); F.done(x ? 'ذخیره شد' : 'قبض ثبت شد');
        }
      }
    });
    App.wireChoices(ctl.el); F.wirePhotos(ctl.el);
    function read() {
      var r = ctl.el, bid = Bk.digits(App.val(r, 'bid')), pid = Bk.digits(App.val(r, 'pid')), hint = r.querySelector('#billHint');
      if (bid.length === 26 && !pid) { pid = bid.slice(13); bid = bid.slice(0, 13); r.querySelector('[name=bid]').value = bid.replace(/^0+/, ''); r.querySelector('[name=pid]').value = pid.replace(/^0+/, ''); }
      if (!bid) { hint.innerHTML = ''; return; }
      var info = Bk.bill(bid, pid);
      if (!info.validId) { hint.innerHTML = bid.length >= 6 ? '<span class="neg">' + I('triangle-alert', 'xs') + ' شناسه‌ی قبض معتبر نیست</span>' : ''; return; }
      var map = { 'آب': 'water', 'برق': 'power', 'گاز': 'gas', 'تلفن ثابت': 'phone', 'تلفن همراه': 'phone', 'عوارض شهرداری': 'city' };
      var kind = map[info.type] || 'other';
      var box = r.querySelector('[data-choice=kind]');
      if (box && box.dataset.value !== kind) { Array.prototype.forEach.call(box.querySelectorAll('button'), function (b2) { b2.classList.toggle('on', b2.dataset.v === kind); }); box.dataset.value = kind; }
      if (pid && info.validPay && info.amount) {
        var ai = r.querySelector('[name=amount]'); ai.value = U.group(App.toDisplay(info.amount)); ai.dispatchEvent(new Event('input'));
        hint.innerHTML = '<span class="pos">' + I('circle-check', 'xs') + ' قبض ' + esc(info.type || '') + ' — ' + esc(mt(info.amount)) + '</span>';
      } else hint.innerHTML = pid ? '<span class="neg">' + I('triangle-alert', 'xs') + ' شناسه‌ی پرداخت با قبض نمی‌خواند</span>' : '<span class="pos">' + I('circle-check', 'xs') + ' قبض ' + esc(info.type || '') + '</span>';
    }
    ['bid', 'pid'].forEach(function (n) { ctl.el.querySelector('[name=' + n + ']').addEventListener('input', read); });
    if (x) read();
  });

  /* =====================================================================
     حساب‌ها و انتقال
     ===================================================================== */
  V.accounts = {
    def: function () { return { title: 'حساب‌ها و صندوق‌ها', fab: { icon: 'plus', label: 'حساب جدید', run: function () { F.account(null); } } }; },
    render: function () {
      var ab = S.accountBalances(), list = S.accountsAll();
      var h = '<div class="hero" style="margin-bottom:14px"><div class="lbl">' + I('piggy-bank', 'sm') + 'جمع موجودی همه‌ی حساب‌ها</div><div class="big">' + App.money(S.fund()) + '</div></div>';
      h += '<div class="list">' + list.map(function (a) {
        return '<button class="item" data-act="edit" data-id="' + esc(a.id || '_main') + '"><span class="ic-soft ' + (a.id ? 'c-info' : 'c-primary') + '">' + I(a.id ? 'wallet' : 'landmark', 'sm') + '</span><span class="grow"><span class="t">' + esc(a.name) + '</span>' + (a.id ? '' : ' <span class="chip primary">اصلی</span>') +
          '<br><span class="s">موجودی اولیه ' + App.money(a.opening || 0, true) + '</span></span><span class="amt ' + ((ab[a.id] || 0) < 0 ? 'neg' : '') + '">' + App.money(ab[a.id] || 0) + '</span></button>';
      }).join('') + '</div>';
      h += '<div class="info-box" style="margin-top:14px">' + I('info', 'sm') + '<span>اگر بخشی از پول ساختمان نقد نزد مدیر یا در حساب دیگری است، برایش حساب جدا بسازید. هنگام ثبت پرداخت و هزینه، حساب را انتخاب کنید و با «انتقال» جابه‌جایی پول را ثبت کنید.</span></div>';
      if (S.b.accounts.length && !App.ro()) h += '<button class="btn block soft" style="margin-top:14px" data-act="transfer">' + I('arrow-left-right', 'sm') + 'انتقال بین حساب‌ها</button>';
      var tr = S.txSorted(function (t) { return t.type === 'transfer'; }).slice(0, 20);
      if (tr.length) h += '<div class="section-title"><h2>انتقال‌های اخیر</h2></div><div class="list">' + tr.map(App.txRow).join('') + '</div>';
      return h;
    },
    handlers: function () {
      return {
        edit: function (el, id) { F.account(id === '_main' ? '' : id); },
        transfer: function () { F.transfer(null); },
        tx: function (el, id) { F.txDetail(id); }
      };
    }
  };
  F.account = F.guarded(function (id) {
    var b = S.b, isMain = id === '', a = isMain ? { id: '', name: b.mainAccount, opening: b.fundOpening } : id ? S.byId(b.accounts, id) : null;
    var used = a && a.id && b.tx.some(function (t) { return t.account === a.id || t.to === a.id; });
    App.sheet({
      title: a ? 'ویرایش حساب' : 'حساب جدید',
      body: App.field('name', 'نام حساب', a ? a.name : '', { placeholder: 'مثلاً صندوق نقدی، حساب قرض‌الحسنه' }) + App.moneyField('opening', 'موجودی اولیه', a ? a.opening : '', { hint: 'مبلغی که هنگام شروع در این حساب بود' }),
      footer: F.saveFooter('ذخیره', a && a.id && !used ? '<button class="btn danger-soft" data-act="del" style="flex:none">' + I('trash-2', 'sm') + '</button>' : ''),
      handlers: {
        save: function (el, i, e, c) {
          var name = App.val(c.el, 'name');
          if (!name) return App.invalid(c.el, 'name', 'نام حساب را وارد کنید');
          if (isMain) { b.mainAccount = name; b.fundOpening = App.val(c.el, 'opening'); }
          else if (a) { a.name = name; a.opening = App.val(c.el, 'opening'); }
          else b.accounts.push({ id: U.uid(), name: name, opening: App.val(c.el, 'opening') });
          S.touch(); S.log((a ? 'ویرایش حساب «' : 'ساخت حساب «') + name + '»');
          c.close(true); F.done('ذخیره شد');
        },
        del: function (el, i, e, c) { c.close(true); App.undoable('حساب حذف شد', function () { b.accounts = b.accounts.filter(function (x) { return x.id !== a.id; }); S.touch(); }); }
      }
    });
  });
  F.transfer = F.guarded(function (id) {
    var t = id ? S.txById(id) : null, all = S.accountsAll();
    if (all.length < 2) { App.toast('برای انتقال، اول یک حساب دوم بسازید'); App.go('accounts'); return; }
    var opts = all.map(function (a) { return [a.id, a.name]; });
    var ctl = App.sheet({
      title: t ? 'ویرایش انتقال' : 'انتقال بین حساب‌ها',
      body: '<div class="field"><span class="l">از حساب</span>' + App.choice('from', opts, t ? t.account : all[1].id) + '</div><div class="field"><span class="l">به حساب</span>' + App.choice('to', opts, t ? t.to : '') + '</div>' +
        App.moneyField('amount', 'مبلغ', t ? t.amount : '') + App.dateField('date', 'تاریخ', t ? t.date : J.today()) + App.field('title', 'شرح', t ? t.title : '', { placeholder: 'مثلاً واریز پول نقد به بانک' }),
      footer: F.saveFooter(t ? 'ذخیره' : 'ثبت انتقال'),
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el, from = App.val(r, 'from'), to = App.val(r, 'to'), amount = App.val(r, 'amount');
          if (from === to) return App.toast('حساب مبدأ و مقصد یکی است', 'error');
          if (!(amount > 0)) return App.invalid(r, 'amount', 'مبلغ را وارد کنید');
          var data = { type: 'transfer', account: from, to: to, amount: amount, date: App.val(r, 'date'), title: App.val(r, 'title') || 'انتقال از ' + S.account(from).name + ' به ' + S.account(to).name };
          if (t) { for (var k in data) t[k] = data[k]; S.touch(); } else S.addTx(data);
          S.log('انتقال ' + mt(amount) + ' از ' + S.account(from).name + ' به ' + S.account(to).name);
          c.close(true); F.done('انتقال ثبت شد');
        }
      }
    });
    App.wireChoices(ctl.el);
  });

  /* =====================================================================
     سن بدهی
     ===================================================================== */
  V.aging = {
    def: function () { return { title: 'سن بدهی واحدها', sub: 'قدمت مطالبات', actions: [{ id: 'print', icon: 'printer', ro: true, run: function () { App.print.aging(); } }] }; },
    render: function () {
      var A = S.aging(), labels = ['تا ۳۰ روز', '۳۱ تا ۶۰', '۶۱ تا ۹۰', 'بیش از ۹۰ روز'], tot = U.sum(A.total);
      if (!tot) return App.emptyState('circle-check', 'مطالبه‌ای وجود ندارد', 'همه‌ی واحدها تسویه هستند.');
      var h = '<div class="stats">' + labels.map(function (l, i) {
        return '<div class="stat"><div class="l">' + l + '</div><div class="v ' + (i >= 2 ? 'neg' : '') + '">' + App.money(A.total[i]) + '</div><div class="tiny muted">' + fa(Math.round(A.total[i] * 100 / tot)) + '٪</div></div>';
      }).join('') + '</div>';
      h += '<div class="aging-bar">' + A.total.map(function (v, i) { return v ? '<i class="a' + i + '" style="flex:' + v + '"></i>' : ''; }).join('') + '</div>';
      var rows = S.unitsSorted().filter(function (u) { return U.sum(A.units[u.id]) > 0; }).sort(function (x, y) { return A.units[y.id][3] - A.units[x.id][3] || A.units[y.id][2] - A.units[x.id][2] || U.sum(A.units[y.id]) - U.sum(A.units[x.id]); });
      h += '<div class="section-title"><h2>واحدها</h2><span class="small muted">بیشترین قدمت اول</span></div><div class="list">' + rows.map(function (u) {
        var a = A.units[u.id], s = U.sum(a), oldest = a[3] ? 3 : a[2] ? 2 : a[1] ? 1 : 0;
        return '<button class="item" data-act="unit" data-id="' + u.id + '"><span class="unit-badge debt">' + esc(u.no) + '</span><span class="grow"><span class="t">' + esc(S.occupant(u).name || S.unitTitle(u)) + '</span><br><span class="s">' +
          '<span class="age a' + oldest + '">' + labels[oldest] + '</span></span><div class="aging-bar sm">' + a.map(function (v, i) { return v ? '<i class="a' + i + '" style="flex:' + v + '"></i>' : ''; }).join('') + '</div></span><span class="amt neg">' + App.money(s) + '</span></button>';
      }).join('') + '</div>';
      return h;
    },
    handlers: function () { return { unit: function (el, id) { App.go('unit', { id: id }); } }; }
  };

  /* =====================================================================
     جست‌وجوی سراسری
     ===================================================================== */
  V.search = {
    def: function () { return { title: 'جست‌وجو', noBanner: true }; },
    render: function () {
      return '<div class="search big">' + I('search', 'sm') + '<input id="gq" placeholder="نام، شماره‌ی واحد، تلفن، مبلغ، شرح…" value="' + esc(App.state.gq || '') + '" autocomplete="off"></div><div id="gres"></div>';
    },
    after: function (main) {
      var inp = main.querySelector('#gq'), box = main.querySelector('#gres');
      function draw() {
        var q = inp.value; App.state.gq = q;
        if (!q.trim()) { box.innerHTML = '<div class="center muted small" style="padding:30px 10px">' + I('search', 'lg') + '<br>دنبال چه می‌گردید؟ مثلاً «رضایی»، «۰۹۱۲»، «آسانسور» یا یک مبلغ</div>'; return; }
        var r = S.search(q), bal = S.balances(), h = '';
        if (r.units.length) h += '<div class="group-h">واحدها</div><div class="list">' + r.units.slice(0, 20).map(function (u) {
          var b = bal[u.id].total;
          return '<button class="item" data-act="unit" data-id="' + u.id + '"><span class="unit-badge ' + (b > 0 ? 'debt' : '') + '">' + esc(u.no) + '</span><span class="grow"><span class="t">' + esc(S.occupant(u).name || S.unitTitle(u)) + '</span><br><span class="s">' + esc(S.occupant(u).role) + '</span></span>' +
            (b ? '<span class="amt ' + (b > 0 ? 'neg' : 'pos') + '">' + App.money(Math.abs(b)) + '</span>' : '') + '</button>';
        }).join('') + '</div>';
        if (r.tx.length) h += '<div class="group-h">تراکنش‌ها (' + fa(r.tx.length) + ')</div><div class="list">' + r.tx.slice(0, 40).map(App.txRow).join('') + '</div>';
        if (r.contacts.length) h += '<div class="group-h">دفترچه تلفن</div><div class="list">' + r.contacts.map(function (c) {
          return '<div class="item"><span class="ic-soft c-info">' + I('contact', 'sm') + '</span><span class="grow"><span class="t">' + esc(c.name) + '</span><br><span class="s">' + esc(c.role || '') + '</span></span>' + (c.phone ? '<button class="icon-btn" data-act="call" data-id="' + esc(c.phone) + '">' + I('phone', 'sm') + '</button>' : '') + '</div>';
        }).join('') + '</div>';
        if (r.notices.length) h += '<div class="group-h">اطلاعیه‌ها</div><div class="list">' + r.notices.map(function (n) {
          return '<button class="item" data-act="notices"><span class="ic-soft c-accent">' + I('megaphone', 'sm') + '</span><span class="grow"><span class="t">' + esc(n.title) + '</span><br><span class="s ellipsis" style="display:block">' + esc(n.body.slice(0, 80)) + '</span></span></button>';
        }).join('') + '</div>';
        box.innerHTML = h || '<div class="empty">نتیجه‌ای پیدا نشد</div>';
      }
      inp.addEventListener('input', U.debounce(draw, 120));
      draw();
      setTimeout(function () { inp.focus(); }, 150);
    },
    handlers: function () {
      return {
        unit: function (el, id) { App.go('unit', { id: id }); },
        tx: function (el, id) { F.txDetail(id); },
        call: function (el, p) { App.dial(p); },
        notices: function () { App.go('notices'); }
      };
    }
  };

  /* =====================================================================
     گزارش فعالیت‌ها
     ===================================================================== */
  V.log = {
    def: function () { return { title: 'گزارش فعالیت‌ها', sub: 'آخرین تغییرات ثبت‌شده' }; },
    render: function () {
      var list = S.b.log || [];
      if (!list.length) return App.emptyState('history', 'هنوز فعالیتی ثبت نشده', 'از این به بعد، ثبت و ویرایش و حذف پرداخت‌ها، هزینه‌ها و شارژها اینجا با تاریخ و ساعت ثبت می‌شود.');
      var out = '', last = '';
      list.forEach(function (x) {
        var d = new Date(x.t), day = J.fromDate(d);
        if (day !== last) { if (last) out += '</div>'; out += '<div class="group-h">' + esc(J.label(day, true)) + '</div><div class="list">'; last = day; }
        out += '<div class="item"><span class="tiny muted ltr" style="min-width:40px">' + fa(U.pad(d.getHours()) + ':' + U.pad(d.getMinutes())) + '</span><span class="grow small">' + esc(U.toFa(x.a)) + '</span></div>';
      });
      return out + '</div><div class="small muted center" style="margin-top:12px">حداکثر ۴۰۰ فعالیت آخر نگه داشته می‌شود.</div>';
    }
  };

  /* =====================================================================
     لینک و کد QR پرداخت
     ===================================================================== */
  App.qrSvg = function (text, size) {
    if (!window.qrcode || !text) return '';
    var q = window.qrcode(0, 'M');
    window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
    q.addData(String(text)); q.make();
    var n = q.getModuleCount(), cell = 1, quiet = 2, dim = n + quiet * 2, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h' + cell + 'v' + cell + 'h-' + cell + 'z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim + ' ' + dim + '" width="' + (size || 180) + '" height="' + (size || 180) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#13201C"/></svg>';
  };
  V.paylink = {
    def: function () { return { title: 'پرداخت آسان برای ساکنین', actions: [{ id: 'print', icon: 'printer', label: 'پوستر', ro: true, run: function () { App.print.payPoster(); } }] }; },
    render: function () {
      var b = S.b;
      if (!b.card && !b.payLink && !b.sheba) return App.emptyState('qr-code', 'اطلاعات پرداخت ثبت نشده', 'شماره کارت، شبا یا لینک پرداخت صندوق را وارد کنید تا برایش کد QR و پوستر تابلوی اعلانات ساخته شود.',
        App.ro() ? '' : '<button class="btn" data-act="bank">' + I('credit-card', 'sm') + 'ثبت اطلاعات حساب</button>');
      var h = '';
      if (b.payLink) h += '<div class="card center"><b>لینک پرداخت اینترنتی</b><div class="qr">' + App.qrSvg(b.payLink, 200) + '</div><div class="small ltr muted" style="word-break:break-all">' + esc(b.payLink) + '</div>' +
        '<div class="btn-row" style="margin-top:12px"><button class="btn soft" data-act="copy" data-id="' + esc(b.payLink) + '">' + I('copy', 'sm') + 'کپی لینک</button><button class="btn line" data-act="open">' + I('external-link', 'sm') + 'باز کردن</button></div></div>';
      if (b.card) h += '<div class="card center"><b>شماره کارت صندوق</b>' + (Bk.cardBank(b.card) ? '<div class="small muted">' + esc(Bk.cardBank(b.card)) + '</div>' : '') + '<div class="qr">' + App.qrSvg(b.card, 170) + '</div>' +
        '<div class="card-no ltr">' + esc(U.cardFmt(b.card)) + '</div>' + (b.cardOwner ? '<div class="small muted">به نام ' + esc(b.cardOwner) + '</div>' : '') +
        '<button class="btn soft block" style="margin-top:12px" data-act="copy" data-id="' + esc(b.card) + '">' + I('copy', 'sm') + 'کپی شماره کارت</button></div>';
      if (b.sheba) h += '<div class="copy-row card"><span class="grow"><span class="tiny muted">شماره شبا' + (Bk.ibanBank(b.sheba) ? ' — ' + esc(Bk.ibanBank(b.sheba)) : '') + '</span><br><b class="ltr">' + esc(Bk.ibanFmt(b.sheba)) + '</b></span><button class="btn sm soft" data-act="copy" data-id="' + esc(b.sheba) + '">' + I('copy', 'xs') + 'کپی</button></div>';
      h += '<div class="btn-row" style="margin-top:6px"><button class="btn" data-act="poster">' + I('printer', 'sm') + 'چاپ پوستر تابلو</button><button class="btn soft" data-act="share">' + I('share-2', 'sm') + 'ارسال در گروه</button></div>';
      if (!App.ro()) h += '<button class="btn block ghost" style="margin-top:8px" data-act="bank">' + I('pencil', 'sm') + 'ویرایش اطلاعات حساب</button>';
      return h;
    },
    handlers: function () {
      var b = S.b;
      return {
        bank: function () { F.bank(); },
        copy: function (el, v) { App.copy(v); },
        open: function () { App.openUrl(b.payLink); },
        poster: function () { App.print.payPoster(); },
        share: function () {
          App.shareText(U.toFa('💳 پرداخت شارژ ساختمان ' + b.name + '\n') + (b.card ? '\nکارت: ' + U.cardFmt(b.card) + (b.cardOwner ? ' به نام ' + b.cardOwner : '') : '') + (b.sheba ? '\nشبا: ' + b.sheba : '') +
            (b.payLink ? '\nپرداخت اینترنتی: ' + b.payLink : '') + '\n\n' + U.toFa('لطفاً پس از واریز، رسید را برای مدیر ساختمان بفرستید.'));
        }
      };
    }
  };
})();
