/* سرایار — ساکنین و مجمع: نظرسنجی، صورتجلسه، اسناد و نامه‌ها، مقررات، شفافیت، نسخه‌ی هیئت مدیره، چند ساختمان، چک‌لیست شروع */
(function () {
  'use strict';
  var U = window.U, J = U.J, S = window.S, App = window.App, esc = U.esc, I = App.icon;
  var V = App.views, F = App.forms;
  function mt(v) { return App.moneyText(v); }
  function fa(n) { return U.toFa(n); }
  function unitPicker(filter) {
    return new Promise(function (resolve) {
      var units = S.unitsSorted().filter(filter || function () { return true; }), picked = null, bal = S.balances();
      if (!units.length) { App.toast('واحدی با این شرایط نیست'); resolve(null); return; }
      var ctl = App.sheet({
        title: 'انتخاب واحد',
        body: '<div class="list">' + units.map(function (u) {
          var b = bal[u.id].total, oc = S.occupant(u);
          return '<button class="item" data-u="' + u.id + '"><span class="unit-badge ' + (b > 0 ? 'debt' : '') + '">' + esc(u.no) + '</span><span class="grow"><span class="t">' + esc(oc.name || S.unitTitle(u)) + '</span><br><span class="s">' + esc(oc.role) + '</span></span>' +
            (b ? '<span class="amt ' + (b > 0 ? 'neg' : 'pos') + '">' + App.money(Math.abs(b)) + '</span>' : '<span class="s pos">تسویه</span>') + '</button>';
        }).join('') + '</div>',
        onClose: function () { resolve(picked); }
      });
      ctl.body.addEventListener('click', function (e) { var b = e.target.closest('[data-u]'); if (b) { picked = b.dataset.u; ctl.close(); } });
    });
  }
  App.unitPicker = unitPicker;

  /* =====================================================================
     نظرسنجی
     ===================================================================== */
  V.polls = {
    def: function () { return { title: 'نظرسنجی‌ها', fab: { icon: 'plus', label: 'نظرسنجی جدید', run: function () { F.poll(null); } } }; },
    render: function () {
      var list = S.b.polls.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      if (!list.length) return App.emptyState('vote', 'نظرسنجی ندارید', 'برای تصمیم‌های ساختمان (رنگ راه‌پله، تعویض درب، ساعت نظافت…) نظر واحدها را بپرسید. نتیجه بر اساس تعداد واحد یا متراژ محاسبه می‌شود.');
      return '<div class="list">' + list.map(function (p) {
        var r = S.pollResults(p);
        return '<button class="item" data-act="open" data-id="' + p.id + '"><span class="ic-soft ' + (p.closed ? 'c-muted' : 'c-primary') + '">' + I('vote', 'sm') + '</span><span class="grow"><span class="t">' + esc(p.title) + '</span><br><span class="s">' +
          (p.closed ? 'بسته شده' : 'در جریان') + '، ' + fa(r.votedUnits) + ' از ' + fa(r.totalUnits) + ' واحد رأی داده‌اند' + (r.winner >= 0 ? '، پیشتاز: ' + esc(p.options[r.winner]) : '') + '</span></span>' + I('chevron-left', 'sm') + '</button>';
      }).join('') + '</div>';
    },
    handlers: function () { return { open: function (el, id) { App.go('poll', { id: id }); } }; }
  };
  V.poll = {
    def: function (p) {
      var x = S.byId(S.b.polls, p.id);
      return {
        title: x ? x.title : 'نظرسنجی', sub: x ? (x.closed ? 'بسته شده' : 'در جریان') : '',
        actions: x ? [{ id: 'share', icon: 'share-2', ro: true, run: function () { V.poll.shareMenu(x); } }, { id: 'more', icon: 'ellipsis-vertical', run: function () {
          App.menu(x.title, [
            { icon: x.closed ? 'lock-open' : 'lock', label: x.closed ? 'باز کردن دوباره' : 'بستن نظرسنجی', run: function () { x.closed = !x.closed; S.log((x.closed ? 'بستن' : 'باز کردن') + ' نظرسنجی «' + x.title + '»'); F.done(x.closed ? 'نظرسنجی بسته شد' : 'باز شد'); } },
            { icon: 'pencil', label: 'ویرایش', run: function () { F.poll(x.id); } },
            { icon: 'trash-2', label: 'حذف نظرسنجی', danger: true, run: function () { App.back(); App.undoable('نظرسنجی حذف شد', function () { S.b.polls = S.b.polls.filter(function (y) { return y.id !== x.id; }); }); } }
          ]);
        } }] : []
      };
    },
    shareMenu: function (x) {
      App.menu('اشتراک نظرسنجی', [
        { icon: 'send', label: 'ارسال سؤال در گروه ساختمان', sub: 'با گزینه‌های شماره‌دار', run: function () { App.shareText(App.print.pollAsk(x.id)); } },
        { icon: 'message-square-text', label: 'پیامک سؤال به ساکنین', run: function () {
          var phones = []; S.b.units.forEach(function (u) { var oc = S.occupant(u); if (oc.phone && u.status !== 'empty') phones.push(oc.phone); });
          App.sms(phones, App.print.pollAsk(x.id));
        } },
        { icon: 'chart-column', label: 'ارسال نتیجه', run: function () { App.shareText(App.print.pollText(x.id)); } },
        { icon: 'printer', label: 'چاپ نتیجه', run: function () { App.print.poll(x.id); } }
      ]);
    },
    render: function (p) {
      var x = S.byId(S.b.polls, p.id);
      if (!x) return App.emptyState('vote', 'پیدا نشد', '');
      var r = S.pollResults(x), ro = App.ro() || x.closed;
      var key = x.weight === 'area' ? 'pctArea' : 'pct';
      var h = '<div class="card"><div class="small muted">' + esc(J.label(x.date)) + ' — وزن رأی: ' + (x.weight === 'area' ? 'متراژ واحد' : 'هر واحد یک رأی') + '</div><b style="display:block;margin:6px 0 12px;line-height:1.9">' + esc(x.question || x.title) + '</b>' +
        r.options.map(function (o, i) {
          return '<div class="poll-opt' + (r.winner === i ? ' win' : '') + '"><div class="row between"><b>' + esc(o.label) + '</b><span class="small"><b>' + fa(o[key]) + '٪</b> <span class="muted">(' + fa(o.count) + ' واحد' + (x.weight === 'area' ? '، ' + fa(o.area) + ' متر' : '') + ')</span></span></div>' +
            '<div class="progress"><i style="width:' + o[key] + '%"></i></div></div>';
        }).join('') +
        '<div class="row between small muted" style="margin-top:12px"><span>مشارکت: ' + fa(r.votedUnits) + ' از ' + fa(r.totalUnits) + ' واحد (' + fa(r.participation) + '٪)</span><span>متراژ: ' + fa(r.participationArea) + '٪</span></div></div>';
      h += '<div class="section-title"><h2>رأی واحدها</h2>' + (ro ? '' : '<span class="small muted">گزینه‌ی هر واحد را بزنید</span>') + '</div><div class="list">' + S.unitsSorted().map(function (u) {
        var v = x.votes[u.id];
        return '<div class="item vote-row"><span class="unit-badge" style="width:36px;height:36px;font-size:13px">' + esc(u.no) + '</span><span class="grow small ellipsis">' + esc(S.occupant(u).name || S.unitTitle(u)) + '</span>' +
          '<div class="vote-opts">' + x.options.map(function (o, i) {
            return '<button class="' + (v === i ? 'on' : '') + '" data-act="vote" data-id="' + u.id + '" data-o="' + i + '"' + (ro ? ' disabled' : '') + '>' + esc(o.length > 8 ? fa(i + 1) : o) + '</button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>';
      if (x.options.some(function (o) { return o.length > 8; })) h += '<div class="small muted" style="margin:10px 4px">' + x.options.map(function (o, i) { return fa(i + 1) + ': ' + esc(o); }).join('، ') + '</div>';
      return h;
    },
    handlers: function (p) {
      return {
        vote: function (el, uid) {
          if (!App.guard()) return;
          var x = S.byId(S.b.polls, p.id), o = +el.dataset.o;
          if (x.closed) return;
          if (x.votes[uid] === o) delete x.votes[uid]; else x.votes[uid] = o;
          S.commit(); App.refresh();
        }
      };
    }
  };
  F.poll = F.guarded(function (id) {
    var x = id ? S.byId(S.b.polls, id) : null;
    var opts = x ? x.options.slice() : ['موافقم', 'مخالفم', 'ممتنع'];
    var ctl = App.sheet({
      title: x ? 'ویرایش نظرسنجی' : 'نظرسنجی جدید',
      body: App.field('title', 'عنوان کوتاه', x ? x.title : '', { placeholder: 'مثلاً رنگ‌آمیزی راه‌پله' }) + App.textArea('question', 'متن سؤال', x ? x.question : '', { rows: 3 }) +
        '<div class="field"><span class="l">گزینه‌ها</span><div id="opts"></div><button type="button" class="btn sm line" data-act="addopt" style="margin-top:6px">' + I('plus', 'xs') + 'گزینه‌ی دیگر</button></div>' +
        '<div class="field"><span class="l">وزن رأی</span>' + App.choice('weight', [['unit', 'هر واحد یک رأی'], ['area', 'به نسبت متراژ']], x ? x.weight : 'unit') + '</div>' + App.dateField('date', 'تاریخ', x ? x.date : J.today()),
      footer: F.saveFooter(x ? 'ذخیره' : 'ساخت نظرسنجی'),
      handlers: {
        addopt: function () { read(); if (opts.length < 8) { opts.push(''); draw(); } },
        delopt: function (el, i) { read(); if (opts.length > 2) { opts.splice(+i, 1); draw(); } },
        save: function (el, i, e, c) {
          read();
          var r = c.el, title = App.val(r, 'title'), clean = opts.map(function (o) { return o.trim(); }).filter(Boolean);
          if (!title) return App.invalid(r, 'title', 'عنوان را وارد کنید');
          if (clean.length < 2) return App.toast('حداقل دو گزینه لازم است', 'error');
          var data = { title: title, question: App.val(r, 'question') || title, options: clean, weight: App.val(r, 'weight'), date: App.val(r, 'date') };
          if (x) {
            if (x.options.length !== clean.length) Object.keys(x.votes).forEach(function (k) { if (x.votes[k] >= clean.length) delete x.votes[k]; });
            for (var k in data) x[k] = data[k];
          } else { data.id = U.uid(); data.votes = {}; data.closed = false; S.b.polls.push(data); }
          S.log((x ? 'ویرایش نظرسنجی «' : 'نظرسنجی تازه «') + title + '»');
          c.close(true); S.commit();
          if (!x) { App.go('poll', { id: data.id }); setTimeout(function () { V.poll.shareMenu(data); }, 350); } else App.refresh();
        }
      }
    });
    function read() { Array.prototype.forEach.call(ctl.el.querySelectorAll('[data-opt]'), function (inp) { opts[+inp.dataset.opt] = inp.value; }); }
    function draw() {
      ctl.el.querySelector('#opts').innerHTML = opts.map(function (o, i) {
        return '<div class="row" style="gap:6px;margin-bottom:6px"><input class="input" data-opt="' + i + '" value="' + esc(o) + '" placeholder="گزینه‌ی ' + fa(i + 1) + '">' + (opts.length > 2 ? '<button type="button" class="icon-btn" data-act="delopt" data-id="' + i + '">' + I('x', 'sm') + '</button>' : '') + '</div>';
      }).join('');
    }
    draw(); App.wireChoices(ctl.el);
  });

  /* =====================================================================
     مجمع عمومی و صورتجلسه
     ===================================================================== */
  V.meetings = {
    def: function () { return { title: 'مجمع عمومی و صورتجلسه', fab: { icon: 'plus', label: 'صورتجلسه‌ی جدید', run: function () { F.meeting(null); } } }; },
    render: function () {
      var list = S.b.meetings.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      var h = '<div class="info-box" style="margin-bottom:14px">' + I('info', 'sm') + '<span>حاضرین را علامت بزنید تا حضور بر اساس تعداد واحد و متراژ محاسبه شود؛ مصوبات را بنویسید و صورتجلسه‌ی آماده‌ی امضا را چاپ کنید. حد نصاب رسمی را طبق قانون تملک آپارتمان‌ها و آیین‌نامه‌ی ساختمان بررسی کنید.</span></div>';
      if (!list.length) return h + App.emptyState('users', 'صورتجلسه‌ای ثبت نشده', '', App.ro() ? '' : '<button class="btn" data-act="new">' + I('plus', 'sm') + 'صورتجلسه‌ی جدید</button>');
      return h + '<div class="list">' + list.map(function (m) {
        var q = S.quorum(m.present);
        return '<button class="item" data-act="open" data-id="' + m.id + '"><span class="ic-soft c-primary">' + I('users', 'sm') + '</span><span class="grow"><span class="t">' + esc(m.title || 'مجمع عمومی') + '</span><br><span class="s">' + esc(J.label(m.date)) + '، حضور ' + fa(q.present) + ' واحد (' + fa(q.pct) + '٪ تعداد، ' + fa(q.pctArea) + '٪ متراژ)</span></span>' + I('chevron-left', 'sm') + '</button>';
      }).join('') + '</div>';
    },
    handlers: function () {
      return {
        new: function () { F.meeting(null); },
        open: function (el, id) {
          var m = S.byId(S.b.meetings, id);
          App.menu(m.title || 'مجمع عمومی', [
            { icon: 'printer', label: 'چاپ صورتجلسه', sub: 'با جدول حضور و محل امضا', run: function () { App.print.minutes(id); } },
            { icon: 'share-2', label: 'ارسال متن مصوبات', run: function () { App.shareText(App.print.minutesText(id)); } },
            { icon: 'pencil', label: 'ویرایش', run: function () { F.meeting(id); } },
            { icon: 'trash-2', label: 'حذف', danger: true, run: function () { App.undoable('صورتجلسه حذف شد', function () { S.b.meetings = S.b.meetings.filter(function (x) { return x.id !== id; }); }); } }
          ]);
        }
      };
    }
  };
  F.meeting = F.guarded(function (id) {
    var m = id ? S.byId(S.b.meetings, id) : null, present = {};
    (m ? m.present : []).forEach(function (u) { present[u] = true; });
    var ctl = App.sheet({
      title: m ? 'ویرایش صورتجلسه' : 'صورتجلسه‌ی مجمع', full: true,
      body: '<div class="field"><span class="l">نوع مجمع</span>' + App.choice('kind', [['ordinary', 'عمومی عادی'], ['extra', 'عمومی فوق‌العاده'], ['board', 'جلسه‌ی هیئت مدیره']], m ? m.kind : 'ordinary') + '</div>' +
        '<div class="grid2">' + App.dateField('date', 'تاریخ', m ? m.date : J.today()) + App.field('time', 'ساعت', m ? m.time : '۱۸:۰۰') + '</div>' + App.field('place', 'محل برگزاری', m ? m.place : 'لابی ساختمان') +
        '<div class="field"><span class="l">حاضرین</span><div class="row" style="gap:6px;margin-bottom:8px"><button type="button" class="btn sm soft" data-act="all">همه</button><button type="button" class="btn sm line" data-act="none">هیچ‌کدام</button><span class="grow"></span><span class="small" id="qsum"></span></div><div class="chips-grid" id="pres"></div></div>' +
        '<div class="grid2">' + App.field('chair', 'رئیس جلسه', m ? m.chair : '') + App.field('secretary', 'منشی جلسه', m ? m.secretary : '') + '</div>' +
        App.textArea('agenda', 'دستور جلسه', m ? m.agenda : '۱. گزارش مالی مدیر\n۲. تصویب بودجه و شارژ سال جدید\n۳. انتخاب هیئت مدیره و بازرس', { rows: 4 }) +
        App.textArea('decisions', 'مصوبات', m ? m.decisions : '', { rows: 6, placeholder: 'مثلاً: ۱. شارژ ماهانه از فروردین بر اساس متراژ، هر متر … تومان تعیین شد.' }) +
        App.textArea('board', 'هیئت مدیره و بازرس منتخب (اختیاری)', m ? m.board : '', { rows: 2 }),
      footer: F.saveFooter(m ? 'ذخیره' : 'ثبت صورتجلسه'),
      handlers: {
        all: function () { S.b.units.forEach(function (u) { present[u.id] = true; }); draw(); },
        none: function () { present = {}; draw(); },
        tog: function (el, uid) { if (present[uid]) delete present[uid]; else present[uid] = true; draw(); },
        save: function (el, i, e, c) {
          var r = c.el, kind = App.val(r, 'kind');
          var data = { kind: kind, title: { ordinary: 'مجمع عمومی عادی', extra: 'مجمع عمومی فوق‌العاده', board: 'جلسه‌ی هیئت مدیره' }[kind], date: App.val(r, 'date'), time: App.val(r, 'time'), place: App.val(r, 'place'),
            present: Object.keys(present).filter(function (k) { return S.unit(k); }), chair: App.val(r, 'chair'), secretary: App.val(r, 'secretary'), agenda: App.val(r, 'agenda'), decisions: App.val(r, 'decisions'), board: App.val(r, 'board') };
          if (m) { for (var k in data) m[k] = data[k]; } else { data.id = U.uid(); data.createdAt = Date.now(); S.b.meetings.push(data); }
          S.log((m ? 'ویرایش صورتجلسه‌ی ' : 'ثبت صورتجلسه‌ی ') + data.title + ' ' + data.date);
          c.close(true); F.done('صورتجلسه ذخیره شد');
          var mid = m ? m.id : data.id;
          App.toast('صورتجلسه ذخیره شد', '', { label: 'چاپ', run: function () { App.print.minutes(mid); } });
        }
      }
    });
    function draw() {
      ctl.el.querySelector('#pres').innerHTML = S.unitsSorted().map(function (u) {
        return '<button type="button" class="pchip ' + (present[u.id] ? 'on' : '') + '" data-act="tog" data-id="' + u.id + '">' + esc(u.no) + '</button>';
      }).join('');
      var q = S.quorum(Object.keys(present));
      ctl.el.querySelector('#qsum').innerHTML = fa(q.present) + ' از ' + fa(q.total) + ' واحد — <b>' + fa(q.pct) + '٪</b> تعداد، <b>' + fa(q.pctArea) + '٪</b> متراژ';
    }
    draw(); App.wireChoices(ctl.el);
  });

  /* =====================================================================
     اسناد و نامه‌ها
     ===================================================================== */
  var DISCLAIMER = 'متن‌ها نمونه هستند و جایگزین مشاوره‌ی حقوقی نیستند.';
  V.docs = {
    def: function () { return { title: 'اسناد و نامه‌ها', sub: 'آماده‌ی چاپ و امضا' }; },
    render: function () {
      function it(act, icon, cls, t, s) {
        return '<button class="item" data-act="' + act + '"><span class="ic-soft ' + cls + '">' + I(icon, 'sm') + '</span><span class="grow"><span class="t">' + t + '</span><br><span class="s">' + s + '</span></span>' + I('chevron-left', 'sm') + '</button>';
      }
      return '<div class="group-h">حساب واحدها</div><div class="list">' +
        it('settle', 'badge-check', 'c-success', 'مفاصاحساب (گواهی تسویه)', 'هنگام فروش، تخلیه یا جابه‌جایی مستأجر') +
        it('stmt', 'file-text', 'c-primary', 'صورتحساب واحد', 'ریز شارژها و پرداخت‌ها با مانده') + '</div>' +
        '<div class="group-h">پیگیری بدهی</div><div class="list">' +
        it('warn', 'mail-warning', 'c-accent', 'اخطار کتبی پرداخت بدهی', 'با مهلت ۱۰ روزه؛ سابقه‌اش ثبت می‌شود') +
        it('demand', 'scale', 'c-danger', 'متن پیشنهادی اظهارنامه', 'بر اساس ماده‌ی ۱۰ مکرر قانون تملک آپارتمان‌ها') +
        it('cut', 'plug-zap', 'c-danger', 'اعلام قطع خدمات مشترک', 'پس از پایان مهلت اخطار') +
        (S.b.warnings.length ? it('warnlist', 'history', 'c-muted', 'سابقه‌ی اخطارها', fa(S.b.warnings.length) + ' اخطار ثبت‌شده') : '') + '</div>' +
        '<div class="group-h">ساختمان</div><div class="list">' +
        it('meetings', 'users', 'c-primary', 'صورتجلسه‌ی مجمع عمومی', 'حضور بر اساس تعداد و متراژ، محل امضا') +
        it('rules', 'scroll-text', 'c-info', 'آیین‌نامه و مقررات داخلی', 'متن پیشنهادی قابل ویرایش برای تصویب') +
        it('poster', 'qr-code', 'c-info', 'پوستر پرداخت شارژ', 'شماره کارت، شبا و کد QR برای تابلو') + '</div>' +
        '<div class="small muted center" style="margin-top:14px">' + I('info', 'xs') + ' ' + DISCLAIMER + '</div>';
    },
    handlers: function () {
      var bal = function (u) { return S.balance(u.id); };
      return {
        settle: function () {
          unitPicker().then(function (id) {
            if (!id) return;
            var d = S.balance(id);
            if (d > 0) App.confirm('این واحد بدهکار است', 'واحد ' + S.unit(id).no + ' هنوز ' + mt(d) + ' بدهی دارد و مفاصاحساب فقط برای واحد تسویه صادر می‌شود. صورتحساب بدهی چاپ شود؟', 'چاپ صورتحساب').then(function (ok) { if (ok) App.print.statement(id); });
            else F.settlement(id);
          });
        },
        stmt: function () { unitPicker().then(function (id) { if (id) App.print.statement(id); }); },
        warn: function () { if (!App.guard()) return; unitPicker(function (u) { return bal(u) > 0; }).then(function (id) { if (id) F.warning(id); }); },
        demand: function () { unitPicker(function (u) { return bal(u) > 0; }).then(function (id) { if (id) F.demandText(id); }); },
        cut: function () {
          unitPicker(function (u) { return bal(u) > 0; }).then(function (id) {
            if (!id) return;
            var w = S.warningsOf(id)[0], today = J.today();
            if (!w) App.confirm('اخطاری ثبت نشده', 'برای این واحد هنوز اخطار کتبی ثبت نشده است. طبق قانون، قطع خدمات پس از ابلاغ اخطار و گذشت ۱۰ روز ممکن است. ادامه می‌دهید؟', 'ادامه').then(function (ok) { if (ok) App.print.serviceCut(id); });
            else if (J.diffDays(w.date, today) < 10) App.alert('مهلت هنوز تمام نشده', 'اخطار در ' + J.label(w.date) + ' صادر شده و مهلت ۱۰ روزه‌ی آن ' + J.label(J.addDays(w.date, 10)) + ' تمام می‌شود.');
            else App.print.serviceCut(id);
          });
        },
        warnlist: function () { App.go('warnings'); },
        meetings: function () { App.go('meetings'); },
        rules: function () { App.go('rules'); },
        poster: function () { App.go('paylink'); }
      };
    }
  };
  F.settlement = function (unitId) {
    var u = S.unit(unitId), oc = S.occupant(u);
    var ctl = App.sheet({
      title: 'مفاصاحساب ' + S.unitTitle(u),
      body: '<div class="info-box" style="margin-bottom:14px">' + I('badge-check', 'sm') + '<span>حساب این واحد تا امروز تسویه است. مشخصات زیر روی گواهی چاپ می‌شود.</span></div>' +
        '<div class="field"><span class="l">دلیل صدور</span>' + App.choice('reason', [['sale', 'فروش واحد'], ['move', 'تخلیه‌ی مستأجر'], ['other', 'سایر']], u.status === 'tenant' ? 'move' : 'sale') + '</div>' +
        App.field('person', 'به نام', oc.name) + App.field('extra', 'توضیحات (اختیاری)', '', { placeholder: 'مثلاً کلید انباری تحویل شد' }),
      footer: '<div class="btn-row"><button class="btn" data-act="print">' + I('printer', 'sm') + 'چاپ گواهی</button></div>',
      handlers: {
        print: function (el, i, e, c) {
          var r = c.el;
          App.print.settlement(unitId, { reason: App.val(r, 'reason'), person: App.val(r, 'person'), extra: App.val(r, 'extra') });
          S.log('صدور مفاصاحساب واحد ' + u.no);
          S.save();
        }
      }
    });
    App.wireChoices(ctl.el);
  };
  F.warning = F.guarded(function (unitId) {
    var u = S.unit(unitId), debt = S.balance(unitId), prev = S.warningsOf(unitId);
    var ctl = App.sheet({
      title: 'اخطار کتبی ' + S.unitTitle(u),
      body: '<div class="card flat"><dl class="kv"><dt>بدهی فعلی</dt><dd class="neg">' + esc(mt(debt)) + '</dd>' + (prev.length ? '<dt>آخرین اخطار</dt><dd>' + esc(J.label(prev[0].date)) + '</dd>' : '') + '</dl></div>' +
        '<div class="field" style="margin-top:12px"><span class="l">نوع اخطار</span>' + App.choice('kind', [['first', 'اخطار اول'], ['final', 'اخطار نهایی']], prev.length ? 'final' : 'first') + '</div>' +
        '<div class="field"><span class="l">خطاب به</span>' + App.choice('to', u.status === 'tenant' && u.owner.name ? [['resident', 'ساکن (مستأجر)'], ['owner', 'مالک'], ['both', 'هر دو']] : [['resident', S.occupant(u).role]], 'resident') + '</div>' +
        App.numField('days', 'مهلت پرداخت (روز)', 10, { hint: 'قانون، مهلت ۱۰ روزه پس از ابلاغ را پیش‌بینی کرده است' }) +
        '<div class="small muted" style="margin:0 4px">' + I('info', 'xs') + ' ' + DISCLAIMER + ' اخطار رسمی قانونی (اظهارنامه) از طریق دفاتر خدمات الکترونیک قضایی ارسال می‌شود.</div>',
      footer: '<div class="btn-row"><button class="btn" data-act="print">' + I('printer', 'sm') + 'ثبت و چاپ</button><button class="btn soft" data-act="share">' + I('send', 'sm') + 'ثبت و ارسال متن</button></div>',
      handlers: {
        print: function (el, i, e, c) { go(c, true); },
        share: function (el, i, e, c) { go(c, false); }
      }
    });
    App.wireChoices(ctl.el);
    function go(c, print) {
      var r = c.el, days = Math.max(1, Math.min(60, Math.round(App.num(r, 'days')) || 10));
      var w = { id: U.uid(), unitId: unitId, date: J.today(), amount: debt, kind: App.val(r, 'kind'), to: App.val(r, 'to'), days: days, due: J.addDays(J.today(), days) };
      S.b.warnings.push(w);
      S.log('اخطار ' + (w.kind === 'final' ? 'نهایی' : 'اول') + ' به واحد ' + u.no + ' برای ' + mt(debt));
      S.commit();
      if (print) App.print.warning(w.id); else App.shareText(App.print.warningText(w.id));
      c.close(true); App.refresh();
    }
  });
  F.demandText = function (unitId) {
    var text = App.print.demandText(unitId);
    App.sheet({
      title: 'متن پیشنهادی اظهارنامه',
      body: '<div class="note-box" style="margin-bottom:12px">' + I('scale', 'sm') + '<span>اظهارنامه‌ی رسمی از طریق دفاتر خدمات الکترونیک قضایی یا سامانه‌ی ثنا ثبت و ابلاغ می‌شود. این متن را به‌عنوان پیش‌نویس همراه صورت‌حساب بدهی ببرید. ' + DISCLAIMER + '</span></div>' +
        '<textarea class="input" rows="14" readonly style="line-height:2">' + esc(text) + '</textarea>',
      footer: '<div class="btn-row"><button class="btn" data-act="copy">' + I('copy', 'sm') + 'کپی متن</button><button class="btn soft" data-act="stmt">' + I('file-text', 'sm') + 'صورتحساب پیوست</button></div>',
      handlers: { copy: function () { App.copy(text); }, stmt: function () { App.print.statement(unitId); } }
    });
  };
  V.warnings = {
    def: function () { return { title: 'سابقه‌ی اخطارها' }; },
    render: function () {
      var list = S.b.warnings.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }), today = J.today();
      if (!list.length) return App.emptyState('mail-warning', 'اخطاری ثبت نشده', '');
      return '<div class="list">' + list.map(function (w) {
        var u = S.unit(w.unitId), left = J.diffDays(today, w.due || J.addDays(w.date, 10));
        return '<div class="item"><span class="unit-badge debt">' + esc(u ? u.no : '?') + '</span><span class="grow"><span class="t">' + (w.kind === 'final' ? 'اخطار نهایی' : 'اخطار اول') + ' — ' + esc(mt(w.amount)) + '</span><br><span class="s">' + esc(J.label(w.date)) + '، ' +
          (left > 0 ? 'مهلت: ' + fa(left) + ' روز دیگر' : '<b class="neg">مهلت تمام شده</b>') + '</span></span><button class="icon-btn" data-act="print" data-id="' + w.id + '">' + I('printer', 'sm') + '</button></div>';
      }).join('') + '</div>';
    },
    handlers: function () { return { print: function (el, id) { App.print.warning(id); } }; }
  };

  /* ---------- آیین‌نامه ---------- */
  var RULES_TPL = [
    '۱. ساعات استراحت: از ساعت ۲۲ تا ۷ صبح و ۱۴ تا ۱۶ از ایجاد سروصدا، تعمیرات پرسروصدا و جابه‌جایی وسایل سنگین خودداری شود.',
    '۲. اسباب‌کشی: زمان اسباب‌کشی دست‌کم ۲۴ ساعت قبل به مدیر ساختمان اطلاع داده شود و دیواره‌ی آسانسور محافظت شود. خسارت وارده بر عهده‌ی واحد مربوط است.',
    '۳. پارکینگ: هر واحد فقط در جای پارک اختصاصی خود توقف کند. پارک در مسیر تردد و جلوی درب ورودی ممنوع است.',
    '۴. زباله: زباله فقط در ساعات تعیین‌شده و در کیسه‌ی بسته به محل مخصوص برده شود. گذاشتن زباله در راه‌پله و پاگرد ممنوع است.',
    '۵. مشاعات: قرار دادن وسایل شخصی (کفش، دوچرخه، گلدان و…) در راه‌پله، لابی و پشت‌بام ممنوع است.',
    '۶. نما و پشت‌بام: نصب هرگونه وسیله روی نما، پنجره‌ها و پشت‌بام (ماهواره، کولر، تابلو) با هماهنگی مدیریت انجام شود.',
    '۷. حیوانات خانگی: نگهداری حیوان خانگی نباید موجب آزار همسایگان و آلودگی مشاعات شود.',
    '۸. شارژ: شارژ ماهانه تا مهلت اعلام‌شده پرداخت شود. تأخیر، مشمول مقررات مصوب مجمع (از جمله جریمه‌ی دیرکرد) است.',
    '۹. مستأجرین: مالکین موظف‌اند پیش از سکونت مستأجر، مدیریت را مطلع و نسخه‌ای از این مقررات را به مستأجر تحویل دهند.',
    '۱۰. تعمیرات داخل واحد: تعمیرات اساسی در روزهای غیرتعطیل و بین ساعت ۸ تا ۱۸ انجام شود.'
  ].join('\n');
  V.rules = {
    def: function () {
      return { title: 'آیین‌نامه و مقررات داخلی', actions: S.b.rules ? [{ id: 'print', icon: 'printer', ro: true, run: function () { App.print.rules(); } }, { id: 'share', icon: 'share-2', ro: true, run: function () { App.shareText(App.print.rulesText()); } }] : [] };
    },
    render: function () {
      var b = S.b;
      if (!b.rules) return App.emptyState('scroll-text', 'مقررات ساختمان نوشته نشده', 'یک متن پیشنهادی آماده داریم که می‌توانید ویرایش کنید، در مجمع عمومی به تصویب برسانید و برای ساکنین بفرستید یا در تابلو نصب کنید.',
        App.ro() ? '' : '<button class="btn" data-act="tpl">' + I('sparkles', 'sm') + 'استفاده از متن پیشنهادی</button>');
      return '<div class="card"><div class="notice-body" style="line-height:2.1">' + esc(b.rules) + '</div></div>' + (App.ro() ? '' : '<button class="btn block soft" data-act="edit">' + I('pencil', 'sm') + 'ویرایش متن</button>') +
        '<div class="small muted center" style="margin-top:12px">' + I('info', 'xs') + ' متن پیشنهادی است و باید در مجمع عمومی ساختمان تصویب شود.</div>';
    },
    handlers: function () {
      function edit(text) {
        App.sheet({
          title: 'مقررات داخلی ساختمان', full: true,
          body: App.textArea('rules', 'متن مقررات', text, { rows: 22 }),
          footer: F.saveFooter('ذخیره'),
          handlers: { save: function (el, i, e, c) { S.b.rules = App.val(c.el, 'rules'); S.log('ویرایش مقررات داخلی'); c.close(true); F.done('ذخیره شد'); } }
        });
      }
      return {
        tpl: function () { if (App.guard()) edit(RULES_TPL); },
        edit: function () { if (App.guard()) edit(S.b.rules); }
      };
    }
  };

  /* =====================================================================
     گزارش شفافیت (با عکس فاکتورها)
     ===================================================================== */
  V.transparency = {
    def: function () {
      return { title: 'گزارش شفافیت', sub: 'هزینه‌ها با عکس فاکتور', actions: [{ id: 'print', icon: 'printer', ro: true, run: function () { var r = V.transparency.range(); App.print.transparency(r.from, r.to, r.label); } }] };
    },
    range: function () { var p = App.state.trPeriod || J.currentPeriod(), r = S.periodRange(p); r.label = J.periodLabel(p); return r; },
    render: function () {
      var r = V.transparency.range(), sm = S.summary(r.from, r.to);
      var ex = S.txSorted(function (t) { return t.type === 'expense' && S.inRange(t, r.from, r.to); });
      var withPh = ex.filter(function (t) { return t.att && t.att.length; }).length;
      var h = '<div class="month-nav"><button class="icon-btn" data-act="prev">' + I('chevron-right') + '</button><button class="m" data-act="month">' + esc(r.label) + ' ' + I('chevron-down', 'xs') + '</button><button class="icon-btn" data-act="next">' + I('chevron-left') + '</button></div>';
      h += '<div class="stats" style="grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:12px"><div class="stat"><div class="l">دریافتی</div><div class="v pos" style="font-size:15px">' + App.moneyShort(sm.payments + sm.income) + '</div></div>' +
        '<div class="stat"><div class="l">هزینه</div><div class="v neg" style="font-size:15px">' + App.moneyShort(sm.expense) + '</div></div><div class="stat"><div class="l">موجودی</div><div class="v" style="font-size:15px">' + App.moneyShort(sm.closing) + '</div></div></div>';
      if (!ex.length) return h + App.emptyState('receipt-text', 'هزینه‌ای در این ماه نیست', '');
      h += '<div class="small muted" style="margin:0 4px 8px">' + fa(ex.length) + ' هزینه، ' + fa(withPh) + ' مورد با عکس فاکتور' + (withPh < ex.length && !App.ro() ? ' — برای افزودن عکس روی هر هزینه بزنید' : '') + '</div>';
      h += ex.map(function (t) {
        var c = S.cat(t.category);
        return '<div class="card tr-item" data-act="tx" data-id="' + t.id + '"><div class="row"><span class="ic-soft" style="background:' + c.color + '1f;color:' + c.color + '">' + I(c.icon || 'tag', 'sm') + '</span><span class="grow"><b>' + esc(t.title) + '</b><br><span class="small muted">' + esc(c.name) + '، ' + esc(J.short(t.date)) + (t.vendor ? '، ' + esc(t.vendor) : '') + '</span></span><b class="neg">' + App.money(t.amount) + '</b></div>' +
          (t.att && t.att.length ? '<div class="photos sm">' + t.att.map(function (a) { return '<span class="ph" style="background-image:url(\'' + App.att.url(a) + '\')"></span>'; }).join('') + '</div>' : '<div class="tiny faint" style="margin-top:6px">' + I('image-off', 'xs') + ' بدون عکس فاکتور</div>') + '</div>';
      }).join('');
      h += '<div class="btn-row wrap" style="margin-top:8px"><button class="btn" data-act="print">' + I('printer', 'sm') + 'چاپ / PDF</button><button class="btn soft" data-act="img">' + I('image', 'sm') + 'تصویر برای گروه</button></div>';
      return h;
    },
    handlers: function () {
      return {
        prev: function () { App.state.trPeriod = J.periodShift(App.state.trPeriod || J.currentPeriod(), -1); App.refresh(); },
        next: function () { App.state.trPeriod = J.periodShift(App.state.trPeriod || J.currentPeriod(), 1); App.refresh(); },
        month: function () { App.monthPicker(App.state.trPeriod || J.currentPeriod()).then(function (p) { if (p) { App.state.trPeriod = p; App.refresh(); } }); },
        tx: function (el, id) { F.txDetail(id); },
        print: function () { var r = V.transparency.range(); App.print.transparency(r.from, r.to, r.label); },
        img: function () { var r = V.transparency.range(); App.print.shareReportImage(r.from, r.to, r.label); }
      };
    }
  };

  /* =====================================================================
     نسخه‌ی فقط‌خواندنی برای هیئت مدیره و بازرس
     ===================================================================== */
  F.shareSnapshot = function () {
    var b = S.b;
    if (b.readonly) { App.toast('این خودش نسخه‌ی فقط‌خواندنی است'); return; }
    App.sheet({
      title: 'نسخه‌ی هیئت مدیره و بازرس',
      body: '<div class="center" style="margin:6px 0 14px"><span class="ic-soft c-primary" style="width:64px;height:64px;border-radius:20px">' + I('eye', 'lg') + '</span></div>' +
        '<div class="small" style="line-height:2.1">یک فایل از حساب‌های «' + esc(b.name) + '» ساخته می‌شود که می‌توانید در تلگرام، واتس‌اپ، ایتا یا بله برای اعضای هیئت مدیره یا بازرس بفرستید.<br>' +
        I('check', 'xs') + ' گیرنده با باز کردن فایل در سرایار، همه‌ی گزارش‌ها را می‌بیند ولی نمی‌تواند چیزی را تغییر دهد.<br>' +
        I('check', 'xs') + ' هر وقت خواستید نسخه‌ی تازه بفرستید؛ نسخه‌ی قبلی گیرنده به‌روز می‌شود.<br>' +
        I('shield-check', 'xs') + ' رمز ورود و تنظیمات شما و عکس فاکتورها در فایل نیست.</div>',
      footer: '<div class="btn-row"><button class="btn" data-act="send">' + I('share-2', 'sm') + 'ساخت و ارسال فایل</button></div>',
      handlers: {
        send: function (el, i, e, c) {
          var snap = S.snapshot(b);
          var name = 'sarayar-view-' + J.today().replace(/\//g, '-') + '.json';
          App.shareFile(name, 'application/json', JSON.stringify(snap));
          S.log('ارسال نسخه‌ی فقط‌خواندنی');
          S.save(); c.close(true);
        }
      }
    });
  };

  /* =====================================================================
     چند ساختمان: نمای کلی
     ===================================================================== */
  V.buildings = {
    def: function () { return { title: 'ساختمان‌ها', sub: fa(S.data.buildings.length) + ' ساختمان', noBanner: true, fab: { icon: 'plus', label: 'ساختمان جدید', run: function () { F.building(null); } } }; },
    render: function () {
      var per = J.currentPeriod(), tf = 0, td = 0, tu = 0, own = S.data.buildings.filter(function (b) { return !b.readonly; });
      own.forEach(function (b) { tf += S.fund(b); td += S.totalDebt(b); tu += b.units.length; });
      var h = own.length > 1 ? '<div class="hero" style="margin-bottom:14px"><div class="lbl">' + I('building-2', 'sm') + 'جمع ' + fa(own.length) + ' ساختمان، ' + fa(tu) + ' واحد</div><div class="big">' + App.money(tf) + '</div>' +
        '<div class="split"><div><span>موجودی همه‌ی صندوق‌ها</span><b>' + App.money(tf) + '</b></div><div><span>مطالبات</span><b>' + App.money(td) + '</b></div></div></div>' :
        '<div class="info-box" style="margin-bottom:14px">' + I('info', 'sm') + '<span>اگر مدیریت چند ساختمان یا مجتمع را بر عهده دارید، هرکدام را جدا تعریف کنید؛ حساب‌ها کاملاً جدا هستند و اینجا جمع همه را می‌بینید.</span></div>';
      h += '<div class="list">' + S.data.buildings.map(function (b) {
        var active = b.id === S.b.id, alloc = S.allocation(b), cur = b.batches.filter(function (x) { return x.kind === 'monthly' && x.period === per; })[0];
        var st = cur ? S.batchStats(cur, b, alloc) : null;
        return '<div class="item"><span class="ic-soft ' + (b.readonly ? 'c-info' : active ? 'c-primary' : 'c-muted') + '">' + I(b.readonly ? 'eye' : 'building-2', 'sm') + '</span><button class="grow" data-act="open" data-id="' + b.id + '" style="border:0;background:none;text-align:right;padding:0"><span class="t">' + esc(b.name) + '</span>' +
          (active ? ' <span class="chip primary">فعال</span>' : '') + (b.readonly ? ' <span class="chip info">فقط‌خواندنی</span>' : '') +
          '<br><span class="s">' + fa(b.units.length) + ' واحد، موجودی ' + esc(mt(S.fund(b))) + (S.totalDebt(b) ? '، مطالبات ' + esc(mt(S.totalDebt(b))) : '') + '</span>' +
          (st ? '<div class="progress" style="margin-top:6px;height:6px"><i style="width:' + st.percent + '%"></i></div><span class="tiny muted">وصول شارژ این ماه: ' + fa(st.percent) + '٪</span>' : '') + '</button>' +
          (b.readonly ? '<button class="icon-btn" data-act="delro" data-id="' + b.id + '">' + I('trash-2', 'sm') + '</button>' : '<button class="icon-btn" data-act="edit" data-id="' + b.id + '">' + I('pencil', 'sm') + '</button>') + '</div>';
      }).join('') + '</div>';
      return h;
    },
    handlers: function () {
      return {
        open: function (el, id) { S.setActive(id); App.tab('home'); },
        edit: function (el, id) { F.building(id); },
        delro: function (el, id) {
          var b = S.findBuilding(S.data, id);
          App.confirm('حذف نسخه‌ی فقط‌خواندنی', '«' + b.name + '» از این گوشی حذف می‌شود. (اطلاعات اصلی نزد مدیر ساختمان محفوظ است.)', 'حذف', true).then(function (ok) {
            if (!ok) return;
            S.removeBuilding(id);
            if (!S.data.settings.active && S.data.buildings.length) S.data.settings.active = S.data.buildings[0].id;
            S.commit(); App.refresh(); App.toast('حذف شد');
          });
        }
      };
    }
  };

  /* =====================================================================
     چک‌لیست شروع (در خانه)
     ===================================================================== */
  App.setupSteps = function () {
    var b = S.b, st = S.data.settings;
    var withPhone = b.units.filter(function (u) { return S.occupant(u).phone; }).length;
    return [
      { done: b.units.length > 0, t: 'تعریف واحدها', run: function () { App.tab('units'); } },
      { done: b.units.length > 0 && withPhone * 2 >= b.units.length, t: 'نام و موبایل ساکنین', run: function () { App.tab('units'); } },
      { done: !!b.card, t: 'شماره کارت صندوق (برای یادآوری‌ها)', run: function () { F.bank(); } },
      { done: b.batches.some(function (x) { return x.kind === 'monthly'; }), t: 'صدور اولین شارژ ماهانه', run: function () { App.go('charge'); } },
      { done: !!st.pin, t: 'رمز ورود برنامه', run: function () { F.pin(); } },
      { done: !!st.lastBackup || !!st.lastDl, t: 'اولین پشتیبان', run: function () { App.go('backup'); } }
    ];
  };
  App.setupCard = function () {
    var b = S.b, st = S.data.settings;
    if (b.readonly || (st.hideSetup && st.hideSetup[b.id])) return '';
    var steps = App.setupSteps(), n = steps.filter(function (x) { return x.done; }).length;
    if (n === steps.length) return '';
    return '<div class="card setup"><div class="row between"><b>' + I('rocket', 'sm') + ' راه‌اندازی سرایار</b><button class="link small" data-act="hidesetup">بستن</button></div>' +
      '<div class="row" style="gap:10px;margin:8px 0 6px"><div class="progress grow"><i style="width:' + Math.round(n * 100 / steps.length) + '%"></i></div><span class="small muted">' + fa(n) + ' از ' + fa(steps.length) + '</span></div>' +
      steps.map(function (x, i) {
        return '<button class="step' + (x.done ? ' done' : '') + '" data-act="setup" data-id="' + i + '"><span class="dot">' + (x.done ? I('check', 'xs') : '') + '</span><span class="grow">' + esc(x.t) + '</span>' + (x.done ? '' : I('chevron-left', 'xs')) + '</button>';
      }).join('') + '</div>';
  };
})();
