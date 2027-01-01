/* سرایار — چاپ، PDF، متن گزارش، CSV و تصویر رسید */
(function () {
  'use strict';
  var U = window.U, J = U.J, S = window.S, App = window.App, esc = U.esc;
  var P = App.print = {};

  function m(v) { return U.group(App.toDisplay(v || 0)); }
  function mt(v) { return App.moneyText(v); }
  var unitLbl = function () { return App.unitName(); };
  /* متن‌های اشتراکی با اعداد فارسی؛ شماره کارت لاتین می‌ماند تا در برنامه‌های بانکی درست کپی شود */
  function cardLine(prefix) { var b = S.b; return b.card ? (prefix || '\nکارت صندوق: ') + U.cardFmt(b.card) + (b.cardOwner ? ' به نام ' + b.cardOwner : '') : ''; }

  /* ---------- قالب چاپ ---------- */
  function page(title, body, sub) {
    var b = S.b;
    return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>' +
      "@font-face{font-family:V;src:url('fonts/Vazirmatn-FD-NL-Regular.woff2') format('woff2');font-weight:400}" +
      "@font-face{font-family:V;src:url('fonts/Vazirmatn-FD-NL-Bold.woff2') format('woff2');font-weight:700}" +
      "@font-face{font-family:V;src:url('fonts/Vazirmatn-FD-NL-ExtraBold.woff2') format('woff2');font-weight:800}" +
      '@page{size:A4;margin:14mm 12mm}*{box-sizing:border-box}body{font-family:V,Tahoma,sans-serif;color:#13201C;font-size:11.5pt;line-height:1.7;margin:0}' +
      '.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid #0E7C66;padding-bottom:10px;margin-bottom:16px}' +
      '.hd h1{margin:0;font-size:18pt;font-weight:800;color:#0E7C66}.hd .b{font-size:12pt;font-weight:700}.hd .s{font-size:9.5pt;color:#5E6D68}' +
      'h2{font-size:12.5pt;margin:18px 0 8px;font-weight:800}table{width:100%;border-collapse:collapse;font-size:10.5pt}th,td{padding:6px 8px;border-bottom:1px solid #E1E8E5;text-align:right;vertical-align:top}' +
      'th{background:#EEF3F1;font-weight:700;font-size:10pt}td.n,th.n{text-align:left;white-space:nowrap}tr.tot td{font-weight:800;background:#F6F9F8;border-top:2px solid #0E7C66}' +
      '.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.box{border:1px solid #E1E8E5;border-radius:10px;padding:8px 10px}.box .l{font-size:9pt;color:#5E6D68}.box .v{font-size:12.5pt;font-weight:800}' +
      '.pos{color:#15935F}.neg{color:#D2473A}.muted{color:#5E6D68}.ft{margin-top:26px;border-top:1px solid #E1E8E5;padding-top:8px;font-size:8.5pt;color:#8C9A95;display:flex;justify-content:space-between}' +
      '.sign{display:flex;justify-content:space-between;margin-top:40px;font-size:10pt}.sign div{width:40%;text-align:center;border-top:1px dashed #8C9A95;padding-top:6px}' +
      '.notice{font-size:15pt;line-height:2.2;white-space:pre-wrap;margin-top:30px}.notice-t{font-size:24pt;font-weight:800;text-align:center;margin:20px 0}' +
      '.letter{font-size:12.5pt;line-height:2.3;white-space:pre-wrap;text-align:justify}.meta{display:flex;justify-content:space-between;font-size:10.5pt;margin-bottom:18px}.meta div{line-height:2}' +
      '.stamp{border:2px solid #0E7C66;color:#0E7C66;border-radius:12px;padding:10px 14px;display:inline-block;font-weight:800;font-size:13pt;margin:10px 0}' +
      '.disc{margin-top:22px;font-size:8.5pt;color:#8C9A95;border-top:1px dashed #E1E8E5;padding-top:6px}.photos{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 2px}.photos img{height:150px;border-radius:6px;border:1px solid #E1E8E5}' +
      '.avoid{page-break-inside:avoid}.signs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:10px}.signs div{border:1px solid #E1E8E5;border-radius:8px;height:64px;padding:4px 6px;font-size:9pt;color:#5E6D68}' +
      '.qr{display:inline-block;padding:8px;border:1px solid #E1E8E5;border-radius:12px;background:#fff}.big-card{font-size:22pt;font-weight:800;letter-spacing:2px;direction:ltr;margin:6px 0}' +
      '</style></head><body><div class="hd"><div><h1>' + esc(title) + '</h1>' + (sub ? '<div class="s">' + esc(sub) + '</div>' : '') + '</div><div style="text-align:left"><div class="b">' + esc(b.name) + '</div><div class="s">' +
      esc(b.address || '') + '</div></div></div>' + body + '<div class="ft"><span>تاریخ تهیه: ' + J.label(J.today()) + ' — مبالغ به ' + unitLbl() + '</span><span>تهیه‌شده با سرایار</span></div></body></html>';
  }

  P.page = page; P.m = m;

  /* ---------- گزارش مالی ---------- */
  P.report = function (from, to, label) {
    var s = S.summary(from, to);
    var txs = S.txSorted(function (t) { return t.type !== 'charge' && S.inRange(t, from, to); }).reverse();
    var cats = Object.keys(s.byCat).map(function (k) { return { c: S.cat(k), v: s.byCat[k] }; }).sort(function (a, b) { return b.v - a.v; });
    var body = '<div class="grid"><div class="box"><div class="l">موجودی ابتدای دوره</div><div class="v">' + m(s.opening) + '</div></div><div class="box"><div class="l">دریافتی (شارژ و درآمد)</div><div class="v pos">' + m(s.payments + s.income) +
      '</div></div><div class="box"><div class="l">هزینه‌ها</div><div class="v neg">' + m(s.expense) + '</div></div><div class="box"><div class="l">موجودی پایان دوره</div><div class="v">' + m(s.closing) + '</div></div></div>' +
      (S.b.accounts.length ? '<p class="muted" style="margin:8px 0 0">موجودی حساب‌ها: ' + S.accountsAll().map(function (a) { return esc(a.name) + ' ' + m(S.accountBalances()[a.id] || 0); }).join(' — ') + '</p>' : '') +
      '<p class="muted" style="margin:6px 0 0">شارژ صادرشده در دوره: ' + m(s.charged) + (s.late ? ' (شامل ' + m(s.late) + ' جریمه‌ی دیرکرد)' : '') + (s.credits ? ' — تخفیف و بستانکاری: ' + m(s.credits) : '') + '</p>';
    if (cats.length) body += '<h2>هزینه‌ها به تفکیک دسته</h2><table><tr><th>دسته</th><th class="n">مبلغ</th><th class="n">سهم</th></tr>' + cats.map(function (x) {
      return '<tr><td>' + esc(x.c.name) + '</td><td class="n">' + m(x.v) + '</td><td class="n">' + (s.expense ? Math.round(x.v * 100 / s.expense) : 0) + '٪</td></tr>';
    }).join('') + '<tr class="tot"><td>جمع هزینه‌ها</td><td class="n">' + m(s.expense) + '</td><td></td></tr></table>';
    var inc = txs.filter(function (t) { return t.type === 'income'; });
    var exp = txs.filter(function (t) { return t.type === 'expense'; });
    if (exp.length) body += '<h2>ریز هزینه‌ها</h2><table><tr><th>تاریخ</th><th>شرح</th><th>دسته</th><th class="n">مبلغ</th></tr>' + exp.map(function (t) {
      return '<tr><td>' + t.date + '</td><td>' + esc(t.title) + (t.vendor ? ' <span class="muted">(' + esc(t.vendor) + ')</span>' : '') + '</td><td>' + esc(S.cat(t.category).name) + '</td><td class="n">' + m(t.amount) + '</td></tr>';
    }).join('') + '</table>';
    if (inc.length) body += '<h2>درآمدهای متفرقه</h2><table><tr><th>تاریخ</th><th>شرح</th><th class="n">مبلغ</th></tr>' + inc.map(function (t) {
      return '<tr><td>' + t.date + '</td><td>' + esc(t.title) + '</td><td class="n">' + m(t.amount) + '</td></tr>';
    }).join('') + '</table>';
    body += '<h2>دریافتی از واحدها</h2><table><tr><th>واحد</th><th>نام</th><th class="n">پرداختی در دوره</th><th class="n">مانده‌ی فعلی</th></tr>';
    var bal = S.balances(), paidIn = {};
    txs.forEach(function (t) { if (t.type === 'payment') paidIn[t.unitId] = (paidIn[t.unitId] || 0) + t.amount; });
    S.unitsSorted().forEach(function (u) {
      var b = bal[u.id].total;
      body += '<tr><td>' + esc(u.no) + '</td><td>' + esc(S.occupant(u).name) + '</td><td class="n">' + m(paidIn[u.id] || 0) + '</td><td class="n ' + (b > 0 ? 'neg' : b < 0 ? 'pos' : '') + '">' + (b ? m(Math.abs(b)) + (b > 0 ? ' بدهکار' : ' بستانکار') : 'تسویه') + '</td></tr>';
    });
    body += '<tr class="tot"><td colspan="2">جمع</td><td class="n">' + m(s.payments) + '</td><td class="n">' + m(S.totalDebt()) + ' مطالبات</td></tr></table>';
    body += '<div class="sign"><div>امضای مدیر ساختمان' + (S.b.manager ? '<br>' + esc(S.b.manager) : '') + '</div><div>امضای بازرس / هیئت مدیره</div></div>';
    App.printHtml(page('گزارش مالی ' + label, body, 'از ' + J.label(from) + ' تا ' + J.label(to)), 'گزارش مالی ' + label);
  };
  P.reportText = function (from, to, label) {
    var s = S.summary(from, to), b = S.b;
    var cats = Object.keys(s.byCat).map(function (k) { return { c: S.cat(k), v: s.byCat[k] }; }).sort(function (a, b2) { return b2.v - a.v; });
    var t = '📊 گزارش مالی ' + label + '\n🏢 ' + b.name + '\n\n' +
      '💰 موجودی ابتدای دوره: ' + mt(s.opening) + '\n' +
      '⬇️ دریافتی از واحدها: ' + mt(s.payments) + '\n' + (s.income ? '➕ درآمد متفرقه: ' + mt(s.income) + '\n' : '') +
      '⬆️ هزینه‌ها: ' + mt(s.expense) + '\n' + '🏦 موجودی پایان دوره: ' + mt(s.closing) + '\n';
    if (cats.length) t += '\nریز هزینه‌ها:\n' + cats.map(function (x) { return '• ' + x.c.name + ': ' + mt(x.v); }).join('\n') + '\n';
    var d = S.debtors();
    t += '\n' + (d.length ? '⏳ مطالبات از ' + d.length + ' واحد: ' + mt(S.totalDebt()) : '✅ همه‌ی واحدها تسویه هستند') + '\n\nمدیریت ساختمان';
    return U.toFa(t);
  };

  /* ---------- CSV ---------- */
  P.csv = function (from, to, label) {
    var typeName = { payment: 'پرداخت واحد', expense: 'هزینه', income: 'درآمد', charge: 'شارژ/بدهی', credit: 'بستانکاری/تخفیف', transfer: 'انتقال بین حساب‌ها' };
    var rows = [['تاریخ', 'نوع', 'واحد', 'نام', 'شرح', 'دسته', 'روش پرداخت', 'شماره پیگیری', 'بدهکار (ورود به صندوق)', 'بستانکار (خروج از صندوق)', 'شارژ صادره', 'بستانکاری واحد', 'حساب', 'شماره رسید', 'توضیحات']];
    S.txSorted(function (t) { return S.inRange(t, from, to); }).reverse().forEach(function (t) {
      var u = t.unitId ? S.unit(t.unitId) : null;
      var a = App.toDisplay(t.amount);
      rows.push([t.date, typeName[t.type], u ? u.no : '', u ? S.occupant(u).name : '', t.title || '', t.type === 'expense' ? S.cat(t.category).name : '', t.method ? S.METHODS[t.method] : '', t.ref || '',
        t.type === 'payment' || t.type === 'income' ? a : '', t.type === 'expense' ? a : '', t.type === 'charge' ? a : '', t.type === 'credit' ? a : '',
        t.type === 'transfer' ? S.account(t.account).name + ' ← ' + S.account(t.to).name : S.b.accounts.length && t.type !== 'charge' && t.type !== 'credit' ? S.account(t.account).name : '', t.no || '', t.note || '']);
    });
    var csv = '\ufeff' + rows.map(function (r) {
      return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',');
    }).join('\r\n');
    var name = 'sarayar-' + from.replace(/\//g, '') + '-' + to.replace(/\//g, '') + '.csv';
    App.menu('خروجی اکسل', [
      { icon: 'share-2', label: 'ارسال فایل', sub: 'تلگرام، ایمیل، ذخیره در درایو…', run: function () { App.shareFile(name, 'text/csv', csv); } },
      { icon: 'download', label: 'ذخیره در گوشی', run: function () { App.saveFile(name, 'text/csv', csv); } }
    ]);
  };

  /* ---------- صورتحساب واحد ---------- */
  function ledger(unitId) { return S.ledger(unitId); }
  P.statement = function (unitId) {
    var L = ledger(unitId), u = L.u, oc = S.occupant(u);
    var body = '<table style="margin-bottom:10px"><tr><td>واحد: <b>' + esc(u.no) + '</b></td><td>' + esc(oc.role) + ': <b>' + esc(oc.name || '—') + '</b></td><td>متراژ: ' + (u.area || '—') + '</td><td>نفرات: ' + u.persons + '</td></tr></table>' +
      '<table><tr><th>تاریخ</th><th>شرح</th><th class="n">بدهکار</th><th class="n">بستانکار</th><th class="n">مانده</th></tr>';
    if (u.opening) body += '<tr><td></td><td>مانده‌ی اول دوره</td><td class="n">' + (u.opening > 0 ? m(u.opening) : '') + '</td><td class="n">' + (u.opening < 0 ? m(-u.opening) : '') + '</td><td class="n">' + m(u.opening) + '</td></tr>';
    L.rows.forEach(function (r) {
      var t = r.t, pay = t.type !== 'charge';
      body += '<tr><td>' + t.date + '</td><td>' + esc(t.type === 'payment' ? 'پرداخت' + (t.no ? ' — رسید ' + t.no : '') + (t.method ? ' — ' + S.METHODS[t.method] : '') + (t.ref ? ' (پیگیری ' + t.ref + ')' : '') : t.type === 'credit' ? 'بستانکاری: ' + (t.title || '') : t.title) + '</td><td class="n">' + (pay ? '' : m(t.amount)) + '</td><td class="n">' + (pay ? m(t.amount) : '') +
        '</td><td class="n">' + m(Math.abs(r.run)) + (r.run < 0 ? ' بس' : '') + '</td></tr>';
    });
    body += '<tr class="tot"><td colspan="4">' + (L.balance > 0 ? 'بدهی فعلی' : L.balance < 0 ? 'بستانکاری فعلی' : 'وضعیت') + '</td><td class="n ' + (L.balance > 0 ? 'neg' : 'pos') + '">' + (L.balance ? m(Math.abs(L.balance)) : 'تسویه') + '</td></tr></table>';
    if (L.balance > 0 && S.b.card) body += '<p class="muted" style="margin-top:14px">برای پرداخت: کارت ' + U.cardFmt(S.b.card) + (S.b.cardOwner ? ' به نام ' + esc(S.b.cardOwner) : '') + (S.b.sheba ? ' — شبا ' + esc(S.b.sheba) : '') + '</p>';
    var A = S.aging().units[unitId];
    if (A && (A[1] || A[2] || A[3])) body += '<p class="muted">سن بدهی: ' + ['تا ۳۰ روز', '۳۱ تا ۶۰ روز', '۶۱ تا ۹۰ روز', 'بیش از ۹۰ روز'].map(function (l, i) { return A[i] ? l + ' ' + m(A[i]) : ''; }).filter(Boolean).join('، ') + '</p>';
    App.printHtml(page('صورتحساب واحد ' + u.no, body), 'صورتحساب واحد ' + u.no);
  };
  P.statementText = function (unitId) {
    var L = ledger(unitId), u = L.u, oc = S.occupant(u), b = S.b;
    var t = '🧾 صورتحساب واحد ' + u.no + ' — ' + b.name + '\n' + (oc.name ? oc.role + ': ' + oc.name + '\n' : '') + '\n';
    L.rows.slice(-12).forEach(function (r) {
      t += (r.t.type === 'payment' ? '✅ ' : r.t.type === 'credit' ? '💚 ' : '🔸 ') + J.short(r.t.date) + ' — ' + (r.t.type === 'payment' ? 'پرداخت' : r.t.type === 'credit' ? 'بستانکاری ' + (r.t.title || '') : r.t.title) + ': ' + mt(r.t.amount) + '\n';
    });
    if (L.rows.length > 12) t = t.replace('\n\n', '\n(۱۲ مورد آخر)\n\n');
    t += '\n' + (L.balance > 0 ? '⏳ بدهی فعلی: ' + mt(L.balance) : L.balance < 0 ? '💚 بستانکار: ' + mt(-L.balance) : '✅ حساب تسویه است');
    return U.toFa(t) + (L.balance > 0 ? cardLine('\nکارت: ') : '');
  };

  /* ---------- صدور شارژ ---------- */
  P.batch = function (id) {
    var bt = S.batch(id), alloc = S.allocation(), st = S.batchStats(bt, null, alloc);
    var rows = S.b.tx.filter(function (t) { return t.batchId === id && t.type === 'charge'; }).map(function (t) { return { t: t, u: S.unit(t.unitId) }; })
      .sort(function (a, b) { return (parseFloat(a.u ? a.u.no : 0) || 0) - (parseFloat(b.u ? b.u.no : 0) || 0); });
    var body = '<table><tr><th>واحد</th><th>نام</th><th class="n">متراژ</th><th class="n">نفرات</th><th class="n">مبلغ</th><th>وضعیت</th></tr>' + rows.map(function (r) {
      var paid = alloc[r.t.id] || 0, u = r.u || { no: '?', area: 0, persons: 0, owner: {}, tenant: {} };
      return '<tr><td>' + esc(u.no) + '</td><td>' + esc(r.u ? S.occupant(r.u).name : '') + '</td><td class="n">' + (u.area || '') + '</td><td class="n">' + (u.persons || '') + '</td><td class="n">' + m(r.t.amount) + '</td><td class="' + (paid >= r.t.amount ? 'pos' : 'neg') + '">' +
        (paid >= r.t.amount ? 'پرداخت شده' : paid ? 'ناقص' : 'پرداخت نشده') + '</td></tr>';
    }).join('') + '<tr class="tot"><td colspan="4">جمع</td><td class="n">' + m(st.total) + '</td><td>' + st.percent + '٪ وصول</td></tr></table>' +
      (bt.meta && bt.meta.desc ? '<p class="muted">' + esc(bt.meta.desc) + '</p>' : '') +
      (S.b.card ? '<p class="muted">شماره کارت صندوق: ' + U.cardFmt(S.b.card) + (S.b.cardOwner ? ' به نام ' + esc(S.b.cardOwner) : '') + '</p>' : '');
    App.printHtml(page(bt.title, body, 'تاریخ صدور: ' + J.label(bt.date) + (bt.due ? ' — مهلت پرداخت: ' + J.label(bt.due) : '')), bt.title);
  };
  P.batchText = function (id) {
    var bt = S.batch(id), alloc = S.allocation();
    var t = '📋 ' + bt.title + ' — ' + S.b.name + '\n' + (bt.due ? '⏰ مهلت پرداخت: ' + J.label(bt.due) + '\n' : '') + '\n';
    S.b.tx.filter(function (x) { return x.batchId === id && x.type === 'charge'; }).map(function (x) { return { t: x, u: S.unit(x.unitId) }; })
      .sort(function (a, b) { return (parseFloat(a.u ? a.u.no : 0) || 0) - (parseFloat(b.u ? b.u.no : 0) || 0); })
      .forEach(function (r) { t += ((alloc[r.t.id] || 0) >= r.t.amount ? '✅' : '⬜️') + ' واحد ' + (r.u ? r.u.no : '?') + ': ' + mt(r.t.amount) + '\n'; });
    return U.toFa(t) + cardLine() + (S.b.payLink ? '\nپرداخت اینترنتی: ' + S.b.payLink : '');
  };

  /* ---------- بدهکاران و مانده‌ها ---------- */
  P.debtors = function () {
    var d = S.debtors();
    var body = '<table><tr><th>واحد</th><th>نام</th><th>تلفن</th><th class="n">بدهی</th></tr>' + d.map(function (x) {
      var oc = S.occupant(x.unit);
      return '<tr><td>' + esc(x.unit.no) + '</td><td>' + esc(oc.name) + '</td><td>' + esc(oc.phone || '') + '</td><td class="n neg">' + m(x.amount) + '</td></tr>';
    }).join('') + '<tr class="tot"><td colspan="3">جمع مطالبات</td><td class="n">' + m(S.totalDebt()) + '</td></tr></table>';
    App.printHtml(page('فهرست بدهکاران', body, 'تا تاریخ ' + J.label(J.today())), 'بدهکاران');
  };
  P.debtorsText = function () {
    var d = S.debtors();
    if (!d.length) return '✅ همه‌ی واحدهای ' + S.b.name + ' تسویه هستند.';
    var t = '⏳ بدهی واحدها — ' + S.b.name + '\nتا تاریخ ' + J.label(J.today()) + '\n\n';
    d.forEach(function (x) { t += '• واحد ' + x.unit.no + ': ' + mt(x.amount) + '\n'; });
    t += '\nجمع: ' + mt(S.totalDebt());
    return U.toFa(t) + cardLine();
  };
  P.balances = function () {
    var bal = S.balances();
    var body = '<table><tr><th>واحد</th><th>ساکن</th><th class="n">جمع شارژ</th><th class="n">جمع پرداخت</th><th class="n">مانده</th></tr>' + S.unitsSorted().map(function (u) {
      var r = bal[u.id];
      return '<tr><td>' + esc(u.no) + '</td><td>' + esc(S.occupant(u).name) + '</td><td class="n">' + m(r.charged + Math.max(0, u.opening || 0)) + '</td><td class="n">' + m(r.paid + r.credit + Math.max(0, -(u.opening || 0))) + '</td><td class="n ' + (r.total > 0 ? 'neg' : r.total < 0 ? 'pos' : '') + '">' +
        (r.total ? m(Math.abs(r.total)) + (r.total > 0 ? ' بد' : ' بس') : 'تسویه') + '</td></tr>';
    }).join('') + '</table><p class="muted">بد = بدهکار، بس = بستانکار — ستون پرداخت شامل تخفیف‌ها و بستانکاری‌ها هم هست.</p>';
    App.printHtml(page('مانده‌حساب واحدها', body, 'تا تاریخ ' + J.label(J.today())), 'مانده حساب واحدها');
  };
  P.notice = function (n) {
    var body = '<div class="notice-t">' + esc(n.title || 'اطلاعیه') + '</div><div class="notice">' + esc(n.body) + '</div><p style="text-align:left;margin-top:30px">' + J.label(n.date) + '<br>مدیریت ساختمان</p>';
    App.printHtml(page('اطلاعیه', body), n.title || 'اطلاعیه');
  };

  /* ---------- رسید ---------- */
  P.receiptData = function (txId) {
    var t = S.txById(txId), u = S.unit(t.unitId), oc = u ? S.occupant(u) : { name: '' }, bal = u ? S.balance(u.id) : 0, b = S.b;
    return { t: t, u: u, oc: oc, bal: bal, b: b, no: t.no ? String(t.no) : String(t.createdAt || Date.now()).slice(-6) };
  };
  P.receiptText = function (txId) {
    var d = P.receiptData(txId);
    var t = '🧾 رسید پرداخت — ' + d.b.name + '\n\n' + 'واحد: ' + (d.u ? d.u.no : '—') + (d.oc.name ? ' (' + d.oc.name + ')' : '') + '\n' + 'مبلغ: ' + mt(d.t.amount) + '\n' +
      'تاریخ: ' + J.label(d.t.date) + '\n' + 'شماره رسید: ' + d.no + '\n' + (d.t.method ? 'روش: ' + S.METHODS[d.t.method] + '\n' : '') + (d.t.ref ? 'شماره پیگیری: ' + d.t.ref + '\n' : '') +
      (d.t.title && d.t.title !== 'پرداخت' ? 'بابت: ' + d.t.title + '\n' : '') + '\n' + (d.bal > 0 ? 'مانده بدهی: ' + mt(d.bal) : d.bal < 0 ? 'بستانکار: ' + mt(-d.bal) : '✅ حساب واحد تسویه است') + '\n\nبا تشکر — مدیریت ساختمان';
    return U.toFa(t);
  };
  P.receipt = function (txId) {
    var d = P.receiptData(txId);
    var body = '<div style="max-width:420px;margin:0 auto;border:1.5px solid #E1E8E5;border-radius:14px;padding:18px"><div style="text-align:center;font-size:22pt;font-weight:800;color:#15935F">' + m(d.t.amount) + ' <span style="font-size:11pt">' + unitLbl() + '</span></div>' +
      '<div style="text-align:center" class="muted">' + esc(App.wordsText(d.t.amount)) + '</div><table style="margin-top:12px">' +
      '<tr><td>واحد</td><td class="n">' + esc(d.u ? d.u.no : '—') + '</td></tr><tr><td>پرداخت‌کننده</td><td class="n">' + esc(d.oc.name || '—') + '</td></tr><tr><td>تاریخ</td><td class="n">' + J.label(d.t.date) + '</td></tr>' +
      (d.t.method ? '<tr><td>روش</td><td class="n">' + S.METHODS[d.t.method] + '</td></tr>' : '') + (d.t.ref ? '<tr><td>پیگیری</td><td class="n">' + esc(d.t.ref) + '</td></tr>' : '') +
      '<tr><td>شماره رسید</td><td class="n">' + d.no + '</td></tr><tr class="tot"><td>مانده حساب</td><td class="n">' + (d.bal > 0 ? m(d.bal) + ' بدهکار' : d.bal < 0 ? m(-d.bal) + ' بستانکار' : 'تسویه') + '</td></tr></table>' +
      '<div class="sign" style="margin-top:30px"><div>مهر و امضای مدیر</div></div></div>';
    App.printHtml(page('رسید پرداخت', body), 'رسید پرداخت');
  };
  /* تصویر رسید روی بوم؛ خروجی dataURL */
  P.receiptImage = function (txId) {
    var d = P.receiptData(txId);
    var fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('400 30px Vazirmatn'), document.fonts.load('700 30px Vazirmatn'), document.fonts.load('800 30px Vazirmatn')]) : Promise.resolve();
    return fontsReady.then(function () {
      var W = 1080, rows = [['واحد', d.u ? d.u.no + (d.oc.name ? ' — ' + d.oc.name : '') : '—'], ['تاریخ پرداخت', J.label(d.t.date, true)]];
      if (d.t.method) rows.push(['روش پرداخت', S.METHODS[d.t.method]]);
      if (d.t.ref) rows.push(['شماره پیگیری', d.t.ref]);
      if (d.t.title && d.t.title !== 'پرداخت') rows.push(['بابت', d.t.title]);
      rows.push(['شماره رسید', d.no]);
      var H = 760 + rows.length * 84 + 150;
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var x = c.getContext('2d');
      x.direction = 'rtl';
      // پس‌زمینه
      x.fillStyle = '#F3F6F5'; x.fillRect(0, 0, W, H);
      var g = x.createLinearGradient(0, 0, W, 420); g.addColorStop(0, '#0E7C66'); g.addColorStop(1, '#0B6473');
      x.fillStyle = g; x.fillRect(0, 0, W, 420);
      x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.arc(120, 40, 220, 0, Math.PI * 2); x.fill();
      // سربرگ
      x.fillStyle = '#fff'; x.textAlign = 'right';
      x.font = '800 46px Vazirmatn'; x.fillText(d.b.name, W - 70, 110);
      x.font = '400 32px Vazirmatn'; x.globalAlpha = .85; x.fillText('رسید پرداخت', W - 70, 164); x.globalAlpha = 1;
      // کارت سفید
      roundRect(x, 50, 220, W - 100, H - 300, 40); x.fillStyle = '#fff'; x.shadowColor = 'rgba(10,40,30,.12)'; x.shadowBlur = 40; x.shadowOffsetY = 10; x.fill(); x.shadowColor = 'transparent';
      // تیک
      x.fillStyle = '#DDF3E8'; x.beginPath(); x.arc(W / 2, 220, 70, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#15935F'; x.beginPath(); x.arc(W / 2, 220, 52, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 12; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(W / 2 - 22, 222); x.lineTo(W / 2 - 4, 240); x.lineTo(W / 2 + 26, 204); x.stroke();
      // مبلغ
      x.textAlign = 'center'; x.fillStyle = '#13201C'; x.font = '800 84px Vazirmatn';
      x.fillText(U.group(App.toDisplay(d.t.amount)) + ' ' + App.unitName(), W / 2, 410);
      x.font = '400 30px Vazirmatn'; x.fillStyle = '#5E6D68';
      wrap(x, App.wordsText(d.t.amount), W / 2, 466, W - 200, 42);
      // ردیف‌ها
      var y = 580;
      rows.forEach(function (r) {
        x.strokeStyle = '#E1E8E5'; x.lineWidth = 2; x.setLineDash([8, 8]); x.beginPath(); x.moveTo(110, y + 30); x.lineTo(W - 110, y + 30); x.stroke(); x.setLineDash([]);
        x.textAlign = 'right'; x.fillStyle = '#5E6D68'; x.font = '400 32px Vazirmatn'; x.fillText(r[0], W - 110, y);
        x.textAlign = 'left'; x.fillStyle = '#13201C'; x.font = '700 32px Vazirmatn'; x.fillText(fit(x, String(r[1]), 560), 110, y);
        y += 84;
      });
      // مانده
      y += 10;
      roundRect(x, 100, y - 50, W - 200, 96, 24);
      x.fillStyle = d.bal > 0 ? '#FBE5E2' : '#DDF3E8'; x.fill();
      x.textAlign = 'center'; x.fillStyle = d.bal > 0 ? '#D2473A' : '#15935F'; x.font = '700 34px Vazirmatn';
      x.fillText(d.bal > 0 ? 'مانده‌ی بدهی: ' + App.moneyText(d.bal) : d.bal < 0 ? 'بستانکار: ' + App.moneyText(-d.bal) : 'حساب واحد تسویه است ✓', W / 2, y + 10);
      // پانویس
      x.fillStyle = '#8C9A95'; x.font = '400 26px Vazirmatn'; x.fillText('صادرشده با سرایار — دستیار مدیر ساختمان', W / 2, H - 34);
      return c.toDataURL('image/png');
    });
    function roundRect(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
    function fit(x, s, max) { if (x.measureText(s).width <= max) return s; while (s.length > 1 && x.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
    function wrap(x, text, cx, y, max, lh) {
      var words = text.split(' '), line = '';
      words.forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (x.measureText(test).width > max && line) { x.fillText(line, cx, y); line = w; y += lh; } else line = test;
      });
      if (line) x.fillText(line, cx, y);
    }
  };
})();
