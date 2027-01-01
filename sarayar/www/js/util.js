/* سرایار — ابزارهای پایه: تاریخ شمسی، قالب‌بندی اعداد و مبلغ، عدد به حروف */
(function () {
  'use strict';

  /* ---------- تقویم جلالی (الگوریتم jalaali-js، مجوز MIT) ---------- */
  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }
  function jalCal(jy, withoutLeap) {
    var bl = BREAKS.length, gy = jy + 621, leapJ = -14, jp = BREAKS[0], jm, jump = 0, leap, leapG, march, n, i;
    if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error('Invalid Jalaali year ' + jy);
    for (i = 1; i < bl; i += 1) {
      jm = BREAKS[i]; jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    march = 20 + leapJ - leapG;
    if (withoutLeap) return { gy: gy, march: march };
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }
  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  }
  function d2g(jdn) {
    var j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    var i = div(mod(j, 1461), 4) * 5 + 308;
    var gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1;
    return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm: gm, gd: gd };
  }
  function j2d(jy, jm, jd) {
    var r = jalCal(jy, true);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }
  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy, false), k = jdn - g2d(gy, 3, r.march), jm, jd;
    if (k >= 0) {
      if (k <= 185) return { jy: jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
      k -= 186;
    } else {
      jy -= 1; k += 179;
      if (r.leap === 1) k += 1;
    }
    jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }

  var MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  var WEEKDAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isLeap(jy) { return jalCal(jy, false).leap === 0; }
  function monthLength(jy, jm) { return jm <= 6 ? 31 : jm <= 11 ? 30 : (isLeap(jy) ? 30 : 29); }

  var J = {
    MONTHS: MONTHS,
    fromDate: function (d) {
      var r = d2j(g2d(d.getFullYear(), d.getMonth() + 1, d.getDate()));
      return r.jy + '/' + pad(r.jm) + '/' + pad(r.jd);
    },
    today: function () { return J.fromDate(new Date()); },
    parse: function (s) {
      var m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(String(s || ''));
      if (!m) return null;
      var jy = +m[1], jm = +m[2], jd = +m[3];
      if (jm < 1 || jm > 12 || jd < 1 || jd > monthLength(jy, jm)) return null;
      return { jy: jy, jm: jm, jd: jd };
    },
    make: function (jy, jm, jd) { return jy + '/' + pad(jm) + '/' + pad(jd); },
    toDate: function (s) {
      var p = J.parse(s); if (!p) return null;
      var g = d2g(j2d(p.jy, p.jm, p.jd));
      return new Date(g.gy, g.gm - 1, g.gd, 12);
    },
    addDays: function (s, n) {
      var p = J.parse(s); if (!p) return s;
      var r = d2j(j2d(p.jy, p.jm, p.jd) + n);
      return J.make(r.jy, r.jm, r.jd);
    },
    addMonths: function (s, n) {
      var p = J.parse(s); if (!p) return s;
      var t = p.jy * 12 + (p.jm - 1) + n, jy = Math.floor(t / 12), jm = t % 12 + 1;
      return J.make(jy, jm, Math.min(p.jd, monthLength(jy, jm)));
    },
    diffDays: function (a, b) {   // b - a به روز
      var pa = J.parse(a), pb = J.parse(b); if (!pa || !pb) return 0;
      return j2d(pb.jy, pb.jm, pb.jd) - j2d(pa.jy, pa.jm, pa.jd);
    },
    monthLength: monthLength,
    isLeap: isLeap,
    period: function (s) { return String(s || '').slice(0, 7).replace('/', '-'); },   // «1405-10»
    periodOf: function (jy, jm) { return jy + '-' + pad(jm); },
    periodParts: function (p) { var a = String(p).split('-'); return { jy: +a[0], jm: +a[1] }; },
    periodLabel: function (p) { var a = J.periodParts(p); return MONTHS[a.jm - 1] + ' ' + a.jy; },
    periodShift: function (p, n) {
      var a = J.periodParts(p), t = a.jy * 12 + a.jm - 1 + n;
      return J.periodOf(Math.floor(t / 12), t % 12 + 1);
    },
    currentPeriod: function () { return J.period(J.today()); },
    weekday: function (s) { var d = J.toDate(s); return d ? WEEKDAYS[d.getDay()] : ''; },
    label: function (s, withWeekday) {   // «۱۱ دی ۱۴۰۵»
      var p = J.parse(s); if (!p) return s || '';
      return (withWeekday ? J.weekday(s) + ' ' : '') + p.jd + ' ' + MONTHS[p.jm - 1] + ' ' + p.jy;
    },
    short: function (s) { var p = J.parse(s); return p ? p.jd + ' ' + MONTHS[p.jm - 1] : ''; },
    relative: function (s) {
      var d = J.diffDays(J.today(), s);
      if (d === 0) return 'امروز';
      if (d === -1) return 'دیروز';
      if (d === 1) return 'فردا';
      if (d < 0 && d > -30) return (-d) + ' روز پیش';
      if (d > 0 && d < 30) return d + ' روز دیگر';
      return J.label(s);
    }
  };

  /* ---------- اعداد ---------- */
  var FA = '۰۱۲۳۴۵۶۷۸۹', AR = '٠١٢٣٤٥٦٧٨٩';
  function toLatin(s) {
    return String(s == null ? '' : s).replace(/[۰-۹]/g, function (c) { return FA.indexOf(c); })
      .replace(/[٠-٩]/g, function (c) { return AR.indexOf(c); });
  }
  function toFa(s) { return String(s).replace(/\d/g, function (c) { return FA[c]; }); }
  function group(n) {
    var neg = n < 0, s = String(Math.round(Math.abs(n)));
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }
  function parseNum(s) {
    var t = toLatin(s).replace(/[,٬،\s]/g, '').replace(/[٫]/g, '.');
    if (t === '' || t === '-') return 0;
    var v = parseFloat(t);
    return isFinite(v) ? v : 0;
  }

  /* عدد به حروف */
  var ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
  var TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
  var TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
  var HUNDREDS = ['', 'یکصد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
  var SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'هزار میلیارد', 'میلیون میلیارد'];
  function three(n) {
    var parts = [], h = Math.floor(n / 100), r = n % 100;
    if (h) parts.push(HUNDREDS[h]);
    if (r >= 10 && r < 20) parts.push(TEENS[r - 10]);
    else {
      var t = Math.floor(r / 10), o = r % 10;
      if (t) parts.push(TENS[t]);
      if (o) parts.push(ONES[o]);
    }
    return parts.join(' و ');
  }
  function words(n) {
    n = Math.round(Math.abs(n));
    if (!n) return 'صفر';
    var groups = [], i = 0;
    while (n > 0 && i < SCALES.length) {
      var g = n % 1000;
      if (g) groups.unshift(i === 1 && g === 1 ? 'هزار' : three(g) + (SCALES[i] ? ' ' + SCALES[i] : ''));
      n = Math.floor(n / 1000); i++;
    }
    return groups.join(' و ');
  }

  /* ---------- ابزارهای کوچک ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function normPhone(s) {
    var t = toLatin(s).replace(/[^\d+]/g, '');
    if (t.indexOf('+98') === 0) t = '0' + t.slice(3);
    else if (t.indexOf('0098') === 0) t = '0' + t.slice(4);
    else if (/^9\d{9}$/.test(t)) t = '0' + t;
    return t;
  }
  function sum(arr, f) { var s = 0; for (var i = 0; i < arr.length; i++) s += f ? f(arr[i]) : arr[i]; return s; }
  function debounce(fn, ms) {
    var t; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms); };
  }
  function roundTo(v, step) { if (!step || step <= 1) return Math.round(v); return Math.round(v / step) * step; }
  function cardFmt(s) { return toLatin(s).replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1-'); }

  window.U = {
    J: J, toLatin: toLatin, toFa: toFa, group: group, parseNum: parseNum, words: words,
    esc: esc, uid: uid, clone: clone, normPhone: normPhone, sum: sum, debounce: debounce,
    roundTo: roundTo, cardFmt: cardFmt, pad: pad,
    hashCode: function (s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; } return h; }
  };
})();
