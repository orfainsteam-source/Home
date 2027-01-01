/* بارگذاری پرونده‌های www/js در محیط Node برای آزمون‌های واحد (بدون مرورگر) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load(files, opts) {
  opts = opts || {};
  const store = {};
  const noop = function () {};
  const ctx = {
    console, Math, Date, JSON, parseInt, parseFloat, isFinite, isNaN, String, Number, Object, Array, RegExp, Error, Promise, setTimeout, clearTimeout,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    document: { addEventListener: noop, hidden: false },
    addEventListener: noop
  };
  ctx.window = ctx;
  if (opts.today) {
    // «امروز» ثابت برای آزمون‌های تکرارپذیر
    const RealDate = Date;
    const fixed = new RealDate(opts.today + 'T12:00:00');
    ctx.Date = class extends RealDate {
      constructor(...a) { if (a.length) super(...a); else super(fixed.getTime()); }
      static now() { return fixed.getTime(); }
    };
  }
  vm.createContext(ctx);
  files.forEach((f) => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', f), 'utf8');
    vm.runInContext(src, ctx, { filename: f });
  });
  return ctx;
}
module.exports = { load };
