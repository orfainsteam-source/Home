// تصاویر صفحه برای کافه‌بازار/مایکت (۱۰۸۰×۱۹۲۰) از نسخه‌ی نمایشی: node tools/store-shots.js
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto('file://' + path.join(ROOT, 'www/index.html')); await p.waitForTimeout(500);
  await p.evaluate(() => { S.demo(); S.commit(); App.tab('home'); });
  await p.waitForTimeout(400);
  const out = n => path.join(ROOT, 'store', n + '.png');
  const shot = async n => { await p.evaluate(() => { var t = document.getElementById('toast'); if (t) t.innerHTML = ''; }); await p.waitForTimeout(350); await p.screenshot({ path: out(n) }); };
  await shot('screen-1-home');
  await p.evaluate(() => App.go('charge')); await p.waitForTimeout(300);
  await p.click('[data-wz=next]'); await shot('screen-2-charge');
  await p.evaluate(() => App.tab('units')); await shot('screen-3-units');
  await p.evaluate(() => { App.tab('home'); App.forms.receipt(S.b.tx.filter(t => t.type === 'payment').slice(-1)[0].id); }); await p.waitForTimeout(1500); await shot('screen-4-receipt');
  await p.evaluate(() => { App.back(); App.tab('reports'); }); await p.waitForTimeout(200);
  await p.evaluate(() => window.scrollTo(0, 250)); await shot('screen-5-reports');
  await p.evaluate(() => { App.tab('units'); S.data.settings.theme = 'dark'; App.applyTheme(); App.go('unit', { id: S.debtors()[0].unit.id }); }); await shot('screen-6-dark');
  await b.close();
  console.log('ok');
})();
