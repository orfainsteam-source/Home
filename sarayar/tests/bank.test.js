/* آزمون‌های ابزارهای بانکی: کارت، شبا، قبض، پیامک بانک و تطبیق واریزی */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');
const w = load(['util.js', 'bank.js'], { today: '2027-01-01' });   // ۱۱ دی ۱۴۰۵
const B = w.Bank;

test('کارت بانکی: لون و نام بانک', () => {
  assert.equal(B.cardValid('6037991234567893'), true);
  assert.equal(B.cardValid('۶۰۳۷-۹۹۱۲-۳۴۵۶-۷۸۹۳'), true);
  assert.equal(B.cardValid('6037991234567890'), false);
  assert.equal(B.cardValid('60379912345678'), false);
  assert.equal(B.cardBank('6037991234567893'), 'بانک ملی');
  assert.equal(B.cardBank('6104339876543210'), 'بانک ملت');
  assert.equal(B.cardBank('6219861111222237'), 'بانک سامان');
  assert.equal(B.cardBank('6277601111222237'), 'پست بانک');
  assert.equal(B.cardBank('1111111111111111'), '');
});

test('شبا: اعتبار و بانک', () => {
  assert.equal(B.ibanValid('IR050170000000123456789012'), true);
  assert.equal(B.ibanValid('ir05 0170 0000 0012 3456 7890 12'), true);
  assert.equal(B.ibanValid('050170000000123456789012'), true);
  assert.equal(B.ibanValid('IR060170000000123456789012'), false);
  assert.equal(B.ibanBank('IR050170000000123456789012'), 'بانک ملی');
  assert.equal(B.ibanBank('IR490560000000123456789012'), 'بانک سامان');
  assert.equal(B.ibanBank('IR750570000000123456789012'), 'بانک پاسارگاد');
  assert.equal(B.ibanFmt('IR050170000000123456789012'), 'IR05 0170 0000 0012 3456 7890 12');
});

test('شناسه‌ی قبض و پرداخت', () => {
  let r = B.bill('952248766418', '456750259');
  assert.equal(r.valid, true); assert.equal(r.type, 'آب'); assert.equal(r.amount, 456700);
  r = B.bill('786571247821', '12350286');
  assert.equal(r.valid, true); assert.equal(r.type, 'برق'); assert.equal(r.amount, 12300);
  r = B.bill('۳۰۷۰۵۱۰۲۷۸۳۱', '۹۸۷۶۵۵۰۲۰۴');
  assert.equal(r.valid, true); assert.equal(r.type, 'گاز'); assert.equal(r.amount, 9876500);
  r = B.bill('952248766419', '456750259');
  assert.equal(r.validId, false); assert.equal(r.valid, false);
  r = B.bill('952248766418', '456750258');
  assert.equal(r.validPay, false);
  r = B.bill('03070510278310009876550204', '');   // بارکد ۲۶ رقمی
  assert.equal(r.valid, true); assert.equal(r.amount, 9876500);
});

function deposits(text, opt) { return B.parseSms(text, opt).filter((x) => x.kind === 'deposit'); }

test('پیامک: قالب‌های رایج بانک‌ها', () => {
  const cases = [
    ['بانک ملت\nحساب: 1234567890\nواریز: 12,500,070\nمانده: 45,200,000\n05/10/11_14:30', 1250007, '1405/10/11', '14:30'],
    ['بانک ملی ایران\nواریز:12,500,070+\nمانده:45,200,000\n1011-14:30', 1250007, '1405/10/11', '14:30'],
    ['واریز به حساب 849-800-1234567-1\nمبلغ: 12,500,070 ریال\nمانده: 45,200,000 ریال\n1405/10/11 14:30', 1250007, '1405/10/11', '14:30'],
    ['بانک تجارت\n+12,500,070\nحساب 1234567890\nمانده 45,200,000\n05/10/09-09:05', 1250007, '1405/10/09', '09:05'],
    ['بانک پاسارگاد\nواریز پایا 12,500,070 ریال\nبه حساب 201.8000.1234567.1\nمانده: 45,200,000 ریال\n1405/10/11', 1250007, '1405/10/11', ''],
    ['۱۲,۵۰۰,۰۷۰ ریال به حساب شما واریز شد.\nموجودی: ۴۵,۲۰۰,۰۰۰ ریال\n۱۴۰۵/۱۰/۱۱ ساعت ۱۴:۳۰', 1250007, '1405/10/11', '14:30'],
    ['بانک سپه\nواریز\nمبلغ:12500070\nمانده:45200000\n1405/10/11 14:30', 1250007, '1405/10/11', '14:30'],
    ['بانك كشاورزي\nواريز:12.500.070\nمانده:45.200.000\n1405/10/11', 1250007, '1405/10/11', ''],
    ['مسکن\n+12,500,070\nمانده: 45,200,000\nاز کارت 6037-99**-****-1234', 1250007, '', ''],
    ['واریز ۱,۲۵۰,۰۰۷ تومان از طرف علی رضایی', 1250007, '', '']
  ];
  cases.forEach(([text, amount, date, time]) => {
    const d = deposits(text);
    assert.equal(d.length, 1, 'یک واریز: ' + text);
    assert.equal(d[0].amount, amount, 'مبلغ: ' + text);
    assert.equal(d[0].date, date, 'تاریخ: ' + text);
    assert.equal(d[0].time, time, 'ساعت: ' + text);
    const bal = B.parseSms(text).filter((x) => x.kind === 'balance');
    if (/مانده|موجودی/.test(text)) assert.equal(bal.length, 1, 'مانده: ' + text);
  });
});

test('پیامک: برداشت‌ها واریز حساب نمی‌شوند', () => {
  assert.equal(deposits('بانک ملت\nبرداشت: 3,000,000\nمانده: 42,200,000\n05/10/11_15:00').length, 0);
  assert.equal(deposits('بانک ملی\nخرید:850,000-\nمانده:41,350,000').length, 0);
  assert.equal(deposits('انتقال از حساب شما به حساب 0123456789\nمبلغ: 5,000,000 ریال').length, 0);
  assert.equal(deposits('بانک تجارت\n-2,000,000\nمانده 40,000,000').length, 0);
});

test('پیامک: «افزایش موجودی» واریز است و «کاهش موجودی» برداشت', () => {
  const a = B.parseSms('بانک ملی\nافزایش موجودی 15,500,020 ریال\nموجودی: 60,000,000\n1405/10/11 12:05');
  assert.deepEqual(Array.from(a, (x) => x.kind), ['deposit', 'balance']);
  assert.equal(a[0].amount, 1550002);
  const b = B.parseSms('بانک صادرات\nافزایش موجودی: 2,000,000 مانده: 9,000,000');
  assert.deepEqual(Array.from(b, (x) => x.kind), ['deposit', 'balance']);
  assert.equal(deposits('بانک ملی\nکاهش موجودی 3,000,000\nموجودی: 57,000,000').length, 0);
});

test('پیامک: چند پیامک پشت هم', () => {
  const text = 'بانک ملت\nواریز: 12,500,070\nمانده: 45,200,000\n05/10/11_14:30\n\nبانک ملت\nواریز: 9,800,030\nمانده: 55,000,000\n05/10/11_16:10\nبانک ملت\nبرداشت: 1,000,000\nمانده: 54,000,000\n05/10/11_18:00';
  const all = B.parseSms(text);
  const d = all.filter((x) => x.kind === 'deposit');
  assert.deepEqual(Array.from(d, (x) => x.amount), [1250007, 980003]);
  assert.equal(d[1].time, '16:10');
  assert.equal(all.filter((x) => x.kind === 'withdraw').length, 1);
  assert.notEqual(d[0].key, d[1].key);
  // کلید یکسان برای متن یکسان (جلوگیری از ثبت دوباره)
  assert.equal(B.parseSms(text)[0].key, all[0].key);
});

test('پیامک: مبلغ ریال فرد', () => {
  const d = deposits('واریز: 12,500,075 ریال');
  assert.equal(d[0].odd, true); assert.equal(d[0].amount, 1250008);
});

test('تطبیق واریزی با واحد', () => {
  const units = [
    { id: 'a', code: 1, owner: { name: 'علی رضایی' }, tenant: { name: '' } },
    { id: 'b', code: 2, owner: { name: 'مریم احمدی' }, tenant: { name: 'امیر صادقی' } },
    { id: 'c', code: 7, owner: { name: 'حسین کریمی' }, tenant: { name: '' } }
  ];
  const ctx = { units, bal: { a: 0, b: 2500004, c: 1250007 }, charges: { a: [1250001], b: [1250002, 1250002], c: [1250007] }, tagged: true };
  let m = B.matchDeposit({ amount: 1250007, text: '' }, ctx);
  assert.equal(m.unitId, 'c');
  m = B.matchDeposit({ amount: 2500004, text: '' }, ctx);     // دو ماه واحد ۲ = بدهی فعلی
  assert.equal(m.unitId, 'b');
  m = B.matchDeposit({ amount: 1250001, text: '' }, ctx);     // شارژ آخر واحد ۱
  assert.equal(m.unitId, 'a');
  m = B.matchDeposit({ amount: 3000000, text: 'واریز از طرف امیر صادقی' }, ctx);
  assert.equal(m.unitId, 'b');
  m = B.matchDeposit({ amount: 3000000, text: '' }, ctx);
  assert.equal(m.unitId, '');
  m = B.matchDeposit({ amount: 5000007, text: '' }, ctx);     // کد ۷ در مبلغ
  assert.equal(m.unitId, 'c');
});
