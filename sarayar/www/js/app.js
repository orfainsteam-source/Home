/* سرایار — هسته‌ی رابط کاربری: مسیریابی، برگه‌ها، فرم‌ها، پل به اندروید */
(function () {
  'use strict';
  var U = window.U, J = U.J, S = window.S, esc = U.esc;
  var N = window.SarayarNative || null;

  var App = {
    version: (function () { try { return (N && N.version && N.version()) || '2.0'; } catch (e) { return '2.0'; } })(),
    views: {},
    stack: [],
    state: {},
    sheets: [],

    /* ---------- کمکی‌های نمایش ---------- */
    icon: function (name, cls) {
      return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (window.ICONS[name] || '') + '</svg>';
    },
    unitName: function () { return S.data.settings.currency === 'rial' ? 'ریال' : 'تومان'; },
    toDisplay: function (v) { return S.data.settings.currency === 'rial' ? v * 10 : v; },
    fromDisplay: function (v) { return S.data.settings.currency === 'rial' ? Math.round(v / 10) : Math.round(v); },
    money: function (v, noUnit) { return '<span class="m">' + U.group(App.toDisplay(v || 0)) + (noUnit ? '' : ' <small>' + App.unitName() + '</small>') + '</span>'; },
    moneyText: function (v) { return U.group(App.toDisplay(v || 0)) + ' ' + App.unitName(); },
    moneyShort: function (v) {
      v = App.toDisplay(v || 0);
      var a = Math.abs(v);
      if (a >= 1e9) return String(Math.round(v / 1e8) / 10).replace('.', '٫') + ' میلیارد';
      if (a >= 1e6) return String(Math.round(v / 1e5) / 10).replace('.', '٫') + ' میلیون';
      if (a >= 1e3) return Math.round(v / 1e3) + ' هزار';
      return String(Math.round(v));
    },
    wordsText: function (v) { return v ? U.words(App.toDisplay(v)) + ' ' + App.unitName() : ''; },

    /* ---------- اعلان کوتاه ---------- */
    toast: function (msg, type, action) {
      var box = document.getElementById('toast');
      box.innerHTML = '';
      var t = document.createElement('div');
      t.className = 't ' + (type || '');
      t.innerHTML = '<span class="grow">' + esc(msg) + '</span>' + (action ? '<button>' + esc(action.label) + '</button>' : '');
      box.appendChild(t);
      if (action) t.querySelector('button').onclick = function () { hide(); action.run(); };
      requestAnimationFrame(function () { t.classList.add('show'); });
      function hide() { t.classList.remove('show'); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 250); }
      clearTimeout(App._toastT);
      App._toastT = setTimeout(hide, action ? 5000 : 2600);
    },
    /* پیش از کار برگشت‌ناپذیر: امکان «بازگردانی» */
    undoable: function (msg, fn) {
      var snap = JSON.stringify(S.data);
      fn();
      S.commit(); App.refresh();
      App.toast(msg, '', { label: 'بازگردانی', run: function () { S.replaceAll(JSON.parse(snap)); App.refresh(); App.toast('بازگردانی شد'); } });
    },

    /* ---------- برگه‌ی پایینی ---------- */
    sheet: function (o) {
      var scrim = document.createElement('div'); scrim.className = 'scrim';
      var el = document.createElement('div'); el.className = 'sheet' + (o.full ? ' full' : '');
      el.innerHTML = (o.full ? '' : '<div class="grab"></div>') +
        '<header>' + (o.full ? '<button class="icon-btn" data-x>' + App.icon('arrow-right') + '</button>' : '') +
        '<h3>' + esc(o.title || '') + '</h3>' + (o.headerExtra || '') +
        (o.full ? '' : '<button class="icon-btn" data-x>' + App.icon('x') + '</button>') + '</header>' +
        '<div class="body">' + (o.body || '') + '</div>' + (o.footer ? '<footer>' + o.footer + '</footer>' : '');
      document.body.appendChild(scrim); document.body.appendChild(el);
      var ctl = {
        el: el, body: el.querySelector('.body'),
        close: function (silent) {
          if (ctl.closed) return; ctl.closed = true;
          App.sheets = App.sheets.filter(function (s) { return s !== ctl; });
          el.classList.remove('show'); scrim.classList.remove('show');
          setTimeout(function () { el.remove(); scrim.remove(); }, 260);
          if (!silent && o.onClose) o.onClose();
        },
        setBody: function (html) { ctl.body.innerHTML = html; }
      };
      scrim.onclick = function () { ctl.close(); };
      Array.prototype.forEach.call(el.querySelectorAll('[data-x]'), function (b) { b.onclick = function () { ctl.close(); }; });
      App.sheets.push(ctl);
      requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('show'); scrim.classList.add('show'); }); });
      if (o.handlers) App.bind(el, o.handlers, ctl);
      App.wire(el);
      if (o.onOpen) o.onOpen(ctl);
      return ctl;
    },
    dialog: function (o) {
      return new Promise(function (resolve) {
        var scrim = document.createElement('div'); scrim.className = 'scrim top';
        var el = document.createElement('div'); el.className = 'dialog';
        el.innerHTML = '<h3>' + esc(o.title) + '</h3>' + (o.message ? '<p>' + esc(o.message) + '</p>' : '') + (o.html || '') +
          '<div class="btn-row">' + (o.cancel === false ? '' : '<button class="btn ghost" data-r="0">' + esc(o.cancel || 'انصراف') + '</button>') +
          '<button class="btn ' + (o.danger ? 'danger' : '') + '" data-r="1">' + esc(o.ok || 'تأیید') + '</button></div>';
        document.body.appendChild(scrim); document.body.appendChild(el);
        var ctl = { close: function () { done(false); } };
        App.sheets.push(ctl);
        requestAnimationFrame(function () { el.classList.add('show'); scrim.classList.add('show'); });
        function done(v) {
          App.sheets = App.sheets.filter(function (s) { return s !== ctl; });
          el.classList.remove('show'); scrim.classList.remove('show');
          setTimeout(function () { el.remove(); scrim.remove(); }, 200);
          resolve(v ? (o.read ? o.read(el) : true) : false);
        }
        scrim.onclick = function () { done(false); };
        Array.prototype.forEach.call(el.querySelectorAll('[data-r]'), function (b) { b.onclick = function () { done(b.dataset.r === '1'); }; });
        var inp = el.querySelector('input'); if (inp) setTimeout(function () { inp.focus(); }, 250);
      });
    },
    confirm: function (title, message, ok, danger) { return App.dialog({ title: title, message: message, ok: ok || 'تأیید', danger: danger }); },
    alert: function (title, message) { return App.dialog({ title: title, message: message, ok: 'باشه', cancel: false }); },
    menu: function (title, items) {   // items: [{icon, label, sub, run, danger}]
      var ctl = App.sheet({
        title: title,
        body: '<div class="menu-list">' + items.map(function (it, i) {
          return '<button data-i="' + i + '"><span class="ic-soft ' + (it.danger ? 'c-danger' : (it.cls || 'c-primary')) + '">' + App.icon(it.icon) + '</span><span class="grow">' + esc(it.label) +
            (it.sub ? '<span class="s">' + esc(it.sub) + '</span>' : '') + '</span></button>';
        }).join('') + '</div>'
      });
      Array.prototype.forEach.call(ctl.el.querySelectorAll('[data-i]'), function (b) {
        b.onclick = function () { ctl.close(true); setTimeout(function () { items[+b.dataset.i].run(); }, 120); };
      });
      return ctl;
    },

    /* ---------- رویدادها ---------- */
    bind: function (root, handlers, ctx) {
      root.addEventListener('click', function (e) {
        var el = e.target.closest('[data-act]');
        if (!el || !root.contains(el)) return;
        var fn = handlers[el.dataset.act];
        if (fn) { e.preventDefault(); fn(el, el.dataset.id, e, ctx); }
      });
    },
    wire: function (root) {   // ورودی مبلغ، تاریخ، واحد
      Array.prototype.forEach.call(root.querySelectorAll('input[data-money]'), function (inp) {
        var w = inp.closest('.field') && inp.closest('.field').querySelector('.words');
        function upd() {
          var raw = U.toLatin(inp.value).replace(/[^\d]/g, '');
          var v = raw ? parseInt(raw, 10) : 0;
          var pos = inp.value.length - inp.selectionStart;
          inp.value = raw ? U.group(v) : '';
          try { var p = Math.max(0, inp.value.length - pos); inp.setSelectionRange(p, p); } catch (e) { /* */ }
          if (w) w.textContent = v ? U.words(v) + ' ' + App.unitName() : '';
        }
        inp.addEventListener('input', upd);
        if (inp.value) upd();
      });
      Array.prototype.forEach.call(root.querySelectorAll('input[data-digits]'), function (inp) {
        inp.addEventListener('input', function () { var v = U.toLatin(inp.value); if (v !== inp.value) inp.value = v; });
      });
      Array.prototype.forEach.call(root.querySelectorAll('[data-date]'), function (btn) {
        btn.addEventListener('click', function () {
          App.datePicker(btn.dataset.value).then(function (v) {
            if (!v) return;
            btn.dataset.value = v;
            btn.querySelector('.grow').textContent = J.label(v, true);
            btn.dispatchEvent(new Event('change', { bubbles: true }));
          });
        });
      });
      Array.prototype.forEach.call(root.querySelectorAll('[data-unitpick]'), function (btn) {
        btn.addEventListener('click', function () {
          App.pickUnit(btn.dataset.value).then(function (id) {
            if (!id) return;
            btn.dataset.value = id;
            var u = S.unit(id), oc = S.occupant(u);
            btn.querySelector('.grow').innerHTML = esc(S.unitTitle(u)) + (oc.name ? ' <span class="muted small">— ' + esc(oc.name) + '</span>' : '');
            btn.dispatchEvent(new Event('change', { bubbles: true }));
          });
        });
      });
    },

    /* ---------- سازنده‌ی فیلدها ---------- */
    field: function (name, label, value, o) {
      o = o || {};
      return '<label class="field"><span class="l">' + esc(label) + '</span><input name="' + name + '" value="' + esc(value == null ? '' : value) + '"' +
        (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + (o.type ? ' type="' + o.type + '"' : ' type="text"') +
        (o.inputmode ? ' inputmode="' + o.inputmode + '"' : '') + (o.digits ? ' data-digits dir="ltr" style="text-align:right"' : '') +
        (o.maxlength ? ' maxlength="' + o.maxlength + '"' : '') + ' autocomplete="off">' + (o.hint ? '<span class="hint">' + esc(o.hint) + '</span>' : '') + '</label>';
    },
    moneyField: function (name, label, value, o) {
      o = o || {};
      var v = value ? U.group(App.toDisplay(value)) : '';
      return '<label class="field"><span class="l">' + esc(label) + '</span><span class="affix"><input name="' + name + '" data-money inputmode="numeric" value="' + v + '"' +
        (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : ' placeholder="۰"') + ' autocomplete="off"><em>' + App.unitName() + '</em></span>' +
        (o.noWords ? '' : '<span class="words"></span>') + (o.hint ? '<span class="hint">' + esc(o.hint) + '</span>' : '') + '</label>';
    },
    numField: function (name, label, value, o) {
      o = o || {};
      return '<label class="field"><span class="l">' + esc(label) + '</span><input name="' + name + '" inputmode="' + (o.decimal ? 'decimal' : 'numeric') + '" data-digits value="' + esc(value == null || value === '' ? '' : value) + '"' +
        (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + ' autocomplete="off" dir="ltr" style="text-align:right">' + (o.hint ? '<span class="hint">' + esc(o.hint) + '</span>' : '') + '</label>';
    },
    textArea: function (name, label, value, o) {
      o = o || {};
      return '<label class="field"><span class="l">' + esc(label) + '</span><textarea name="' + name + '"' + (o.rows ? ' rows="' + o.rows + '"' : '') +
        (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + '>' + esc(value || '') + '</textarea></label>';
    },
    dateField: function (name, label, value) {
      value = value || J.today();
      return '<div class="field"><span class="l">' + esc(label) + '</span><button type="button" class="picker-btn" data-date="' + name + '" data-value="' + value + '">' +
        App.icon('calendar', 'sm') + '<span class="grow">' + J.label(value, true) + '</span>' + App.icon('chevron-down', 'sm') + '</button></div>';
    },
    unitField: function (name, label, value) {
      var u = value ? S.unit(value) : null, oc = u ? S.occupant(u) : null;
      return '<div class="field"><span class="l">' + esc(label) + '</span><button type="button" class="picker-btn" data-unitpick="' + name + '" data-value="' + (value || '') + '">' +
        App.icon('door-open', 'sm') + '<span class="grow">' + (u ? esc(S.unitTitle(u)) + (oc.name ? ' <span class="muted small">— ' + esc(oc.name) + '</span>' : '') : '<span class="ph">انتخاب واحد</span>') + '</span>' +
        App.icon('chevron-down', 'sm') + '</button></div>';
    },
    choice: function (name, options, value, cls) {   // options: [[value, label, icon]]
      return '<div class="choice ' + (cls || '') + '" data-choice="' + name + '" data-value="' + esc(value) + '">' + options.map(function (o) {
        return '<button type="button" data-v="' + esc(o[0]) + '" class="' + (String(o[0]) === String(value) ? 'on' : '') + '">' + (o[2] ? App.icon(o[2], 'xs') : '') + esc(o[1]) + '</button>';
      }).join('') + '</div>';
    },
    switchRow: function (name, label, checked, sub) {
      return '<label class="switch-row"><span class="grow"><b style="font-size:14.5px">' + esc(label) + '</b>' + (sub ? '<br><span class="small muted">' + esc(sub) + '</span>' : '') +
        '</span><span class="switch"><input type="checkbox" name="' + name + '"' + (checked ? ' checked' : '') + '><i></i></span></label>';
    },
    wireChoices: function (root, onChange) {
      Array.prototype.forEach.call(root.querySelectorAll('[data-choice]'), function (box) {
        box.addEventListener('click', function (e) {
          var b = e.target.closest('button[data-v]'); if (!b) return;
          Array.prototype.forEach.call(box.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); });
          box.dataset.value = b.dataset.v;
          if (onChange) onChange(box.dataset.choice, b.dataset.v);
        });
      });
    },
    val: function (root, name) {
      var el = root.querySelector('[name="' + name + '"]');
      if (el) {
        if (el.type === 'checkbox') return el.checked;
        if (el.hasAttribute('data-money')) return App.fromDisplay(U.parseNum(el.value));
        return el.value.trim();
      }
      el = root.querySelector('[data-date="' + name + '"],[data-unitpick="' + name + '"],[data-choice="' + name + '"]');
      return el ? el.dataset.value : '';
    },
    num: function (root, name) { return U.parseNum(App.val(root, name)); },
    invalid: function (root, name, msg) {
      var el = root.querySelector('[name="' + name + '"],[data-date="' + name + '"],[data-unitpick="' + name + '"]');
      if (el) { el.classList.add('err'); el.style.borderColor = 'var(--danger)'; try { el.focus(); } catch (e) { /* */ } setTimeout(function () { el.style.borderColor = ''; el.classList.remove('err'); }, 2000); }
      App.toast(msg, 'error');
      return false;
    },

    /* ---------- تاریخ‌گزین شمسی ---------- */
    datePicker: function (value) {
      return new Promise(function (resolve) {
        var sel = J.parse(value) || J.parse(J.today()), view = { jy: sel.jy, jm: sel.jm }, today = J.today(), picked = null;
        var ctl = App.sheet({ title: 'انتخاب تاریخ', body: '<div data-dp></div>', onClose: function () { resolve(picked); } });
        function render() {
          var first = J.toDate(J.make(view.jy, view.jm, 1)), offset = (first.getDay() + 1) % 7, len = J.monthLength(view.jy, view.jm);
          var h = '<div class="dp-head"><button class="icon-btn" data-m="-1">' + App.icon('chevron-right') + '</button><b>' + J.MONTHS[view.jm - 1] + ' ' + view.jy +
            '</b><button class="icon-btn" data-m="1">' + App.icon('chevron-left') + '</button></div><div class="dp-grid">';
          ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].forEach(function (w) { h += '<div class="w">' + w + '</div>'; });
          for (var i = 0; i < offset; i++) h += '<div></div>';
          for (var d = 1; d <= len; d++) {
            var s = J.make(view.jy, view.jm, d), cls = [];
            if (s === today) cls.push('today');
            if (value && s === value) cls.push('sel');
            if ((offset + d - 1) % 7 === 6) cls.push('fri');
            h += '<button data-d="' + s + '" class="' + cls.join(' ') + '">' + d + '</button>';
          }
          h += '</div><div class="btn-row" style="margin-top:14px"><button class="btn soft" data-today>امروز</button><button class="btn line" data-yest>دیروز</button></div>';
          ctl.body.querySelector('[data-dp]').innerHTML = h;
        }
        ctl.body.addEventListener('click', function (e) {
          var m = e.target.closest('[data-m]'), d = e.target.closest('[data-d]');
          if (m) { var t = view.jy * 12 + view.jm - 1 + (+m.dataset.m); view = { jy: Math.floor(t / 12), jm: t % 12 + 1 }; render(); }
          else if (d) { picked = d.dataset.d; ctl.close(); }
          else if (e.target.closest('[data-today]')) { picked = today; ctl.close(); }
          else if (e.target.closest('[data-yest]')) { picked = J.addDays(today, -1); ctl.close(); }
        });
        render();
      });
    },
    monthPicker: function (period) {
      return new Promise(function (resolve) {
        var p = J.periodParts(period || J.currentPeriod()), year = p.jy, picked = null;
        var ctl = App.sheet({ title: 'انتخاب ماه', body: '<div data-mp></div>', onClose: function () { resolve(picked); } });
        function render() {
          var h = '<div class="dp-head"><button class="icon-btn" data-y="-1">' + App.icon('chevron-right') + '</button><b>' + year + '</b><button class="icon-btn" data-y="1">' + App.icon('chevron-left') + '</button></div><div class="dp-grid" style="grid-template-columns:repeat(3,1fr)">';
          J.MONTHS.forEach(function (m, i) {
            var per = J.periodOf(year, i + 1);
            h += '<button data-p="' + per + '" class="' + (per === period ? 'sel' : per === J.currentPeriod() ? 'today' : '') + '">' + m + '</button>';
          });
          ctl.body.querySelector('[data-mp]').innerHTML = h + '</div>';
        }
        ctl.body.addEventListener('click', function (e) {
          var y = e.target.closest('[data-y]'), b = e.target.closest('[data-p]');
          if (y) { year += +y.dataset.y; render(); }
          else if (b) { picked = b.dataset.p; ctl.close(); }
        });
        render();
      });
    },
    pickUnit: function (current) {
      return new Promise(function (resolve) {
        var picked = null, bal = S.balances();
        var units = S.unitsSorted();
        if (!units.length) { App.toast('اول واحدها را تعریف کنید'); resolve(null); return; }
        var ctl = App.sheet({
          title: 'انتخاب واحد',
          body: (units.length > 6 ? '<div class="search">' + App.icon('search', 'sm') + '<input placeholder="جست‌وجوی شماره یا نام…" data-q></div>' : '') + '<div class="list" data-l></div>',
          onClose: function () { resolve(picked); }
        });
        function render(q) {
          q = U.toLatin(q || '').trim();
          ctl.body.querySelector('[data-l]').innerHTML = units.filter(function (u) {
            if (!q) return true;
            var oc = S.occupant(u);
            return (String(u.no) + ' ' + oc.name + ' ' + u.owner.name + ' ' + u.tenant.name).indexOf(q) >= 0;
          }).map(function (u) {
            var oc = S.occupant(u), b = bal[u.id].total;
            return '<button class="item" data-u="' + u.id + '"><span class="unit-badge ' + (b > 0 ? 'debt' : '') + '">' + esc(u.no) + '</span><span class="grow"><span class="t">' + esc(oc.name || 'بدون نام') +
              '</span><br><span class="s">' + esc(oc.role) + '</span></span>' + (b ? '<span class="amt ' + (b > 0 ? 'neg' : 'pos') + '">' + App.money(Math.abs(b)) + '<br><span class="s">' + (b > 0 ? 'بدهکار' : 'بستانکار') + '</span></span>' : '') +
              (u.id === current ? App.icon('check', 'sm') : '') + '</button>';
          }).join('') || '<div class="empty">چیزی پیدا نشد</div>';
        }
        ctl.body.addEventListener('click', function (e) { var b = e.target.closest('[data-u]'); if (b) { picked = b.dataset.u; ctl.close(); } });
        var q = ctl.body.querySelector('[data-q]'); if (q) q.addEventListener('input', function () { render(q.value); });
        render('');
      });
    },

    /* ---------- مسیریابی ---------- */
    go: function (route, params, replace) {
      var main = document.getElementById('view');
      if (App.stack.length) App.stack[App.stack.length - 1].scroll = window.scrollY;
      var entry = { route: route, params: params || {} };
      if (replace || !App.stack.length) App.stack[Math.max(0, App.stack.length - 1)] = entry;
      else App.stack.push(entry);
      App.render(true);
      if (main) window.scrollTo(0, 0);
    },
    tab: function (route) {   // تب‌ها پشته را از نو می‌سازند
      App.stack = [{ route: 'home', params: {} }];
      if (route !== 'home') App.stack.push({ route: route, params: {} });
      App.render(true); window.scrollTo(0, 0);
    },
    back: function () {
      if (App.sheets.length) { App.sheets[App.sheets.length - 1].close(); return true; }
      if (App.locked) return false;
      if (App.stack.length > 1) {
        App.stack.pop(); App.render(true);
        var sc = App.stack[App.stack.length - 1].scroll || 0;
        setTimeout(function () { window.scrollTo(0, sc); }, 0);
        return true;
      }
      return false;
    },
    current: function () { return App.stack[App.stack.length - 1] || { route: 'home', params: {} }; },
    refresh: function () { App.render(false); },
    render: function (fresh) {
      var root = document.getElementById('app');
      if (App.locked) return;
      if (!S.b) { App.views.welcome(root); App.setBars(); return; }
      var cur = App.current(), v = App.views[cur.route] || App.views.home;
      var def = v.def ? v.def(cur.params) : {};
      var tabs = def.tab != null, ro = App.ro();
      if (ro) { def.fab = null; def.actions = (def.actions || []).filter(function (a) { return a.ro; }); }
      var sy = window.scrollY;
      root.innerHTML =
        '<header class="topbar" id="topbar">' + (def.backBtn === false || tabs ? '' : '<button class="icon-btn" data-nav="back">' + App.icon('arrow-right') + '</button>') +
        (def.header || '<h1>' + esc(def.title || '') + (def.sub ? '<span class="sub">' + esc(def.sub) + '</span>' : '') + '</h1>') +
        (def.actions || []).map(function (a) { return '<button class="icon-btn" data-top="' + a.id + '" aria-label="' + esc(a.label || '') + '">' + App.icon(a.icon) + '</button>'; }).join('') +
        '</header><main id="view" class="' + (tabs ? '' : 'no-tabs') + '"></main>' +
        (def.fab ? '<button class="fab" id="fab">' + App.icon(def.fab.icon || 'plus') + (def.fab.label ? '<span>' + esc(def.fab.label) + '</span>' : '') + '</button>' : '') +
        (tabs ? App.tabbar(def.tab) : '');
      var main = document.getElementById('view');
      main.innerHTML = (ro && !def.noBanner ? App.roBanner() : '') + (v.render(cur.params, def) || '');
      if (v.handlers) App.bind(main, v.handlers(cur.params));
      App.wire(main);
      if (v.after) v.after(main, cur.params);
      root.querySelector('#topbar').addEventListener('click', function (e) {
        var b = e.target.closest('[data-nav],[data-top],[data-switch]'); if (!b) return;
        if (b.dataset.nav === 'back') App.back();
        else if (b.dataset.switch != null) App.buildingSwitcher();
        else (def.actions || []).forEach(function (a) { if (a.id === b.dataset.top) a.run(); });
      });
      if (def.fab) document.getElementById('fab').onclick = def.fab.run;
      if (tabs) root.querySelector('.tabbar').addEventListener('click', function (e) {
        var b = e.target.closest('[data-tab]'); if (b) App.tab(b.dataset.tab);
      });
      if (!fresh) window.scrollTo(0, sy);
      App.onScroll();
    },
    tabbar: function (on) {
      var tabs = [['home', 'خانه', 'house'], ['units', 'واحدها', 'building-2'], ['finance', 'مالی', 'wallet'], ['reports', 'گزارش', 'chart-column'], ['more', 'بیشتر', 'layout-grid']];
      return '<nav class="tabbar">' + tabs.map(function (t) {
        return '<button data-tab="' + t[0] + '" class="' + (t[0] === on ? 'on' : '') + '"><span class="pill">' + App.icon(t[2]) + '</span>' + t[1] + '</button>';
      }).join('') + '</nav>';
    },
    onScroll: function () {
      var t = document.getElementById('topbar'); if (t) t.classList.toggle('scrolled', window.scrollY > 4);
    },
    buildingSwitcher: function () {
      var items = S.data.buildings.map(function (b) {
        return { icon: b.id === S.b.id ? 'circle-check' : 'building-2', label: b.name, sub: b.units.length + ' واحد', cls: b.id === S.b.id ? 'c-primary' : 'c-muted', run: function () { S.setActive(b.id); App.tab('home'); } };
      });
      items.push({ icon: 'plus', label: 'افزودن ساختمان جدید', cls: 'c-accent', run: function () { App.forms.building(null); } });
      App.menu('ساختمان‌های شما', items);
    },

    /* ---------- نسخه‌ی فقط‌خواندنی ---------- */
    ro: function () { return S.isRO(); },
    roBanner: function () {
      var r = S.b.readonly || {};
      return '<div class="ro-banner">' + App.icon('eye', 'sm') + '<span class="grow">نسخه‌ی فقط‌خواندنی' + (r.from ? ' از ' + esc(r.from) : '') +
        (r.at ? '<br><span class="tiny">به‌روزشده در ' + esc(J.label(J.fromDate(new Date(r.at)))) + '</span>' : '') + '</span></div>';
    },
    guard: function () {   // پیش از هر تغییر در ساختمان فقط‌خواندنی
      if (!App.ro()) return true;
      App.toast('این ساختمان نسخه‌ی فقط‌خواندنی است و قابل تغییر نیست');
      return false;
    },

    /* ---------- ظاهر ---------- */
    applyScale: function () {
      var st = S.data.settings, z = +st.fontScale || 0;
      if (!z) { try { z = N && N.fontScale ? +N.fontScale() : 1; } catch (e) { z = 1; } }
      z = Math.max(1, Math.min(1.3, z || 1));
      var el = document.documentElement;
      el.style.zoom = z === 1 ? '' : String(z);
      el.style.setProperty('--z', String(z));
      el.classList.toggle('z-lg', z >= 1.1);
      App.zoom = z;
    },
    applyPrivacy: function () { document.documentElement.classList.toggle('privacy', !!S.data.settings.privacy); },
    applyTheme: function () {
      var t = S.data.settings.theme, dark = t === 'dark' || (t === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      App.setBars();
    },
    setBars: function () {
      if (!N || !N.setBars) return;
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      try { N.setBars(dark ? '#0D1412' : '#F3F6F5', dark ? '#16201D' : '#FFFFFF', !dark); } catch (e) { /* */ }
    },

    /* ---------- پل به اندروید (با جایگزین مرورگر) ---------- */
    shareText: function (text, title) {
      if (N) { N.shareText(text, title || 'سرایار'); return; }
      if (navigator.share) { navigator.share({ text: text }).catch(function () { }); return; }
      App.copy(text);
    },
    copy: function (text) {
      if (N && N.copy) { N.copy(text); App.toast('کپی شد'); return; }
      var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); App.toast('کپی شد'); } catch (e) { /* */ }
      ta.remove();
    },
    dial: function (phone) {
      if (!phone) { App.toast('شماره‌ای ثبت نشده'); return; }
      if (N) N.dial(U.normPhone(phone)); else location.href = 'tel:' + U.normPhone(phone);
    },
    sms: function (phones, body) {
      phones = (Array.isArray(phones) ? phones : [phones]).map(U.normPhone).filter(Boolean);
      if (!phones.length) { App.toast('شماره‌ی موبایلی ثبت نشده'); return; }
      if (N) N.sms(phones.join(';'), body || '');
      else location.href = 'sms:' + phones.join(',') + '?body=' + encodeURIComponent(body || '');
    },
    printHtml: function (html, name) {
      if (N) { N.print(html, name || 'سرایار'); return; }
      var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
      document.body.appendChild(f);
      f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
      setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { f.remove(); }, 2000); }, 400);
    },
    saveFile: function (name, mime, text) {   // پرونده‌ی متنی (پشتیبان، CSV)
      if (N) { N.saveFile(name, mime, text); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },
    shareFile: function (name, mime, text) {
      if (N) { N.shareFile(name, mime, text); return; }
      App.saveFile(name, mime, text);
    },
    shareImage: function (dataUrl, name, text) {
      var b64 = dataUrl.split(',')[1];
      if (N) { N.shareImage(b64, name, text || ''); return; }
      var a = document.createElement('a'); a.href = dataUrl; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    },
    readClipboard: function () {
      if (N && N.readClipboard) { try { return Promise.resolve(N.readClipboard() || ''); } catch (e) { return Promise.resolve(''); } }
      if (navigator.clipboard && navigator.clipboard.readText) return navigator.clipboard.readText().catch(function () { return ''; });
      return Promise.resolve('');
    },
    openUrl: function (url) {
      if (!/^https?:\/\//i.test(url || '')) { App.toast('پیوند معتبر نیست', 'error'); return; }
      if (N && N.openUrl) N.openUrl(url); else window.open(url, '_blank');
    },

    /* ---------- عکس‌های پیوست (فاکتور، قبض، رسید) ---------- */
    att: {
      url: function (id) {
        if (N && N.attSave) return 'https://appassets.androidplatform.net/att/' + id + '.jpg';
        try { return localStorage.getItem('sarayar.att.' + id) || ''; } catch (e) { return ''; }
      },
      save: function (dataUrl) {
        var id = U.uid(), b64 = String(dataUrl).split(',')[1] || '';
        try {
          if (N && N.attSave) { if (N.attSave(id, b64) === false) return ''; }
          else localStorage.setItem('sarayar.att.' + id, dataUrl);
          return id;
        } catch (e) { App.toast('ذخیره‌ی عکس ممکن نشد', 'error'); return ''; }
      },
      remove: function (id) {
        try { if (N && N.attDelete) N.attDelete(id); else localStorage.removeItem('sarayar.att.' + id); } catch (e) { /* */ }
      },
      dataUrl: function (id) {
        try {
          if (N && N.attRead) { var b = N.attRead(id); return b ? 'data:image/jpeg;base64,' + b : ''; }
          return localStorage.getItem('sarayar.att.' + id) || '';
        } catch (e) { return ''; }
      },
      /* انتخاب عکس از دوربین یا گالری، کوچک و فشرده می‌شود (حداکثر ۱۶۰۰ پیکسل) */
      pick: function (camera) {
        return new Promise(function (resolve) {
          var inp = document.createElement('input');
          inp.type = 'file'; inp.accept = 'image/*';
          if (camera) inp.setAttribute('capture', 'environment'); else inp.multiple = true;
          inp.style.display = 'none';
          document.body.appendChild(inp);
          // انصراف از دوربین یا گالری: ورودی پنهان پاک و وعده با فهرست خالی تمام می‌شود
          inp.addEventListener('cancel', function () { inp.remove(); resolve([]); });
          inp.onchange = function () {
            var files = Array.prototype.slice.call(inp.files || []);
            inp.remove();
            if (!files.length) { resolve([]); return; }
            Promise.all(files.slice(0, 6).map(App.att.shrink)).then(function (list) { resolve(list.filter(Boolean)); });
          };
          inp.click();
        });
      },
      shrink: function (file) {
        return new Promise(function (resolve) {
          var rd = new FileReader();
          rd.onload = function () {
            var img = new Image();
            img.onload = function () {
              var max = 1600, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
              var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
              var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
              resolve(c.toDataURL('image/jpeg', 0.82));
            };
            img.onerror = function () { resolve(''); };
            img.src = rd.result;
          };
          rd.onerror = function () { resolve(''); };
          rd.readAsDataURL(file);
        });
      },
      view: function (ids, start, onDelete) {   // نمایش تمام‌صفحه با امکان ارسال و حذف
        var i = start || 0;
        var ctl = App.sheet({ title: 'عکس پیوست', full: true, body: '<div class="photo-view"><img id="pv" alt=""></div>',
          footer: '<div class="btn-row"><button class="btn soft" data-act="share">' + App.icon('share-2', 'sm') + 'ارسال</button>' +
            (ids.length > 1 ? '<button class="btn line" data-act="next" style="flex:none">' + App.icon('chevron-left', 'sm') + '</button>' : '') +
            (onDelete && !App.ro() ? '<button class="btn danger-soft" data-act="del" style="flex:none">' + App.icon('trash-2', 'sm') + '</button>' : '') + '</div>',
          handlers: {
            share: function () { var d = App.att.dataUrl(ids[i]); if (d) App.shareImage(d, 'sarayar-photo.jpg', ''); },
            next: function () { i = (i + 1) % ids.length; show(); },
            del: function (el, x, e, c) {
              App.confirm('حذف عکس', 'این عکس حذف می‌شود.', 'حذف', true).then(function (ok) { if (ok) { c.close(true); onDelete(ids[i]); } });
            }
          } });
        function show() {
          var box = ctl.el.querySelector('.photo-view');
          box.innerHTML = '<img id="pv" alt="">';
          var img = box.querySelector('img');
          img.onerror = function () { box.innerHTML = '<div class="center small" style="color:#cfd8d5;padding:30px;line-height:2">' + App.icon('image-off', 'lg') + '<br>این عکس روی این گوشی موجود نیست.<br>عکس‌ها فقط با «پشتیبان کامل همراه با عکس‌ها» به گوشی دیگر منتقل می‌شوند.</div>'; };
          img.src = App.att.url(ids[i]);
          ctl.el.querySelector('h3').textContent = ids.length > 1 ? 'عکس ' + U.toFa(i + 1) + ' از ' + U.toFa(ids.length) : 'عکس پیوست';
        }
        show();
      }
    },

    /* ---------- یادآورهای اعلانی (اندروید) ---------- */
    notifySupported: function () { return !!(N && N.schedule); },
    upcoming: function () {
      var st = S.data.settings, out = [], today = J.today(), hour = Math.max(6, Math.min(22, +st.notifyHour || 9));
      function at(date, h) { var d = J.toDate(date); if (!d) return 0; d.setHours(h == null ? hour : h, 0, 0, 0); return d.getTime(); }
      function push(key, date, title, body, h) {
        var t = at(date, h); if (!t || t < Date.now() + 60000) { if (date === today) t = Date.now() + 30 * 60000; else return; }
        out.push({ id: Math.abs(U.hashCode(key)) % 2000000000, at: t, title: U.toFa(title), body: U.toFa(body) });
      }
      var tomorrow = J.addDays(today, 1), horizon = J.addDays(today, 35);
      S.data.buildings.forEach(function (b) {
        if (b.readonly || !b.units.length) return;
        var nm = S.data.buildings.length > 1 ? ' — ' + b.name : '';
        b.tasks.forEach(function (t) {
          if (t.done || !t.due) return;
          if (t.due < today) push('task-late-' + t.id, tomorrow, 'کار عقب‌افتاده' + nm, t.title + ' (سررسید ' + J.label(t.due) + ')');
          else if (t.due <= horizon) push('task-' + t.id + t.due, t.due, 'سررسید امروز' + nm, t.title);
        });
        S.billsOpen(b).forEach(function (x) {
          if (!x.due) return;
          var d = J.addDays(x.due, -1);
          if (d < today) d = today;
          if (d <= horizon) push('bill-' + x.id + x.due, d, (/^قبض/.test(x.title || '') ? x.title : 'قبض ' + (x.title || '')) + nm, 'سررسید ' + J.label(x.due) + (x.amount ? '، مبلغ ' + App.moneyText(x.amount) : ''));
        });
        var per = J.currentPeriod(), next = J.periodShift(per, 1);
        var issued = function (p) { return b.batches.some(function (x) { return x.kind === 'monthly' && x.period === p; }); };
        if (!issued(per)) push('charge-' + b.id + per, J.parse(today).jd >= 25 ? tomorrow : J.addDays(today, 1), 'صدور شارژ ' + J.periodLabel(per) + nm, 'شارژ این ماه هنوز صادر نشده است.');
        var np = J.periodParts(next);
        push('charge-' + b.id + next, J.make(np.jy, np.jm, 1), 'صدور شارژ ' + J.periodLabel(next) + nm, 'ماه تازه شروع شد؛ شارژ را صادر کنید.');
        var alloc = S.allocation(b);
        b.batches.forEach(function (bt) {
          if (!bt.due || bt.due < J.addDays(today, -1) || bt.due > horizon) return;
          var n = b.tx.filter(function (t) { return t.batchId === bt.id && t.type === 'charge' && (alloc[t.id] || 0) < t.amount; }).length;
          if (n) push('due-' + bt.id, J.addDays(bt.due, 1), 'مهلت پرداخت تمام شد' + nm, n + ' واحد «' + bt.title + '» را کامل نپرداخته‌اند. یادآوری بفرستید.');
        });
        b.plans.forEach(function (pl) {
          var p = S.planNextPeriod(pl); if (!p) return;
          var pp = J.periodParts(p), d = J.make(pp.jy, pp.jm, 1);
          if (d < today) d = tomorrow;
          if (d <= horizon) push('plan-' + pl.id + p, d, 'قسط ' + pl.title + nm, 'موعد صدور قسط ' + S.planNext(pl) + ' از ' + pl.count + ' رسیده است.');
        });
        var lc = S.lateCandidates(b);
        if (lc.length) push('late-' + b.id + today, tomorrow, 'جریمه‌ی دیرکرد' + nm, 'جریمه‌ی ' + lc.length + ' مورد پرداخت دیرهنگام آماده‌ی ثبت است.');
      });
      if (!st.lastBackup || J.diffDays(st.lastBackup, today) > 30) push('backup-' + today, tomorrow, 'پشتیبان‌گیری سرایار', 'بیش از یک ماه است پشتیبان نگرفته‌اید. برای جلوگیری از گم شدن اطلاعات، یک نسخه بگیرید.');
      out.sort(function (x, y) { return x.at - y.at; });
      return out.slice(0, 60);
    },
    scheduleReminders: function () {
      if (!App.notifySupported()) return;
      try { N.schedule(S.data.settings.notify ? JSON.stringify(App.upcoming()) : '[]'); } catch (e) { /* */ }
    },

    /* ---------- پشتیبان کامل همراه با عکس‌ها (ZIP، فقط اندروید) ---------- */
    fullBackupSupported: function () { return !!(N && N.fullBackup); },
    pickRestoreSupported: function () { return !!(N && N.pickRestore); },
    attCount: function () {
      var n = 0;
      (S.data.buildings || []).forEach(function (b) {
        (b.tx || []).forEach(function (t) { n += (t.att || []).length; });
        (b.bills || []).forEach(function (x) { n += (x.att || []).length; });
      });
      return n;
    },
    fullBackup: function (mode) {
      if (!App.fullBackupSupported()) return;
      S.saveNow();
      App.toast('در حال ساخت فایل پشتیبان…');
      try { N.fullBackup(mode === 'share' ? 'share' : 'save'); } catch (e) { App.toast('ساخت پشتیبان ممکن نشد', 'error'); }
    },
    pickRestore: function () { try { N.pickRestore(); } catch (e) { App.toast('انتخاب فایل ممکن نشد', 'error'); } },

    /* ---------- پشتیبان خودکار در پوشه‌ی Download گوشی ---------- */
    dlSupported: function () { try { return !!(N && N.dlBackup && N.dlSupported && N.dlSupported()); } catch (e) { return false; } },
    autoDownloadBackup: function (force) {
      var st = S.data.settings, today = J.today();
      if (!App.dlSupported() || (!st.dlBackup && !force) || (!force && st.lastDl === today) || !S.data.buildings.length) return;
      try {
        if (N.dlBackup(JSON.stringify(S.data))) { st.lastDl = today; S.save(); if (force) App.toast('نسخه‌ی پشتیبان در پوشه‌ی Download/Sarayar ذخیره شد'); }
        else if (force) App.toast('ذخیره در حافظه‌ی گوشی ممکن نشد', 'error');
      } catch (e) { /* */ }
    },

    /* ---------- محتوای رسیده از برنامه‌های دیگر (پیامک بانک، فایل پشتیبان) ---------- */
    incoming: function (kind, text, name) {
      if (App.locked) { App._pendingIn = [kind, text, name]; return; }
      text = String(text || '');
      if (!text.trim()) return;
      var trimmed = text.trim();
      if (kind === 'file' || /^\{[\s\S]*"buildings"|^\{[\s\S]*"sarayar-snapshot"/.test(trimmed.slice(0, 400)) || (trimmed.charAt(0) === '{' && /"kind"\s*:\s*"sarayar-snapshot"|"buildings"\s*:/.test(trimmed))) {
        App.forms.openData(trimmed, name);
        return;
      }
      if (!S.b) { App.toast('اول ساختمان را تعریف کنید'); return; }
      if (App.ro()) { App.toast('ساختمان فعال فقط‌خواندنی است؛ ساختمان خودتان را انتخاب کنید'); return; }
      App.go('smsmatch', { text: text });
    },

    /* ---------- قفل ---------- */
    hash: function (s) {
      var str = 'sarayar:' + s, h1 = 0xdeadbeef, h2 = 0x41c6ce57;
      for (var i = 0; i < str.length; i++) { var c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16);
    },
    lock: function () {
      if (!S.data.settings.pin) return;
      App.locked = true;
      App.sheets.slice().forEach(function (s) { s.close(true); });
      var root = document.getElementById('app'), entered = '';
      var bio = App.bioReady();
      root.innerHTML = '<div class="lock"><img class="logo" src="img/logo.svg" alt=""><b style="font-size:18px">سرایار</b><span class="muted small">رمز ورود را وارد کنید</span>' +
        '<div class="pin-dots" id="dots"><i></i><i></i><i></i><i></i></div><div class="keypad">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button data-k="' + n + '">' + n + '</button>'; }).join('') +
        (bio ? '<button class="ghost" data-k="bio" aria-label="اثر انگشت">' + App.icon('fingerprint') + '</button>' : '<button class="ghost"></button>') +
        '<button data-k="0">0</button><button class="ghost" data-k="del">' + App.icon('arrow-right') + '</button></div></div>';
      var dots = root.querySelectorAll('#dots i');
      if (bio) setTimeout(App.bioAsk, 350);
      root.querySelector('.keypad').addEventListener('click', function (e) {
        var k = e.target.closest('[data-k]'); if (!k) return;
        if (k.dataset.k === 'bio') { App.bioAsk(); return; }
        if (k.dataset.k === 'del') entered = entered.slice(0, -1);
        else if (entered.length < 4) entered += k.dataset.k;
        Array.prototype.forEach.call(dots, function (d, i) { d.classList.toggle('on', i < entered.length); });
        if (entered.length === 4) {
          if (App.hash(entered) === S.data.settings.pin) App.unlock();
          else {
            var box = root.querySelector('#dots'); box.classList.add('shake');
            setTimeout(function () { box.classList.remove('shake'); entered = ''; Array.prototype.forEach.call(dots, function (d) { d.classList.remove('on'); }); }, 450);
          }
        }
      });
    },

    bioSupported: function () { try { return !!(N && N.bioAvailable && N.bioAvailable()); } catch (e) { return false; } },
    bioReady: function () { try { return !!(S.data.settings.bio && N && N.bioAvailable && N.bioAvailable()); } catch (e) { return false; } },
    bioAsk: function () { if (App.locked && App.bioReady()) { try { N.bioAuth('ورود به سرایار'); } catch (e) { /* */ } } },
    unlock: function () {
      App.locked = false; App.render(true);
      if (App._pendingIn) { var p = App._pendingIn; App._pendingIn = null; setTimeout(function () { App.incoming(p[0], p[1], p[2]); }, 200); }
    },

    start: function () {
      S.load();
      App.applyScale();
      App.applyPrivacy();
      App.applyTheme();
      if (window.matchMedia) {
        var mq = matchMedia('(prefers-color-scheme: dark)');
        var fn = function () { if (S.data.settings.theme === 'system') App.applyTheme(); };
        if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn);
      }
      window.addEventListener('scroll', App.onScroll, { passive: true });
      // در حالت پنهان، لمس هر مبلغ آن را چند ثانیه نشان می‌دهد (بدون باز شدن ردیف)
      document.addEventListener('click', function (e) {
        if (!document.documentElement.classList.contains('privacy')) return;
        var m = e.target && e.target.closest ? e.target.closest('.m') : null;
        if (!m || m.classList.contains('show')) return;
        e.preventDefault(); e.stopPropagation();
        m.classList.add('show');
        setTimeout(function () { m.classList.remove('show'); }, 4000);
      }, true);
      App.stack = [{ route: 'home', params: {} }];
      if (S.data.settings.pin) App.lock(); else App.render(true);
      // پس از هر تغییر: زمان‌بندی دوباره‌ی یادآورها و پشتیبان روزانه در حافظه‌ی گوشی
      var later = U.debounce(function () { App.scheduleReminders(); App.autoDownloadBackup(); }, 3000);
      S.listeners.push(later);
      setTimeout(function () { App.scheduleReminders(); App.autoDownloadBackup(); }, 1500);
      // محتوایی که هنگام باز شدن برنامه از برنامه‌ی دیگری رسیده
      App.started = true;
      try {
        var pend = N && N.takeIncoming ? N.takeIncoming() : '';
        if (pend) { var o = JSON.parse(pend); setTimeout(function () { App.incoming(o.kind, o.text, o.name); }, 400); }
      } catch (e) { /* */ }
    }
  };

  /* فراخوانی از سمت اندروید */
  window.__back = function () { return App.back() ? 1 : 0; };
  var pausedAt = 0;
  window.__onPause = function () { pausedAt = Date.now(); S.saveNow(); };
  window.__onResume = function () { if (S.data && S.data.settings.pin && !App.locked && pausedAt && Date.now() - pausedAt > 60000) App.lock(); };
  window.__nativeResult = function (kind, ok, msg) {
    if (kind === 'saveFile') App.toast(ok ? 'ذخیره شد' : (msg || 'ذخیره انجام نشد'), ok ? '' : 'error');
    else if (kind === 'fullBackup') {
      if (ok) { S.data.settings.lastBackup = U.J.today(); S.commit(); App.toast('پشتیبان کامل آماده شد'); App.refresh(); }
      else App.toast(msg || 'پشتیبان کامل انجام نشد', 'error');
    }
    else if (kind === 'notify') { if (!ok) { S.data.settings.notify = false; S.commit(); App.refresh(); App.alert('اجازه‌ی اعلان داده نشد', 'برای دریافت یادآورها، از تنظیمات گوشی اجازه‌ی اعلان را برای سرایار روشن کنید.'); } else { App.scheduleReminders(); App.toast('یادآورها فعال شد'); } }
    else if (kind === 'bio') { if (ok) { if (App.locked) App.unlock(); else if (App._bioCb) { var cb = App._bioCb; App._bioCb = null; cb(true); } } else if (App._bioCb && !App.locked) { var cb2 = App._bioCb; App._bioCb = null; cb2(false, msg); } }
  };
  window.__incoming = function (kind, text, name) { App.incoming(kind, text, name); };
  // اندروید پس از رسیدن محتوا (پیامک، فایل) این را صدا می‌زند تا صفحه آن را بردارد
  window.__pullIncoming = function () {
    if (!App.started || !N || !N.takeIncoming) return;
    try { var p = N.takeIncoming(); if (p) { var o = JSON.parse(p); App.incoming(o.kind, o.text, o.name); } } catch (e) { /* */ }
  };

  window.App = App;
})();
