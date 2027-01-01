// تصاویر صفحه برای کافه‌بازار/مایکت (۱۰۸۰×۱۹۲۰) از نسخه‌ی نمایشی: node tools/store-shots.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto('file://' + path.join(ROOT, 'www/index.html')); await p.waitForTimeout(500);
  await p.evaluate(() => { localStorage.clear(); S.replaceAll(S.migrate({})); S.demo(); S.data.settings.hideSetup = {}; S.data.settings.hideSetup[S.b.id] = true; S.commit(); App.tab('home'); });
  await p.waitForTimeout(400);
  for (const f of fs.readdirSync(path.join(ROOT, 'store'))) if (/^screen-\d/.test(f)) fs.unlinkSync(path.join(ROOT, 'store', f));
  const out = n => path.join(ROOT, 'store', n + '.png');
  const shot = async n => { await p.evaluate(() => { var t = document.getElementById('toast'); if (t) t.innerHTML = ''; }); await p.waitForTimeout(350); await p.screenshot({ path: out(n) }); };
  const reset = () => p.evaluate(() => { App.sheets.slice().forEach(s => s.close(true)); App.stack = [{ route: 'home', params: {} }]; window.scrollTo(0, 0); });

  await shot('screen-1-home');
  // ثبت خودکار از پیامک بانک
  await p.evaluate(() => {
    const u = S.debtors()[0].unit, t = S.b.tx.filter(x => x.type === 'charge' && x.unitId === u.id).slice(-1)[0];
    App.state.sms = null;
    App.go('smsmatch', { text: 'بانک ملت\nواریز: ' + U.group(t.amount * 10) + ' ریال\nبه حساب ۱۲۳۴\n' + U.J.today() + ' 10:24\n\nبانک ملی\nافزایش موجودی ' + U.group(1550002 * 10) + ' ریال\n' + U.J.today() + ' 12:05' });
  });
  await shot('screen-2-sms');
  await reset(); await p.evaluate(() => { App.state.sms = null; App.go('charge'); }); await p.waitForTimeout(300);
  await p.click('[data-wz=next]'); await shot('screen-3-charge');
  await reset(); await p.evaluate(() => App.go('docs')); await shot('screen-4-docs');
  await reset(); await p.evaluate(() => App.go('budget')); await p.waitForTimeout(200); await p.evaluate(() => window.scrollTo(0, 120)); await shot('screen-5-budget');
  await reset(); await p.evaluate(() => App.go('poll', { id: S.b.polls[0].id })); await shot('screen-6-poll');
  await reset(); await p.evaluate(() => { App.tab('home'); App.forms.receipt(S.b.tx.filter(t => t.type === 'payment').slice(-1)[0].id); }); await p.waitForTimeout(1500); await shot('screen-7-receipt');
  await reset(); await p.evaluate(() => { App.tab('units'); S.data.settings.theme = 'dark'; App.applyTheme(); App.go('unit', { id: S.debtors()[0].unit.id }); }); await shot('screen-8-dark');
  await b.close();
  console.log('ok');
})();
