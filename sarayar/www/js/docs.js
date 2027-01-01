/* سرایار — اسناد چاپی: مفاصاحساب، اخطار، اظهارنامه، قطع خدمات، صورتجلسه، مقررات، نظرسنجی، طرح قسطی، بودجه، سن بدهی، پوستر پرداخت، گزارش شفافیت و تصویر گزارش */
(function () {
  'use strict';
  var U = window.U, J = U.J, S = window.S, App = window.App, esc = U.esc, Bk = window.Bank;
  var P = App.print, page = P.page, m = P.m;
  function mt(v) { return App.moneyText(v); }
  function fa(s) { return U.toFa(s); }
  var DISC = 'این متن نمونه است و جایگزین مشاوره‌ی حقوقی نیست. اخطار رسمی قانونی (اظهارنامه) از طریق دفاتر خدمات الکترونیک قضایی ابلاغ می‌شود.';
  function payLines() {
    var b = S.b, out = [];
    if (b.card) out.push('کارت ' + U.cardFmt(b.card) + (b.cardOwner ? ' به نام ' + b.cardOwner : ''));
    if (b.sheba) out.push('شبا ' + b.sheba);
    if (b.payLink) out.push('پرداخت اینترنتی: ' + b.payLink);
    return out;
  }
  function managerSign() { var b = S.b; return '<div class="sign"><div>مهر و امضای مدیر ساختمان' + (b.manager ? '<br>' + esc(b.manager) : '') + (b.managerPhone ? '<br><span class="muted">' + esc(b.managerPhone) + '</span>' : '') + '</div><div>نام و امضای گیرنده<br><span class="muted">تاریخ دریافت: ............</span></div></div>'; }
  function openCharges(unitId) {
    var alloc = S.allocation();
    return S.b.tx.filter(function (t) { return t.unitId === unitId && t.type === 'charge' && (alloc[t.id] || 0) < t.amount; })
      .sort(function (x, y) { return x.date < y.date ? -1 : 1; }).map(function (t) { return { t: t, left: t.amount - (alloc[t.id] || 0) }; });
  }
  function debtTable(unitId) {
    var rows = openCharges(unitId), u = S.unit(unitId), alloc = S.allocation(), open = (u.opening || 0) > 0 ? u.opening - (alloc['__open_' + unitId] || 0) : 0;
    if (!rows.length && !open) return '';
    return '<h2>ریز بدهی</h2><table><tr><th>تاریخ</th><th>شرح</th><th class="n">مبلغ</th><th class="n">پرداخت‌نشده</th></tr>' +
      (open > 0 ? '<tr><td></td><td>مانده‌ی قبلی</td><td class="n">' + m(u.opening) + '</td><td class="n">' + m(open) + '</td></tr>' : '') +
      rows.map(function (r) { return '<tr><td>' + r.t.date + '</td><td>' + esc(r.t.title || 'بدهی') + '</td><td class="n">' + m(r.t.amount) + '</td><td class="n neg">' + m(r.left) + '</td></tr>'; }).join('') +
      '<tr class="tot"><td colspan="3">جمع بدهی</td><td class="n">' + m(Math.max(0, S.balance(unitId))) + '</td></tr></table>';
  }
  function addressee(u, to) {
    if (to === 'owner') return { name: u.owner.name || 'مالک محترم', role: 'مالک' };
    if (to === 'both' && u.tenant.name) return { name: (u.tenant.name || '') + ' (مستأجر) و ' + (u.owner.name || '') + ' (مالک)', role: 'ساکن و مالک' };
    var oc = S.occupant(u); return { name: oc.name || 'ساکن محترم', role: oc.role };
  }
  function code(s) { var h = Math.abs(U.hashCode(s)).toString(36).toUpperCase(); while (h.length < 8) h = '0' + h; return h.slice(0, 4) + '-' + h.slice(4, 8); }

  /* ---------- مفاصاحساب ---------- */
  P.settlement = function (unitId, o) {
    var b = S.b, u = S.unit(unitId), bal = S.balance(unitId), today = J.today(), o2 = o || {};
    var reason = { sale: 'فروش واحد', move: 'تخلیه‌ی مستأجر', other: 'درخواست ذی‌نفع' }[o2.reason] || 'درخواست ذی‌نفع';
    var c = code(b.id + unitId + today + bal);
    var qr = App.qrSvg ? App.qrSvg('سرایار | مفاصاحساب | ' + b.name + ' | واحد ' + u.no + ' | ' + today + ' | ' + c, 110) : '';
    var info = [];
    if (u.floor !== '') info.push('طبقه ' + u.floor);
    if (u.area) info.push(u.area + ' متر مربع');
    if (u.parkingNo) info.push('پارکینگ شماره ' + u.parkingNo);
    if (u.storageNo) info.push('انباری شماره ' + u.storageNo);
    var body = '<div class="meta"><div>تاریخ: ' + J.label(today) + '<br>کد گواهی: <b>' + c + '</b></div><div class="qr">' + qr + '</div></div>' +
      '<div class="stamp">گواهی تسویه‌حساب شارژ و هزینه‌های مشترک</div>' +
      '<div class="letter">بدین‌وسیله گواهی می‌شود حساب واحد <b>' + esc(u.no) + '</b> ساختمان <b>' + esc(b.name) + '</b>' + (o2.person ? ' به نام <b>' + esc(o2.person) + '</b>' : '') +
      ' بابت شارژ و سهم هزینه‌های مشترک، تا تاریخ ' + J.label(today) + ' به‌طور کامل تسویه شده و بدهی ثبت‌شده‌ای ندارد.' +
      (bal < 0 ? '\nاین واحد مبلغ ' + mt(-bal) + ' بستانکار است.' : '') +
      '\nدلیل صدور: ' + reason + (info.length ? '\nمشخصات واحد: ' + info.join('، ') : '') + (o2.extra ? '\nتوضیحات: ' + esc(o2.extra) : '') + '</div>' +
      '<div class="sign"><div>مهر و امضای مدیر ساختمان' + (b.manager ? '<br>' + esc(b.manager) : '') + '</div><div>امضای عضو هیئت مدیره / بازرس</div></div>' +
      '<div class="disc">این گواهی فقط درباره‌ی حساب شارژ و هزینه‌های مشترکِ ثبت‌شده نزد مدیریت ساختمان تا تاریخ صدور است و هزینه‌های بعدی را شامل نمی‌شود.</div>';
    App.printHtml(page('مفاصاحساب واحد ' + u.no, body), 'مفاصاحساب واحد ' + u.no);
  };

  /* ---------- اخطار کتبی ---------- */
  function warningParts(w) {
    var b = S.b, u = S.unit(w.unitId), a = addressee(u, w.to), pl = payLines();
    var final = w.kind === 'final';
    var text = 'با سلام و احترام،\n' +
      'به استحضار می‌رساند طبق صورت‌حساب پیوست، سهم واحد ' + u.no + ' از هزینه‌های مشترک ساختمان تا تاریخ ' + J.label(w.date) + ' به مبلغ ' + mt(w.amount) + ' (' + App.wordsText(w.amount) + ') پرداخت نشده است' +
      (final ? ' و یادآوری‌های پیشین نیز به نتیجه نرسیده است.' : '.') + '\n' +
      'خواهشمند است حداکثر ظرف ' + (w.days || 10) + ' روز از تاریخ دریافت این نامه (تا ' + J.label(w.due || J.addDays(w.date, 10)) + ') نسبت به پرداخت آن اقدام فرمایید.\n' +
      'در صورت عدم پرداخت در مهلت مقرر، مدیریت ساختمان مطابق ماده‌ی ۱۰ مکرر قانون تملک آپارتمان‌ها می‌تواند از ارائه‌ی خدمات مشترک (مانند آب گرم، گرمایش، گاز یا برق مشترک) به این واحد خودداری کند و وصول مطالبات را از طریق مراجع قانونی پیگیری نماید.' +
      (pl.length ? '\n\nراه‌های پرداخت:\n' + pl.join('\n') : '') + '\n\nبا تشکر، مدیریت ساختمان ' + b.name;
    return { u: u, a: a, text: text, title: final ? 'اخطار نهایی پرداخت بدهی' : 'اخطار پرداخت بدهی' };
  }
  P.warning = function (wid) {
    var w = S.byId(S.b.warnings, wid); if (!w) return;
    var x = warningParts(w), n = S.b.warnings.filter(function (y) { return y.date <= w.date; }).length;
    var body = '<div class="meta"><div>تاریخ: ' + J.label(w.date) + '<br>شماره: ' + fa(n) + '/' + J.parse(w.date).jy + '</div><div>به: <b>' + esc(x.a.name) + '</b><br>' + esc(x.a.role) + ' واحد ' + esc(x.u.no) + '</div></div>' +
      '<div class="letter"><b>موضوع: ' + x.title + '</b>\n\n' + esc(x.text) + '</div>' + debtTable(w.unitId) + managerSign() + '<div class="disc">' + DISC + '</div>';
    App.printHtml(page(x.title, body), x.title + ' واحد ' + x.u.no);
  };
  P.warningText = function (wid) {
    var w = S.byId(S.b.warnings, wid), x = warningParts(w);
    return U.toFa('⚠️ ' + x.title + '\n' + x.a.name + '، ' + x.a.role + ' واحد ' + x.u.no + '\n\n') + U.toFa(x.text.replace(/\n\nراه‌های پرداخت:[\s\S]*?\n\n/, '\n\n')) + (payLines().length ? '\n\n' + payLines().join('\n') : '');
  };

  /* ---------- پیش‌نویس اظهارنامه ---------- */
  P.demandText = function (unitId) {
    var b = S.b, u = S.unit(unitId), a = addressee(u, u.status === 'tenant' && !u.tenant.name ? 'owner' : 'resident'), debt = Math.max(0, S.balance(unitId));
    return U.toFa('اظهارکننده: ' + (b.manager || '……') + '، مدیر ساختمان ' + b.name + (b.address ? ' به نشانی ' + b.address : '') + '\n' +
      'مخاطب: ' + a.name + '، ' + a.role + ' واحد ' + u.no + ' ساختمان ' + b.name + '\n' +
      'موضوع: مطالبه‌ی سهم هزینه‌های مشترک ساختمان به مبلغ ' + mt(debt) + '\n\n' +
      'متن اظهارنامه:\n' +
      'احتراماً، به استناد ماده‌ی ۱۰ مکرر قانون تملک آپارتمان‌ها به اطلاع می‌رساند جنابعالی بابت سهم واحد ' + u.no + ' از هزینه‌های مشترک ساختمان، طبق صورت‌حساب ریز هزینه‌ها که پیوست این اظهارنامه است، مبلغ ' + mt(debt) + ' (' + App.wordsText(debt) + ') بدهکار هستید.\n' +
      'لذا خواهشمند است ظرف ده روز از تاریخ ابلاغ این اظهارنامه نسبت به پرداخت مبلغ یادشده اقدام فرمایید. بدیهی است در صورت عدم پرداخت، مدیریت ساختمان مطابق همان ماده از ارائه‌ی خدمات مشترک به واحد شما خودداری کرده و برای وصول مطالبات از طریق مراجع ذی‌صلاح اقدام خواهد نمود.\n\n' +
      'پیوست: صورت‌حساب بدهی واحد ' + u.no + ' تا تاریخ ' + J.label(J.today()));
  };

  /* ---------- اعلام قطع خدمات ---------- */
  P.serviceCut = function (unitId) {
    var b = S.b, u = S.unit(unitId), a = addressee(u, 'resident'), w = S.warningsOf(unitId)[0], debt = Math.max(0, S.balance(unitId));
    var body = '<div class="meta"><div>تاریخ: ' + J.label(J.today()) + '</div><div>به: <b>' + esc(a.name) + '</b><br>' + esc(a.role) + ' واحد ' + esc(u.no) + '</div></div>' +
      '<div class="letter"><b>موضوع: اعلام توقف خدمات مشترک</b>\n\nبا سلام،\n' + (w ? 'پیرو اخطار مورخ ' + J.label(w.date) + ' و ' : '') + 'با توجه به عدم پرداخت بدهی واحد ' + esc(u.no) + ' به مبلغ ' + esc(mt(debt)) + ' در مهلت مقرر، ' +
      'به استناد ماده‌ی ۱۰ مکرر قانون تملک آپارتمان‌ها به اطلاع می‌رساند از تاریخ ............ ارائه‌ی خدمات مشترک زیر به این واحد متوقف می‌شود:\n' +
      '☐ آب گرم      ☐ گرمایش (شوفاژ)      ☐ سرمایش      ☐ گاز مشترک      ☐ برق مشترک      ☐ ..................\n\n' +
      'خدمات پس از پرداخت کامل بدهی بی‌درنگ برقرار خواهد شد. حق اعتراض شما طبق قانون (ظرف ده روز در دادگاه محل) محفوظ است.</div>' + debtTable(unitId) + managerSign() + '<div class="disc">' + DISC + '</div>';
    App.printHtml(page('اعلام توقف خدمات مشترک', body), 'قطع خدمات واحد ' + u.no);
    S.log('چاپ اعلام قطع خدمات واحد ' + u.no); S.save();
  };

  /* ---------- صورتجلسه ---------- */
  P.minutes = function (id) {
    var b = S.b, x = S.byId(b.meetings, id), q = S.quorum(x.present), set = {};
    x.present.forEach(function (k) { set[k] = true; });
    var body = '<div class="meta"><div>تاریخ: ' + J.label(x.date, true) + (x.time ? '، ساعت ' + esc(x.time) : '') + '<br>محل: ' + esc(x.place || '—') + '</div><div>' + (x.chair ? 'رئیس جلسه: ' + esc(x.chair) + '<br>' : '') + (x.secretary ? 'منشی: ' + esc(x.secretary) : '') + '</div></div>' +
      '<p>جلسه‌ی ' + esc(x.title) + ' ساختمان ' + esc(b.name) + ' با حضور <b>' + q.present + '</b> واحد از ' + q.total + ' واحد (' + q.pct + '٪ تعداد واحدها و ' + q.pctArea + '٪ مجموع متراژ) تشکیل شد.</p>' +
      '<p class="muted" style="font-size:9.5pt">حد نصاب رسمی جلسه باید طبق قانون تملک آپارتمان‌ها، آیین‌نامه‌ی اجرایی آن و اساسنامه‌ی ساختمان بررسی شود.</p>' +
      (x.agenda ? '<h2>دستور جلسه</h2><div class="letter">' + esc(x.agenda) + '</div>' : '') +
      '<h2>مصوبات</h2><div class="letter">' + esc(x.decisions || '..................................................') + '</div>' +
      (x.board ? '<h2>منتخبین</h2><div class="letter">' + esc(x.board) + '</div>' : '') +
      '<h2 class="avoid">فهرست حاضرین و امضا</h2><table class="avoid"><tr><th>واحد</th><th>نام</th><th class="n">متراژ</th><th>امضا</th></tr>' + S.unitsSorted().filter(function (u) { return set[u.id]; }).map(function (u) {
        return '<tr><td>' + esc(u.no) + '</td><td>' + esc(S.occupant(u).name || u.owner.name) + '</td><td class="n">' + (u.area || '') + '</td><td style="width:30%"></td></tr>';
      }).join('') + '<tr class="tot"><td colspan="2">جمع حاضرین: ' + q.present + ' واحد</td><td class="n">' + q.area + '</td><td></td></tr></table>' +
      '<div class="sign"><div>رئیس جلسه' + (x.chair ? '<br>' + esc(x.chair) : '') + '</div><div>منشی جلسه' + (x.secretary ? '<br>' + esc(x.secretary) : '') + '</div></div>';
    App.printHtml(page('صورتجلسه‌ی ' + x.title, body), 'صورتجلسه ' + x.date);
  };
  P.minutesText = function (id) {
    var b = S.b, x = S.byId(b.meetings, id), q = S.quorum(x.present);
    return U.toFa('📝 صورتجلسه‌ی ' + x.title + ' — ' + b.name + '\n📅 ' + J.label(x.date) + (x.time ? '، ساعت ' + x.time : '') + '\n👥 حضور: ' + q.present + ' از ' + q.total + ' واحد (' + q.pct + '٪)\n\n' +
      (x.decisions ? 'مصوبات:\n' + x.decisions + '\n' : '') + (x.board ? '\nمنتخبین:\n' + x.board + '\n' : '') + '\nمدیریت ساختمان');
  };

  /* ---------- مقررات ---------- */
  P.rules = function () {
    var b = S.b;
    App.printHtml(page('آیین‌نامه و مقررات داخلی', '<div class="letter" style="font-size:12pt">' + esc(b.rules) + '</div><div class="sign"><div>مدیر ساختمان</div><div>تاریخ تصویب در مجمع: ............</div></div>'), 'مقررات ساختمان');
  };
  P.rulesText = function () { return U.toFa('📜 مقررات داخلی ساختمان ' + S.b.name + '\n\n' + S.b.rules); };

  /* ---------- نظرسنجی ---------- */
  P.pollAsk = function (id) {
    var x = S.byId(S.b.polls, id);
    return U.toFa('📊 نظرسنجی ساختمان ' + S.b.name + '\n\n' + (x.question || x.title) + '\n\n' + x.options.map(function (o, i) { return (i + 1) + '- ' + o; }).join('\n') +
      '\n\nلطفاً شماره‌ی گزینه‌ی دلخواه را همراه با شماره‌ی واحد برای مدیر ساختمان بفرستید.' + (x.weight === 'area' ? '\n(رأی‌ها به نسبت متراژ واحد شمرده می‌شود.)' : ''));
  };
  P.pollText = function (id) {
    var x = S.byId(S.b.polls, id), r = S.pollResults(x), key = x.weight === 'area' ? 'pctArea' : 'pct';
    return U.toFa('📊 نتیجه‌ی نظرسنجی: ' + x.title + '\n\n' + r.options.map(function (o, i) { return (r.winner === i ? '🏆 ' : '▫️ ') + o.label + ': ' + o[key] + '٪ (' + o.count + ' واحد)'; }).join('\n') +
      '\n\nمشارکت: ' + r.votedUnits + ' از ' + r.totalUnits + ' واحد' + (x.closed ? '\n✅ نظرسنجی بسته شد.' : '') + '\nمدیریت ساختمان');
  };
  P.poll = function (id) {
    var x = S.byId(S.b.polls, id), r = S.pollResults(x), key = x.weight === 'area' ? 'pctArea' : 'pct';
    var votes = {}; Object.keys(x.votes).forEach(function (k) { votes[k] = x.votes[k]; });
    var body = '<p><b>' + esc(x.question || x.title) + '</b><br><span class="muted">تاریخ: ' + J.label(x.date) + ' — وزن رأی: ' + (x.weight === 'area' ? 'متراژ' : 'هر واحد یک رأی') + '</span></p>' +
      '<table><tr><th>گزینه</th><th class="n">تعداد واحد</th><th class="n">متراژ</th><th class="n">درصد</th></tr>' + r.options.map(function (o, i) {
        return '<tr' + (r.winner === i ? ' class="tot"' : '') + '><td>' + esc(o.label) + '</td><td class="n">' + o.count + '</td><td class="n">' + o.area + '</td><td class="n">' + o[key] + '٪</td></tr>';
      }).join('') + '</table><p>مشارکت: ' + r.votedUnits + ' از ' + r.totalUnits + ' واحد (' + r.participation + '٪، متراژ ' + r.participationArea + '٪)</p>' +
      '<h2>رأی واحدها</h2><table><tr><th>واحد</th><th>نام</th><th>رأی</th></tr>' + S.unitsSorted().map(function (u) {
        return '<tr><td>' + esc(u.no) + '</td><td>' + esc(S.occupant(u).name) + '</td><td>' + (votes[u.id] != null ? esc(x.options[votes[u.id]]) : '<span class="muted">—</span>') + '</td></tr>';
      }).join('') + '</table>' + managerSign().replace('نام و امضای گیرنده<br><span class="muted">تاریخ دریافت: ............</span>', 'امضای بازرس / هیئت مدیره');
    App.printHtml(page('نتیجه‌ی نظرسنجی: ' + x.title, body), 'نظرسنجی');
  };

  /* ---------- طرح قسطی ---------- */
  P.plan = function (id) {
    var pl = S.byId(S.b.plans, id), st = S.planStats(pl);
    var body = '<div class="grid"><div class="box"><div class="l">مبلغ کل</div><div class="v">' + m(pl.total) + '</div></div><div class="box"><div class="l">تعداد قسط</div><div class="v">' + pl.count + '</div></div>' +
      '<div class="box"><div class="l">صادرشده</div><div class="v">' + m(st.total) + '</div></div><div class="box"><div class="l">وصول‌شده</div><div class="v pos">' + m(st.paid) + '</div></div></div>' +
      '<p class="muted">شروع: ' + J.periodLabel(pl.start) + ' — بر عهده‌ی ' + (pl.payer === 'owner' ? 'مالکین' : 'ساکنین') + (pl.note ? ' — ' + esc(pl.note) : '') + '</p>' +
      '<table><tr><th>واحد</th><th>نام</th><th class="n">سهم کل</th><th class="n">هر قسط</th></tr>' + S.unitsSorted().filter(function (u) { return pl.shares[u.id]; }).map(function (u) {
        return '<tr><td>' + esc(u.no) + '</td><td>' + esc((pl.payer === 'owner' ? u.owner.name : S.occupant(u).name) || '') + '</td><td class="n">' + m(pl.shares[u.id]) + '</td><td class="n">' + m(S.planPart(pl, u.id, 1)) + (pl.count > 1 ? ' × ' + pl.count : '') + '</td></tr>';
      }).join('') + '<tr class="tot"><td colspan="2">جمع</td><td class="n">' + m(pl.total) + '</td><td></td></tr></table>' +
      (payLines().length ? '<p class="muted">' + esc(payLines().join(' — ')) + '</p>' : '');
    App.printHtml(page(pl.title, body, 'شارژ فوق‌العاده'), pl.title);
  };
  P.planText = function (id) {
    var pl = S.byId(S.b.plans, id);
    var t = '🏗️ ' + pl.title + ' — ' + S.b.name + '\nمبلغ کل: ' + mt(pl.total) + (pl.count > 1 ? '، در ' + pl.count + ' قسط ماهانه از ' + J.periodLabel(pl.start) : '') + '\n' + (pl.note ? pl.note + '\n' : '') + '\nسهم واحدها:\n';
    S.unitsSorted().forEach(function (u) { if (pl.shares[u.id]) t += '• واحد ' + u.no + ': ' + mt(pl.shares[u.id]) + (pl.count > 1 ? ' (هر قسط حدود ' + mt(S.planPart(pl, u.id, 1)) + ')' : '') + '\n'; });
    return U.toFa(t) + (S.b.card ? '\nکارت صندوق: ' + U.cardFmt(S.b.card) : '');
  };

  /* ---------- بودجه ---------- */
  P.budget = function (y) {
    var b = S.b, bg = S.budget(y), T = S.budgetTotals(y), prev = S.summary(S.yearRange(y - 1).from, S.yearRange(y - 1).to);
    var cats = b.categories.filter(function (c) { return bg.lines[c.id] > 0 || prev.byCat[c.id] > 0; });
    var body = '<table><tr><th>دسته‌ی هزینه</th><th class="n">هزینه‌ی سال ' + (y - 1) + '</th><th class="n">بودجه‌ی سال ' + y + '</th><th class="n">هزینه‌ی واقعی تا امروز</th></tr>' + cats.map(function (c) {
      return '<tr><td>' + esc(c.name) + '</td><td class="n">' + m(prev.byCat[c.id] || 0) + '</td><td class="n">' + m(bg.lines[c.id] || 0) + '</td><td class="n">' + m(T.byCat[c.id] || 0) + '</td></tr>';
    }).join('') + '<tr class="tot"><td>جمع</td><td class="n">' + m(prev.expense) + '</td><td class="n">' + m(T.base) + '</td><td class="n">' + m(T.actual) + '</td></tr></table>' +
      '<p>ذخیره‌ی احتیاطی: ' + (bg.reserve || 0) + '٪ — بودجه‌ی کل: <b>' + m(T.total) + '</b> ' + App.unitName() + ' — ماهانه: <b>' + m(T.monthly) + '</b></p>';
    var rows = S.computeShares({ mode: 'split', total: T.monthly, basis: bg.basis || 'area', emptyPercent: b.charge.emptyPercent, round: 1000 });
    body += '<h2>شارژ ماهانه‌ی پیشنهادی هر واحد</h2><table><tr><th>واحد</th><th>نام</th><th class="n">متراژ</th><th class="n">شارژ ماهانه</th></tr>' + rows.map(function (r) {
      return '<tr><td>' + esc(r.unit.no) + '</td><td>' + esc(S.occupant(r.unit).name) + '</td><td class="n">' + (r.unit.area || '') + '</td><td class="n">' + m(r.amount) + '</td></tr>';
    }).join('') + '</table>' + (bg.note ? '<p class="muted">' + esc(bg.note) + '</p>' : '') + '<div class="sign"><div>مدیر ساختمان</div><div>تصویب مجمع عمومی — تاریخ: ............</div></div>';
    App.printHtml(page('بودجه‌ی سال ' + y, body), 'بودجه ' + y);
  };

  /* ---------- سن بدهی ---------- */
  P.aging = function () {
    var A = S.aging(), L = ['تا ۳۰ روز', '۳۱ تا ۶۰', '۶۱ تا ۹۰', 'بیش از ۹۰'];
    var rows = S.unitsSorted().filter(function (u) { return U.sum(A.units[u.id]) > 0; });
    var body = '<table><tr><th>واحد</th><th>نام</th>' + L.map(function (l) { return '<th class="n">' + l + '</th>'; }).join('') + '<th class="n">جمع</th></tr>' + rows.map(function (u) {
      var a = A.units[u.id];
      return '<tr><td>' + esc(u.no) + '</td><td>' + esc(S.occupant(u).name) + '</td>' + a.map(function (v, i) { return '<td class="n' + (i >= 2 && v ? ' neg' : '') + '">' + (v ? m(v) : '') + '</td>'; }).join('') + '<td class="n">' + m(U.sum(a)) + '</td></tr>';
    }).join('') + '<tr class="tot"><td colspan="2">جمع</td>' + A.total.map(function (v) { return '<td class="n">' + m(v) + '</td>'; }).join('') + '<td class="n">' + m(U.sum(A.total)) + '</td></tr></table>' +
      '<p class="muted">قدمت هر بدهی از تاریخ صدور شارژ محاسبه شده و پرداخت‌ها به قدیمی‌ترین بدهی‌ها اختصاص یافته‌اند.</p>';
    App.printHtml(page('گزارش سن بدهی واحدها', body, 'تا تاریخ ' + J.label(J.today())), 'سن بدهی');
  };

  /* ---------- پوستر پرداخت ---------- */
  P.payPoster = function () {
    var b = S.b, target = b.payLink || b.card;
    var body = '<div style="text-align:center;margin-top:10mm"><div style="font-size:26pt;font-weight:800;color:#0E7C66">پرداخت شارژ ساختمان</div><div style="font-size:16pt;margin-top:4px">' + esc(b.name) + '</div>' +
      (target ? '<div class="qr" style="margin:14mm 0 6mm">' + App.qrSvg(target, 260) + '</div><div class="muted">' + (b.payLink ? 'برای پرداخت اینترنتی، کد را با دوربین گوشی اسکن کنید' : 'با اسکن کد، شماره کارت کپی می‌شود') + '</div>' : '') +
      (b.card ? '<div style="margin-top:10mm" class="muted">شماره کارت' + (Bk.cardBank(b.card) ? ' — ' + esc(Bk.cardBank(b.card)) : '') + '</div><div class="big-card">' + esc(U.cardFmt(b.card)) + '</div>' + (b.cardOwner ? '<div>به نام ' + esc(b.cardOwner) + '</div>' : '') : '') +
      (b.sheba ? '<div style="margin-top:6mm" class="muted">شماره شبا</div><div style="direction:ltr;font-weight:700;font-size:13pt">' + esc(Bk.ibanFmt(b.sheba)) + '</div>' : '') +
      '<div style="margin-top:12mm;font-size:12pt">لطفاً پس از واریز، تصویر رسید را برای مدیر ساختمان بفرستید.' + (b.manager || b.managerPhone ? '<br>' + esc(b.manager || 'مدیر ساختمان') + (b.managerPhone ? ' — ' + esc(b.managerPhone) : '') : '') + '</div></div>';
    App.printHtml(page('پرداخت شارژ', body), 'پوستر پرداخت');
  };

  /* ---------- گزارش شفافیت با عکس ---------- */
  P.transparency = function (from, to, label) {
    var s = S.summary(from, to);
    var ex = S.txSorted(function (t) { return t.type === 'expense' && S.inRange(t, from, to); }).reverse();
    var inc = S.txSorted(function (t) { return t.type === 'income' && S.inRange(t, from, to); }).reverse();
    var body = '<div class="grid"><div class="box"><div class="l">موجودی ابتدای دوره</div><div class="v">' + m(s.opening) + '</div></div><div class="box"><div class="l">دریافتی</div><div class="v pos">' + m(s.payments + s.income) + '</div></div>' +
      '<div class="box"><div class="l">هزینه‌ها</div><div class="v neg">' + m(s.expense) + '</div></div><div class="box"><div class="l">موجودی پایان دوره</div><div class="v">' + m(s.closing) + '</div></div></div><h2>ریز هزینه‌ها و مستندات</h2>';
    body += ex.map(function (t, i) {
      var ph = (t.att || []).map(function (a) { return App.att.dataUrl(a); }).filter(Boolean);
      return '<div class="avoid" style="border-bottom:1px solid #E1E8E5;padding:8px 0"><div style="display:flex;justify-content:space-between"><span><b>' + (i + 1) + '. ' + esc(t.title) + '</b> <span class="muted">— ' + esc(S.cat(t.category).name) + '، ' + t.date + (t.vendor ? '، ' + esc(t.vendor) : '') + '</span></span><b>' + m(t.amount) + '</b></div>' +
        (t.note ? '<div class="muted" style="font-size:9.5pt">' + esc(t.note) + '</div>' : '') + (ph.length ? '<div class="photos">' + ph.map(function (d) { return '<img src="' + d + '">'; }).join('') + '</div>' : '<div class="muted" style="font-size:9pt">بدون عکس فاکتور</div>') + '</div>';
    }).join('') || '<p class="muted">هزینه‌ای ثبت نشده است.</p>';
    if (inc.length) body += '<h2>درآمدهای متفرقه</h2><table>' + inc.map(function (t) { return '<tr><td>' + t.date + '</td><td>' + esc(t.title) + '</td><td class="n">' + m(t.amount) + '</td></tr>'; }).join('') + '</table>';
    body += '<div class="sign"><div>مدیر ساختمان</div><div>بازرس / هیئت مدیره</div></div>';
    App.printHtml(page('گزارش شفافیت ' + label, body, 'از ' + J.label(from) + ' تا ' + J.label(to)), 'گزارش شفافیت ' + label);
  };

  /* ---------- تصویر خلاصه‌ی گزارش برای گروه ساختمان ---------- */
  P.reportImage = function (from, to, label) {
    var b = S.b, s = S.summary(from, to), cats = Object.keys(s.byCat).map(function (k) { return { c: S.cat(k), v: s.byCat[k] }; }).sort(function (x, y) { return y.v - x.v; }).slice(0, 6);
    var per = J.period(to), bt = b.batches.filter(function (x) { return x.kind === 'monthly' && x.period === per; })[0], st = bt ? S.batchStats(bt) : null;
    var ready = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('400 30px Vazirmatn'), document.fonts.load('700 30px Vazirmatn'), document.fonts.load('800 30px Vazirmatn')]) : Promise.resolve();
    return ready.then(function () {
      var W = 1080, H = 820 + cats.length * 96 + (st ? 150 : 0);
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var x = c.getContext('2d'); x.direction = 'rtl';
      x.fillStyle = '#F3F6F5'; x.fillRect(0, 0, W, H);
      var g = x.createLinearGradient(0, 0, W, 360); g.addColorStop(0, '#0E7C66'); g.addColorStop(1, '#0B6473');
      x.fillStyle = g; x.fillRect(0, 0, W, 360);
      x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.arc(110, 30, 230, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff'; x.textAlign = 'right'; x.font = '800 48px Vazirmatn'; x.fillText(fit(x, b.name, W - 140), W - 70, 112);
      x.font = '400 34px Vazirmatn'; x.globalAlpha = .88; x.fillText('گزارش مالی ' + fa(label), W - 70, 170); x.globalAlpha = 1;
      // سه عدد اصلی
      var boxes = [['دریافتی', s.payments + s.income, '#15935F'], ['هزینه‌ها', s.expense, '#D2473A'], ['موجودی صندوق', s.closing, '#13201C']];
      boxes.forEach(function (bx, i) {
        var w = (W - 100 - 40) / 3, l = W - 50 - (i + 1) * w - i * 20;
        rr(x, l, 230, w, 200, 30); x.fillStyle = '#fff'; x.shadowColor = 'rgba(10,40,30,.10)'; x.shadowBlur = 30; x.shadowOffsetY = 8; x.fill(); x.shadowColor = 'transparent';
        x.textAlign = 'center'; x.fillStyle = '#5E6D68'; x.font = '400 30px Vazirmatn'; x.fillText(bx[0], l + w / 2, 290);
        x.fillStyle = bx[2]; x.font = '800 40px Vazirmatn'; x.fillText(fa(App.moneyShort(bx[1])), l + w / 2, 360);
        x.fillStyle = '#8C9A95'; x.font = '400 24px Vazirmatn'; x.fillText(App.unitName(), l + w / 2, 400);
      });
      var y = 500;
      x.textAlign = 'right'; x.fillStyle = '#13201C'; x.font = '800 36px Vazirmatn'; x.fillText('هزینه‌ها به تفکیک', W - 70, y);
      y += 30;
      if (!cats.length) { y += 50; x.fillStyle = '#8C9A95'; x.font = '400 30px Vazirmatn'; x.fillText('هزینه‌ای در این دوره ثبت نشده است', W - 70, y); y += 40; }
      cats.forEach(function (it) {
        y += 66;
        var pct = s.expense ? it.v / s.expense : 0;
        x.textAlign = 'right'; x.fillStyle = '#13201C'; x.font = '700 30px Vazirmatn'; x.fillText(it.c.name, W - 70, y);
        x.textAlign = 'left'; x.font = '700 30px Vazirmatn'; x.fillText(fa(U.group(App.toDisplay(it.v))) + '  (' + fa(Math.round(pct * 100)) + '٪)', 70, y);
        rr(x, 70, y + 16, W - 140, 16, 8); x.fillStyle = '#E1E8E5'; x.fill();
        var bw = Math.max(16, (W - 140) * pct); rr(x, W - 70 - bw, y + 16, bw, 16, 8); x.fillStyle = it.c.color; x.fill();
        y += 30;
      });
      if (st) {
        y += 100;
        rr(x, 50, y - 50, W - 100, 120, 26); x.fillStyle = '#fff'; x.fill();
        x.textAlign = 'right'; x.fillStyle = '#13201C'; x.font = '700 32px Vazirmatn'; x.fillText('وصول ' + bt.title, W - 90, y + 4);
        x.textAlign = 'left'; x.fillStyle = '#0E7C66'; x.font = '800 40px Vazirmatn'; x.fillText(fa(st.percent) + '٪', 90, y + 8);
        rr(x, 90, y + 30, W - 180, 14, 7); x.fillStyle = '#E1E8E5'; x.fill();
        var pw = Math.max(14, (W - 180) * st.percent / 100); rr(x, W - 90 - pw, y + 30, pw, 14, 7); x.fillStyle = '#0E7C66'; x.fill();
        y += 80;
      }
      // بریدن فضای خالی پایین و افزودن پانویس
      var H2 = Math.min(H, Math.max(y + 130, 900)), c2 = document.createElement('canvas'); c2.width = W; c2.height = H2;
      var x2 = c2.getContext('2d'); x2.fillStyle = '#F3F6F5'; x2.fillRect(0, 0, W, H2); x2.drawImage(c, 0, 0);
      x2.direction = 'rtl'; x2.textAlign = 'center'; x2.fillStyle = '#8C9A95'; x2.font = '400 26px Vazirmatn'; x2.fillText('تهیه‌شده با سرایار — ' + fa(J.label(J.today())), W / 2, H2 - 40);
      return c2.toDataURL('image/png');
    });
    function rr(x, l, t, w, h, r) { r = Math.min(r, h / 2, w / 2); x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
    function fit(x, s2, max) { if (x.measureText(s2).width <= max) return s2; while (s2.length > 1 && x.measureText(s2 + '…').width > max) s2 = s2.slice(0, -1); return s2 + '…'; }
  };
  P.shareReportImage = function (from, to, label) {
    App.toast('در حال ساخت تصویر…');
    P.reportImage(from, to, label).then(function (url) {
      var ctl = App.sheet({
        title: 'تصویر گزارش ' + label,
        body: '<img class="receipt-preview" src="' + url + '" alt="">',
        footer: '<div class="btn-row"><button class="btn" data-act="s">' + App.icon('share-2', 'sm') + 'ارسال تصویر</button></div>',
        handlers: { s: function () { App.shareImage(url, 'sarayar-report.png', P.reportText(from, to, label)); } }
      });
      return ctl;
    }).catch(function () { App.toast('ساخت تصویر ممکن نشد', 'error'); });
  };
})();
