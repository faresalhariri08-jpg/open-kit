import type { Category } from '../registry'
import {
  aboveZero as positive,
  between,
  block,
  calculation,
  decimal,
  format,
  invalid,
  itemList,
  nonnegative,
  number,
  numbers,
  operation,
  pair,
  text,
  type Operation,
} from './model'

const p = pair
const money = (amount: number) => format(amount, 10)
const percent = (p: number) => between(p, 0, 100) / 100
const pct = (x: number) => format(x * 100) + '%'
const field = (en: string, ar: string, sample: string) => text(p(en, ar), sample)

type NumericInput = readonly [string, string, number]
type Calc = (
  id: number,
  name: string,
  fields: readonly NumericInput[],
  run: (...values: number[]) => number | string,
  expected: number | string,
  suffix?: string,
) => Operation
function categoryCalculation(category: Category): Calc {
  return (id, name, fields, formula, expected, suffix) =>
    calculation(id, name, category, fields, formula, expected, suffix)
}
const b = categoryCalculation('business')
const e = categoryCalculation('education')
const g = categoryCalculation('general')
const amount = (name: string, ar: string, value: number): NumericInput => [name, ar, value]
const fieldNumbers = (name: string, ar: string, sample: string) => block(p(name, ar), sample)
const quantities = amount('Quantity', 'الكمية', 10)
const minutes = amount('Time (minutes)', 'الوقت بالدقائق', 30)
const height = amount('Height (m)', 'الارتفاع بالمتر', 2)
const length = amount('Length (m)', 'الطول بالمتر', 4)
const width = amount('Width (m)', 'العرض بالمتر', 3)
const rate = amount('Rate (%)', 'النسبة المئوية', 5)
const ratePercent = amount('Annual interest rate (%)', 'الفائدة السنوية (٪)', 5)
const principal = amount('Principal', 'المبلغ الأصلي', 1000)
const years = amount('Years', 'السنوات', 2)
const purchase = amount('Purchase price', 'سعر الشراء', 100)
const revenue = amount('Revenue', 'الإيراد', 200)
const cost = amount('Cost', 'التكلفة', 100)
const clicks = amount('Clicks', 'النقرات', 20)
const impressions = amount('Impressions', 'مرّات الظهور', 1000)
const adSpend = amount('Ad spend', 'الإنفاق الإعلاني', 100)
const conversions = amount('Conversions', 'التحويلات', 5)
const seconds = (sec: number) => {
  const value = Math.round(nonnegative(sec))
  if (!Number.isSafeInteger(value)) invalid()
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0')
}
function boundedInt(n: number, min: number, max: number) {
  return Number.isSafeInteger(n) ? between(n, min, max) : invalid('Enter a whole number.', 'أدخل عددًا صحيحًا.')
}
function loan(principal: number, annual: number, months: number) {
  const rate = between(annual, 0, 1000) / 1200
  const n = boundedInt(months, 1, 1200)
  return rate === 0 ? positive(principal) / n : (positive(principal) * rate) / -Math.expm1(-n * Math.log1p(rate))
}
function measurement(h: number, w: number, l: number) {
  return positive(h) * positive(w) * positive(l)
}
function duration(date: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?(?:Z|[+-]\d\d:\d\d)$/.test(date))
    invalid('Use an ISO datetime with an explicit UTC offset.', 'استخدم تاريخ ISO مع إزاحة زمنية محددة.')
  const value = Date.parse(date)
  if (!Number.isFinite(value)) invalid()
  return value
}
function safeUrl(value: string) {
  const parsed = new URL(value)
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password)
    invalid('Enter a public HTTP(S) URL without credentials.', 'أدخل رابط HTTP أو HTTPS دون بيانات اعتماد.')
  return parsed
}
function pairRows(value: string) {
  const parsed = itemList(value).map((row) => numbers(row))
  if (!parsed.length || parsed.some((row) => row.length !== 2))
    invalid('Enter two numbers per row.', 'أدخل رقمين لكل سطر.')
  return parsed
}

export const operations: Operation[] = [
  g(
    150,
    'تقدير معدل بت الفيديو ومساحة التخزين',
    [['Bitrate (Mbit/s)', 'معدل البت (ميغابت/ث)', 8], minutes],
    (bitrate, m) => (positive(bitrate) * positive(m) * 60) / 8,
    1800,
    ' MB',
  ),
  g(
    186,
    'حساب زمن الإطار ومعدل الإطارات',
    [
      ['Frames per second', 'إطارات في الثانية', 24],
      ['Frame count', 'عدد الإطارات', 240],
    ],
    (fps, count) => 'Frame: ' + format(1000 / positive(fps)) + ' ms\nClip: ' + format(nonnegative(count) / fps) + ' s',
    'Frame: 41.6666666667 ms\nClip: 10 s',
  ),
  b(
    686,
    'حساب ضريبة المبيعات والقيمة المضافة',
    [
      ['Amount before tax', 'المبلغ قبل الضريبة', 100],
      ['Tax rate (%)', 'نسبة الضريبة (٪)', 15],
    ],
    (a, r) => {
      const tax = nonnegative(a) * percent(r)
      return 'Tax: ' + money(tax) + '\nTotal: ' + money(a + tax)
    },
    'Tax: 15\nTotal: 115',
  ),
  b(
    687,
    'حساب هامش الربح ونسبة الزيادة',
    [revenue, cost],
    (r, c) =>
      'Gross profit: ' +
      money(r - c) +
      '\nMargin: ' +
      pct((r - c) / positive(r)) +
      '\nMarkup: ' +
      pct((r - c) / positive(c)),
    'Gross profit: 100\nMargin: 50%\nMarkup: 100%',
  ),
  b(
    688,
    'حساب نقطة التعادل',
    [
      ['Fixed costs', 'التكاليف الثابتة', 1000],
      ['Unit sale price', 'سعر بيع الوحدة', 70],
      ['Variable cost per unit', 'التكلفة المتغيرة لكل وحدة', 30],
    ],
    (fixed, price, variable) => Math.ceil(nonnegative(fixed) / positive(nonnegative(price) - nonnegative(variable))),
    25,
    ' units',
  ),
  operation(
    689,
    'حاسبة الخصومات المتتالية',
    'business',
    [
      decimal(p('Price', 'السعر'), 100),
      field('Discounts (%) separated by commas', 'خصومات مئوية مفصولة بفواصل', '10,20'),
    ],
    ([a, discounts]) => {
      const total = nonnegative(number(a))
      const final = numbers(discounts).reduce((price, d) => price * (1 - percent(d)), total)
      return 'Final price: ' + money(final) + '\nSavings: ' + money(total - final)
    },
    'Final price: 72\nSavings: 28',
  ),
  b(
    690,
    'حساب العربون والرصيد المتبقي',
    [
      ['Total quote', 'إجمالي العرض', 300],
      ['Deposit rate (%)', 'نسبة العربون (٪)', 25],
    ],
    (total, rate) => {
      const deposit = nonnegative(total) * percent(rate)
      return 'Deposit: ' + money(deposit) + '\nBalance: ' + money(total - deposit)
    },
    'Deposit: 75\nBalance: 225',
  ),
  b(
    691,
    'حساب سعر الساعة من الإيراد المستهدف',
    [
      ['Target revenue', 'الإيراد المستهدف', 8000],
      ['Billable hours', 'الساعات القابلة للفوترة', 100],
    ],
    (target, hours) => nonnegative(target) / positive(hours),
    80,
    ' / hour',
  ),
  b(
    692,
    'تقدير تكلفة عرض مشروع',
    [
      ['Hours', 'الساعات', 20],
      ['Rate per hour', 'سعر الساعة', 50],
      ['Materials', 'المواد', 300],
      ['Contingency (%)', 'الاحتياط (٪)', 10],
    ],
    (hours, hourly, supplies, contingency) =>
      (nonnegative(hours) * nonnegative(hourly) + nonnegative(supplies)) * (1 + percent(contingency)),
    1430,
  ),
  b(
    693,
    'حساب عمولة المبيعات',
    [
      ['Eligible sales', 'المبيعات المؤهلة', 1500],
      ['Commission (%)', 'العمولة (٪)', 5],
    ],
    (sales, rate) => nonnegative(sales) * percent(rate),
    75,
  ),
  b(
    694,
    'تقدير نقطة إعادة طلب المخزون',
    [
      ['Daily demand', 'الطلب اليومي', 25],
      ['Lead time (days)', 'مدة التوريد بالأيام', 3],
      ['Safety stock', 'مخزون الأمان', 10],
    ],
    (d, t, s) => Math.ceil(nonnegative(d) * nonnegative(t) + nonnegative(s)),
    85,
    ' units',
  ),
  b(
    695,
    'حساب فاقد المخزون',
    [
      ['Book stock', 'المخزون المسجل', 100],
      ['Physical count', 'العدد الفعلي', 94],
    ],
    (book, actual) => (1 - nonnegative(actual) / positive(book)) * 100,
    6,
    '%',
  ),
  b(
    696,
    'حساب دوران متوسط المخزون',
    [
      ['Cost of goods sold', 'تكلفة البضائع المباعة', 5000],
      ['Starting inventory', 'رصيد أول المدة', 800],
      ['Ending inventory', 'رصيد نهاية المدة', 1200],
    ],
    (sales, start, end) => nonnegative(sales) / positive((nonnegative(start) + nonnegative(end)) / 2),
    5,
    ' turns',
  ),
  b(
    700,
    'حساب ساعات الأجر والأجر الإجمالي',
    [
      ['Regular hours', 'الساعات العادية', 40],
      ['Overtime hours', 'ساعات العمل الإضافي', 4],
      ['Hourly rate', 'أجر الساعة', 20],
      ['Overtime multiplier', 'معامل العمل الإضافي', 1.5],
    ],
    (regular, extra, rate, multiplier) =>
      (nonnegative(regular) + nonnegative(extra) * nonnegative(multiplier)) * nonnegative(rate),
    920,
  ),
  b(
    704,
    'حساب مدة الوصول إلى هدف الادخار',
    [
      ['Target balance', 'الرصيد المستهدف', 900],
      ['Current savings', 'الادخار الحالي', 100],
      ['Monthly addition', 'الإيداع الشهري', 200],
    ],
    (goal, savings, rate) => Math.ceil(Math.max(0, nonnegative(goal) - nonnegative(savings)) / positive(rate)),
    4,
    ' months',
  ),
  b(
    705,
    'حساب الفائدة المركبة',
    [principal, ratePercent, years, ['Compounds per year', 'مرات التركيب سنويًا', 1]],
    (p, rate, years, n) => {
      const count = boundedInt(n, 1, 365)
      return nonnegative(p) * (1 + percent(rate) / count) ** (nonnegative(years) * count)
    },
    1102.5,
  ),
  b(
    706,
    'حساب الفائدة البسيطة',
    [principal, ratePercent, years],
    (p, rate, years) => {
      const interest = nonnegative(p) * percent(rate) * nonnegative(years)
      return 'Interest: ' + money(interest) + '\nBalance: ' + money(p + interest)
    },
    'Interest: 100\nBalance: 1100',
  ),
  b(
    707,
    'حاسبة قسط القرض',
    [
      ['Principal', 'المبلغ الأصلي', 1200],
      ['Annual interest rate (%)', 'الفائدة السنوية (٪)', 0],
      ['Term in months', 'المدة بالأشهر', 12],
    ],
    (p, rate, n) => loan(p, rate, n).toFixed(2) + ' / month',
    '100.00 / month',
  ),
  b(
    709,
    'حساب السداد الإضافي للقرض',
    [
      ['Principal', 'المبلغ الأصلي', 1200],
      ['Annual interest rate (%)', 'الفائدة السنوية (٪)', 0],
      ['Term in months', 'المدة بالأشهر', 12],
      ['Extra payment per month', 'السداد الشهري الإضافي', 100],
    ],
    (p, annual, months, extra) => {
      const payment = loan(p, annual, months) + nonnegative(extra)
      const r = annual / 1200
      let paid = 0,
        term = 0
      let balance = p
      while (balance > 1e-7 && term < months) {
        balance *= 1 + r
        const amount = Math.min(balance, payment)
        paid += amount
        balance -= amount
        term++
      }
      return 'Months: ' + term + '\nInterest: ' + money(paid - p) + '\nMonths saved: ' + (months - term)
    },
    'Months: 6\nInterest: 0\nMonths saved: 6',
  ),
  b(
    710,
    'تحويل العائد المئوي السنوي',
    [
      ['Nominal rate (%)', 'المعدل الاسمي (٪)', 10],
      ['Compounds per year', 'مرات التركيب سنويًا', 2],
    ],
    (rate, n) => {
      boundedInt(n, 1, 365)
      return ((1 + percent(rate) / n) ** n - 1) * 100
    },
    10.25,
    '%',
  ),
  b(
    711,
    'حاسبة سعر الفائدة الفعلي',
    [
      ['Starting balance', 'الرصيد الابتدائي', 1000],
      ['Final balance', 'الرصيد النهائي', 1210],
      ['Years elapsed', 'السنوات المنقضية', 2],
    ],
    (a, b, y) => ((positive(b) / positive(a)) ** (1 / positive(y)) - 1) * 100,
    10,
    '%',
  ),
  b(
    712,
    'حساب أثر التضخم من المعدل المدخل',
    [purchase, ['Annual inflation (%)', 'التضخم السنوي (٪)', 10], years],
    (a, r, y) => nonnegative(a) * (1 + between(r, -99.99, 1000) / 100) ** nonnegative(y),
    121,
  ),
  b(
    713,
    'تحويل العملات بسعر يحدده المستخدم',
    [
      ['Amount', 'المبلغ', 100],
      ['Target units per source unit', 'وحدات العملة المستهدفة لكل وحدة أصلية', 3.75],
    ],
    (a, r) => nonnegative(a) * positive(r),
    375,
  ),
  b(
    714,
    'حساب نسبة استخدام حد البطاقة الائتمانية',
    [
      ['Outstanding balance', 'الرصيد المستحق', 250],
      ['Credit limit', 'الحد الائتماني', 1000],
    ],
    (a, b) => (nonnegative(a) / positive(b)) * 100,
    25,
    '%',
  ),
  b(
    716,
    'حساب مدة تغطية صندوق الطوارئ',
    [
      ['Available savings', 'الادخار المتاح', 4500],
      ['Essential expenses per month', 'المصاريف الأساسية الشهرية', 1500],
    ],
    (a, b) => nonnegative(a) / positive(b),
    3,
    ' months',
  ),
  b(
    717,
    'حساب صافي الثروة',
    [
      ['Total assets', 'إجمالي الأصول', 12000],
      ['Total liabilities', 'إجمالي الالتزامات', 2500],
    ],
    (assets, debt) => nonnegative(assets) - nonnegative(debt),
    9500,
  ),
  b(
    718,
    'حساب التكلفة السنوية للاشتراك',
    [
      ['Cost per billing period', 'تكلفة كل فترة فوترة', 15],
      ['Billing periods per year', 'فترات الفوترة في السنة', 12],
    ],
    (fee, count) => nonnegative(fee) * positive(count),
    180,
    ' / year',
  ),
  operation(
    719,
    'تقسيم الإيجار حسب مساحة الغرف',
    'business',
    [
      decimal(p('Total rent', 'إجمالي الإيجار'), 900),
      fieldNumbers('Room areas in the same unit', 'مساحات الغرف بالوحدة نفسها', '10,20'),
    ],
    ([total, rooms]) => {
      const values = numbers(rooms).map(positive)
      const sum = values.reduce((a, b) => a + b)
      return values
        .map((size, i) => 'Room ' + (i + 1) + ': ' + ((nonnegative(number(total)) * size) / sum).toFixed(2))
        .join('\n')
    },
    'Room 1: 300.00\nRoom 2: 600.00',
  ),
  b(
    720,
    'حساب التكلفة لكل استخدام',
    [purchase, ['Expected uses', 'عدد الاستخدامات المتوقعة', 25]],
    (p, count) => nonnegative(p) / positive(count),
    4,
    ' / use',
  ),
  b(
    721,
    'حساب التكلفة الإجمالية للملكية',
    [
      purchase,
      ['Recurring cost per year', 'التكلفة السنوية المتكررة', 40],
      years,
      ['Resale estimate', 'قيمة إعادة البيع المقدرة', 10],
    ],
    (p, cost, years, resale) => nonnegative(p) + nonnegative(cost) * nonnegative(years) - nonnegative(resale),
    170,
  ),
  operation(
    722,
    'مقارنة السعر لكل وحدة',
    'business',
    [fieldNumbers('One price, quantity pair per row', 'سعر وكمية في كل سطر', '5,2\n9,6')],
    ([input]) => {
      return pairRows(input)
        .map(([price, amount], i) => ({ i, price: nonnegative(price) / positive(amount) }))
        .sort((a, b) => a.price - b.price)
        .map(({ i, price }) => 'Option ' + (i + 1) + ': ' + money(price) + ' / unit')
        .join('\n')
    },
    'Option 2: 1.5 / unit\nOption 1: 2.5 / unit',
  ),
  b(
    723,
    'تحويل دورية الراتب',
    [
      ['Amount per pay period', 'المبلغ لكل فترة دفع', 600],
      ['Pay periods per year', 'فترات الدفع السنوية', 26],
    ],
    (p, n) => 'Annual: ' + money(nonnegative(p) * positive(n)) + '\nMonthly average: ' + money((p * n) / 12),
    'Annual: 15600\nMonthly average: 1300',
  ),
  b(
    724,
    'حساب نسبة مبلغ من الدخل',
    [
      ['Amount', 'المبلغ', 300],
      ['Total income', 'الدخل الإجمالي', 1500],
    ],
    (a, b) => (nonnegative(a) / positive(b)) * 100,
    20,
    '%',
  ),
  b(
    725,
    'حساب بدل المسافة بالسعر المدخل',
    [
      ['Travel distance', 'مسافة السفر', 70],
      ['Reimbursement per distance unit', 'بدل كل وحدة مسافة', 0.5],
    ],
    (distance, rate) => nonnegative(distance) * nonnegative(rate),
    35,
  ),
  operation(
    726,
    'إنشاء رابط حملة بعلامات UTM',
    'business',
    [
      field('Destination URL', 'عنوان الوجهة', 'https://example.com/products'),
      field('Campaign source', 'مصدر الحملة', 'newsletter'),
      field('Channel or medium', 'قناة الحملة', 'email'),
      field('Campaign name', 'اسم الحملة', 'spring'),
    ],
    ([url, source, medium, name]) => {
      const result = safeUrl(url)
      for (const [key, value] of Object.entries({ source, medium, campaign: name }))
        result.searchParams.set('utm_' + key, value)
      return result.href
    },
    'https://example.com/products?utm_source=newsletter&utm_medium=email&utm_campaign=spring',
  ),
  operation(
    728,
    'التحقق من رابط تتبّع حملة',
    'business',
    [field('URL with campaign parameters', 'رابط يحمل معلمات الحملات', 'https://example.com/?utm_source=mail')],
    ([input]) => {
      const url = safeUrl(input)
      const required = ['utm_source', 'utm_medium', 'utm_campaign']
      const missing = required.filter((key) => !url.searchParams.get(key)?.trim())
      const duplicates = required.filter((key) => url.searchParams.getAll(key).length > 1)
      return 'Missing: ' + (missing.join(', ') || '—') + '\nDuplicate core keys: ' + (duplicates.join(', ') || '—')
    },
    'Missing: utm_medium, utm_campaign\nDuplicate core keys: —',
  ),
  b(
    729,
    'حساب نسبة النقر إلى الظهور',
    [clicks, impressions],
    (clicks, n) => (nonnegative(clicks) / positive(n)) * 100,
    2,
    '%',
  ),
  b(
    730,
    'حساب معدل التحويل',
    [conversions, ['Visits', 'الزيارات', 200]],
    (wins, total) => (nonnegative(wins) / positive(total)) * 100,
    2.5,
    '%',
  ),
  b(
    731,
    'حساب تكلفة النقرة',
    [adSpend, clicks],
    (spend, clicks) => nonnegative(spend) / positive(clicks),
    5,
    ' / click',
  ),
  b(
    732,
    'حساب تكلفة ألف ظهور',
    [adSpend, impressions],
    (spend, impressions) => (nonnegative(spend) / positive(impressions)) * 1000,
    100,
    ' / 1,000 impressions',
  ),
  b(
    733,
    'حساب تكلفة الاكتساب',
    [adSpend, conversions],
    (spend, sales) => nonnegative(spend) / positive(sales),
    20,
    ' / acquisition',
  ),
  b(
    734,
    'حساب عائد الإنفاق الإعلاني',
    [revenue, adSpend],
    (revenue, spend) => nonnegative(revenue) / positive(spend),
    2,
    '×',
  ),
  b(
    735,
    'حساب تحسّن اختبار أ/ب',
    [
      ['Control conversion rate (%)', 'معدل تحويل المجموعة الضابطة (٪)', 4],
      ['Variant conversion rate (%)', 'معدل تحويل النسخة البديلة (٪)', 5],
    ],
    (a, b) => ((percent(b) - percent(a)) / positive(percent(a))) * 100,
    25,
    '%',
  ),
  b(
    736,
    'تقدير قيمة العميل عبر مدة العلاقة',
    [
      ['Average order value', 'متوسط قيمة الطلب', 50],
      ['Orders per year', 'عدد الطلبات سنويًا', 3],
      ['Expected customer years', 'سنوات العلاقة المتوقعة', 2],
      ['Gross margin (%)', 'هامش الربح الإجمالي (٪)', 40],
    ],
    (value, orders, years, margin) => nonnegative(value) * nonnegative(orders) * nonnegative(years) * percent(margin),
    120,
  ),
  b(
    737,
    'حساب تسرّب العملاء والاحتفاظ بهم',
    [
      ['Starting customers', 'العملاء في البداية', 50],
      ['Starting customers lost', 'العملاء الأصليون المفقودون', 5],
    ],
    (a, b) => 'Churn: ' + pct(between(b, 0, positive(a)) / a) + '\nRetention: ' + pct(1 - b / a),
    'Churn: 10%\nRetention: 90%',
  ),
  b(
    738,
    'حساب معدل التخلّي عن سلة التسوق',
    [
      ['Carts created', 'السلال المنشأة', 50],
      ['Orders completed', 'الطلبات المكتملة', 35],
    ],
    (cart, order) => (1 - between(order, 0, positive(cart)) / cart) * 100,
    30,
    '%',
  ),
  operation(
    739,
    'التحقق من عدد محارف وصف المنتج',
    'business',
    [
      block(p('Listing text', 'نص العرض'), 'Open Kit'),
      decimal(p('Maximum characters', 'الحد الأقصى للمحارف'), 10, true),
    ],
    ([listing, maximum]) => {
      const count = [...listing].length
      const left = boundedInt(number(maximum), 1, 500_000) - count
      return 'Characters: ' + count + '\n' + (left < 0 ? 'Over by: ' + -left : 'Remaining: ' + left)
    },
    'Characters: 8\nRemaining: 2',
  ),
  b(
    740,
    'حساب رسوم البيع بالمدخلات',
    [purchase, ['Commission (%)', 'العمولة (٪)', 12], ['Fixed listing fee', 'رسم العرض الثابت', 2]],
    (price, fee, fixed) => nonnegative(price) * percent(fee) + nonnegative(fixed),
    14,
  ),
  b(
    741,
    'حساب المبلغ المتبقي للشحن المجاني',
    [
      ['Cart total', 'إجمالي السلة', 40],
      ['Free shipping minimum', 'حد الشحن المجاني', 60],
    ],
    (cart, threshold) => Math.max(0, nonnegative(threshold) - nonnegative(cart)),
    20,
  ),
  b(
    742,
    'حساب الوزن الحجمي للشحن',
    [
      ['Length (cm)', 'الطول بالسنتيمتر', 50],
      ['Width (cm)', 'العرض بالسنتيمتر', 40],
      ['Height (cm)', 'الارتفاع بالسنتيمتر', 25],
      ['Carrier divisor', 'المقسوم عليه لدى الناقل', 5000],
    ],
    (l, w, h, divisor) => measurement(l, w, h) / positive(divisor),
    10,
    ' kg',
  ),
  b(
    745,
    'حساب سعر باقة منتجات',
    [['Unit price', 'سعر الوحدة', 12], quantities, ['Bundle discount (%)', 'خصم الباقة (٪)', 20]],
    (p, q, discount) => nonnegative(p) * nonnegative(q) * (1 - percent(discount)),
    96,
  ),
  b(
    747,
    'مقارنة فترات فوترة الاشتراكات',
    [
      ['Plan A fee', 'رسم الخطة أ', 20],
      ['Plan A period (months)', 'فترة الخطة أ بالأشهر', 1],
      ['Plan B fee', 'رسم الخطة ب', 180],
      ['Plan B period (months)', 'فترة الخطة ب بالأشهر', 12],
    ],
    (a, am, b, bm) =>
      'Plan A / year: ' +
      money((nonnegative(a) * 12) / positive(am)) +
      '\nPlan B / year: ' +
      money((nonnegative(b) * 12) / positive(bm)),
    'Plan A / year: 240\nPlan B / year: 180',
  ),
  b(
    750,
    'حساب أداء حملة البريد الإلكتروني',
    [
      ['Delivered emails', 'الرسائل المسلّمة', 1000],
      ['Unique opens', 'المرات الفريدة للفتح', 400],
      ['Unique clicks', 'النقرات الفريدة', 50],
      ['Unsubscribed', 'ألغوا الاشتراك', 10],
    ],
    (delivered, opens, clicks, unsub) =>
      'Open rate: ' +
      pct(between(opens, 0, positive(delivered)) / delivered) +
      '\nClick rate: ' +
      pct(between(clicks, 0, delivered) / delivered) +
      '\nUnsubscribe rate: ' +
      pct(between(unsub, 0, delivered) / delivered),
    'Open rate: 40%\nClick rate: 5%\nUnsubscribe rate: 1%',
  ),
  operation(
    752,
    'حساب الدرجات المرجّحة للمقرر',
    'education',
    [fieldNumbers('Score %, weight pairs (one per line)', 'الدرجة المئوية والوزن في كل سطر', '80,2\n100,1')],
    ([input]) => {
      const rows = pairRows(input)
      return (
        format(
          rows.reduce((sum, [score, weight]) => sum + between(score, 0, 100) * nonnegative(weight), 0) /
            positive(rows.reduce((sum, [, weight]) => sum + weight, 0)),
        ) + '%'
      )
    },
    '86.6666666667%',
  ),
  e(
    753,
    'حساب درجة الاختبار النهائي المطلوبة',
    [
      ['Current average (%)', 'المعدل الحالي (٪)', 80],
      ['Final exam weight (%)', 'وزن الاختبار النهائي (٪)', 25],
      ['Target course grade (%)', 'درجة المادة المستهدفة (٪)', 85],
    ],
    (a, weight, target) => ((percent(target) - percent(a) * (1 - percent(weight))) / positive(percent(weight))) * 100,
    100,
    '%',
  ),
  e(
    754,
    'تحويل مقياس الدرجات تناسبيًا',
    [
      ['Grade points', 'النقاط', 2],
      ['Source maximum', 'الحد الأعلى للمقياس الأصلي', 4],
      ['Target maximum', 'الحد الأعلى للمقياس الجديد', 100],
    ],
    (a, old, next) => (between(a, 0, positive(old)) * positive(next)) / old,
    50,
  ),
  operation(
    773,
    'حاسبة درجات سلّم التقييم',
    'education',
    [
      fieldNumbers(
        'Points earned, points possible (one pair per line)',
        'النقاط المكتسبة والممكنة (زوج لكل سطر)',
        '2,3\n6,7',
      ),
    ],
    ([input]) => {
      const entries = pairRows(input)
      return pct(
        entries.reduce((a, [b, c]) => a + between(b, 0, positive(c)), 0) / entries.reduce((a, [, b]) => a + b, 0),
      )
    },
    '80%',
  ),
  e(
    777,
    'تحويل المولات إلى كتلة',
    [
      ['Amount (mol)', 'الكمية بالمول', 2],
      ['Molar mass (g/mol)', 'الكتلة المولية (غ/مول)', 18],
    ],
    (moles, molarMass) => nonnegative(moles) * positive(molarMass),
    36,
    ' g',
  ),
  e(
    778,
    'حساب مولارية المحلول',
    [
      ['Amount of solute (mol)', 'كمية المذاب بالمول', 0.5],
      ['Solution volume (L)', 'حجم المحلول باللتر', 2],
    ],
    (mol, vol) => nonnegative(mol) / positive(vol),
    0.25,
    ' mol/L',
  ),
  e(
    779,
    'حساب تخفيف محلول',
    [
      ['Initial concentration', 'التركيز الأولي', 4],
      ['Target concentration (same units)', 'التركيز المطلوب (الوحدة نفسها)', 1],
      ['Final volume (mL)', 'الحجم النهائي بالملليلتر', 200],
    ],
    (stock, wanted, volume) => {
      const take = (between(wanted, 0, positive(stock)) * positive(volume)) / stock
      return 'Stock: ' + format(take) + ' mL\nDiluent: ' + format(volume - take) + ' mL'
    },
    'Stock: 50 mL\nDiluent: 150 mL',
  ),
  e(
    781,
    'حساب نسبة التركيز',
    [
      ['Solute mass (g)', 'كتلة المذاب بالغرام', 4],
      ['Solution volume (mL)', 'حجم المحلول بالملليلتر', 200],
    ],
    (mass, volume) => (nonnegative(mass) / positive(volume)) * 100,
    2,
    '% w/v',
  ),
  e(
    782,
    'حاسبة قانون الغاز المثالي',
    [
      ['Moles', 'المولات', 1],
      ['Absolute temperature (K)', 'الحرارة المطلقة بالكلفن', 300],
      ['Volume (m³)', 'الحجم بالمتر المكعّب', 1],
    ],
    (n, t, v) => (nonnegative(n) * 8.31446261815324 * positive(t)) / positive(v),
    2494.33878545,
    ' Pa',
  ),
  e(
    783,
    'حساب الكسر الكتلي للمذاب',
    [
      ['Solute mass', 'كتلة المذاب', 30],
      ['Solvent mass (same units)', 'كتلة المذيب (الوحدة نفسها)', 70],
    ],
    (solute, solvent) => nonnegative(solute) / positive(nonnegative(solute) + nonnegative(solvent)),
    0.3,
  ),
  e(
    784,
    'حساب النسبة المولية بمعاملات المعادلة',
    [
      ['Given moles', 'المولات المعطاة', 3],
      ['Given coefficient', 'معامل المادة المعطاة', 2],
      ['Target coefficient', 'معامل المادة المطلوبة', 4],
    ],
    (a, given, target) => (nonnegative(a) * positive(target)) / positive(given),
    6,
    ' mol',
  ),
  e(
    786,
    'حساب المردود النظري للتفاعل',
    [
      ['Limiting reactant (mol)', 'المتفاعل المحدِّد بالمول', 2],
      ['Reactant coefficient', 'معامل المتفاعل', 2],
      ['Product coefficient', 'معامل الناتج', 1],
      ['Product molar mass (g/mol)', 'الكتلة المولية للناتج', 36],
    ],
    (amount, a, b, mass) => ((nonnegative(amount) * positive(b)) / positive(a)) * positive(mass),
    36,
    ' g',
  ),
  operation(
    788,
    'حساب نسب مكوّنات خليط من كتلها',
    'education',
    [fieldNumbers('Component masses (same unit)', 'كتل المكونات (الوحدة نفسها)', '1,3')],
    ([input]) => {
      const data = numbers(input).map(nonnegative)
      const sum = positive(data.reduce((a, b) => a + b))
      return data.map((x, i) => i + 1 + ': ' + pct(x / sum)).join('\n')
    },
    '1: 25%\n2: 75%',
  ),
  e(
    789,
    'حساب التمدد الحراري الخطي',
    [
      ['Initial length (m)', 'الطول الأولي بالمتر', 2],
      ['Linear expansion coefficient (1/K)', 'معامل التمدد الخطي (١/كلفن)', 0.000012],
      ['Temperature change (K)', 'تغير الحرارة بالكلفن', 50],
    ],
    (length, coeff, delta) => positive(length) * coeff * delta * 1000,
    1.2,
    ' mm',
  ),
  e(
    790,
    'حاسبة قانون أوم',
    [
      ['Voltage (V)', 'الجهد بالفولت', 12],
      ['Resistance (Ω)', 'المقاومة بالأوم', 6],
    ],
    (v, r) => v / positive(r),
    2,
    ' A',
  ),
  operation(
    791,
    'حساب مقاومات التوالي والتوازي',
    'education',
    [fieldNumbers('Resistances (Ω)', 'المقاومات بالأوم', '4,4')],
    ([input]) => {
      const items = numbers(input).map(positive)
      return (
        'Series: ' +
        format(items.reduce((a, b) => a + b)) +
        ' Ω\nParallel: ' +
        format(1 / items.reduce((a, b) => a + 1 / b, 0)) +
        ' Ω'
      )
    },
    'Series: 8 Ω\nParallel: 2 Ω',
  ),
  e(
    792,
    'حاسبة مقسّم الجهد',
    [
      ['Input voltage (V)', 'الجهد الداخل بالفولت', 12],
      ['Top resistor (Ω)', 'المقاومة العليا بالأوم', 10],
      ['Bottom resistor (Ω)', 'المقاومة السفلى بالأوم', 20],
    ],
    (v, a, b) => (v * positive(b)) / (positive(a) + b),
    8,
    ' V',
  ),
  e(
    794,
    'حساب القدرة والطاقة الكهربائية',
    [
      ['Voltage (V)', 'الجهد بالفولت', 10],
      ['Current (A)', 'التيار بالأمبير', 2],
      ['Duration (h)', 'المدة بالساعات', 5],
    ],
    (v, a, h) =>
      'Power: ' +
      format(nonnegative(v) * nonnegative(a)) +
      ' W\nEnergy: ' +
      format((v * a * nonnegative(h)) / 1000) +
      ' kWh',
    'Power: 20 W\nEnergy: 0.1 kWh',
  ),
  e(
    795,
    'حساب قوة الزنبرك',
    [
      ['Spring constant (N/m)', 'ثابت الزنبرك (نيوتن/متر)', 80],
      ['Extension (m)', 'الاستطالة بالمتر', 0.1],
    ],
    (k, x) => positive(k) * nonnegative(x),
    8,
    ' N',
  ),
  e(
    797,
    'حساب فترة تذبذب البندول',
    [
      ['Pendulum length (m)', 'طول البندول بالمتر', 0.25],
      ['Gravitational acceleration (m/s²)', 'تسارع الجاذبية (م/ث²)', Math.PI ** 2],
    ],
    (length, gravity) => 2 * Math.PI * Math.sqrt(positive(length) / positive(gravity)),
    1,
    ' s',
  ),
  e(
    798,
    'حساب العلاقة بين الطول الموجي والتردد',
    [
      ['Wave speed (m/s)', 'سرعة الموجة (م/ث)', 300],
      ['Frequency (Hz)', 'التردد بالهرتز', 150],
    ],
    (v, f) => positive(v) / positive(f),
    2,
    ' m',
  ),
  operation(
    799,
    'جمع مستويات الديسيبل',
    'education',
    [fieldNumbers('Independent sound levels (dB)', 'مستويات الصوت المستقلة بالديسيبل', '60,60')],
    ([input]) => {
      const values = numbers(input)
      const peak = Math.max(...values)
      return (peak + 10 * Math.log10(values.reduce((a, x) => a + 10 ** ((x - peak) / 10), 0))).toFixed(3) + ' dB'
    },
    '63.010 dB',
  ),
  e(
    800,
    'حساب زمن انتقال الصوت',
    [
      ['Distance (m)', 'المسافة بالمتر', 686],
      ['Speed of sound (m/s)', 'سرعة الصوت (م/ث)', 343],
    ],
    (a, b) => nonnegative(a) / positive(b),
    2,
    ' s',
  ),
  g(801, 'حساب مساحة أرضية غرفة', [length, width], (l, w) => positive(l) * positive(w), 12, ' m²'),
  g(
    803,
    'حساب الدائرة والقطاع والقوس',
    [
      ['Radius', 'نصف القطر', 2],
      ['Central angle (°)', 'الزاوية المركزية بالدرجات', 90],
    ],
    (r, angle) => {
      const a = between(angle, 0, 360) / 360
      return (
        'Circle area: ' +
        format(Math.PI * positive(r) ** 2) +
        '\nSector area: ' +
        format(Math.PI * r ** 2 * a) +
        '\nArc length: ' +
        format(2 * Math.PI * r * a)
      )
    },
    'Circle area: 12.5663706144\nSector area: 3.14159265359\nArc length: 3.14159265359',
  ),
  operation(
    804,
    'حساب مساحة مضلّع من إحداثياته',
    'general',
    [
      fieldNumbers(
        'Vertex x,y pairs in perimeter order',
        'أزواج إحداثيات الرؤوس حسب ترتيب المحيط',
        '0,0\n4,0\n4,3\n0,3',
      ),
    ],
    ([input]) => {
      const values = pairRows(input)
      if (values.length < 3) invalid()
      const twice = values.reduce((sum, [x, y], i) => {
        const [a, b] = values[(i + 1) % values.length]
        return sum + x * b - y * a
      }, 0)
      return format(Math.abs(twice) / 2) + ' square units'
    },
    '12 square units',
  ),
  g(
    805,
    'حساب حجم السائل في خزان مستطيل',
    [length, width, ['Fill depth (m)', 'عمق التعبئة بالمتر', 0.5]],
    (l, w, h) => measurement(l, w, h) * 1000,
    6000,
    ' L',
  ),
  g(
    806,
    'حساب حجم الأنبوب الداخلي',
    [
      ['Inner diameter (mm)', 'القطر الداخلي بالملليمتر', 100],
      ['Pipe length (m)', 'طول الأنبوب بالمتر', 10],
    ],
    (d, length) => Math.PI * (positive(d) / 2000) ** 2 * positive(length) * 1000,
    78.5398163397,
    ' L',
  ),
  g(
    807,
    'حساب ارتفاع وميل منحدر',
    [
      ['Vertical rise', 'الارتفاع الرأسي', 1],
      ['Horizontal run (same unit)', 'الامتداد الأفقي (الوحدة نفسها)', 12],
    ],
    (rise, run) => {
      const slope = nonnegative(rise) / positive(run)
      return 'Grade: ' + pct(slope) + '\nSlope angle: ' + format((Math.atan(slope) * 180) / Math.PI) + '°'
    },
    'Grade: 8.33333333333%\nSlope angle: 4.76364169073°',
  ),
  g(
    808,
    'تحويل ميل السقف',
    [['Roof rise per 12 units of run', 'ارتفاع السقف لكل ١٢ وحدة امتداد', 6]],
    (rise) => (Math.atan(nonnegative(rise) / 12) * 180) / Math.PI,
    26.5650511771,
    '°',
  ),
  g(
    809,
    'حساب القدم اللوحية للخشب',
    [
      ['Thickness (in)', 'السُمك بالبوصة', 2],
      ['Width (in)', 'العرض بالبوصة', 6],
      ['Length (ft)', 'الطول بالقدم', 10],
      ['Boards', 'عدد الألواح', 2],
    ],
    (t, w, l, count) => (measurement(t, w, l) * boundedInt(count, 1, 1e6)) / 12,
    20,
    ' bd ft',
  ),
  g(
    810,
    'حساب الأقدام الطولية للخشب',
    [
      ['Board length (ft)', 'طول اللوح بالقدم', 8],
      ['Boards', 'عدد الألواح', 12],
      ['Waste (%)', 'نسبة الهدر (٪)', 10],
    ],
    (length, count, waste) => positive(length) * boundedInt(count, 1, 1e6) * (1 + percent(waste)),
    105.6,
    ' ft',
  ),
  g(
    811,
    'حساب كمية الطلاء',
    [
      ['Wall area (m²)', 'مساحة الجدار (م²)', 30],
      ['Coats', 'عدد الطبقات', 2],
      ['Coverage (m²/L per coat)', 'التغطية (م²/لتر في الطبقة)', 10],
    ],
    (a, n, coverage) => (positive(a) * boundedInt(n, 1, 100)) / positive(coverage),
    6,
    ' L',
  ),
  g(
    812,
    'حساب عدد البلاطات',
    [
      ['Floor area (m²)', 'مساحة الأرضية (م²)', 10],
      ['Tile width (cm)', 'عرض البلاطة (سم)', 25],
      ['Tile length (cm)', 'طول البلاطة (سم)', 25],
      ['Waste (%)', 'الهدر (٪)', 10],
    ],
    (a, w, l, waste) => Math.ceil(((positive(a) * 10000) / (positive(w) * positive(l))) * (1 + percent(waste)) - 1e-10),
    176,
    ' tiles',
  ),
  g(
    813,
    'تقدير عدد لفائف ورق الجدران',
    [
      ['Wall width (m)', 'عرض الجدار بالمتر', 5],
      ['Wall height (m)', 'ارتفاع الجدار بالمتر', 2.5],
      ['Roll width (m)', 'عرض اللفة بالمتر', 0.5],
      ['Roll length (m)', 'طول اللفة بالمتر', 10],
      ['Pattern repeat (m; 0 if none)', 'طول تكرار الزخرفة (متر، ٠ عند عدمها)', 0],
    ],
    (w, h, rollW, rollL, repeat) =>
      Math.ceil(
        Math.ceil(positive(w) / positive(rollW)) /
          positive(Math.floor(positive(rollL) / (repeat > 0 ? Math.ceil(positive(h) / repeat) * repeat : positive(h)))),
      ),
    3,
    ' rolls',
  ),
  g(
    814,
    'تقدير تغطية الحصى',
    [
      ['Area (m²)', 'المساحة (م²)', 15],
      ['Layer depth (cm)', 'سُمك الطبقة (سم)', 5],
    ],
    (area, depth) => (positive(area) * positive(depth)) / 100,
    0.75,
    ' m³',
  ),
  g(
    815,
    'حساب حجم الخرسانة',
    [length, width, ['Slab thickness (m)', 'سُمك البلاطة بالمتر', 0.1], ['Waste (%)', 'الهدر (٪)', 5]],
    (l, w, h, waste) => measurement(l, w, h) * (1 + percent(waste)),
    1.26,
    ' m³',
  ),
  g(
    816,
    'تخطيط توزيع أعمدة السياج',
    [
      ['Fence run', 'طول مسار السياج', 11],
      ['Maximum spacing (same units)', 'الحد الأقصى للفاصل (الوحدة نفسها)', 3],
    ],
    (l, gap) => {
      const spans = Math.ceil(positive(l) / positive(gap))
      return 'Posts: ' + (spans + 1) + '\nEqual spacing: ' + format(l / spans)
    },
    'Posts: 5\nEqual spacing: 2.75',
  ),
  g(
    819,
    'تقدير عدد المثبّتات حسب المسافة',
    [
      ['Length', 'الطول', 5],
      ['Maximum spacing (same units)', 'أقصى تباعد (الوحدة نفسها)', 0.4],
    ],
    (length, spacing) => Math.ceil(positive(length) / positive(spacing)) + 1,
    14,
    ' fasteners',
  ),
  g(
    821,
    'تحويل طول خيط الطباعة ثلاثية الأبعاد إلى كتلة',
    [
      ['Length (m)', 'الطول بالمتر', 10],
      ['Diameter (mm)', 'القطر بالملليمتر', 2],
      ['Density (g/cm³)', 'الكثافة (غ/سم³)', 1],
    ],
    (l, d, density) => Math.PI * (positive(d) / 20) ** 2 * positive(l) * 100 * positive(density),
    31.4159265359,
    ' g',
  ),
  g(
    822,
    'حساب عدد طبقات الطباعة ثلاثية الأبعاد',
    [
      ['Object height (mm)', 'ارتفاع المجسّم بالملليمتر', 20],
      ['Layer height (mm)', 'ارتفاع الطبقة بالملليمتر', 0.2],
    ],
    (height, layer) => Math.ceil(positive(height) / positive(layer) - 1e-10),
    100,
    ' layers',
  ),
  operation(
    825,
    'حساب تراكم تفاوت القياسات',
    'general',
    [fieldNumbers('Tolerance magnitudes in a common unit', 'مقادير التفاوت بالوحدة نفسها', '0.3,0.4')],
    ([input]) => {
      const values = numbers(input).map(nonnegative)
      return (
        'Worst-case ±' + format(values.reduce((a, b) => a + b)) + '\nRoot-sum-square ±' + format(Math.hypot(...values))
      )
    },
    'Worst-case ±0.7\nRoot-sum-square ±0.5',
  ),
  g(
    840,
    'حساب تكلفة وقود الرحلة',
    [
      ['Distance (km)', 'المسافة بالكيلومتر', 500],
      ['Consumption (L/100 km)', 'الاستهلاك (لتر/١٠٠ كم)', 8],
      ['Price per litre', 'سعر اللتر', 2],
    ],
    (d, c, p) => (nonnegative(d) * nonnegative(c) * nonnegative(p)) / 100,
    80,
  ),
  g(
    841,
    'تخطيط مدة القيادة والتوقف',
    [
      ['Distance (km)', 'المسافة بالكيلومتر', 300],
      ['Average speed (km/h)', 'السرعة المتوسطة (كم/س)', 100],
      ['Number of stops', 'عدد التوقفات', 2],
      ['Minutes per stop', 'الدقائق لكل توقف', 15],
    ],
    (d, speed, stops, m) => nonnegative(d) / positive(speed) + (boundedInt(stops, 0, 1000) * nonnegative(m)) / 60,
    3.5,
    ' hours',
  ),
  g(
    843,
    'تخطيط إنفاق السفر لكل يوم',
    [
      ['Total travel budget', 'موازنة السفر الإجمالية', 700],
      ['Fixed expenses', 'المصروفات الثابتة', 100],
      ['Days', 'الأيام', 4],
    ],
    (total, fixed, days) => (nonnegative(total) - nonnegative(fixed)) / boundedInt(days, 1, 1000),
    150,
    ' / day',
  ),
  g(
    844,
    'متابعة الأمتعة حسب الحدود المدخلة',
    [
      ['Total baggage weight (kg)', 'وزن الأمتعة الإجمالي (كغ)', 19],
      ['Allowance (kg)', 'السماح المقرر (كغ)', 23],
    ],
    (weight, allowed) => nonnegative(allowed) - nonnegative(weight),
    4,
    ' kg remaining',
  ),
  g(
    845,
    'حساب مجموع أبعاد الحقائب ووزنها',
    [
      ['Length (cm)', 'الطول (سم)', 55],
      ['Width (cm)', 'العرض (سم)', 35],
      ['Depth (cm)', 'العمق (سم)', 20],
      ['Empty weight (kg)', 'الوزن الفارغ (كغ)', 2],
      ['Contents weight (kg)', 'وزن المحتويات (كغ)', 5],
    ],
    (l, w, d, shell, contents) =>
      'Linear size: ' +
      format(nonnegative(l) + nonnegative(w) + nonnegative(d)) +
      ' cm\nWeight: ' +
      format(nonnegative(shell) + nonnegative(contents)) +
      ' kg',
    'Linear size: 110 cm\nWeight: 7 kg',
  ),
  operation(
    846,
    'حساب مدة الرحلة الجوية عبر المناطق الزمنية',
    'general',
    [
      field('Departure ISO datetime with offset', 'وقت المغادرة بصيغة ISO مع الإزاحة', '2026-11-28T09:30+03:00'),
      field('Arrival ISO datetime with offset', 'وقت الوصول بصيغة ISO مع الإزاحة', '2026-11-28T12:30+01:00'),
    ],
    ([a, b]) => format(nonnegative(duration(b) - duration(a)) / 3600000) + ' hours',
    '5 hours',
  ),
  g(
    848,
    'تقدير مدى السيارة المتبقي',
    [
      ['Fuel available (L)', 'الوقود المتاح (لتر)', 30],
      ['Consumption (L/100 km)', 'الاستهلاك (لتر/١٠٠ كم)', 6],
    ],
    (fuel, use) => (nonnegative(fuel) / positive(use)) * 100,
    500,
    ' km',
  ),
  g(
    854,
    'حساب نسب منظّف الغسيل',
    [
      ['Load weight (kg)', 'وزن الغسيل (كغ)', 4],
      ['Dose (mL/kg) from label', 'الجرعة من الملصق (مل/كغ)', 12],
    ],
    (weight, dose) => nonnegative(weight) * nonnegative(dose),
    48,
    ' mL',
  ),
  g(
    857,
    'حساب قطر الخاتم من محيطه',
    [['Inner circumference (mm)', 'المحيط الداخلي بالملليمتر', 55]],
    (circumference) => positive(circumference) / Math.PI,
    17.5070437401,
    ' mm',
  ),
  g(
    862,
    'حساب سعة صندوق التخزين',
    [
      ['Inside length (cm)', 'الطول الداخلي (سم)', 50],
      ['Inside width (cm)', 'العرض الداخلي (سم)', 30],
      ['Inside height (cm)', 'الارتفاع الداخلي (سم)', 20],
    ],
    (l, w, h) => measurement(l, w, h) / 1000,
    30,
    ' L',
  ),
  g(
    863,
    'حساب تكلفة تشغيل جهاز كهربائي',
    [
      ['Power (W)', 'القدرة بالواط', 1000],
      ['Hours used per day', 'ساعات التشغيل يوميًا', 2],
      ['Days of use', 'أيام التشغيل', 30],
      ['Price per kWh', 'سعر الكيلوواط ساعة', 0.3],
    ],
    (w, h, days, unit) => (nonnegative(w) / 1000) * between(h, 0, 24) * nonnegative(days) * nonnegative(unit),
    18,
  ),
  g(
    865,
    'تقدير حجم حصاد مياه الأمطار',
    [
      ['Catchment area (m²)', 'مساحة الحوض (م²)', 50],
      ['Rainfall (mm)', 'المطر (ملم)', 20],
      ['Collection efficiency (%)', 'كفاءة التجميع (٪)', 80],
    ],
    (area, rain, efficiency) => nonnegative(area) * nonnegative(rain) * percent(efficiency),
    800,
    ' L',
  ),
  g(
    866,
    'حساب كمية تربة حوض الحديقة',
    [length, width, ['Depth (m)', 'العمق بالمتر', 0.25]],
    (l, w, d) => measurement(l, w, d) * 1000,
    3000,
    ' L',
  ),
  g(
    869,
    'حساب كمية مياه تغيير الحوض',
    [
      ['Tank water volume (L)', 'حجم ماء الحوض (لتر)', 120],
      ['Percent to replace', 'النسبة المستبدلة', 25],
    ],
    (volume, r) => nonnegative(volume) * percent(r),
    30,
    ' L',
  ),
  g(
    876,
    'تعديل كمية مكوّن حسب عدد حصص الوصفة',
    [
      ['Original ingredient amount', 'كمية المكوّن الأصلية', 150],
      ['Original servings', 'الحصص الأصلية', 4],
      ['Target servings', 'الحصص المطلوبة', 6],
    ],
    (quantity, original, next) => (nonnegative(quantity) * positive(next)) / positive(original),
    225,
  ),
  g(
    877,
    'حساب عدد الحصص من ناتج الوصفة',
    [
      ['Total yield (g)', 'إجمالي الناتج بالغرام', 1150],
      ['Serving mass (g)', 'كتلة الحصة بالغرام', 250],
    ],
    (weights, portion) =>
      'Full portions: ' +
      Math.floor(nonnegative(weights) / positive(portion)) +
      '\nLeftover: ' +
      format(weights % portion) +
      ' g',
    'Full portions: 4\nLeftover: 150 g',
  ),
  g(
    878,
    'تحويل غرامات المكونات إلى أكواب أمريكية',
    [
      ['Ingredient mass (g)', 'كتلة المكوّن بالغرام', 240],
      ['Ingredient density (g/mL)', 'كثافة المكوّن (غ/مل)', 1],
    ],
    (g, d) => nonnegative(g) / positive(d) / 236.5882365,
    1.01442068106,
    ' US cups',
  ),
  operation(
    880,
    'حساب تكلفة الوصفة',
    'general',
    [
      fieldNumbers(
        'Amount used, price per unit (one pair per line)',
        'الكمية المستخدمة وسعر الوحدة (زوج لكل سطر)',
        '0.5,4\n2,1.2',
      ),
      decimal(p('Servings', 'الحصص'), 4),
    ],
    ([input, count]) => {
      const total = pairRows(input).reduce((sum, [qty, price]) => sum + nonnegative(qty) * nonnegative(price), 0)
      return 'Total: ' + money(total) + '\nPer serving: ' + money(total / positive(number(count)))
    },
    'Total: 4.4\nPer serving: 1.1',
  ),
  g(
    881,
    'توحيد قيم الملصق الغذائي إلى حصة جديدة',
    [
      ['Label nutrient amount per serving', 'كمية العنصر الغذائي في الحصة المدرجة', 12],
      ['Label serving mass (g)', 'كتلة الحصة المدرجة (غ)', 30],
      ['New serving mass (g)', 'كتلة الحصة الجديدة (غ)', 45],
    ],
    (a, b, c) => (nonnegative(a) * nonnegative(c)) / positive(b),
    18,
  ),
  g(
    883,
    'حساب سعرات المغذّيات الكبرى',
    [
      ['Protein (g)', 'بروتين (غ)', 20],
      ['Fat (g)', 'دهون (غ)', 10],
      ['Carbohydrate (g)', 'كربوهيدرات (غ)', 40],
    ],
    (p, f, c) => 4 * nonnegative(p) + 9 * nonnegative(f) + 4 * nonnegative(c),
    330,
    ' kcal',
  ),
  g(
    884,
    'حساب نسب سعرات المغذيات الكبرى',
    [
      ['Protein (g)', 'بروتين (غ)', 20],
      ['Fat (g)', 'دهون (غ)', 0],
      ['Carbohydrate (g)', 'كربوهيدرات (غ)', 20],
    ],
    (p, f, c) => {
      const values = [4 * nonnegative(p), 9 * nonnegative(f), 4 * nonnegative(c)]
      const total = positive(values.reduce((a, b) => a + b))
      return ['Protein', 'Fat', 'Carbohydrate'].map((label, i) => label + ': ' + pct(values[i] / total)).join('\n')
    },
    'Protein: 50%\nFat: 0%\nCarbohydrate: 50%',
  ),
  operation(
    885,
    'حساب النسب الخبزية للمكوّنات',
    'general',
    [
      decimal(p('Total flour (g)', 'إجمالي الدقيق (غ)'), 500),
      fieldNumbers('Other ingredient weights (g)', 'أوزان المكونات الأخرى (غ)', '320,10'),
    ],
    ([flour, others]) =>
      numbers(others)
        .map((mass, i) => i + 1 + ': ' + pct(nonnegative(mass) / positive(number(flour))))
        .join('\n'),
    '1: 64%\n2: 2%',
  ),
  g(
    886,
    'حساب ترطيب العجين',
    [
      ['Water (g)', 'الماء (غ)', 350],
      ['Flour (g)', 'الدقيق (غ)', 500],
    ],
    (water, flour) => (nonnegative(water) / positive(flour)) * 100,
    70,
    '%',
  ),
  g(
    887,
    'حساب نسب تغذية بادئ العجين المخمّر',
    [
      ['Starter mass (g)', 'كتلة البادئ (غ)', 20],
      ['Flour parts per starter part', 'أجزاء الدقيق لكل جزء بادئ', 2],
      ['Water parts per starter part', 'أجزاء الماء لكل جزء بادئ', 2],
    ],
    (starter, flour, water) =>
      'Flour: ' +
      format(positive(starter) * nonnegative(flour)) +
      ' g\nWater: ' +
      format(starter * nonnegative(water)) +
      ' g',
    'Flour: 40 g\nWater: 40 g',
  ),
  g(
    888,
    'تقدير وزن كرة عجين البيتزا',
    [
      ['Pizza diameter (cm)', 'قطر البيتزا (سم)', 30],
      ['Dough loading (g/cm²)', 'الوزن لكل مساحة (غ/سم²)', 0.35],
    ],
    (d, loading) => Math.PI * (positive(d) / 2) ** 2 * positive(loading),
    247.40042147,
    ' g',
  ),
  g(
    889,
    'تحويل وصفة بين قالبي كعك دائريين',
    [
      ['Original pan diameter', 'قطر القالب الأصلي', 20],
      ['New pan diameter (same unit)', 'قطر القالب الجديد (الوحدة نفسها)', 30],
    ],
    (old, next) => (positive(next) / positive(old)) ** 2,
    2.25,
    '×',
  ),
  g(
    890,
    'معادلة البيض حسب الوزن دون القشرة',
    [
      ['Required egg mass (g)', 'وزن البيض المطلوب (غ)', 125],
      ['Average shelled egg mass (g)', 'متوسط وزن البيضة دون قشرة (غ)', 50],
    ],
    (need, egg) => nonnegative(need) / positive(egg),
    2.5,
    ' eggs',
  ),
  g(
    891,
    'حساب تركيز المحلول الملحي بالوزن',
    [
      ['Water mass (g)', 'كتلة الماء (غ)', 980],
      ['Salt mass (g)', 'كتلة الملح (غ)', 20],
    ],
    (water, salt) => (100 * nonnegative(salt)) / positive(nonnegative(water) + salt),
    2,
    '% w/w',
  ),
  g(
    892,
    'حساب نسب صلصة السلطة',
    [
      ['Oil parts', 'أجزاء الزيت', 3],
      ['Acid parts', 'أجزاء الحمض', 1],
      ['Total amount (mL)', 'الكمية الكلية (مل)', 120],
    ],
    (oil, acid, total) => {
      const sum = positive(nonnegative(oil) + nonnegative(acid))
      return 'Oil: ' + format((oil * positive(total)) / sum) + ' mL\nAcid: ' + format((acid * total) / sum) + ' mL'
    },
    'Oil: 90 mL\nAcid: 30 mL',
  ),
  g(
    893,
    'حاسبة نسبة تخمير القهوة',
    [
      ['Coffee grounds (g)', 'البن المطحون (غ)', 20],
      ['Water to grounds ratio', 'نسبة الماء إلى البن', 16],
    ],
    (dose, ratio) => positive(dose) * positive(ratio),
    320,
    ' g water',
  ),
  g(
    897,
    'حساب عدد علب تحضير الوجبات',
    [
      ['Servings', 'الحصص', 11],
      ['Servings per container', 'الحصص لكل علبة', 2],
    ],
    (n, each) => Math.ceil(boundedInt(n, 0, 1e7) / boundedInt(each, 1, 1e6)),
    6,
    ' containers',
  ),
  g(
    901,
    'حساب وتيرة الجري',
    [['Distance (km)', 'المسافة بالكيلومتر', 5], minutes],
    (km, min) => seconds((positive(min) * 60) / positive(km)) + ' / km',
    '6:00 / km',
  ),
  g(
    902,
    'تقدير زمن سباق من نتيجة سابقة',
    [
      ['Previous distance (km)', 'المسافة السابقة بالكيلومتر', 5],
      ['Previous time (min)', 'الزمن السابق بالدقائق', 25],
      ['Target distance (km)', 'المسافة المستهدفة بالكيلومتر', 10],
    ],
    (prior, time, target) => seconds(positive(time) * 60 * (positive(target) / positive(prior)) ** 1.06),
    '52:07',
  ),
  g(
    903,
    'تخطيط أزمنة المقاطع في الجري',
    [
      ['Distance (km)', 'المسافة بالكيلومتر', 3],
      ['Target duration (min)', 'المدة المستهدفة بالدقائق', 15],
    ],
    (km, time) => {
      positive(km)
      positive(time)
      if (km > 200) invalid()
      return Array.from({ length: Math.ceil(km) }, (_, i) => {
        const reached = Math.min(km, i + 1)
        return format(reached) + ' km · ' + seconds((time * 60 * reached) / km)
      }).join('\n')
    },
    '1 km · 5:00\n2 km · 10:00\n3 km · 15:00',
  ),
  g(
    904,
    'تحويل سرعة جهاز الجري إلى وتيرة',
    [['Speed (km/h)', 'السرعة (كم/س)', 12]],
    (kph) => seconds(3600 / positive(kph)) + ' / km',
    '5:00 / km',
  ),
  g(
    905,
    'تقدير طول الخطوة من المسافة والعدد',
    [
      ['Covered distance (m)', 'المسافة المقطوعة بالمتر', 100],
      ['Step count', 'عدد الخطوات', 125],
    ],
    (distance, steps) => nonnegative(distance) / boundedInt(steps, 1, 1e9),
    0.8,
    ' m/step',
  ),
  g(
    906,
    'حساب إيقاع خطوات الجري',
    [
      ['Step count', 'عدد الخطوات', 800],
      ['Duration (min)', 'المدة بالدقائق', 5],
    ],
    (steps, min) => nonnegative(steps) / positive(min),
    160,
    ' steps/min',
  ),
  g(
    907,
    'حساب وتيرة السباحة لكل ١٠٠ متر',
    [
      ['Distance swum (m)', 'المسافة المقطوعة (م)', 400],
      ['Time (s)', 'الزمن بالثواني', 360],
    ],
    (meters, time) => seconds((positive(time) * 100) / positive(meters)) + ' / 100 m',
    '1:30 / 100 m',
  ),
  g(
    908,
    'حساب وتيرة وقدرة التجديف على مقياس Concept2',
    [
      ['Distance (m)', 'المسافة بالمتر', 1000],
      ['Time (s)', 'الوقت بالثواني', 200],
    ],
    (distance, time) => {
      const split = (positive(time) * 500) / positive(distance)
      return '500 m split: ' + seconds(split) + '\nEstimated power: ' + format(2.8 / (split / 500) ** 3) + ' W'
    },
    '500 m split: 1:40\nEstimated power: 350 W',
  ),
  g(
    909,
    'حساب سرعة الدراجة من محيط العجلة والإيقاع',
    [
      ['Wheel circumference (m)', 'محيط العجلة بالمتر', 2.1],
      ['Pedal cadence (rpm)', 'إيقاع الدواسة (د/د)', 80],
      ['Gear ratio', 'نسبة التروس', 2.5],
    ],
    (circumference, rpm, ratio) => positive(circumference) * nonnegative(rpm) * positive(ratio) * 0.06,
    25.2,
    ' km/h',
  ),
  g(
    910,
    'حساب نسبة تروس الدراجة',
    [
      ['Chainring teeth', 'أسنان القرص الأمامي', 48],
      ['Sprocket teeth', 'أسنان الترس الخلفي', 16],
    ],
    (front, rear) => boundedInt(front, 1, 1000) / boundedInt(rear, 1, 1000),
    3,
    ' : 1',
  ),
  g(
    911,
    'حساب مسافة دورة إطار الدراجة',
    [['Measured tire diameter (mm)', 'قطر الإطار المقاس بالملليمتر', 700]],
    (diameter) => Math.PI * positive(diameter),
    2199.11485751,
    ' mm',
  ),
  g(
    912,
    'حساب الواط لكل كيلوغرام',
    [
      ['Power (W)', 'القدرة بالواط', 240],
      ['Weight (kg)', 'الوزن بالكيلوغرام', 60],
    ],
    (power, weight) => nonnegative(power) / positive(weight),
    4,
    ' W/kg',
  ),
  g(
    914,
    'تقدير أقصى تكرار واحد بطريقة إيبلي',
    [
      ['Lifted weight', 'الوزن المرفوع', 100],
      ['Repetitions', 'عدد التكرارات', 6],
    ],
    (weight, reps) => positive(weight) * (1 + boundedInt(reps, 1, 12) / 30),
    120,
  ),
  operation(
    915,
    'حساب حجم التدريب لكل المجموعات',
    'general',
    [fieldNumbers('Weight, repetition count per set', 'الوزن، عدد التكرارات لكل مجموعة', '40,10\n50,6')],
    ([input]) =>
      format(
        pairRows(input).reduce((total, [weight, reps]) => total + nonnegative(weight) * boundedInt(reps, 0, 10_000), 0),
      ),
    '700',
  ),
  b(
    935,
    'حساب أولوية RICE',
    [
      ['Reach', 'الوصول', 100],
      ['Impact score', 'درجة الأثر', 2],
      ['Confidence (%)', 'الثقة (٪)', 50],
      ['Effort (person-months)', 'الجهد (أشهر عمل)', 5],
    ],
    (reach, impact, confidence, effort) =>
      (nonnegative(reach) * nonnegative(impact) * percent(confidence)) / positive(effort),
    20,
  ),
  b(
    944,
    'حساب سعة العمل المتاحة',
    [
      ['Team size', 'حجم الفريق', 4],
      ['Workdays', 'أيام العمل', 5],
      ['Working hours per day', 'ساعات العمل اليومية', 8],
      ['Available time (%)', 'نسبة الوقت المتاح (٪)', 75],
    ],
    (team, days, h, free) => boundedInt(team, 1, 1e6) * boundedInt(days, 0, 1e6) * between(h, 0, 24) * percent(free),
    120,
    ' person-hours',
  ),
  b(
    945,
    'تقدير جهد المشروع بطريقة PERT',
    [
      ['Optimistic effort', 'الجهد المتفائل', 3],
      ['Most likely effort', 'الجهد الأرجح', 6],
      ['Pessimistic effort', 'الجهد المتشائم', 9],
    ],
    (optimistic, likely, pessimistic) => {
      between(likely, nonnegative(optimistic), nonnegative(pessimistic))
      return (optimistic + 4 * likely + pessimistic) / 6
    },
    6,
  ),
]

operations.push(
  operation(
    751,
    'حاسبة المعدل التراكمي بمقياس مخصص',
    'education',
    [
      decimal(p('Maximum grade points for your scale', 'الحد الأعلى للنقاط في مقياسك'), 4.3),
      fieldNumbers(
        'Grade points, credit hours (one course per line)',
        'النقاط والساعات المعتمدة (مقرر واحد لكل سطر)',
        '4.3,1\n3.3,3',
      ),
    ],
    ([rawScale, input]) => {
      const scale = between(number(rawScale), 0.5, 100)
      const rows = pairRows(input)
      const total = rows.reduce((sum, [, hours]) => sum + positive(hours), 0)
      const points = rows.reduce((sum, [grade, hours]) => sum + between(grade, 0, scale) * hours, 0)
      return (points / total).toFixed(3) + ' / ' + format(scale)
    },
    '3.550 / 4.3',
  ),
)
