/* سرایار — فرم‌ها و برگه‌ها */
(function () {
  'use strict';
  var U = window.U, J = U.J, S = window.S, App = window.App, esc = U.esc, I = App.icon;
  var F = App.forms = {};

  function saveFooter(label, extra) {
    return '<div class="btn-row">' + (extra || '') + '<button class="btn" data-act="save">' + I('check', 'sm') + esc(label || 'ذخیره') + '</button></div>';
  }
  function done(msg) { S.commit(); App.refresh(); if (msg) App.toast(msg); }

  /* ---------- منوی ثبت ---------- */
  F.addMenu = function () {
    App.menu('ثبت جدید', [
      { icon: 'hand-coins', cls: 'c-success', label: 'پرداخت واحد', sub: 'دریافت شارژ یا بدهی از ساکن', run: function () { F.payment({}); } },
      { icon: 'receipt-text', cls: 'c-danger', label: 'هزینه', sub: 'خرج از صندوق؛ قابل سرشکن بین واحدها', run: function () { F.expense({}); } },
      { icon: 'calculator', cls: 'c-primary', label: 'صدور شارژ ماهانه', sub: 'محاسبه و ثبت شارژ همه‌ی واحدها', run: function () { App.go('charge'); } },
      { icon: 'file-text', cls: 'c-accent', label: 'بدهی تکی برای یک واحد', sub: 'جریمه، هزینه‌ی اختصاصی و…', run: function () { F.charge({}); } },
      { icon: 'banknote', cls: 'c-info', label: 'درآمد متفرقه', sub: 'اجاره‌ی مشاعات، کمک، سود سپرده…', run: function () { F.income({}); } }
    ]);
  };

  /* ---------- پرداخت ---------- */
  F.payment = function (o) {
    var t = o.id ? S.txById(o.id) : null;
    var unitId = t ? t.unitId : o.unitId || '';
    function debtChips(uid) {
      if (!uid) return '';
      var bal = S.balances()[uid]; if (!bal || bal.total <= 0) return '<span class="small muted">این واحد بدهی ندارد</span>';
      return '<button type="button" data-fill="' + bal.total + '">کل بدهی: ' + App.moneyText(bal.total) + '</button>';
    }
    function payerBox(uid, val) {
      var u = uid ? S.unit(uid) : null;
      if (!u || u.status !== 'tenant') return '';
      return '<div class="field"><span class="l">پرداخت‌کننده</span>' + App.choice('payer', [['resident', 'ساکن (مستأجر)'], ['owner', 'مالک']], val || 'resident') + '</div>';
    }
    var ctl = App.sheet({
      title: t ? 'ویرایش پرداخت' : 'ثبت پرداخت',
      body: App.unitField('unit', 'واحد', unitId) + App.moneyField('amount', 'مبلغ پرداختی', t ? t.amount : '') +
        '<div class="quick-fill" id="fill" style="margin:-8px 2px 14px">' + debtChips(unitId) + '</div>' +
        App.dateField('date', 'تاریخ پرداخت', t ? t.date : J.today()) +
        '<div class="field"><span class="l">روش پرداخت</span>' + App.choice('method', Object.keys(S.METHODS).map(function (k) { return [k, S.METHODS[k]]; }), t ? t.method : 'card') + '</div>' +
        App.field('ref', 'شماره‌ی پیگیری (اختیاری)', t ? t.ref : '', { digits: true, inputmode: 'numeric' }) +
        '<div id="payerBox">' + payerBox(unitId, t && t.payer) + '</div>' + App.field('note', 'توضیحات (اختیاری)', t ? t.note : ''),
      footer: saveFooter(t ? 'ذخیره‌ی تغییرات' : 'ثبت پرداخت'),
      handlers: {
        save: function (el, id, e, c) {
          var root = c.el, uid = App.val(root, 'unit'), amount = App.val(root, 'amount');
          if (!uid) return App.invalid(root, 'unit', 'واحد را انتخاب کنید');
          if (!(amount > 0)) return App.invalid(root, 'amount', 'مبلغ را وارد کنید');
          var data = { type: 'payment', unitId: uid, amount: amount, date: App.val(root, 'date'), method: App.val(root, 'method'), ref: App.val(root, 'ref'), note: App.val(root, 'note'), payer: App.val(root, 'payer') || 'resident', title: 'پرداخت' };
          var tx;
          if (t) { for (var k in data) t[k] = data[k]; tx = t; } else tx = S.addTx(data);
          c.close(true); S.commit(); App.refresh();
          App.toast(t ? 'پرداخت ویرایش شد' : 'پرداخت ثبت شد', '', { label: 'صدور رسید', run: function () { F.receipt(tx.id); } });
        }
      }
    });
    App.wireChoices(ctl.el);
    ctl.el.addEventListener('change', function (e) {
      if (e.target.dataset && e.target.dataset.unitpick) {
        var uid = e.target.dataset.value;
        ctl.el.querySelector('#fill').innerHTML = debtChips(uid);
        ctl.el.querySelector('#payerBox').innerHTML = payerBox(uid);
        App.wireChoices(ctl.el.querySelector('#payerBox'));
      }
    });
    ctl.el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fill]'); if (!b) return;
      var inp = ctl.el.querySelector('[name=amount]'); inp.value = U.group(App.toDisplay(+b.dataset.fill)); inp.dispatchEvent(new Event('input'));
    });
    if (!unitId && !t) setTimeout(function () { ctl.el.querySelector('[data-unitpick]').click(); }, 280);
  };

  /* ---------- هزینه ---------- */
  F.expense = function (o) {
    var t = o.id ? S.txById(o.id) : null, b = S.b;
    var cats = b.categories.map(function (c) { return [c.id, c.name, c.icon]; });
    var hasBatch = t && t.batchId && S.batch(t.batchId);
    var ctl = App.sheet({
      title: t ? 'ویرایش هزینه' : 'ثبت هزینه',
      body: '<div class="field"><span class="l">دسته‌بندی</span>' + App.choice('category', cats, t ? t.category : (cats[0] && cats[0][0]), 'cats') + '</div>' +
        App.field('title', 'عنوان هزینه', t ? t.title : '', { placeholder: 'مثلاً قبض آب دی ماه' }) + App.moneyField('amount', 'مبلغ', t ? t.amount : '') +
        App.dateField('date', 'تاریخ', t ? t.date : J.today()) + App.field('vendor', 'پرداخت به (اختیاری)', t ? t.vendor || '' : '', { placeholder: 'نام شخص یا شرکت' }) +
        App.field('note', 'توضیحات (اختیاری)', t ? t.note : '') +
        (hasBatch ? '<div class="info-box">' + I('info', 'sm') + '<span>این هزینه بین واحدها سرشکن شده است. برای تغییر سهم‌ها، از بخش «شارژها» صدور مربوط را حذف و دوباره ایجاد کنید.</span></div>' :
          (t ? '' : App.switchRow('split', 'سرشکن بین واحدها', false, 'سهم هر واحد به حسابش اضافه شود (مثلاً تعمیرات اساسی)') +
            '<div id="splitBox" class="hidden"><div class="field"><span class="l">مبنای تقسیم</span>' + App.choice('basis', [['equal', 'مساوی'], ['area', 'متراژ'], ['persons', 'نفرات']], 'equal') + '</div>' +
            '<div class="field"><span class="l">بر عهده‌ی</span>' + App.choice('payer', [['resident', 'ساکنین'], ['owner', 'مالکین']], 'resident') + '</div>' +
            App.switchRow('empties', 'واحدهای خالی هم سهم بپردازند', true) + '<div id="splitPrev"></div></div>')),
      footer: saveFooter(t ? 'ذخیره‌ی تغییرات' : 'ثبت هزینه'),
      handlers: {
        save: function (el, id, e, c) {
          var root = c.el, amount = App.val(root, 'amount');
          if (!(amount > 0)) return App.invalid(root, 'amount', 'مبلغ را وارد کنید');
          var cat = App.val(root, 'category'), title = App.val(root, 'title') || S.cat(cat).name;
          var data = { type: 'expense', amount: amount, date: App.val(root, 'date'), category: cat, title: title, note: App.val(root, 'note') };
          var tx;
          if (t) { for (var k in data) t[k] = data[k]; t.vendor = App.val(root, 'vendor'); tx = t; }
          else { tx = S.addTx(data); tx.vendor = App.val(root, 'vendor'); }
          if (!t && App.val(root, 'split')) {
            var rows = shares(root);
            if (!rows.length) return App.toast('واحدی برای سرشکن وجود ندارد', 'error');
            var payer = App.val(root, 'payer');
            var batch = S.issueBatch({
              kind: 'split', title: 'سهم ' + title, date: data.date, payer: payer, expenseId: tx.id,
              rows: rows.map(function (r) { return { unitId: r.unit.id, amount: r.amount }; }),
              meta: { desc: 'سرشکن هزینه‌ی «' + title + '» به مبلغ ' + App.moneyText(amount) + ' — مبنا: ' + ({ equal: 'مساوی', area: 'متراژ', persons: 'نفرات' })[App.val(root, 'basis')] }
            });
            tx.batchId = batch.id;
          }
          c.close(true); done(t ? 'هزینه ویرایش شد' : 'هزینه ثبت شد');
        }
      }
    });
    function shares(root) {
      var exclude = {};
      if (!App.val(root, 'empties')) S.b.units.forEach(function (u) { if (u.status === 'empty') exclude[u.id] = true; });
      return S.computeShares({ mode: 'split', basis: App.val(root, 'basis'), total: App.val(root, 'amount'), exclude: exclude, round: 1000 });
    }
    function preview() {
      var box = ctl.el.querySelector('#splitPrev'); if (!box) return;
      var amount = App.val(ctl.el, 'amount');
      if (!(amount > 0)) { box.innerHTML = '<div class="small muted center">برای دیدن سهم واحدها مبلغ را وارد کنید</div>'; return; }
      var rows = shares(ctl.el);
      box.innerHTML = '<div class="small muted" style="margin:0 4px 6px">سهم هر واحد:</div><div class="list">' + rows.map(function (r) {
        return '<div class="share-row"><span class="unit-badge" style="width:34px;height:34px;font-size:13px">' + esc(r.unit.no) + '</span><span class="grow small">' + esc(S.occupant(r.unit).name || S.unitTitle(r.unit)) + '</span><b class="small">' + App.money(r.amount) + '</b></div>';
      }).join('') + '</div>';
    }
    App.wireChoices(ctl.el, preview);
    var sw = ctl.el.querySelector('[name=split]');
    if (sw) sw.addEventListener('change', function () { ctl.el.querySelector('#splitBox').classList.toggle('hidden', !sw.checked); preview(); });
    var em = ctl.el.querySelector('[name=empties]'); if (em) em.addEventListener('change', preview);
    ctl.el.querySelector('[name=amount]').addEventListener('input', U.debounce(preview, 200));
  };

  /* ---------- درآمد ---------- */
  F.income = function (o) {
    var t = o.id ? S.txById(o.id) : null;
    App.sheet({
      title: t ? 'ویرایش درآمد' : 'ثبت درآمد متفرقه',
      body: App.field('title', 'عنوان', t ? t.title : '', { placeholder: 'مثلاً اجاره‌ی پشت‌بام' }) + App.moneyField('amount', 'مبلغ', t ? t.amount : '') +
        App.dateField('date', 'تاریخ', t ? t.date : J.today()) + App.field('note', 'توضیحات (اختیاری)', t ? t.note : ''),
      footer: saveFooter(t ? 'ذخیره‌ی تغییرات' : 'ثبت درآمد'),
      handlers: {
        save: function (el, id, e, c) {
          var root = c.el, amount = App.val(root, 'amount');
          if (!(amount > 0)) return App.invalid(root, 'amount', 'مبلغ را وارد کنید');
          var data = { type: 'income', amount: amount, date: App.val(root, 'date'), title: App.val(root, 'title') || 'درآمد متفرقه', note: App.val(root, 'note') };
          if (t) { for (var k in data) t[k] = data[k]; } else S.addTx(data);
          c.close(true); done(t ? 'ویرایش شد' : 'درآمد ثبت شد');
        }
      }
    });
  };

  /* ---------- بدهی تکی ---------- */
  F.charge = function (o) {
    var t = o.id ? S.txById(o.id) : null;
    var inBatch = t && t.batchId;
    var ctl = App.sheet({
      title: t ? 'ویرایش بدهی' : 'ثبت بدهی برای واحد',
      body: (inBatch ? '' : App.unitField('unit', 'واحد', t ? t.unitId : o.unitId)) + App.field('title', 'عنوان', t ? t.title : '', { placeholder: 'مثلاً هزینه‌ی تعویض قفل' }) +
        App.moneyField('amount', 'مبلغ', t ? t.amount : '') + App.dateField('date', 'تاریخ', t ? t.date : J.today()) +
        '<div class="field"><span class="l">بر عهده‌ی</span>' + App.choice('payer', [['resident', 'ساکن'], ['owner', 'مالک']], t ? t.payer : 'resident') + '</div>' + App.field('note', 'توضیحات (اختیاری)', t ? t.note : ''),
      footer: saveFooter(t ? 'ذخیره‌ی تغییرات' : 'ثبت بدهی'),
      handlers: {
        save: function (el, id, e, c) {
          var root = c.el, uid = inBatch ? t.unitId : App.val(root, 'unit'), amount = App.val(root, 'amount');
          if (!uid) return App.invalid(root, 'unit', 'واحد را انتخاب کنید');
          if (!(amount > 0)) return App.invalid(root, 'amount', 'مبلغ را وارد کنید');
          var data = { type: 'charge', unitId: uid, amount: amount, date: App.val(root, 'date'), title: App.val(root, 'title') || 'بدهی', payer: App.val(root, 'payer'), note: App.val(root, 'note') };
          if (t) { for (var k in data) t[k] = data[k]; } else S.addTx(data);
          c.close(true); done(t ? 'ویرایش شد' : 'بدهی ثبت شد');
        }
      }
    });
    App.wireChoices(ctl.el);
  };

  /* ---------- جزئیات تراکنش ---------- */
  F.txDetail = function (id) {
    var t = S.txById(id); if (!t) return;
    var u = t.unitId ? S.unit(t.unitId) : null, oc = u ? S.occupant(u) : null;
    var typeName = { payment: 'پرداخت واحد', expense: 'هزینه', income: 'درآمد متفرقه', charge: 'بدهی / شارژ' }[t.type];
    var rows = [['نوع', typeName], ['مبلغ', App.moneyText(t.amount)], ['تاریخ', J.label(t.date, true)]];
    if (u) rows.push(['واحد', S.unitTitle(u) + (oc.name ? ' — ' + oc.name : '')]);
    if (t.type === 'expense') rows.push(['دسته', S.cat(t.category).name]);
    if (t.title && t.type !== 'payment') rows.push(['عنوان', t.title]);
    if (t.method) rows.push(['روش', S.METHODS[t.method] || t.method]);
    if (t.ref) rows.push(['شماره‌ی پیگیری', t.ref]);
    if (t.vendor) rows.push(['پرداخت به', t.vendor]);
    if (t.payer === 'owner' && (t.type === 'charge' || t.type === 'payment')) rows.push(['پرداخت‌کننده', 'مالک']);
    if (t.note) rows.push(['توضیحات', t.note]);
    var bt = t.batchId ? S.batch(t.batchId) : null;
    var ctl = App.sheet({
      title: typeName,
      body: '<div class="center" style="margin:4px 0 16px"><div class="bold ' + (t.type === 'expense' ? 'neg' : t.type === 'charge' ? '' : 'pos') + '" style="font-size:28px">' + App.money(t.amount) + '</div><div class="small muted">' + esc(App.wordsText(t.amount)) + '</div></div>' +
        '<div class="card flat"><dl class="kv">' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl></div>' +
        (bt ? '<button class="btn block line" style="margin-top:12px" data-act="batch">' + I(bt.kind === 'monthly' ? 'calculator' : 'split', 'sm') + 'مشاهده‌ی «' + esc(bt.title) + '»</button>' : ''),
      footer: '<div class="btn-row">' + (t.type === 'payment' ? '<button class="btn soft" data-act="receipt">' + I('receipt-text', 'sm') + 'رسید</button>' : '') +
        '<button class="btn line" data-act="edit">' + I('pencil', 'sm') + 'ویرایش</button><button class="btn danger-soft" data-act="del">' + I('trash-2', 'sm') + 'حذف</button></div>',
      handlers: {
        receipt: function (el, i, e, c) { c.close(true); F.receipt(t.id); },
        batch: function (el, i, e, c) { c.close(true); App.go('batch', { id: bt.id }); },
        edit: function (el, i, e, c) {
          c.close(true);
          if (t.type === 'payment') F.payment({ id: t.id });
          else if (t.type === 'expense') F.expense({ id: t.id });
          else if (t.type === 'income') F.income({ id: t.id });
          else F.charge({ id: t.id });
        },
        del: function (el, i, e, c) {
          var msg = t.type === 'expense' && t.batchId ? 'این هزینه و سهم‌های سرشکن‌شده‌ی آن از حساب واحدها حذف می‌شود.' : 'این مورد برای همیشه حذف می‌شود.';
          App.confirm('حذف ' + typeName, msg, 'حذف', true).then(function (ok) {
            if (!ok) return;
            c.close(true);
            App.undoable('حذف شد', function () { S.removeTx(t.id); });
          });
        }
      }
    });
    return ctl;
  };

  /* ---------- رسید ---------- */
  F.receipt = function (txId) {
    var t = S.txById(txId); if (!t) return;
    var ctl = App.sheet({
      title: 'رسید پرداخت',
      body: '<div class="center muted small" id="rcp" style="padding:40px">در حال ساخت رسید…</div>',
      footer: '<div class="btn-row"><button class="btn" data-act="img">' + I('image', 'sm') + 'ارسال تصویر</button><button class="btn soft" data-act="txt">' + I('message-square-text', 'sm') + 'متن</button><button class="btn line" data-act="print">' + I('printer', 'sm') + '</button></div>',
      handlers: {
        img: function () { if (ctl.dataUrl) App.shareImage(ctl.dataUrl, 'receipt-' + t.id + '.png', App.print.receiptText(t.id)); },
        txt: function () { App.shareText(App.print.receiptText(t.id)); },
        print: function () { App.print.receipt(t.id); }
      }
    });
    App.print.receiptImage(t.id).then(function (url) {
      ctl.dataUrl = url;
      ctl.body.innerHTML = '<img class="receipt-preview" src="' + url + '" alt="رسید">';
    }).catch(function () { ctl.body.innerHTML = '<div class="center muted">ساخت تصویر ممکن نشد؛ از «متن» استفاده کنید.</div>'; });
  };

  /* ---------- واحد ---------- */
  F.unit = function (id) {
    var u = id ? S.unit(id) : null, b = S.b;
    var nextNo = b.units.length ? Math.max.apply(null, b.units.map(function (x) { return parseInt(U.toLatin(x.no), 10) || 0; })) + 1 : 1;
    var ctl = App.sheet({
      title: u ? 'ویرایش ' + S.unitTitle(u) : 'واحد جدید',
      body: '<div class="grid2">' + App.field('no', 'شماره‌ی واحد', u ? u.no : nextNo, { inputmode: 'text' }) + App.numField('floor', 'طبقه', u ? u.floor : '') + '</div>' +
        '<div class="grid3">' + App.numField('area', 'متراژ (متر)', u ? u.area || '' : '', { decimal: true }) + App.numField('persons', 'تعداد نفرات', u ? u.persons : 1) + App.numField('parking', 'پارکینگ', u ? u.parking : 1) + '</div>' +
        '<div class="field"><span class="l">وضعیت سکونت</span>' + App.choice('status', [['owner', 'مالک‌نشین', 'house'], ['tenant', 'مستأجر', 'key'], ['empty', 'خالی', 'door-open']], u ? u.status : 'owner') + '</div>' +
        '<div class="group-h" style="padding-top:4px">مالک</div><div class="grid2">' + App.field('oname', 'نام مالک', u ? u.owner.name : '') + App.field('ophone', 'موبایل مالک', u ? u.owner.phone : '', { digits: true, inputmode: 'tel', type: 'tel' }) + '</div>' +
        '<div id="tenantBox" class="' + (u && u.status === 'tenant' ? '' : 'hidden') + '"><div class="group-h" style="padding-top:4px">مستأجر</div><div class="grid2">' + App.field('tname', 'نام مستأجر', u ? u.tenant.name : '') +
        App.field('tphone', 'موبایل مستأجر', u ? u.tenant.phone : '', { digits: true, inputmode: 'tel', type: 'tel' }) + '</div></div>' +
        '<div class="field"><span class="l">مانده‌ی اول دوره (اختیاری)</span>' + App.choice('openSide', [['debt', 'بدهکار'], ['credit', 'بستانکار']], u && u.opening < 0 ? 'credit' : 'debt') + '</div>' +
        App.moneyField('opening', 'مبلغ مانده‌ی قبلی', u ? Math.abs(u.opening) : '', { hint: 'اگر این واحد از قبل بدهی یا طلب دارد' }) + App.textArea('note', 'یادداشت', u ? u.note : '', { rows: 2 }),
      footer: saveFooter(u ? 'ذخیره‌ی تغییرات' : 'افزودن واحد'),
      handlers: {
        save: function (el, i, e, c) {
          var root = c.el, no = U.toLatin(App.val(root, 'no'));
          if (!no) return App.invalid(root, 'no', 'شماره‌ی واحد را وارد کنید');
          var dup = b.units.filter(function (x) { return x.no === no && (!u || x.id !== u.id); })[0];
          if (dup) return App.invalid(root, 'no', 'واحدی با این شماره وجود دارد');
          var op = App.val(root, 'opening') * (App.val(root, 'openSide') === 'credit' ? -1 : 1);
          var data = {
            no: no, floor: U.toLatin(App.val(root, 'floor')), area: App.num(root, 'area'), persons: Math.max(0, Math.round(App.num(root, 'persons'))), parking: Math.max(0, Math.round(App.num(root, 'parking'))),
            status: App.val(root, 'status'), owner: { name: App.val(root, 'oname'), phone: U.normPhone(App.val(root, 'ophone')) },
            tenant: { name: App.val(root, 'tname'), phone: U.normPhone(App.val(root, 'tphone')) }, opening: op, note: App.val(root, 'note')
          };
          if (u) { for (var k in data) u[k] = data[k]; } else b.units.push(S.newUnit(data));
          c.close(true); done(u ? 'واحد ویرایش شد' : 'واحد اضافه شد');
        }
      }
    });
    App.wireChoices(ctl.el, function (name, v) { if (name === 'status') ctl.el.querySelector('#tenantBox').classList.toggle('hidden', v !== 'tenant'); });
  };
  F.deleteUnit = function (id) {
    var u = S.unit(id), n = S.b.tx.filter(function (t) { return t.unitId === id; }).length;
    App.confirm('حذف ' + S.unitTitle(u), n ? 'این واحد ' + n + ' تراکنش دارد که همراه آن حذف می‌شوند. پرداخت‌های حذف‌شده از موجودی صندوق هم کم می‌شوند.' : 'این واحد حذف می‌شود.', 'حذف واحد', true).then(function (ok) {
      if (!ok) return;
      App.back();
      App.undoable('واحد حذف شد', function () {
        S.b.units = S.b.units.filter(function (x) { return x.id !== id; });
        S.b.tx = S.b.tx.filter(function (t) { return t.unitId !== id; });
      });
    });
  };
  F.bulkUnits = function () {
    var b = S.b, start = b.units.length ? Math.max.apply(null, b.units.map(function (x) { return parseInt(U.toLatin(x.no), 10) || 0; })) + 1 : 1;
    App.sheet({
      title: 'ساخت گروهی واحدها',
      body: '<div class="info-box" style="margin-bottom:14px">' + I('info', 'sm') + '<span>واحدها با شماره‌ی پشت‌سرهم ساخته می‌شوند. بعداً می‌توانید مشخصات هر واحد را جدا ویرایش کنید.</span></div>' +
        '<div class="grid2">' + App.numField('count', 'تعداد واحدها', b.units.length ? 1 : 8) + App.numField('start', 'شماره‌ی شروع', start) + '</div>' +
        '<div class="grid2">' + App.numField('perFloor', 'واحد در هر طبقه', 2) + App.numField('firstFloor', 'طبقه‌ی اول', 1) + '</div>' +
        '<div class="grid2">' + App.numField('area', 'متراژ پیش‌فرض', '', { decimal: true, placeholder: 'مثلاً ۹۰' }) + App.numField('persons', 'نفرات پیش‌فرض', 2) + '</div>',
      footer: saveFooter('ساخت واحدها'),
      handlers: {
        save: function (el, i, e, c) {
          var root = c.el, count = Math.round(App.num(root, 'count')), st = Math.round(App.num(root, 'start')) || 1, pf = Math.max(1, Math.round(App.num(root, 'perFloor'))), ff = Math.round(App.num(root, 'firstFloor'));
          if (!(count > 0) || count > 500) return App.invalid(root, 'count', 'تعداد واحدها را درست وارد کنید');
          var existing = {}; b.units.forEach(function (u) { existing[u.no] = true; });
          var made = 0;
          for (var k = 0; k < count; k++) {
            var no = String(st + k); if (existing[no]) continue;
            b.units.push(S.newUnit({ no: no, floor: ff + Math.floor(k / pf), area: App.num(root, 'area'), persons: Math.round(App.num(root, 'persons')), parking: 1 }));
            made++;
          }
          c.close(true); done(made + ' واحد ساخته شد');
          if (App.current().route !== 'units') App.tab('units');
        }
      }
    });
  };

  /* ---------- ساختمان ---------- */
  F.building = function (id) {
    var b = id ? S.findBuilding(S.data, id) : null, first = !S.data.buildings.length;
    App.sheet({
      title: b ? 'اطلاعات ساختمان' : 'تعریف ساختمان',
      full: first,
      body: App.field('name', 'نام ساختمان یا مجتمع', b ? b.name : '', { placeholder: 'مثلاً مجتمع مسکونی یاس' }) + App.field('address', 'نشانی (اختیاری)', b ? b.address : '') +
        '<div class="grid2">' + App.field('manager', 'نام مدیر', b ? b.manager : '') + App.field('managerPhone', 'موبایل مدیر', b ? b.managerPhone : '', { digits: true, inputmode: 'tel', type: 'tel' }) + '</div>' +
        (b ? App.moneyField('fundOpening', 'موجودی اولیه‌ی صندوق', b.fundOpening, { hint: 'مبلغی که هنگام شروع استفاده از برنامه در صندوق بود' }) :
          App.moneyField('fundOpening', 'موجودی فعلی صندوق (اختیاری)', '', { hint: 'اگر الان پولی در صندوق ساختمان هست' }) + App.numField('units', 'تعداد واحدها (اختیاری)', '', { hint: 'واحدها با شماره‌ی ۱ تا این عدد ساخته می‌شوند' })),
      footer: saveFooter(b ? 'ذخیره' : 'شروع'),
      handlers: {
        save: function (el, i, e, c) {
          var root = c.el, name = App.val(root, 'name');
          if (!name) return App.invalid(root, 'name', 'نام ساختمان را وارد کنید');
          var data = { name: name, address: App.val(root, 'address'), manager: App.val(root, 'manager'), managerPhone: U.normPhone(App.val(root, 'managerPhone')), fundOpening: App.val(root, 'fundOpening') };
          if (b) { for (var k in data) b[k] = data[k]; c.close(true); done('ذخیره شد'); return; }
          var nb = S.addBuilding(data), n = Math.min(500, Math.round(App.num(root, 'units')));
          for (var j = 1; j <= n; j++) nb.units.push(S.newUnit({ no: j, floor: Math.ceil(j / 2) }));
          c.close(true); S.commit(); App.tab(n ? 'units' : 'home');
          App.toast(n ? 'ساختمان ساخته شد؛ حالا مشخصات واحدها را کامل کنید' : 'ساختمان ساخته شد');
        }
      }
    });
  };
  F.deleteBuilding = function () {
    var b = S.b;
    App.dialog({ title: 'حذف «' + b.name + '»', message: 'همه‌ی واحدها، تراکنش‌ها و گزارش‌های این ساختمان برای همیشه پاک می‌شود. برای تأیید، کلمه‌ی «حذف» را بنویسید.', html: '<input class="input" style="margin-bottom:16px" placeholder="حذف">', ok: 'حذف کامل', danger: true, read: function (el) { return el.querySelector('input').value.trim(); } })
      .then(function (v) {
        if (v !== 'حذف') { if (v !== false) App.toast('حذف انجام نشد'); return; }
        S.removeBuilding(b.id); S.commit(); App.stack = [{ route: 'home', params: {} }]; App.render(true); App.toast('ساختمان حذف شد');
      });
  };
  F.bank = function () {
    var b = S.b;
    App.sheet({
      title: 'اطلاعات حساب صندوق',
      body: '<div class="info-box" style="margin-bottom:14px">' + I('info', 'sm') + '<span>این اطلاعات در پیامک یادآوری و رسیدها نمایش داده می‌شود تا ساکنین راحت‌تر پرداخت کنند.</span></div>' +
        App.field('card', 'شماره کارت', b.card ? U.cardFmt(b.card) : '', { digits: true, inputmode: 'numeric', maxlength: 19 }) + App.field('sheba', 'شماره شبا (اختیاری)', b.sheba, { digits: true, placeholder: 'IR…' }) + App.field('cardOwner', 'به نام', b.cardOwner),
      footer: saveFooter(),
      handlers: {
        save: function (el, i, e, c) {
          var root = c.el;
          b.card = U.toLatin(App.val(root, 'card')).replace(/\D/g, ''); b.sheba = U.toLatin(App.val(root, 'sheba')).replace(/\s/g, '').toUpperCase(); b.cardOwner = App.val(root, 'cardOwner');
          c.close(true); done('ذخیره شد');
        }
      }
    });
  };
  F.chargeDefaults = function () {
    var ch = S.b.charge;
    App.sheet({
      title: 'تنظیمات پیش‌فرض شارژ',
      body: '<div class="small muted" style="margin:0 4px 12px;line-height:1.9">شارژ هر واحد = مبلغ پایه + (نرخ هر متر × متراژ) + (نرخ هر نفر × نفرات) + (نرخ هر پارکینگ × تعداد). هر قسمت را که لازم ندارید صفر بگذارید.</div>' +
        App.moneyField('base', 'مبلغ پایه برای هر واحد', ch.base, { noWords: true }) + App.moneyField('perM2', 'به ازای هر متر مربع', ch.perM2, { noWords: true }) +
        App.moneyField('perPerson', 'به ازای هر نفر', ch.perPerson, { noWords: true }) + App.moneyField('perParking', 'به ازای هر پارکینگ', ch.perParking, { noWords: true }) +
        '<div class="grid2">' + App.numField('emptyPercent', 'سهم واحد خالی (٪)', ch.emptyPercent) + App.numField('dueDay', 'مهلت پرداخت (روز ماه)', ch.dueDay) + '</div>' +
        '<div class="field"><span class="l">گرد کردن مبالغ</span>' + App.choice('round', [['1', 'بدون گرد کردن'], ['1000', 'هزار'], ['10000', 'ده هزار'], ['100000', 'صد هزار']], String(ch.round || 1)) + '</div>',
      footer: saveFooter(),
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el;
          S.b.charge = { base: App.val(r, 'base'), perM2: App.val(r, 'perM2'), perPerson: App.val(r, 'perPerson'), perParking: App.val(r, 'perParking'),
            emptyPercent: Math.min(100, Math.max(0, App.num(r, 'emptyPercent'))), dueDay: Math.min(31, Math.max(1, Math.round(App.num(r, 'dueDay')) || 10)), round: +App.val(r, 'round') || 1 };
          c.close(true); done('ذخیره شد');
        }
      },
      onOpen: function (c) { App.wireChoices(c.el); }
    });
  };

  /* ---------- یادآوری بدهی ---------- */
  var DEFAULT_TPL = '{نام} گرامی، سلام\nبدهی واحد {واحد} ساختمان {ساختمان} تا امروز {مبلغ} است.\nلطفاً نسبت به پرداخت آن اقدام فرمایید.\n{کارت}\nبا سپاس، مدیریت ساختمان';
  F.reminderText = function (unitId, tpl) {
    var u = S.unit(unitId), b = S.b, oc = S.occupant(u), bal = Math.max(0, S.balance(unitId));
    var card = b.card ? 'شماره کارت: ' + U.cardFmt(b.card) + (b.cardOwner ? ' به نام ' + b.cardOwner : '') : '';
    // اعداد به فارسی؛ شماره کارت لاتین می‌ماند تا در برنامه‌های بانکی درست کپی شود
    return (tpl || b.reminderTpl || DEFAULT_TPL).replace(/\{نام\}/g, oc.name || 'ساکن محترم').replace(/\{واحد\}/g, U.toFa(u.no)).replace(/\{ساختمان\}/g, b.name)
      .replace(/\{مبلغ\}/g, U.toFa(App.moneyText(bal))).replace(/\{تاریخ\}/g, U.toFa(J.label(J.today()))).replace(/\{کارت\}/g, card).replace(/\n{2,}/g, '\n').trim();
  };
  F.remind = function (unitId) {
    var u = S.unit(unitId), oc = S.occupant(u);
    var ctl = App.sheet({
      title: 'یادآوری بدهی ' + S.unitTitle(u),
      body: App.textArea('msg', 'متن پیام', F.reminderText(unitId), { rows: 7 }) +
        '<div class="small muted" style="margin:-6px 4px 10px">' + (oc.phone ? 'گیرنده: ' + esc(oc.name || '') + ' <span class="ltr">' + esc(oc.phone) + '</span>' : 'برای این واحد شماره‌ی موبایل ثبت نشده است.') + '</div>',
      footer: '<div class="btn-row"><button class="btn" data-act="sms">' + I('message-square-text', 'sm') + 'پیامک</button><button class="btn soft" data-act="share">' + I('send', 'sm') + 'پیام‌رسان</button>' +
        (u.status === 'tenant' && u.owner.phone ? '<button class="btn line" data-act="owner">به مالک</button>' : '') + '</div>',
      handlers: {
        sms: function (el, i, e, c) { App.sms(oc.phone, App.val(c.el, 'msg')); },
        share: function (el, i, e, c) { App.shareText(App.val(c.el, 'msg')); },
        owner: function (el, i, e, c) { App.sms(u.owner.phone, App.val(c.el, 'msg')); }
      }
    });
    return ctl;
  };
  F.remindMany = function (ids) {
    ids = ids.filter(function (id) { return S.unit(id); });
    if (!ids.length) { App.toast('واحدی برای یادآوری نیست'); return; }
    var sent = {};
    var ctl = App.sheet({
      title: 'یادآوری به ' + ids.length + ' واحد',
      body: '<div class="small muted" style="margin:0 4px 10px;line-height:1.9">برای هر واحد، پیامک با مبلغ دقیق بدهی همان واحد آماده می‌شود. روی «ارسال» هر ردیف بزنید.</div><div class="list" id="rl"></div>' +
        '<button class="btn block line" style="margin-top:14px" data-act="group">' + I('users', 'sm') + 'پیامک گروهی با متن عمومی</button>',
      handlers: {
        send: function (el, id) {
          var u = S.unit(id), oc = S.occupant(u);
          if (!oc.phone) { App.toast('شماره‌ی موبایل ثبت نشده'); return; }
          App.sms(oc.phone, F.reminderText(id)); sent[id] = true; draw();
        },
        group: function () {
          var phones = ids.map(function (id) { return S.occupant(S.unit(id)).phone; }).filter(Boolean);
          var b = S.b, msg = 'ساکن محترم، سلام\nطبق حساب‌های ساختمان ' + U.toFa(b.name) + '، واحد شما بدهی پرداخت‌نشده دارد. لطفاً در اولین فرصت نسبت به پرداخت اقدام فرمایید.' +
            (b.card ? '\nشماره کارت: ' + U.cardFmt(b.card) + (b.cardOwner ? ' به نام ' + b.cardOwner : '') : '') + '\nبا سپاس، مدیریت ساختمان';
          App.sms(phones, msg);
        }
      }
    });
    function draw() {
      var bal = S.balances();
      ctl.body.querySelector('#rl').innerHTML = ids.map(function (id) {
        var u = S.unit(id), oc = S.occupant(u);
        return '<div class="item"><span class="unit-badge debt">' + esc(u.no) + '</span><span class="grow"><span class="t">' + esc(oc.name || S.unitTitle(u)) + '</span><br><span class="s neg">' + App.money(Math.max(0, bal[id].total)) + '</span></span>' +
          (sent[id] ? '<span class="chip success">' + I('check', 'xs') + 'ارسال شد</span>' : '<button class="btn sm soft" data-act="send" data-id="' + id + '"' + (oc.phone ? '' : ' disabled') + '>' + (oc.phone ? 'ارسال' : 'بدون شماره') + '</button>') + '</div>';
      }).join('');
    }
    draw();
  };
  F.reminderTemplate = function () {
    App.sheet({
      title: 'متن پیامک یادآوری',
      body: '<div class="small muted" style="margin:0 4px 10px;line-height:2">این کلمات خودکار جایگزین می‌شوند:<br>{نام}، {واحد}، {ساختمان}، {مبلغ}، {تاریخ}، {کارت}</div>' + App.textArea('tpl', 'متن', S.b.reminderTpl || DEFAULT_TPL, { rows: 8 }),
      footer: '<div class="btn-row"><button class="btn line" data-act="reset">پیش‌فرض</button><button class="btn" data-act="save">' + I('check', 'sm') + 'ذخیره</button></div>',
      handlers: {
        save: function (el, i, e, c) { S.b.reminderTpl = App.val(c.el, 'tpl'); c.close(true); done('ذخیره شد'); },
        reset: function (el, i, e, c) { c.el.querySelector('[name=tpl]').value = DEFAULT_TPL; }
      }
    });
  };

  /* ---------- اطلاعیه ---------- */
  var NOTICE_TPL = [
    ['قطعی آب', 'ساکنین محترم، سلام\nبه اطلاع می‌رساند روز … از ساعت … تا … به دلیل تعمیرات، آب ساختمان قطع خواهد بود. لطفاً به میزان نیاز آب ذخیره فرمایید.\nبا سپاس، مدیریت ساختمان'],
    ['جلسه‌ی مجمع عمومی', 'ساکنین محترم، سلام\nجلسه‌ی مجمع عمومی ساختمان روز … ساعت … در لابی برگزار می‌شود. موضوعات: گزارش مالی، بودجه‌ی سال آینده و انتخاب هیئت مدیره. حضور همه‌ی مالکین و ساکنین ضروری است.\nبا سپاس، مدیریت ساختمان'],
    ['یادآوری پرداخت شارژ', 'ساکنین محترم، سلام\nشارژ ماه جاری صادر شده است. خواهشمند است تا تاریخ … نسبت به پرداخت آن اقدام فرمایید.\nبا سپاس، مدیریت ساختمان'],
    ['سم‌پاشی', 'ساکنین محترم، سلام\nسم‌پاشی مشاعات ساختمان روز … ساعت … انجام می‌شود. لطفاً در این ساعات درِ واحدها را بسته نگه دارید و از حضور کودکان و حیوانات خانگی در راه‌پله خودداری فرمایید.'],
    ['تعمیر آسانسور', 'ساکنین محترم، سلام\nآسانسور ساختمان روز … برای سرویس و تعمیر از ساعت … تا … از دسترس خارج خواهد بود. از صبر و همراهی شما سپاسگزاریم.'],
    ['نظافت مشاعات', 'ساکنین محترم، سلام\nنظافت راه‌پله و مشاعات روز … انجام می‌شود. لطفاً وسایل شخصی را از راهرو و پاگردها جمع کنید.\nبا سپاس']
  ];
  F.notice = function (id) {
    var n = id ? S.b.notices.filter(function (x) { return x.id === id; })[0] : null;
    var ctl = App.sheet({
      title: n ? 'ویرایش اطلاعیه' : 'اطلاعیه‌ی جدید',
      body: (n ? '' : '<div class="field"><span class="l">قالب‌های آماده</span><div class="quick-fill" style="margin:0">' + NOTICE_TPL.map(function (t, i) { return '<button type="button" data-tpl="' + i + '">' + esc(t[0]) + '</button>'; }).join('') + '</div></div>') +
        App.field('title', 'عنوان', n ? n.title : '') + App.textArea('body', 'متن اطلاعیه', n ? n.body : '', { rows: 7 }) + App.dateField('date', 'تاریخ', n ? n.date : J.today()),
      footer: saveFooter(n ? 'ذخیره' : 'ذخیره و ارسال'),
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el, title = App.val(r, 'title'), body = App.val(r, 'body');
          if (!body) return App.invalid(r, 'body', 'متن اطلاعیه را بنویسید');
          var data = { title: title || 'اطلاعیه', body: body, date: App.val(r, 'date') };
          var rec = n;
          if (n) { for (var k in data) n[k] = data[k]; } else { rec = { id: U.uid() }; for (var k2 in data) rec[k2] = data[k2]; S.b.notices.push(rec); }
          c.close(true); done('اطلاعیه ذخیره شد');
          if (!n) setTimeout(function () { F.sendNotice(rec); }, 300);
        }
      }
    });
    ctl.el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tpl]'); if (!b) return;
      var t = NOTICE_TPL[+b.dataset.tpl];
      ctl.el.querySelector('[name=title]').value = t[0]; ctl.el.querySelector('[name=body]').value = t[1];
    });
  };
  F.sendNotice = function (n) {
    var text = (n.title ? '📢 ' + n.title + '\n\n' : '') + n.body;
    var phones = [];
    S.b.units.forEach(function (u) { var oc = S.occupant(u); if (oc.phone && u.status !== 'empty') phones.push(oc.phone); });
    App.menu('ارسال اطلاعیه', [
      { icon: 'message-square-text', label: 'پیامک به همه‌ی ساکنین', sub: phones.length + ' شماره', run: function () { App.sms(phones, text); } },
      { icon: 'send', label: 'ارسال در پیام‌رسان‌ها', sub: 'تلگرام، واتس‌اپ، ایتا، بله…', run: function () { App.shareText(text); } },
      { icon: 'printer', label: 'چاپ برای نصب در تابلو', run: function () { App.print.notice(n); } },
      { icon: 'copy', label: 'کپی متن', run: function () { App.copy(text); } }
    ]);
  };

  /* ---------- کارها ---------- */
  F.task = function (id) {
    var t = id ? S.b.tasks.filter(function (x) { return x.id === id; })[0] : null;
    App.sheet({
      title: t ? 'ویرایش' : 'سررسید یا کار جدید',
      body: App.field('title', 'عنوان', t ? t.title : '', { placeholder: 'مثلاً تمدید بیمه‌ی آسانسور' }) + App.dateField('due', 'تاریخ سررسید', t ? t.due : J.addDays(J.today(), 7)) +
        '<div class="field"><span class="l">تکرار</span>' + App.choice('repeat', [['0', 'ندارد'], ['1', 'ماهانه'], ['3', 'سه‌ماهه'], ['6', 'شش‌ماهه'], ['12', 'سالانه']], String(t ? t.repeat || 0 : 0)) + '</div>' +
        App.field('note', 'یادداشت', t ? t.note : ''),
      footer: saveFooter('ذخیره', t ? '<button class="btn danger-soft" data-act="del" style="flex:none">' + I('trash-2', 'sm') + '</button>' : ''),
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el, title = App.val(r, 'title');
          if (!title) return App.invalid(r, 'title', 'عنوان را وارد کنید');
          var data = { title: title, due: App.val(r, 'due'), repeat: +App.val(r, 'repeat') || 0, note: App.val(r, 'note') };
          if (t) { for (var k in data) t[k] = data[k]; } else { data.id = U.uid(); data.done = false; S.b.tasks.push(data); }
          c.close(true); done('ذخیره شد');
        },
        del: function (el, i, e, c) { c.close(true); App.undoable('حذف شد', function () { S.b.tasks = S.b.tasks.filter(function (x) { return x.id !== t.id; }); }); }
      },
      onOpen: function (c) { App.wireChoices(c.el); }
    });
  };
  F.taskDone = function (id) {
    var t = S.b.tasks.filter(function (x) { return x.id === id; })[0]; if (!t) return;
    if (t.repeat) {
      var next = J.addMonths(t.due || J.today(), t.repeat);
      while (next <= J.today()) next = J.addMonths(next, t.repeat);
      t.due = next; done('انجام شد؛ سررسید بعدی: ' + J.label(next));
    } else { t.done = true; done('انجام شد'); }
  };

  /* ---------- دفترچه تلفن ---------- */
  F.contact = function (id) {
    var c0 = id ? S.b.contacts.filter(function (x) { return x.id === id; })[0] : null;
    App.sheet({
      title: c0 ? 'ویرایش شماره' : 'شماره‌ی جدید',
      body: App.field('name', 'نام', c0 ? c0.name : '') + App.field('role', 'سمت یا خدمت', c0 ? c0.role : '', { placeholder: 'مثلاً لوله‌کش، آسانسور، نگهبان' }) + App.field('phone', 'شماره تلفن', c0 ? c0.phone : '', { digits: true, inputmode: 'tel', type: 'tel' }),
      footer: saveFooter('ذخیره', c0 ? '<button class="btn danger-soft" data-act="del" style="flex:none">' + I('trash-2', 'sm') + '</button>' : ''),
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el, name = App.val(r, 'name');
          if (!name) return App.invalid(r, 'name', 'نام را وارد کنید');
          var data = { name: name, role: App.val(r, 'role'), phone: U.toLatin(App.val(r, 'phone')) };
          if (c0) { for (var k in data) c0[k] = data[k]; } else { data.id = U.uid(); S.b.contacts.push(data); }
          c.close(true); done('ذخیره شد');
        },
        del: function (el, i, e, c) { c.close(true); App.undoable('حذف شد', function () { S.b.contacts = S.b.contacts.filter(function (x) { return x.id !== c0.id; }); }); }
      }
    });
  };

  /* ---------- دسته‌بندی ---------- */
  var COLORS = ['#2F80ED', '#F2A93B', '#EB5757', '#27AE60', '#9B51E0', '#E67E22', '#34495E', '#16A085', '#2D9CDB', '#7F8C8D', '#D35400', '#C0392B'];
  var CAT_ICONS = ['droplet', 'zap', 'flame', 'sparkles', 'layers', 'wrench', 'hammer', 'shield-check', 'trees', 'shield', 'clipboard-list', 'car', 'key', 'cctv', 'fire-extinguisher', 'brush-cleaning', 'fence', 'tag'];
  F.category = function (id) {
    var c0 = id ? S.b.categories.filter(function (x) { return x.id === id; })[0] : null;
    var used = c0 && S.b.tx.some(function (t) { return t.category === c0.id; });
    var ctl = App.sheet({
      title: c0 ? 'ویرایش دسته' : 'دسته‌ی جدید',
      body: App.field('name', 'نام دسته', c0 ? c0.name : '') +
        '<div class="field"><span class="l">رنگ</span><div class="choice" data-choice="color" data-value="' + (c0 ? c0.color : COLORS[0]) + '">' + COLORS.map(function (col) {
          return '<button type="button" data-v="' + col + '" class="' + ((c0 ? c0.color : COLORS[0]) === col ? 'on' : '') + '" style="width:38px;height:38px;padding:0;border-radius:50%;background:' + col + ';border-width:3px"></button>';
        }).join('') + '</div></div>' +
        '<div class="field"><span class="l">نماد</span>' + App.choice('icon', CAT_ICONS.map(function (ic) { return [ic, '', ic]; }), c0 ? c0.icon : 'tag') + '</div>',
      footer: saveFooter('ذخیره', c0 && !used ? '<button class="btn danger-soft" data-act="del" style="flex:none">' + I('trash-2', 'sm') + '</button>' : ''),
      handlers: {
        save: function (el, i, e, c) {
          var r = c.el, name = App.val(r, 'name');
          if (!name) return App.invalid(r, 'name', 'نام دسته را وارد کنید');
          var data = { name: name, color: App.val(r, 'color'), icon: App.val(r, 'icon') };
          if (c0) { for (var k in data) c0[k] = data[k]; } else { data.id = U.uid(); S.b.categories.push(data); }
          c.close(true); done('ذخیره شد');
        },
        del: function (el, i, e, c) { c.close(true); App.undoable('دسته حذف شد', function () { S.b.categories = S.b.categories.filter(function (x) { return x.id !== c0.id; }); }); }
      }
    });
    App.wireChoices(ctl.el);
  };

  /* ---------- رمز ورود ---------- */
  F.pin = function () {
    var st = S.data.settings;
    if (st.pin) {
      App.menu('رمز ورود', [
        { icon: 'key', label: 'تغییر رمز', run: function () { ask('رمز جدید (۴ رقم)'); } },
        { icon: 'lock-open', label: 'غیرفعال کردن رمز', danger: true, run: function () { st.pin = ''; done('رمز غیرفعال شد'); } }
      ]);
    } else ask('یک رمز ۴ رقمی انتخاب کنید');
    function ask(title) {
      App.dialog({ title: title, html: '<input class="input" inputmode="numeric" maxlength="4" type="password" style="text-align:center;letter-spacing:12px;font-size:24px;margin-bottom:16px" autocomplete="off">', ok: 'ادامه', read: function (el) { return U.toLatin(el.querySelector('input').value); } })
        .then(function (p1) {
          if (p1 === false) return;
          if (!/^\d{4}$/.test(p1)) { App.toast('رمز باید ۴ رقم باشد', 'error'); return; }
          App.dialog({ title: 'تکرار رمز', html: '<input class="input" inputmode="numeric" maxlength="4" type="password" style="text-align:center;letter-spacing:12px;font-size:24px;margin-bottom:16px" autocomplete="off">', ok: 'فعال‌سازی', read: function (el) { return U.toLatin(el.querySelector('input').value); } })
            .then(function (p2) {
              if (p2 === false) return;
              if (p1 !== p2) { App.toast('دو رمز یکسان نیستند', 'error'); return; }
              st.pin = App.hash(p1); done('رمز ورود فعال شد');
            });
        });
    }
  };

  /* ---------- بازیابی ---------- */
  F.restore = function (raw) {
    var d;
    try { d = JSON.parse(raw); } catch (e) { d = null; }
    if (!d || !d.buildings || !Array.isArray(d.buildings)) { App.alert('فایل نامعتبر', 'این فایل، پشتیبان سرایار نیست یا آسیب دیده است.'); return; }
    var units = 0, txs = 0; d.buildings.forEach(function (b) { units += (b.units || []).length; txs += (b.tx || []).length; });
    App.confirm('بازیابی اطلاعات', 'فایل شامل ' + d.buildings.length + ' ساختمان، ' + units + ' واحد و ' + txs + ' تراکنش است. اطلاعات فعلی برنامه با آن جایگزین می‌شود. ادامه می‌دهید؟', 'بازیابی').then(function (ok) {
      if (!ok) return;
      var pin = S.data.settings.pin;
      S.replaceAll(d);
      if (!S.data.settings.pin && pin) S.data.settings.pin = pin;
      S.saveNow(); App.applyTheme(); App.stack = [{ route: 'home', params: {} }]; App.render(true);
      App.toast('اطلاعات بازیابی شد');
    });
  };

  /* ================= صفحه‌ی صدور شارژ ================= */
  App.views.charge = {
    def: function () { return { title: 'صدور شارژ', sub: 'محاسبه‌ی سهم هر واحد' }; },
    render: function () {
      var b = S.b, st = App.state.wiz;
      if (!b.units.length) return App.emptyState('building-2', 'ابتدا واحدها را تعریف کنید', '', '<button class="btn" data-act="bulk">ساخت واحدها</button>');
      if (!st || st.buildingId !== b.id) {
        var per = J.currentPeriod(), ch = b.charge;
        var hasFormula = ch.base || ch.perM2 || ch.perPerson || ch.perParking;
        st = App.state.wiz = {
          buildingId: b.id, step: 1, period: per, date: J.today(), title: '',
          method: hasFormula ? 'formula' : 'fixed', base: ch.base, perM2: ch.perM2, perPerson: ch.perPerson, perParking: ch.perParking,
          total: 0, basis: 'area', emptyPercent: ch.emptyPercent, round: ch.round || 1000, exclude: {}, overrides: {}
        };
      }
      var h = '<div class="steps"><i class="on"></i><i class="' + (st.step >= 2 ? 'on' : '') + '"></i></div>';
      if (st.step === 1) {
        var dup = b.batches.filter(function (x) { return x.kind === 'monthly' && x.period === st.period; })[0];
        h += '<div class="field"><span class="l">ماه شارژ</span><button type="button" class="picker-btn" data-act="month">' + I('calendar', 'sm') + '<span class="grow">' + J.periodLabel(st.period) + '</span>' + I('chevron-down', 'sm') + '</button></div>' +
          (dup ? '<div class="note-box" style="margin:-4px 0 14px">' + I('triangle-alert', 'sm') + '<span>شارژ این ماه قبلاً صادر شده («' + esc(dup.title) + '»). صدور دوباره، شارژ تکراری ایجاد می‌کند.</span></div>' : '') +
          App.dateField('date', 'تاریخ صدور', st.date) +
          '<div class="field"><span class="l">روش محاسبه</span>' + App.choice('method', [['fixed', 'مبلغ ثابت', 'coins'], ['area', 'بر اساس متراژ', 'layout-grid'], ['persons', 'بر اساس نفرات', 'users'], ['formula', 'فرمول ترکیبی', 'calculator'], ['split', 'تقسیم مبلغ کل', 'split']], st.method) + '</div>' +
          '<div id="methodBox"></div>' +
          '<div class="grid2">' + App.numField('emptyPercent', 'سهم واحد خالی (٪)', st.emptyPercent, { hint: '۱۰۰ یعنی مثل بقیه' }) +
          '<div class="field"><span class="l">گرد کردن</span><select name="round" class="input">' + [['1', 'ندارد'], ['1000', 'هزار'], ['10000', 'ده هزار'], ['100000', 'صد هزار']].map(function (o) {
            return '<option value="' + o[0] + '"' + (String(st.round) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') + '</select></div></div>';
        return h;
      }
      // مرحله‌ی ۲: پیش‌نمایش
      var rows = App.views.charge.rows(), total = 0, n = 0;
      rows.forEach(function (r) { if (!st.exclude[r.unit.id]) { total += r.amount; n++; } });
      h += '<div class="total-bar"><span>' + n + ' واحد</span><span>جمع: ' + App.money(total) + '</span></div>' +
        App.field('title', 'عنوان', st.title || 'شارژ ' + J.periodLabel(st.period)) +
        '<div class="small muted" style="margin:0 4px 8px">می‌توانید مبلغ هر واحد را تغییر دهید یا واحدی را کنار بگذارید:</div><div class="list" id="prev">' + rows.map(function (r) {
          var off = st.exclude[r.unit.id], oc = S.occupant(r.unit);
          return '<div class="share-row ' + (off ? 'off' : '') + '"><button class="check ' + (off ? '' : 'on') + '" data-act="toggle" data-id="' + r.unit.id + '">' + (off ? '' : I('check', 'xs')) + '</button>' +
            '<span class="unit-badge" style="width:36px;height:36px;font-size:13px">' + esc(r.unit.no) + '</span><span class="grow"><span class="small bold ellipsis" style="display:block">' + esc(oc.name || S.unitTitle(r.unit)) + '</span><span class="tiny muted">' +
            (r.unit.area ? r.unit.area + ' متر، ' : '') + r.unit.persons + ' نفر' + (r.unit.status === 'empty' ? '، خالی' : '') + '</span></span>' +
            '<input type="text" inputmode="numeric" data-ov="' + r.unit.id + '" value="' + U.group(App.toDisplay(r.amount)) + '"' + (off ? ' disabled' : '') + '></div>';
        }).join('') + '</div>';
      return h;
    },
    rows: function () {
      var st = App.state.wiz, opt;
      if (st.method === 'split') opt = { mode: 'split', total: st.total, basis: st.basis };
      else if (st.method === 'fixed') opt = { mode: 'formula', base: st.base };
      else if (st.method === 'area') opt = { mode: 'formula', perM2: st.perM2 };
      else if (st.method === 'persons') opt = { mode: 'formula', perPerson: st.perPerson };
      else opt = { mode: 'formula', base: st.base, perM2: st.perM2, perPerson: st.perPerson, perParking: st.perParking };
      opt.emptyPercent = st.emptyPercent; opt.round = st.round;
      if (opt.mode === 'split') { opt.exclude = st.exclude; }
      return S.computeShares(opt).map(function (r) {
        if (st.overrides[r.unit.id] != null) r.amount = st.overrides[r.unit.id];
        return r;
      });
    },
    after: function (main) {
      var st = App.state.wiz; if (!st) return;
      var fab = document.getElementById('fab'); if (fab) fab.remove();
      var bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;bottom:0;left:0;right:0;padding:12px 16px 16px;background:var(--bg);border-top:1px solid var(--line);z-index:25;display:flex;gap:10px;max-width:760px;margin:0 auto';
      bar.innerHTML = st.step === 1 ? '<button class="btn block" data-wz="next">پیش‌نمایش سهم واحدها ' + I('chevron-left', 'sm') + '</button>' :
        '<button class="btn line" data-wz="prev" style="flex:none">' + I('chevron-right', 'sm') + 'قبلی</button><button class="btn block" data-wz="issue">' + I('check', 'sm') + 'صدور شارژ</button>';
      main.appendChild(bar);
      if (st.step === 1) {
        var box = main.querySelector('#methodBox');
        var drawMethod = function () {
          var m = st.method, h = '';
          if (m === 'fixed') h = App.moneyField('base', 'مبلغ شارژ هر واحد', st.base);
          else if (m === 'area') h = App.moneyField('perM2', 'مبلغ به ازای هر متر مربع', st.perM2, { hint: 'مثلاً واحد ۱۰۰ متری × نرخ' });
          else if (m === 'persons') h = App.moneyField('perPerson', 'مبلغ به ازای هر نفر', st.perPerson);
          else if (m === 'formula') h = '<div class="small muted" style="margin:0 4px 10px">شارژ = پایه + (متراژ × نرخ متر) + (نفرات × نرخ نفر) + (پارکینگ × نرخ)</div>' + App.moneyField('base', 'مبلغ پایه‌ی هر واحد', st.base, { noWords: true }) +
            App.moneyField('perM2', 'به ازای هر متر مربع', st.perM2, { noWords: true }) + App.moneyField('perPerson', 'به ازای هر نفر', st.perPerson, { noWords: true }) + App.moneyField('perParking', 'به ازای هر پارکینگ', st.perParking, { noWords: true });
          else h = App.moneyField('total', 'مبلغ کل برای تقسیم', st.total, { hint: 'مثلاً جمع هزینه‌های پیش‌بینی‌شده‌ی ماه' }) + '<div class="field"><span class="l">مبنای تقسیم</span>' +
            App.choice('basis', [['equal', 'مساوی'], ['area', 'متراژ'], ['persons', 'نفرات'], ['mix', 'متراژ + نفرات']], st.basis) + '</div>';
          box.innerHTML = h; App.wire(box); App.wireChoices(box, function (n, v) { st[n] = v; });
        };
        drawMethod();
        App.wireChoices(main.querySelector('[data-choice=method]').parentNode, function (n, v) { read(); st.method = v; drawMethod(); });
        main.addEventListener('change', function (e) { if (e.target.dataset && e.target.dataset.date) st.date = e.target.dataset.value; });
      } else {
        main.addEventListener('input', function (e) {
          var id = e.target.dataset && e.target.dataset.ov; if (!id) return;
          var raw = U.toLatin(e.target.value).replace(/\D/g, ''), v = raw ? parseInt(raw, 10) : 0;
          e.target.value = raw ? U.group(v) : '';
          st.overrides[id] = App.fromDisplay(v);
          var total = 0, n = 0;
          App.views.charge.rows().forEach(function (r) { if (!st.exclude[r.unit.id]) { total += r.amount; n++; } });
          main.querySelector('.total-bar').innerHTML = '<span>' + n + ' واحد</span><span>جمع: ' + App.money(total) + '</span>';
        });
        main.querySelector('[name=title]').addEventListener('input', function (e) { st.title = e.target.value; });
      }
      function read() {
        ['base', 'perM2', 'perPerson', 'perParking', 'total'].forEach(function (k) { if (main.querySelector('[name=' + k + ']')) st[k] = App.val(main, k); });
        if (main.querySelector('[name=emptyPercent]')) st.emptyPercent = Math.min(100, Math.max(0, App.num(main, 'emptyPercent')));
        if (main.querySelector('[name=round]')) st.round = +main.querySelector('[name=round]').value || 1;
        var bs = main.querySelector('[data-choice=basis]'); if (bs) st.basis = bs.dataset.value;
      }
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-wz]'); if (!b) return;
        var act = b.dataset.wz;
        if (act === 'next') {
          read();
          var need = { fixed: 'base', area: 'perM2', persons: 'perPerson', split: 'total' }[st.method];
          if (need && !(st[need] > 0)) return App.invalid(main, need, 'مبلغ را وارد کنید');
          if (st.method === 'formula' && !(st.base || st.perM2 || st.perPerson || st.perParking)) return App.toast('حداقل یکی از مبالغ را وارد کنید', 'error');
          if ((st.method === 'area' || (st.method === 'split' && st.basis === 'area')) && S.b.units.some(function (u) { return !u.area; })) App.toast('توجه: متراژ برخی واحدها وارد نشده و سهم آن‌ها صفر می‌شود');
          st.overrides = {}; st.step = 2; App.refresh(); window.scrollTo(0, 0);
        } else if (act === 'prev') { st.step = 1; App.refresh(); }
        else if (act === 'issue') {
          var rows = App.views.charge.rows().filter(function (r) { return !st.exclude[r.unit.id] && r.amount > 0; });
          if (!rows.length) return App.toast('مبلغی برای صدور وجود ندارد', 'error');
          var title = (st.title || 'شارژ ' + J.periodLabel(st.period)).trim();
          var desc = { fixed: 'مبلغ ثابت', area: 'بر اساس متراژ', persons: 'بر اساس نفرات', formula: 'فرمول ترکیبی', split: 'تقسیم مبلغ کل' }[st.method];
          var bt = S.issueBatch({ kind: 'monthly', title: title, date: st.date, period: st.period, rows: rows.map(function (r) { return { unitId: r.unit.id, amount: r.amount }; }), meta: { desc: 'روش محاسبه: ' + desc } });
          // تنظیمات را برای ماه بعد نگه دار
          if (st.method !== 'split') { var ch = S.b.charge; ch.base = st.method === 'fixed' || st.method === 'formula' ? st.base : 0; ch.perM2 = st.method === 'area' || st.method === 'formula' ? st.perM2 : 0; ch.perPerson = st.method === 'persons' || st.method === 'formula' ? st.perPerson : 0; ch.perParking = st.method === 'formula' ? st.perParking : 0; }
          S.b.charge.emptyPercent = st.emptyPercent; S.b.charge.round = st.round;
          App.state.wiz = null;
          S.commit();
          App.stack.pop(); App.go('batch', { id: bt.id });
          App.toast('شارژ ' + rows.length + ' واحد صادر شد', '', { label: 'یادآوری', run: function () { App.forms.remindMany(rows.map(function (r) { return r.unit.id; })); } });
        }
      });
    },
    handlers: function () {
      return {
        month: function (el) {
          var st = App.state.wiz;
          App.monthPicker(st.period).then(function (p) {
            if (!p) return;
            st.period = p; st.title = '';
            var pp = J.periodParts(p);
            if (p !== J.currentPeriod()) st.date = J.make(pp.jy, pp.jm, 1);
            App.refresh();
          });
        },
        toggle: function (el, id) {
          var st = App.state.wiz;
          if (st.exclude[id]) delete st.exclude[id]; else st.exclude[id] = true;
          App.refresh();
        },
        bulk: function () { App.forms.bulkUnits(); }
      };
    }
  };
  // هر بار که صفحه‌ی صدور شارژ از نو باز شود، فرم تازه باشد
  var origGo = App.go;
  App.go = function (route, params, replace) {
    if (route === 'charge') App.state.wiz = null;
    return origGo(route, params, replace);
  };
})();
