/* سرایار — ابزارهای بانکی: اعتبارسنجی کارت و شبا، شناسه‌ی قبض و پرداخت، خواندن پیامک واریز و تطبیق آن با واحدها
   جدول پیشوند کارت‌ها، کد بانک‌ها در شبا و الگوریتم رقم کنترل قبض بر پایه‌ی داده‌های persian-tools (مجوز MIT) */
(function () {
  'use strict';
  var U = window.U;

  /* ---------- کارت بانکی ---------- */
  var BIN = {
    '170019': 'ملی', '603799': 'ملی', '589210': 'سپه', '627381': 'انصار (سپه)', '639599': 'قوامین (سپه)', '639370': 'مهر اقتصاد (سپه)',
    '627648': 'توسعه صادرات', '207177': 'توسعه صادرات', '627961': 'صنعت و معدن', '603770': 'کشاورزی', '639217': 'کشاورزی',
    '628023': 'مسکن', '627760': 'پست بانک', '502908': 'توسعه تعاون', '627412': 'اقتصاد نوین', '622106': 'پارسیان', '627884': 'پارسیان',
    '639194': 'پارسیان', '502229': 'پاسارگاد', '639347': 'پاسارگاد', '627488': 'کارآفرین', '502910': 'کارآفرین', '621986': 'سامان',
    '639346': 'سینا', '639607': 'سرمایه', '636214': 'آینده', '502806': 'شهر', '504706': 'شهر', '502938': 'دی', '603769': 'صادرات',
    '903769': 'صادرات', '610433': 'ملت', '991975': 'ملت', '627353': 'تجارت', '585983': 'تجارت', '589463': 'رفاه کارگران',
    '505785': 'ایران زمین', '636949': 'حکمت ایرانیان', '505416': 'گردشگری', '505426': 'گردشگری', '606373': 'قرض‌الحسنه مهر ایران',
    '628157': 'مؤسسه‌ی اعتباری توسعه', '505801': 'کوثر', '504172': 'قرض‌الحسنه رسالت', '606256': 'مؤسسه‌ی اعتباری ملل',
    '507677': 'مؤسسه‌ی اعتباری نور', '585947': 'خاورمیانه', '636795': 'مرکزی', '636797': 'مرکزی'
  };
  var IBAN = {
    '010': 'مرکزی', '011': 'صنعت و معدن', '012': 'ملت', '013': 'رفاه کارگران', '014': 'مسکن', '015': 'سپه', '016': 'کشاورزی',
    '017': 'ملی', '018': 'تجارت', '019': 'صادرات', '020': 'توسعه صادرات', '021': 'پست بانک', '022': 'توسعه تعاون',
    '051': 'مؤسسه‌ی اعتباری توسعه', '052': 'قوامین', '053': 'کارآفرین', '054': 'پارسیان', '055': 'اقتصاد نوین', '056': 'سامان',
    '057': 'پاسارگاد', '058': 'سرمایه', '059': 'سینا', '060': 'قرض‌الحسنه مهر ایران', '061': 'شهر', '062': 'آینده', '063': 'انصار',
    '064': 'گردشگری', '065': 'حکمت ایرانیان', '066': 'دی', '069': 'ایران زمین', '070': 'قرض‌الحسنه رسالت', '073': 'کوثر',
    '075': 'مؤسسه‌ی اعتباری ملل', '078': 'خاورمیانه', '079': 'مهر اقتصاد', '080': 'مؤسسه‌ی اعتباری نور', '090': 'قرض‌الحسنه مهر ایران',
    '095': 'ایران و ونزوئلا'
  };
  function digits(s) { return U.toLatin(s).replace(/\D/g, ''); }
  function bankLabel(name) { return name ? (/^(مؤسسه|پست|قرض)/.test(name) ? name : 'بانک ' + name) : ''; }

  function cardValid(s) {
    var c = digits(s);
    if (c.length !== 16 || +c.substr(1, 10) === 0 || +c.substr(10, 6) === 0) return false;
    var sum = 0;
    for (var i = 0; i < 16; i++) { var v = +c.charAt(i) * (i % 2 === 0 ? 2 : 1); sum += v > 9 ? v - 9 : v; }
    return sum % 10 === 0;
  }
  function cardBank(s) { var c = digits(s); return c.length >= 6 ? bankLabel(BIN[c.slice(0, 6)]) : ''; }

  /* ---------- شبا ---------- */
  function ibanNorm(s) {
    var t = U.toLatin(s).toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (/^\d{24}$/.test(t)) t = 'IR' + t;
    return t;
  }
  function ibanValid(s) {
    var t = ibanNorm(s);
    if (!/^IR\d{24}$/.test(t)) return false;
    var n = t.slice(4) + '1827' + t.slice(2, 4), r = 0;   // I=18، R=27
    for (var i = 0; i < n.length; i++) r = (r * 10 + (+n.charAt(i))) % 97;
    return r === 1;
  }
  function ibanBank(s) { var t = ibanNorm(s); return /^IR\d{24}$/.test(t) ? bankLabel(IBAN[t.slice(4, 7)]) : ''; }
  function ibanFmt(s) { var t = ibanNorm(s); return t ? t.replace(/(.{4})(?=.)/g, '$1 ') : ''; }

  /* ---------- شناسه‌ی قبض و پرداخت ---------- */
  var BILL_TYPES = { 1: 'آب', 2: 'برق', 3: 'گاز', 4: 'تلفن ثابت', 5: 'تلفن همراه', 6: 'عوارض شهرداری', 8: 'مالیات', 9: 'جریمه‌ی رانندگی' };
  function calBit(s) {
    var sum = 0, w = 2;
    for (var i = s.length - 1; i >= 0; i--) { if (w === 8) w = 2; sum += (+s.charAt(i)) * w; w++; }
    var r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  }
  /* خروجی: نوع قبض، مبلغ (تومان)، درستی شناسه‌ها */
  function bill(billId, payId) {
    var b = digits(billId), p = digits(payId);
    if (!p && b.length >= 26) { p = b.slice(13); b = b.slice(0, 13); }   // بارکد ۲۶ رقمی قبض: ۱۳ رقم شناسه‌ی قبض + ۱۳ رقم شناسه‌ی پرداخت
    b = b.replace(/^0+/, ''); p = p.replace(/^0+/, '');
    var r = { billId: b, payId: p, typeCode: 0, type: '', amount: 0, validId: false, validPay: false, valid: false };
    if (b.length >= 6) {
      r.typeCode = +b.charAt(b.length - 2);
      r.type = BILL_TYPES[r.typeCode] || '';
      r.validId = !!r.type && calBit(b.slice(0, -1)) === +b.slice(-1);
    }
    if (p.length >= 6) {
      var core = p.slice(0, -2), c1 = +p.charAt(p.length - 2), c2 = +p.charAt(p.length - 1);
      r.validPay = calBit(core) === c1 && calBit(b + core + c1) === c2;
      r.amount = (parseInt(p.slice(0, -5), 10) || 0) * 100;   // هزار ریال → تومان
    }
    r.valid = r.validId && r.validPay;
    return r;
  }

  /* ---------- خواندن پیامک بانک ---------- */
  function normText(s) {
    return U.toLatin(String(s || ''))
      .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/٬/g, ',').replace(/٫/g, '.')
      .replace(/[–—−]/g, '-').replace(/\r/g, '');
  }
  function hash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  var RE_DEP = /واریز|بستانکار|افزایش|دریافت|انتقال\s*به\s*حساب\s*شما|به\s*حساب\s*شما|واریزی|انتقال\s*وجه\s*به/;
  var RE_WD = /برداشت|خرید|بدهکار|کسر|کاهش|انتقال\s*از|پرداخت\s*قبض|کارمزد|حق\s*اشتراک|هزینه/;
  var RE_BAL = /مانده|موجودی|ماندہ/;
  // «افزایش موجودی ۱,۰۰۰,۰۰۰» واریز است و «کاهش موجودی …» برداشت، با اینکه واژه‌ی «موجودی» دارند
  var RE_INC = /افزایش\s*(?:موجودی|مانده|حساب)[^\d]*$/, RE_DEC = /کاهش\s*(?:موجودی|مانده|حساب)[^\d]*$/;

  function findDate(seg, today) {
    var tp = U.J.parse(today) || { jy: 1405, jm: 1, jd: 1 };
    var m = /(\d{2,4})\s*[\/.]\s*(\d{1,2})\s*[\/.]\s*(\d{1,2})/.exec(seg), y, mo, d;
    if (m) {
      y = +m[1]; mo = +m[2]; d = +m[3];
      if (y < 100) y += 1400;
      if (y >= 1300 && y < 1500) { var s = U.J.make(y, mo, d); if (U.J.parse(s)) return s; }
    }
    m = /(?:^|\D)(\d{2})(\d{2})\s*-\s*\d{1,2}:\d{2}/.exec(seg);   // «1011-14:30»: ماه و روز
    if (m) {
      mo = +m[1]; d = +m[2]; y = tp.jy;
      if (mo > tp.jm) y -= 1;
      var s2 = U.J.make(y, mo, d); if (U.J.parse(s2)) return s2;
    }
    return '';
  }
  function mask(x) { return x.replace(/\d/g, '#'); }
  function findTime(seg) { var m = /(\d{1,2}):(\d{2})/.exec(seg); return m ? U.pad(+m[1]) + ':' + m[2] : ''; }

  /* متن یک یا چند پیامک → فهرست مبلغ‌ها با نوع (واریز/برداشت/مانده/نامشخص) */
  function parseSms(text, opt) {
    opt = opt || {};
    var today = opt.today || U.J.today();
    var raw = normText(text);
    var segs = raw.split(/\n\s*\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    // اگر چند پیامک بدون خط خالی پشت هم آمده‌اند: هر خطی که با نام بانک یا «بانک» شروع شود، پیامک تازه است
    var out = [];
    segs.forEach(function (seg) {
      var parts = seg.split(/\n(?=\s*(?:(?:بانک|بلو)(?:\s|$)|(?:blu|bank)\b))/i);
      parts.forEach(function (p) { if (p.trim()) out.push(p.trim()); });
    });
    var items = [];
    out.forEach(function (seg, si) {
      var date = findDate(seg, today), time = findTime(seg);
      var segDep = RE_DEP.test(seg), segWd = RE_WD.test(seg);
      var lines = seg.split('\n');
      lines.forEach(function (line, li) {
        // پوشاندن چیزهایی که مبلغ نیستند: شبا، تاریخ، ساعت، شماره‌ی کارت و حساب، موبایل
        var masked = line
          .replace(/IR\s?\d[\d\s]{10,}/gi, mask)
          .replace(/\d{2,4}\s*[\/.]\s*\d{1,2}\s*[\/.]\s*\d{1,2}(?![\d.,])/g, mask)
          .replace(/\d{1,2}:\d{2}(:\d{2})?/g, mask)
          .replace(/\d{4}(\s*-\s*#)/g, '####$1')
          .replace(/[\d*xX]*[*xX]+[\d*xX]*/g, mask)
          .replace(/\d+(?:[.\-\/]\d+){2,}/g, function (x) { return /^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(x) ? x : mask(x); })
          .replace(/(^|\D)(0?9\d{9})(?!\d)/g, function (x, a, b) { return a + mask(b); });
        var re = /([+\-]?)(\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3}){2,}|\d{4,})(?![\d])(\s*(?:ریال|تومان))?([+\-]?)/g, m;
        while ((m = re.exec(masked))) {
          var numStr = m[2], plain = numStr.replace(/[.,]/g, ''), grouped = /[.,]/.test(numStr);
          var val = parseInt(plain, 10);
          if (!(val > 0)) continue;
          if (!grouped && (plain.length > 10 || val < 10000)) continue;          // شماره حساب یا عدد کوچک
          var before = masked.slice(Math.max(0, m.index - 30), m.index), after = masked.slice(m.index + m[0].length, m.index + m[0].length + 16);
          if (!grouped && /(حساب|کارت|شماره|پیگیری|مرجع|ارجاع|سند|کد|شناسه|ترمینال|پایانه)\s*[:：]?\s*$/.test(before)) continue;
          var lead = m[1];
          if (lead === '-' && /[\u0600-\u06FFa-zA-Z]/.test(masked.charAt(m.index - 1))) lead = '';   // «-» جداکننده است نه علامت
          var sign = lead || m[4] || '', unitWord = (m[3] || '').trim();
          var kind, near = before.slice(-26);
          if (RE_INC.test(near)) kind = 'deposit';
          else if (RE_DEC.test(near)) kind = 'withdraw';
          else if (RE_BAL.test(before.slice(-18))) kind = 'balance';
          else if (sign === '+') kind = 'deposit';
          else if (sign === '-') kind = 'withdraw';
          else if (RE_BAL.test(line) && !RE_DEP.test(line)) kind = 'balance';
          else if (RE_DEP.test(line)) kind = 'deposit';
          else if (RE_WD.test(line)) kind = 'withdraw';
          else if (li > 0 && RE_DEP.test(lines[li - 1]) && !RE_WD.test(lines[li - 1])) kind = 'deposit';
          else if (li > 0 && RE_WD.test(lines[li - 1]) && !RE_DEP.test(lines[li - 1])) kind = 'withdraw';
          else if (segDep && !segWd) kind = 'deposit';
          else if (segWd && !segDep) kind = 'withdraw';
          else kind = 'unknown';
          var toman = unitWord === 'تومان' || /^\s*تومان/.test(after) || (opt.unit === 'toman' && unitWord !== 'ریال');
          items.push({
            seg: si, line: li, kind: kind, raw: numStr, rial: toman ? val * 10 : val, amount: toman ? val : Math.round(val / 10), odd: !toman && val % 10 !== 0,
            date: date, time: time, text: seg, key: hash(plain + '|' + date + '|' + time + '|' + seg.replace(/\s+/g, '').slice(0, 60))
          });
        }
      });
    });
    return items;
  }

  /* ---------- تطبیق واریزی با واحد ---------- */
  function normName(s) { return normText(s).replace(/[\s\u200c\u200d‌.]/g, '').replace(/آ/g, 'ا'); }
  /* ctx: { units:[unit], bal:{id:total}, charges:{id:[مبلغ شارژها، جدیدترین اول]}, tagged:bool, occupantName:fn } */
  function matchDeposit(item, ctx) {
    var text = normName(item.text), a = item.amount, scores = [];
    ctx.units.forEach(function (u) {
      var s = 0, why = [];
      var bal = ctx.bal[u.id] || 0;
      if (bal > 0 && a === bal) { s = Math.max(s, 100); why.push('برابر بدهی فعلی'); }
      var ch = ctx.charges[u.id] || [];
      if (ch.length) {
        var last = ch[0];
        for (var k = 1; k <= 12; k++) if (last > 0 && a === last * k) { s = Math.max(s, k === 1 ? 92 : 88); why.push(k === 1 ? 'برابر آخرین شارژ' : 'برابر ' + U.toFa(k) + ' ماه شارژ'); break; }
        var acc = 0;
        for (var j = 0; j < ch.length && j < 12; j++) { acc += ch[j]; if (j > 0 && acc === a) { s = Math.max(s, 88); why.push('جمع ' + U.toFa(j + 1) + ' شارژ آخر'); break; } }
      }
      if (ctx.tagged && u.code && u.code < 1000 && a >= 1000 && a % 1000 === u.code) { s = Math.max(s, 80); why.push('کد واحد در مبلغ'); }
      var names = [u.owner && u.owner.name, u.tenant && u.tenant.name].filter(function (n) { return n && normName(n).length >= 5; });
      for (var i = 0; i < names.length; i++) if (text.indexOf(normName(names[i])) >= 0) { s = Math.max(s, 86); why.push('نام پرداخت‌کننده'); break; }
      if (why.length > 1) s = Math.min(100, s + 8);
      if (s > 0) scores.push({ unitId: u.id, score: s, why: why });
    });
    scores.sort(function (x, y) { return y.score - x.score; });
    var best = scores[0] || null, second = scores[1] || null;
    var sure = !!best && best.score >= 80 && (!second || second.score < best.score);
    return { unitId: sure ? best.unitId : '', score: best ? best.score : 0, why: best ? best.why : [], alts: scores.slice(0, 4) };
  }

  window.Bank = {
    cardValid: cardValid, cardBank: cardBank, ibanNorm: ibanNorm, ibanValid: ibanValid, ibanBank: ibanBank, ibanFmt: ibanFmt,
    bill: bill, BILL_TYPES: BILL_TYPES, parseSms: parseSms, matchDeposit: matchDeposit, hash: hash, normText: normText, digits: digits, bankLabel: bankLabel
  };
})();
