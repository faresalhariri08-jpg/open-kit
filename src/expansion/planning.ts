import { day, dayMs, iso, localTime, minutes } from './calendar'
import {
  aboveZero,
  between,
  block,
  choice,
  date,
  decimal,
  escapeMarkup,
  format,
  htmlFile,
  integer,
  invalid,
  itemList,
  nonnegative,
  number,
  numbers,
  operation,
  outputFile,
  pair,
  svg,
  text,
  type FieldSpec,
  type Operation,
} from './model'
import type { Category } from '../registry'

const p = pair
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const n = (en: string, ar: string, sample: number, whole = false) => decimal(p(en, ar), sample, whole)
const d = (en: string, ar: string, sample: string) => date(p(en, ar), sample)
const list = (sample: string) => b('One item per line', 'عنصر واحد لكل سطر', sample)
const title = (sample: string) => f('Document title', 'عنوان المستند', sample)
const tableFields = (sample: string) =>
  b('Rows separated by new lines and cells by |', 'صفوف تفصلها أسطر وخلايا تفصلها علامة |', sample)

function utility(
  id: number,
  ar: string,
  fields: FieldSpec[],
  run: Parameters<typeof operation>[4],
  expected: string | RegExp,
  category: Category = 'general',
) {
  return operation(id, ar, category, fields, run, expected)
}
function rows(input: string, width: number, limit = 500) {
  const data = itemList(input).map((line) => line.split('|').map((cell) => cell.trim()))
  if (!data.length || data.length > limit || data.some((row) => row.length !== width))
    invalid('Check the number of fields and rows.', 'تحقّق من عدد الحقول والصفوف.')
  return data
}
function distinct(input: string, minimum = 1, maximum = 100) {
  const data = itemList(input)
  if (data.length < minimum || data.length > maximum || new Set(data).size !== data.length)
    invalid('Use a list of distinct items.', 'استخدم قائمة عناصر غير مكررة.')
  return data
}
function csv(data: string[][]) {
  return data
    .map((row) =>
      row.map((value) => (/[,"\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value)).join(','),
    )
    .join('\n')
}
function table(head: string[], body: string[][]) {
  const row = (values: string[], tag: string) =>
    '<tr>' + values.map((value) => '<' + tag + '>' + escapeMarkup(value) + '</' + tag + '>').join('') + '</tr>'
  return (
    '<table border="1" cellpadding="8"><thead>' +
    row(head, 'th') +
    '</thead><tbody>' +
    body.map((value) => row(value, 'td')).join('') +
    '</tbody></table>'
  )
}
const li = (items: string[]) => '<ul>' + items.map((value) => '<li>' + escapeMarkup(value) + '</li>').join('') + '</ul>'
function form(
  id: number,
  ar: string,
  docTitle: string,
  name: string,
  fields: FieldSpec[],
  view: (values: string[]) => string,
  category: Category = 'business',
) {
  return {
    ...utility(
      id,
      ar,
      fields,
      (values) => ({ ...htmlFile(view(values), docTitle, name + '.html'), text: docTitle + ' · printable HTML' }),
      docTitle + ' · printable HTML',
      category,
    ),
    description: p(
      'Build a print-ready ' + docTitle.toLowerCase() + ' from your details.',
      'أنشئ مستندًا قابلاً للطباعة من بياناتك.',
    ),
  }
}
function sorted<T>(source: readonly T[], seed: number) {
  const values = [...source]
  let state = seed >>> 0
  for (let i = values.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const other = Math.floor((state / 4294967296) * (i + 1))
    const value = values[i]
    values[i] = values[other]
    values[other] = value
  }
  return values
}
function realRandom(limit: number) {
  const bound = 4294967296 - (4294967296 % limit)
  const value = new Uint32Array(1)
  do {
    crypto.getRandomValues(value)
  } while (value[0] >= bound)
  return value[0] % limit
}
const name = (sample: string) => f('Name', 'الاسم', sample)
const counts = n('Row count', 'عدد الصفوف', 5, true)
function dollars(value: number) {
  return value.toFixed(2)
}
function dateTime(value: string) {
  const parts = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(value)
  if (!parts) invalid('Use YYYY-MM-DD HH:MM.', 'استخدم الصيغة YYYY-MM-DD HH:MM.')
  return day(parts[1]) + minutes(parts[2]) * 60000
}
function monthAdd(value: string, offset: number) {
  const start = new Date(day(value)),
    year = start.getUTCFullYear(),
    month = start.getUTCMonth() + offset
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return iso(Date.UTC(year, month, Math.min(last, start.getUTCDate())))
}
function quantitySet(a: string) {
  return itemList(a).map((line) => {
    const fields = line.split('|').map((v) => v.trim())
    if (fields.length !== 3 || !fields[0] || !fields[2])
      invalid('Use ingredient | quantity | unit.', 'استخدم الصيغة: المكوّن | الكمية | الوحدة.')
    return { name: fields[0], quantity: nonnegative(number(fields[1])), unit: fields[2] }
  })
}
const courseTable = (sample: string) =>
  b('Topic | current score (0–100) per line', 'الموضوع | النتيجة الحالية (٠–١٠٠) بكل سطر', sample)

export const operations: Operation[] = [
  utility(
    684,
    'إنشاء جدول تواريخ فواتير متكررة',
    [
      d('First invoice date', 'تاريخ أول فاتورة', '2026-01-31'),
      n('Months between invoices', 'الأشهر بين الفواتير', 1, true),
      n('Invoice count', 'عدد الفواتير', 3, true),
    ],
    ([date, gap, count]) => {
      const step = between(integer(gap), 1, 60)
      return Array.from({ length: between(integer(count), 1, 120) }, (_, i) => monthAdd(date, step * i)).join('\n')
    },
    '2026-01-31\n2026-02-28\n2026-03-31',
    'business',
  ),
  utility(
    685,
    'تلخيص أعمار أرصدة الفواتير حسب تاريخ الاستحقاق',
    [d('As of date', 'التاريخ المرجعي', '2026-11-28'), tableFields('OK-1 | 2026-11-17 | 80\nOK-2 | 2026-12-07 | 20')],
    ([clock, input]) => {
      const now = day(clock),
        groups = [0, 0, 0, 0, 0],
        labels = ['Current', '1–30', '31–60', '61–90', '91+']
      for (const [, date, raw] of rows(input, 3)) {
        const behind = (now - day(date)) / dayMs
        groups[behind <= 0 ? 0 : Math.min(4, Math.ceil(behind / 30))] += nonnegative(number(raw))
      }
      return labels.map((label, i) => label + ': ' + dollars(groups[i])).join('\n')
    },
    'Current: 20.00\n1–30: 80.00\n31–60: 0.00\n61–90: 0.00\n91+: 0.00',
    'business',
  ),
  utility(
    697,
    'مقارنة عروض الموردين',
    [tableFields('Supplier A | 100 | 20\nSupplier B | 110 | 0'), n('Units to order', 'الوحدات المطلوبة', 1, true)],
    ([input, count]) => {
      const quantity = between(integer(count), 1, 100000)
      const offers = rows(input, 3)
        .map(([name, per, ship]) => ({ name, total: nonnegative(number(per)) * quantity + nonnegative(number(ship)) }))
        .sort((a, b) => a.total - b.total)
      return offers.map((offer) => offer.name + '\t' + dollars(offer.total)).join('\n')
    },
    'Supplier B\t110.00\nSupplier A\t120.00',
    'business',
  ),
  utility(
    698,
    'إنشاء معرّفات SKU للمنتجات',
    [f('Prefix', 'البادئة', 'OK'), list('Black shirt\nCherry hoodie'), n('Starting number', 'رقم البداية', 7, true)],
    ([prefix, input, raw]) => {
      if (!/^[A-Za-z0-9]{1,12}$/.test(prefix)) invalid()
      const start = between(integer(raw), 0, 1e9)
      return distinct(input, 1, 500)
        .map((value, i) => prefix.toUpperCase() + '-' + String(start + i).padStart(4, '0') + '\t' + value)
        .join('\n')
    },
    'OK-0007\tBlack shirt\nOK-0008\tCherry hoodie',
    'business',
  ),
  utility(
    699,
    'إنشاء جدول أسعار لكميات متدرجة',
    [n('Base unit price', 'سعر الوحدة الأساسي', 100), tableFields('1 | 0\n10 | 10\n100 | 20')],
    ([price, input]) => {
      const base = nonnegative(number(price)),
        levels = rows(input, 2)
          .map(([qty, discount]) => [between(integer(qty), 1, 1e8), between(number(discount), 0, 100)])
          .sort((a, b) => a[0] - b[0])
      if (new Set(levels.map((level) => level[0])).size !== levels.length) invalid()
      const data = [
        ['min_quantity', 'unit_price'],
        ...levels.map(([qty, discount]) => [String(qty), dollars(base * (1 - discount / 100))]),
      ]
      return outputFile(csv(data), 'price-tiers.csv', 'text/csv')
    },
    'min_quantity,unit_price\n1,100.00\n10,90.00\n100,80.00',
    'business',
  ),
  utility(
    701,
    'تخطيط ميزانية شهرية',
    [n('Month income', 'دخل الشهر', 2000), tableFields('Rent | 800\nFood | 300')],
    ([income, input]) => {
      const cost = rows(input, 2).reduce((sum, [, value]) => sum + nonnegative(number(value)), 0),
        earned = nonnegative(number(income))
      return (
        'Income: ' +
        dollars(earned) +
        '\nPlanned expenses: ' +
        dollars(cost) +
        '\nRemaining balance: ' +
        dollars(earned - cost)
      )
    },
    'Income: 2000.00\nPlanned expenses: 1100.00\nRemaining balance: 900.00',
    'business',
  ),
  utility(
    702,
    'جمع نفقات كل فئة ومتابعتها',
    [tableFields('Food | 10\nTravel | 15\nFood | 20')],
    ([input]) => {
      const groups = new Map<string, number>()
      for (const [category, value] of rows(input, 2)) {
        if (!category) invalid()
        groups.set(category, (groups.get(category) ?? 0) + nonnegative(number(value)))
      }
      const total = [...groups.values()].reduce((sum, value) => sum + value, 0)
      return (
        [...groups].map(([category, sum]) => category + '\t' + dollars(sum)).join('\n') + '\nTotal\t' + dollars(total)
      )
    },
    'Food\t30.00\nTravel\t15.00\nTotal\t45.00',
    'business',
  ),
  utility(
    703,
    'حساب تسوية المصروفات المشتركة بالتساوي',
    [tableFields('Ada | 45\nLin | 15\nMo | 0')],
    ([input]) => {
      const list = rows(input, 2, 100).map(([name, amount]) => ({
        name,
        cents: Math.round(between(number(amount), 0, 1e9) * 100),
      }))
      if (list.length < 2 || new Set(list.map((entry) => entry.name)).size !== list.length) invalid()
      const total = list.reduce((sum, entry) => sum + entry.cents, 0),
        share = Math.floor(total / list.length),
        extra = total % list.length
      const jobs = list.map((entry, i) => ({ name: entry.name, balance: entry.cents - share - (i < extra ? 1 : 0) }))
      const receivers = jobs.filter((job) => job.balance > 0)
      const senders = jobs.filter((job) => job.balance < 0)
      const actions: string[] = []
      let i = 0,
        j = 0
      while (i < senders.length && j < receivers.length) {
        const from = senders[i],
          to = receivers[j],
          amount = Math.min(-from.balance, to.balance)
        actions.push(from.name + ' → ' + to.name + ': ' + dollars(amount / 100))
        from.balance += amount
        to.balance -= amount
        if (!from.balance) i++
        if (!to.balance) j++
      }
      return actions.join('\n') || 'Already settled'
    },
    'Lin → Ada: 5.00\nMo → Ada: 20.00',
    'business',
  ),
  utility(
    708,
    'تصدير جدول استهلاك قرض إلى CSV',
    [
      n('Principal', 'المبلغ الأصلي', 200),
      n('Annual interest (%)', 'الفائدة السنوية (٪)', 0),
      n('Term (months)', 'المدة (أشهر)', 2, true),
    ],
    ([amount, interest, months]) => {
      let balance = aboveZero(number(amount))
      const rate = between(number(interest), 0, 1000) / 1200,
        count = between(integer(months), 1, 1200)
      const monthly = rate === 0 ? balance / count : (balance * rate) / -Math.expm1(-count * Math.log1p(rate))
      const lines = [['month', 'payment', 'principal', 'interest', 'balance']]
      for (let month = 1; month <= count; month++) {
        const charge = balance * rate,
          payment = month === count ? balance + charge : monthly
        balance = Math.max(0, balance - (payment - charge))
        lines.push([String(month), ...[payment, payment - charge, charge, balance].map(dollars)])
      }
      return outputFile(csv(lines), 'amortization.csv', 'text/csv')
    },
    'month,payment,principal,interest,balance\n1,100.00,100.00,0.00,100.00\n2,100.00,100.00,0.00,0.00',
    'business',
  ),
  utility(
    715,
    'تقدير مدة سداد دين بقسط شهري ثابت',
    [
      n('Outstanding balance', 'الرصيد المستحق', 500),
      n('Annual interest (%)', 'الفائدة السنوية (٪)', 0),
      n('Fixed monthly payment', 'القسط الشهري الثابت', 150),
    ],
    ([amount, r, payment]) => {
      let balance = aboveZero(number(amount)),
        interest = 0,
        months = 0
      const rate = between(number(r), 0, 1000) / 1200,
        cash = aboveZero(number(payment))
      if (cash <= balance * rate)
        invalid('Payment must exceed first-month interest.', 'يجب أن يزيد القسط عن فائدة الشهر الأول.')
      while (balance > 1e-8 && months < 1200) {
        const charge = balance * rate
        interest += charge
        balance = Math.max(0, balance + charge - cash)
        months++
      }
      if (balance > 1e-8) invalid('The estimate exceeds 1,200 months.', 'يتجاوز التقدير ١٢٠٠ شهر.')
      return 'Months: ' + months + '\nInterest: ' + dollars(interest)
    },
    'Months: 4\nInterest: 0.00',
    'business',
  ),
  utility(
    743,
    'إنشاء جميع تركيبات خيارات منتج',
    [tableFields('Small | Large\nBlack | Red')],
    ([input]) => {
      const options = itemList(input).map((row) =>
        row
          .split('|')
          .map((item) => item.trim())
          .filter(Boolean),
      )
      if (
        !options.length ||
        options.length > 10 ||
        options.some((row) => !row.length) ||
        options.reduce((size, row) => size * row.length, 1) > 10000
      )
        invalid()
      return options
        .reduce<string[][]>((group, opts) => group.flatMap((row) => opts.map((choice) => [...row, choice])), [[]])
        .map((row) => row.join(' · '))
        .join('\n')
    },
    'Small · Black\nSmall · Red\nLarge · Black\nLarge · Red',
    'business',
  ),
  utility(
    744,
    'إنشاء نموذج CSV لخيارات المنتج',
    [f('Product handle', 'المعرّف المختصر للمنتج', 'shirt'), f('Option name', 'اسم الخيار', 'Size'), list('S\nM\nL')],
    ([name, option, input]) => {
      if (!/^[a-z\d][a-z\d-]{0,60}$/.test(name)) invalid()
      return outputFile(
        csv([
          ['handle', 'option', 'value', 'sku', 'price', 'stock'],
          ...distinct(input, 1, 500).map((value) => [name, option, value, '', '', '']),
        ]),
        'variants.csv',
        'text/csv',
      )
    },
    'handle,option,value,sku,price,stock\nshirt,Size,S,,,\nshirt,Size,M,,,\nshirt,Size,L,,,',
    'business',
  ),
  utility(
    746,
    'إنشاء دفعة رموز خصم فريدة',
    [
      f('Code prefix', 'بادئة الرمز', 'OPEN-'),
      n('Code count', 'عدد الرموز', 3, true),
      n('Random suffix length', 'طول اللاحقة العشوائية', 8, true),
    ],
    ([prefix, c, l]) => {
      if (!/^[A-Z0-9-]{1,20}$/.test(prefix)) invalid()
      const count = between(integer(c), 1, 500),
        size = between(integer(l), 6, 24),
        alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
      const result = new Set<string>()
      while (result.size < count)
        result.add(prefix + Array.from({ length: size }, () => alphabet[realRandom(alphabet.length)]).join(''))
      return outputFile([...result].join('\n'), 'coupons.txt', 'text/plain')
    },
    /^(?:OPEN-[A-Z0-9]{8}\n){2}OPEN-[A-Z0-9]{8}$/,
    'business',
  ),
  utility(
    748,
    'تخطيط تخفيضات سعرية متتالية حسب التواريخ',
    [n('Starting price', 'السعر الابتدائي', 100), tableFields('2026-11-28 | 10\n2026-12-01 | 20')],
    ([price, input]) => {
      let initial = nonnegative(number(price))
      return rows(input, 2)
        .sort(([a], [b]) => day(a) - day(b))
        .map(([date, value]) => {
          day(date)
          initial *= 1 - between(number(value), 0, 100) / 100
          return date + '\t' + dollars(initial)
        })
        .join('\n')
    },
    '2026-11-28\t90.00\n2026-12-01\t72.00',
    'business',
  ),
  utility(
    755,
    'إنشاء بطاقات مراجعة قابلة للتعديل والمذاكرة',
    [tableFields('Capital of France | Paris\n2 × 3 | 6')],
    ([input]) => {
      const cards = rows(input, 2, 300)
      if (cards.some(([question, answer]) => !question || !answer)) invalid()
      const body = cards
        .map(
          ([question, answer]) =>
            '<details><summary>' + escapeMarkup(question) + '</summary><p>' + escapeMarkup(answer) + '</p></details>',
        )
        .join('\n')
      return { ...htmlFile(body, 'Flashcards', 'flashcards.html'), text: cards.length + ' flashcards' }
    },
    '2 flashcards',
    'education',
  ),
  utility(
    758,
    'إنشاء اختبار تدريبي عشوائي من بنك أسئلة',
    [
      tableFields('2 + 2 | 4\n3 + 2 | 5\n2 × 3 | 6'),
      n('Questions', 'الأسئلة', 2, true),
      n('Shuffle seed', 'بذرة الخلط', 1, true),
    ],
    ([input, count, seed]) => {
      const available = rows(input, 2)
      const chosen = sorted(available, integer(seed)).slice(0, between(integer(count), 1, available.length))
      const paper = chosen.map(([q], i) => i + 1 + '. ' + q).join('\n')
      return (
        'Questions\n' + paper + '\n\nAnswer key\n' + chosen.map(([, answer], i) => i + 1 + '. ' + answer).join('\n')
      )
    },
    'Questions\n1. 3 + 2\n2. 2 × 3\n\nAnswer key\n1. 5\n2. 6',
    'education',
  ),
  form(
    759,
    'إنشاء ورقة إجابة للاختيار من متعدد',
    'Multiple-choice answer sheet',
    'answer-sheet',
    [n('Number of questions', 'عدد الأسئلة', 5, true), n('Choices per question', 'خيارات كل سؤال', 4, true)],
    ([raw, count]) =>
      table(
        ['Question', 'Choices'],
        Array.from({ length: between(integer(raw), 1, 250) }, (_, i) => [
          String(i + 1),
          Array.from({ length: between(integer(count), 2, 8) }, (_, j) => '○ ' + String.fromCharCode(65 + j)).join(
            '   ',
          ),
        ]),
      ),
    'education',
  ),
  utility(
    760,
    'تصحيح نتيجة اختبار قصير',
    [
      f('Correct answers separated by commas', 'الإجابات الصحيحة مفصولة بفواصل', 'A,B,D'),
      f('Submitted answers', 'الإجابات المقدّمة', 'A,C,D'),
    ],
    ([answer, input]) => {
      const norm = (value: string) => value.split(',').map((item) => item.trim().toLocaleUpperCase())
      const key = norm(answer),
        submission = norm(input)
      if (key.length !== submission.length || key.length > 1000 || key.some((x) => !x)) invalid()
      const wrong = key.flatMap((item, i) => (item === submission[i] ? [] : [i + 1]))
      return (
        key.length -
        wrong.length +
        ' / ' +
        key.length +
        ' · ' +
        format(((key.length - wrong.length) / key.length) * 100, 6) +
        '%\nMissed questions: ' +
        (wrong.join(', ') || '—')
      )
    },
    '2 / 3 · 66.6667%\nMissed questions: 2',
    'education',
  ),
  utility(
    761,
    'تصفية بنك الأسئلة حسب الموضوع والصعوبة',
    [
      tableFields('Math | easy | 2+2\nMath | hard | 18×24\nBiology | easy | Cell parts'),
      f('Topic', 'الموضوع', 'Math'),
      f('Difficulty', 'الصعوبة', 'easy'),
    ],
    ([input, topic, difficulty]) =>
      rows(input, 3)
        .filter(([a, b]) => a.toLowerCase() === topic.toLowerCase() && b.toLowerCase() === difficulty.toLowerCase())
        .map(([, , question]) => question)
        .join('\n') || 'No matching questions',
    '2+2',
    'education',
  ),
  form(
    762,
    'إنشاء مخطط جلوس للفصل',
    'Classroom seating chart',
    'seating-chart',
    [list('Ada\nLin\nMo'), n('Desks per row', 'المقاعد لكل صف', 2, true)],
    ([input, raw]) => {
      const students = distinct(input),
        width = between(integer(raw), 1, 20)
      const lines = Array.from({ length: Math.ceil(students.length / width) }, (_, i) =>
        Array.from({ length: width }, (_, j) => students[i * width + j] ?? ' '),
      )
      return (
        '<p>Front of classroom</p>' +
        table(
          Array.from({ length: width }, (_, i) => 'Column ' + (i + 1)),
          lines,
        )
      )
    },
    'education',
  ),
  utility(
    763,
    'إنشاء تدريب على جدول الضرب',
    [n('Times table', 'جدول ضرب الرقم', 7, true), n('Number of questions', 'عدد المسائل', 3, true)],
    ([raw, limit]) => {
      const value = between(integer(raw), 1, 50),
        count = between(integer(limit), 1, 30)
      const terms = Array.from({ length: count }, (_, i) => value + ' × ' + (i + 1))
      const questions = terms.map((v) => v + ' = ___'),
        answers = terms.map((v, i) => v + ' = ' + value * (i + 1))
      return questions.join('\n') + '\n\nAnswer key\n' + answers.join('\n')
    },
    '7 × 1 = ___\n7 × 2 = ___\n7 × 3 = ___\n\nAnswer key\n7 × 1 = 7\n7 × 2 = 14\n7 × 3 = 21',
    'education',
  ),
  form(
    764,
    'إنشاء ورقة عمليات حسابية',
    'Arithmetic worksheet',
    'arithmetic',
    [
      n('Problem count', 'عدد المسائل', 5, true),
      n('Largest operand', 'أكبر مُعامل', 20, true),
      choice(p('Operation', 'العملية'), [
        ['+', 'Addition', 'جمع'],
        ['−', 'Subtraction', 'طرح'],
        ['×', 'Multiplication', 'ضرب'],
      ]),
      n('Seed', 'بذرة التوليد', 1, true),
    ],
    ([raw, max, sign, seed]) => {
      const total = between(integer(raw), 1, 100),
        limit = between(integer(max), 1, 1000)
      let state = integer(seed) >>> 0
      const next = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        return state % (limit + 1)
      }
      const lines = Array.from({ length: total }, (_, i) => {
        const a = next(),
          b = next()
        return [
          String(i + 1),
          a + ' ' + sign + ' ' + b + ' = ___',
          String(sign === '+' ? a + b : sign === '−' ? a - b : a * b),
        ]
      })
      return (
        table(
          ['#', 'Question'],
          lines.map((row) => row.slice(0, 2)),
        ) +
        '<h2>Answer key</h2>' +
        table(
          ['#', 'Answer'],
          lines.map(([i, , a]) => [i, a]),
        )
      )
    },
    'education',
  ),
  form(
    765,
    'إنشاء تدريب مطابقة مفردات',
    'Vocabulary matching worksheet',
    'vocabulary',
    [
      tableFields('apple | a fruit\ntrain | rail vehicle\nriver | watercourse'),
      n('Shuffle seed', 'بذرة الخلط', 1, true),
    ],
    ([input, seed]) => {
      const inputRows = rows(input, 2, 100),
        shuffled = sorted(inputRows, integer(seed))
      return (
        table(
          ['Words', 'Definitions'],
          inputRows.map(([word], i) => [i + 1 + '. ' + word, String(i + 1) + '. ' + shuffled[i][1]]),
        ) +
        '<h2>Answer key</h2>' +
        li(inputRows.map(([word, definition]) => word + ' → ' + definition))
      )
    },
    'education',
  ),
  utility(
    766,
    'إنشاء تدريب ملء الفراغات',
    [b('Mark hidden words with {braces}', 'حدّد الكلمات المخفية بين {قوسين}', 'The {river} flows to the {sea}.')],
    ([input]) => {
      const hidden = [...input.matchAll(/\{([^{}\n]+)\}/g)].map((match) => match[1])
      if (!hidden.length || hidden.length > 200) invalid()
      return (
        input.replace(/\{[^{}\n]+\}/g, '________') +
        '\n\nAnswer key\n' +
        hidden.map((word, i) => i + 1 + '. ' + word).join('\n')
      )
    },
    'The ________ flows to the ________.\n\nAnswer key\n1. river\n2. sea',
    'education',
  ),
  form(
    771,
    'إنشاء قالب تدوين ملاحظات محاضرة',
    'Lecture notes',
    'lecture-notes',
    [title('Introduction to statistics'), name('Ada'), counts],
    ([topic, student, count]) =>
      '<h2>' +
      escapeMarkup(topic) +
      '</h2><p>Student: ' +
      escapeMarkup(student) +
      '</p>' +
      table(
        ['Time', 'Concept', 'Notes'],
        Array.from({ length: between(integer(count), 1, 50) }, () => [' ', ' ', ' ']),
      ) +
      '<h2>Summary</h2><p>________________________</p>',
    'education',
  ),
  utility(
    772,
    'متابعة التقدم في مواضيع الدراسة',
    [courseTable('Algebra | 80\nStatistics | 50'), n('Mastery threshold (%)', 'حد الإتقان (٪)', 75)],
    ([input, threshold]) =>
      rows(input, 2)
        .map(
          ([topic, score]) =>
            topic +
            '\t' +
            format(between(number(score), 0, 100)) +
            '% · ' +
            (number(score) >= between(number(threshold), 0, 100) ? 'Mastered' : 'Review'),
        )
        .join('\n'),
    'Algebra\t80% · Mastered\nStatistics\t50% · Review',
    'education',
  ),
  form(
    774,
    'إنشاء جدول دروس أسبوعي',
    'School timetable',
    'school-timetable',
    [tableFields('Mon | 09:00 | Math\nTue | 10:00 | English')],
    ([input]) =>
      table(
        ['Day', 'Time', 'Class'],
        rows(input, 3).map((row) => {
          minutes(row[1])
          return row
        }),
      ),
    'education',
  ),
  utility(
    775,
    'إنشاء مخطط توزيع الدرجات',
    [f('Grades (0–100), comma separated', 'الدرجات (٠–١٠٠) مفصولة بفواصل', '62,80,84,91,99')],
    ([input]) => {
      const values = numbers(input).map((value) => between(value, 0, 100))
      const bins = [0, 0, 0, 0, 0],
        labels = ['0–59', '60–69', '70–79', '80–89', '90–100']
      for (const value of values) bins[value < 60 ? 0 : Math.min(4, Math.floor((value - 60) / 10) + 1)]++
      const peak = Math.max(...bins, 1)
      const image = bins
        .map(
          (count, i) =>
            '<rect x="' +
            (45 + 100 * i) +
            '" y="' +
            (140 - (120 * count) / peak) +
            '" width="55" height="' +
            (120 * count) / peak +
            '" fill="#881337"/><text x="' +
            (48 + 100 * i) +
            '" y="160" font-family="sans-serif" font-size="12">' +
            labels[i] +
            '</text>',
        )
        .join('')
      return {
        ...svg('<rect width="550" height="185" fill="#ffffff"/>' + image, 550, 185, 'grade-distribution.svg'),
        text: labels.map((label, i) => label + ': ' + bins[i]).join('\n'),
      }
    },
    '0–59: 0\n60–69: 1\n70–79: 0\n80–89: 2\n90–100: 2',
    'education',
  ),
  form(
    849,
    'إنشاء جدول رحلة قابل للطباعة',
    'Travel itinerary',
    'travel-itinerary',
    [title('Riyadh trip'), tableFields('2026-11-28 | 09:00 | Museum\n2026-11-29 | 16:00 | Airport')],
    ([title, input]) =>
      '<h2>' +
      escapeMarkup(title) +
      '</h2>' +
      table(
        ['Date', 'Time', 'Plan'],
        rows(input, 3).map((row) => {
          day(row[0])
          minutes(row[1])
          return row
        }),
      ),
    'general',
  ),
  utility(
    852,
    'ترتيب قائمة المشتريات حسب أقسام المتجر',
    [tableFields('Produce | Apples\nBakery | Bread\nProduce | Carrots')],
    ([input]) => {
      const sections = new Map<string, string[]>()
      for (const [aisle, item] of rows(input, 2)) {
        const existing = sections.get(aisle) ?? []
        existing.push(item)
        sections.set(aisle, existing)
      }
      return [...sections]
        .sort(([a], [b]) => a.localeCompare(b, 'en'))
        .map(([aisle, items]) => aisle + '\n' + [...new Set(items)].map((item) => '□ ' + item).join('\n'))
        .join('\n\n')
    },
    'Bakery\n□ Bread\n\nProduce\n□ Apples\n□ Carrots',
  ),
  form(
    853,
    'إنشاء بطاقة غسيل',
    'Laundry load label',
    'laundry-label',
    [
      title('Towels'),
      f('Cycle and temperature', 'الدورة والحرارة', 'Cotton · 40°C'),
      f('Drying instruction', 'تعليمات التجفيف', 'Line dry'),
    ],
    ([name, wash, dry]) => table(['Load', 'Wash', 'Dry'], [[name, wash, dry]]),
    'general',
  ),
  form(
    856,
    'إنشاء جدول قياسات الملابس',
    'Clothing measurement chart',
    'clothing-measurements',
    [title('Jacket'), tableFields('Size M | Chest | 98 cm\nSize L | Chest | 104 cm')],
    ([title, input]) =>
      '<h2>' + escapeMarkup(title) + '</h2>' + table(['Size', 'Measurement', 'Value'], rows(input, 3)),
    'general',
  ),
  utility(
    858,
    'التحقق من ملاءمة الأثاث وترك مساحة خلوص',
    [
      f('Furniture width, depth, height', 'عرض وعمق وارتفاع الأثاث', '80,50,120'),
      f('Opening width, depth, height in same units', 'عرض وعمق وارتفاع الفراغ بالوحدة نفسها', '85,60,130'),
    ],
    ([object, space]) => {
      const a = numbers(object),
        b = numbers(space)
      if (a.length !== 3 || b.length !== 3 || a.some((value) => value <= 0) || b.some((value) => value <= 0)) invalid()
      const spare = b.map((value, i) => value - a[i])
      return (
        (spare.every((value) => value >= 0) ? 'Fits in this orientation' : 'Does not fit in this orientation') +
        '\nClearances: ' +
        spare.map((value) => format(value)).join(', ')
      )
    },
    'Fits in this orientation\nClearances: 5, 10, 10',
  ),
  utility(
    859,
    'توزيع المهام المنزلية بالتناوب',
    [list('Ada\nLin'), list('Dishes\nFloor'), n('Weeks', 'الأسابيع', 2, true)],
    ([people, tasks, count]) => {
      const names = distinct(people),
        work = distinct(tasks),
        weeks = between(integer(count), 1, 52)
      return Array.from(
        { length: weeks },
        (_, w) =>
          'Week ' + (w + 1) + '\n' + work.map((task, i) => task + ' → ' + names[(i + w) % names.length]).join('\n'),
      ).join('\n\n')
    },
    'Week 1\nDishes → Ada\nFloor → Lin\n\nWeek 2\nDishes → Lin\nFloor → Ada',
  ),
  form(
    860,
    'إنشاء ورقة جرد أغراض المنزل',
    'Household inventory',
    'household-inventory',
    [tableFields('Office | Laptop | 1\nKitchen | Plates | 6')],
    ([input]) =>
      table(
        ['Room', 'Item', 'Quantity', 'Notes'],
        rows(input, 3).map(([room, item, count]) => [room, item, String(between(integer(count), 0, 1e6)), ' ']),
      ),
    'general',
  ),
  utility(
    861,
    'فهرسة محتويات صناديق النقل',
    [tableFields('1 | Dishes\n2 | Books\n1 | Cups')],
    ([input]) => {
      const found = new Map<string, string[]>()
      for (const [id, item] of rows(input, 2)) {
        const existing = found.get(id) ?? []
        existing.push(item)
        found.set(id, existing)
      }
      return [...found].map(([id, items]) => 'Box ' + id + ': ' + items.join(', ')).join('\n')
    },
    'Box 1: Dishes, Cups\nBox 2: Books',
  ),
  utility(
    864,
    'تقدير فاتورة المياه بالتعرفة الشرائحية المدخلة',
    [
      n('Water used', 'المياه المستخدمة', 30),
      tableFields('10 | 1\n20 | 2\n* | 3'),
      n('Fixed fee', 'الرسوم الثابتة', 5),
    ],
    ([used, input, fixed]) => {
      const total = nonnegative(number(used)),
        tiers = rows(input, 2, 30)
      if (tiers.at(-1)?.[0] !== '*' || tiers.slice(0, -1).some(([cap]) => cap === '*'))
        invalid('The last tier must use * for all remaining usage.', 'استخدم * في الشريحة الأخيرة للاستهلاك المتبقّي.')
      let billed = 0,
        bill = nonnegative(number(fixed))
      for (const [cap, rate] of tiers) {
        const upper = cap === '*' ? Math.max(total, billed) : number(cap)
        if (upper < billed) invalid('Tier limits must be increasing.', 'يجب أن تصعد حدود الشرائح.')
        bill += Math.max(0, Math.min(total, upper) - billed) * nonnegative(number(rate))
        billed = upper
      }
      return dollars(bill)
    },
    '65.00',
  ),
  form(
    871,
    'إنشاء قائمة روتين للعناية بالحيوانات الأليفة',
    'Pet care routine',
    'pet-care',
    [name('Pip'), tableFields('07:00 | Food\n18:00 | Walk')],
    ([pet, input]) =>
      '<h2>' +
      escapeMarkup(pet) +
      '</h2>' +
      table(
        ['Time', 'Task', 'Done'],
        rows(input, 2).map(([time, task]) => {
          minutes(time)
          return [time, task, '□']
        }),
      ),
    'general',
  ),
  utility(
    872,
    'تصفية وصفات بإقصاء مكونات معيّنة',
    [tableFields('Salad | Tomato, lettuce\nSandwich | Cheese, bread'), list('cheese')],
    ([input, excluded]) => {
      const restrictions = new Set(itemList(excluded).map((x) => x.toLowerCase()))
      return (
        rows(input, 2)
          .filter(
            ([, ingredients]) => !ingredients.split(',').some((item) => restrictions.has(item.trim().toLowerCase())),
          )
          .map(([name]) => name)
          .join('\n') || 'No matching recipes'
      )
    },
    'Salad',
  ),
  utility(
    873,
    'إجراء قرعة تبادل هدايا دون اختيار النفس',
    [list('Ada\nLin\nMo'), n('Shuffle seed', 'بذرة الخلط', 1, true)],
    ([input, seed]) => {
      const members = sorted(distinct(input, 3, 100), integer(seed))
      return members.map((name, i) => name + ' → ' + members[(i + 1) % members.length]).join('\n')
    },
    'Lin → Mo\nMo → Ada\nAda → Lin',
  ),
  utility(
    874,
    'اختيار عنصر عشوائي بعجلة خيارات',
    [list('Tea\nCoffee\nWater')],
    ([input]) => {
      const entries = distinct(input, 2, 25),
        chosen = realRandom(entries.length)
      const step = (2 * Math.PI) / entries.length
      const point = (angle: number) =>
        [150 + Math.cos(angle) * 128, 150 + Math.sin(angle) * 128].map((value) => value.toFixed(3)).join(' ')
      const sectors = entries
        .map((_, i) => {
          const from = -Math.PI / 2 + (i - chosen - 0.5) * step
          const angle = from + step / 2
          const label = escapeMarkup(entries.length > 10 ? String(i + 1) : entries[i].slice(0, 12))
          const tone = i === chosen ? '#881337' : i % 2 ? '#3d3440' : '#554550'
          return (
            '<path d="M150 150 L' +
            point(from) +
            ' A128 128 0 0 1 ' +
            point(from + step) +
            ' Z" stroke="#fff" fill="' +
            tone +
            '"/>' +
            '<text x="' +
            (150 + Math.cos(angle) * 82) +
            '" y="' +
            (154 + Math.sin(angle) * 82) +
            '" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#fff">' +
            label +
            '</text>'
          )
        })
        .join('')
      return {
        ...svg(sectors + '<path d="M140 10h20l-10 20z" fill="#881337"/>', 300, 300, 'random-choice.svg'),
        text: 'Selected: ' + entries[chosen],
      }
    },
    /^Selected: (Tea|Coffee|Water)$/,
  ),
  utility(
    879,
    'جمع كميات المكونات من عدة وصفات',
    [tableFields('Flour | 200 | g\nWater | 100 | mL\nFlour | 100 | g')],
    ([input]) => {
      const combined = new Map<string, { name: string; unit: string; quantity: number }>()
      for (const ingredient of quantitySet(input)) {
        const key = ingredient.name.toLowerCase() + '\t' + ingredient.unit
        const prior = combined.get(key)
        combined.set(key, { ...ingredient, quantity: ingredient.quantity + (prior?.quantity ?? 0) })
      }
      return [...combined.values()]
        .map(({ name, quantity, unit }) => name + '\t' + format(quantity) + ' ' + unit)
        .join('\n')
    },
    'Flour\t300 g\nWater\t100 mL',
  ),
  utility(
    882,
    'حساب مجموع القيم الغذائية من ملصقات المكونات',
    [tableFields('Flour | 2 | 100\nOil | 1 | 120'), n('Recipe servings', 'حصص الوصفة', 4, true)],
    ([input, servings]) => {
      const sum = rows(input, 3).reduce(
        (sum, [, count, cal]) => sum + nonnegative(number(count)) * nonnegative(number(cal)),
        0,
      )
      return (
        'Total: ' + format(sum) + ' kcal\nPer serving: ' + format(sum / between(integer(servings), 1, 1e6)) + ' kcal'
      )
    },
    'Total: 320 kcal\nPer serving: 80 kcal',
  ),
  utility(
    894,
    'تحويل وحدات صلابة المياه',
    [n('Milligrams per litre as CaCO₃', 'ملغم لكل لتر محسوبة على CaCO₃', 100)],
    ([input]) => {
      const value = nonnegative(number(input))
      return (
        'CaCO₃: ' +
        format(value) +
        ' mg/L\nGerman degrees: ' +
        format(value / 17.848, 6) +
        ' °dH\nFrench degrees: ' +
        format(value / 10) +
        ' °fH'
      )
    },
    'CaCO₃: 100 mg/L\nGerman degrees: 5.60287 °dH\nFrench degrees: 10 °fH',
  ),
  utility(
    895,
    'حساب أوقات بدء مهام الطبخ لتكتمل معًا',
    [f('Serve at (HH:MM)', 'موعد التقديم (HH:MM)', '19:00'), tableFields('Rice | 25\nSoup | 40')],
    ([end, input]) => {
      const deadline = minutes(end)
      return rows(input, 2)
        .map(([label, duration]) => ({ label, start: deadline - between(integer(duration), 0, 1440) }))
        .sort((a, b) => a.start - b.start)
        .map(
          ({ label, start }) => localTime((start + 1440) % 1440) + (start < 0 ? ' (previous day)' : '') + ' · ' + label,
        )
        .join('\n')
    },
    '18:20 · Soup\n18:35 · Rice',
  ),
  utility(
    896,
    'تقدير درجة الفرن التقليدي والحمل الحراري',
    [
      n('Temperature (°C)', 'درجة الحرارة (°م)', 200),
      n('Your recipe or oven offset (°C)', 'فرق الحرارة من الوصفة أو الفرن (°م)', 20),
      choice(p('Direction', 'الاتجاه'), [
        ['fan', 'Conventional to fan', 'تقليدي إلى حمل حراري'],
        ['conv', 'Fan to conventional', 'حمل حراري إلى تقليدي'],
      ]),
    ],
    ([temp, offset, mode]) =>
      format(between(number(temp), 25, 400) + (mode === 'fan' ? -1 : 1) * between(number(offset), 0, 100)) + ' °C',
    '180 °C',
  ),
  form(
    900,
    'إنشاء جدول وجبات أسبوعي',
    'Weekly meal plan',
    'weekly-meals',
    [tableFields('Monday | Oatmeal | Salad | Soup\nTuesday | Eggs | Rice | Pasta')],
    ([input]) => table(['Day', 'Breakfast', 'Lunch', 'Dinner'], rows(input, 4, 7)),
    'general',
  ),
  utility(
    916,
    'حساب ألواح الأثقال لكل جانب',
    [
      n('Target total weight', 'الوزن الإجمالي المطلوب', 100),
      n('Bar weight', 'وزن القضيب', 20),
      f('Available plate weights (one pair per entry)', 'أوزان الألواح المتاحة (زوج واحد لكل قيمة)', '20,15,10,5,2.5'),
    ],
    ([a, b, c]) => {
      const target = (number(a) - number(b)) / 2
      if (target < 0) invalid()
      const loads = numbers(c)
        .map(aboveZero)
        .sort((a, b) => b - a)
      if (loads.length > 20) invalid()
      const units = Math.round(target * 100)
      if (
        units > 30000 ||
        Math.abs(units - target * 100) > 1e-7 ||
        loads.some((value) => Math.abs(Math.round(value * 100) - value * 100) > 1e-7)
      )
        invalid()
      const reachable = new Map<number, number[]>([[0, []]])
      for (const weight of loads) {
        for (const [mass, plates] of [...reachable]) {
          const total = mass + Math.round(weight * 100)
          if (total <= units && (!reachable.has(total) || reachable.get(total)!.length > plates.length + 1))
            reachable.set(total, [...plates, weight])
        }
      }
      const best = Math.max(...reachable.keys())
      return (
        'Each side: ' +
        (reachable.get(best)!.join(' + ') || 'No plates') +
        '\nTotal: ' +
        format(number(b) + (best * 2) / 100)
      )
    },
    'Each side: 20 + 15 + 5\nTotal: 100',
  ),
  utility(
    920,
    'إنشاء جدول مباريات الدوري من دور واحد',
    [list('Ada\nLin\nMo\nNia')],
    ([input]) => {
      const teams = distinct(input, 2, 40).map((name) => name as string | null)
      if (teams.length % 2) teams.push(null)
      const rounds: string[] = []
      for (let round = 0; round < teams.length - 1; round++) {
        const pairings = []
        for (let i = 0; i < teams.length / 2; i++) {
          const a = teams[i],
            b = teams[teams.length - 1 - i]
          pairings.push(a && b ? a + ' vs ' + b : (a ?? b) + ' bye')
        }
        rounds.push('Round ' + (round + 1) + '\n' + pairings.join('\n'))
        teams.splice(1, 0, teams.pop()!)
      }
      return rounds.join('\n\n')
    },
    'Round 1\nAda vs Nia\nLin vs Mo\n\nRound 2\nAda vs Mo\nNia vs Lin\n\nRound 3\nAda vs Lin\nMo vs Nia',
  ),
  utility(
    921,
    'إنشاء قرعة بطولة خروج المغلوب',
    [list('Ada\nLin\nMo\nNia')],
    ([input]) => {
      let teams = distinct(input, 2, 64)
      const size = 2 ** Math.ceil(Math.log2(teams.length)),
        lines = []
      while (teams.length < size) teams.push('Bye')
      let match = 1,
        round = 1
      while (teams.length > 1) {
        const next: string[] = []
        lines.push('Round ' + round++)
        for (let i = 0; i < teams.length; i += 2) {
          const [a, b] = teams.slice(i, i + 2)
          if (a === 'Bye' || b === 'Bye') {
            const winner = a === 'Bye' ? b : a
            lines.push(winner + ' advances')
            next.push(winner)
          } else {
            lines.push('Match ' + match + ': ' + a + ' vs ' + b)
            next.push('Winner ' + match++)
          }
        }
        teams = next
      }
      return lines.join('\n')
    },
    'Round 1\nMatch 1: Ada vs Lin\nMatch 2: Mo vs Nia\nRound 2\nMatch 3: Winner 1 vs Winner 2',
  ),
  form(
    924,
    'إنشاء سجل حضور فريق رياضي',
    'Team attendance sheet',
    'team-attendance',
    [list('Ada\nLin\nMo'), d('Session date', 'تاريخ الجلسة', '2026-11-28')],
    ([people, date]) =>
      '<p>' +
      escapeMarkup(date) +
      '</p>' +
      table(
        ['Player', 'Present', 'Notes'],
        distinct(people).map((name) => [name, '□', ' ']),
      ),
    'general',
  ),
  utility(
    925,
    'استخراج أفضل رقم شخصي من سجل محاولات',
    [
      tableFields('Sprint | 12.2\nSprint | 11.9\nJump | 5.3'),
      choice(p('Better score', 'النتيجة الأفضل'), [
        ['low', 'Lower', 'الأقل'],
        ['high', 'Higher', 'الأعلى'],
      ]),
    ],
    ([input, mode]) => {
      const best = new Map<string, number>()
      for (const [event, raw] of rows(input, 2)) {
        const value = number(raw)
        const old = best.get(event)
        if (old === undefined || (mode === 'low' ? value < old : value > old)) best.set(event, value)
      }
      return [...best].map(([event, value]) => event + '\t' + format(value)).join('\n')
    },
    'Sprint\t11.9\nJump\t5.3',
  ),
  form(
    926,
    'إنشاء قائمة مهام',
    'Task checklist',
    'task-checklist',
    [title('Launch'), list('Check layout\nVerify links')],
    ([title, items]) => '<h2>' + escapeMarkup(title) + '</h2>' + li(itemList(items).map((item) => '□ ' + item)),
    'general',
  ),
  form(
    927,
    'إنشاء مصفوفة مسؤوليات أصحاب المصلحة',
    'Responsibility matrix',
    'raci',
    [tableFields('Release | Ada | Lin | Mo | Team')],
    ([input]) => table(['Task', 'Responsible', 'Accountable', 'Consulted', 'Informed'], rows(input, 5)),
  ),
  utility(
    929,
    'إنشاء جدول مراحل مشروع بالترتيب الزمني',
    [tableFields('Launch | 2026-12-04\nReview | 2026-11-28')],
    ([input]) =>
      rows(input, 2)
        .sort((a, b) => day(a[1]) - day(b[1]))
        .map(([name, date]) => iso(day(date)) + ' · ' + name)
        .join('\n'),
    '2026-11-28 · Review\n2026-12-04 · Launch',
    'business',
  ),
  utility(
    933,
    'تصنيف المهام في مصفوفة أيزنهاور',
    [tableFields('Email | yes | no\nProject | yes | yes\nReading | no | yes')],
    ([input]) => {
      const sections = new Map<string, string[]>([
        ['Do', []],
        ['Schedule', []],
        ['Delegate', []],
        ['Eliminate', []],
      ])
      for (const [task, urgent, important] of rows(input, 3)) {
        if (!['yes', 'no'].includes(urgent) || !['yes', 'no'].includes(important)) invalid()
        sections
          .get(
            urgent === 'yes'
              ? important === 'yes'
                ? 'Do'
                : 'Delegate'
              : important === 'yes'
                ? 'Schedule'
                : 'Eliminate',
          )!
          .push(task)
      }
      return [...sections].map(([label, entries]) => label + ': ' + (entries.join(', ') || '—')).join('\n')
    },
    'Do: Project\nSchedule: Reading\nDelegate: Email\nEliminate: —',
    'business',
  ),
  utility(
    934,
    'إنشاء مصفوفة قرار بأوزان',
    [f('Weights, comma-separated', 'الأوزان مفصولة بفواصل', '2,1'), tableFields('A | 8 | 5\nB | 6 | 9')],
    ([raw, input]) => {
      const weights = numbers(raw).map(nonnegative),
        total = aboveZero(weights.reduce((sum, x) => sum + x))
      return rows(input, weights.length + 1)
        .map(
          ([name, ...values]) =>
            [name, values.reduce((sum, value, i) => sum + number(value) * weights[i], 0) / total] as const,
        )
        .sort((a, b) => b[1] - a[1])
        .map(([name, value]) => name + '\t' + format(value))
        .join('\n')
    },
    'A\t7\nB\t7',
    'business',
  ),
  form(
    936,
    'إنشاء مخطط فترات يومية',
    'Daily time-block plan',
    'time-block-plan',
    [tableFields('09:00 | 10:00 | Read\n10:00 | 12:00 | Work')],
    ([input]) =>
      table(
        ['Start', 'End', 'Activity'],
        rows(input, 3)
          .map((row) => {
            if (minutes(row[0]) >= minutes(row[1], true)) invalid()
            return row
          })
          .sort((a, b) => minutes(a[0]) - minutes(b[0])),
      ),
    'general',
  ),
  form(
    938,
    'إنشاء جدول أعمال اجتماع',
    'Meeting agenda',
    'meeting-agenda',
    [title('Project review'), tableFields('Review goals | 15\nDecide next steps | 25')],
    ([topic, input]) =>
      '<h2>' +
      escapeMarkup(topic) +
      '</h2>' +
      table(
        ['Topic', 'Minutes'],
        rows(input, 2).map(([topic, count]) => [topic, String(between(integer(count), 1, 1440))]),
      ),
  ),
  form(
    939,
    'تنسيق محضر اجتماع',
    'Meeting minutes',
    'meeting-minutes',
    [
      title('Weekly meeting'),
      b('Decisions', 'القرارات', 'Release approved'),
      tableFields('Ada | Verify links | 2026-11-30'),
    ],
    ([title, decisions, actions]) =>
      '<h2>' +
      escapeMarkup(title) +
      '</h2><h3>Decisions</h3>' +
      li(itemList(decisions)) +
      '<h3>Actions</h3>' +
      table(['Owner', 'Action', 'Due'], rows(actions, 3)),
  ),
  utility(
    942,
    'كشف تعارض حجوزات غرف الاجتماعات',
    [tableFields('North | 2026-11-28 09:00 | 2026-11-28 10:30\nNorth | 2026-11-28 10:00 | 2026-11-28 12:00')],
    ([input]) => {
      const slots = rows(input, 3).map(([room, from, to], i) => {
        const a = dateTime(from),
          b = dateTime(to)
        if (b <= a) invalid()
        return { room, a, b, i: i + 1 }
      })
      const clashes = []
      for (let i = 0; i < slots.length; i++)
        for (let j = i + 1; j < slots.length; j++) {
          const a = slots[i],
            b = slots[j]
          if (a.room === b.room && a.a < b.b && b.a < a.b) clashes.push(a.room + ' · rows ' + a.i + ' and ' + b.i)
        }
      return clashes.join('\n') || 'No overlapping bookings'
    },
    'North · rows 1 and 2',
    'business',
  ),
  utility(
    943,
    'حساب زمن التركيز من سجل الجلسات',
    [tableFields('Writing | 25\nCoding | 45\nWriting | 15')],
    ([input]) => {
      const totals = new Map<string, number>()
      for (const [topic, m] of rows(input, 2))
        totals.set(topic, (totals.get(topic) ?? 0) + between(integer(m), 0, 1440))
      return (
        [...totals].map(([topic, n]) => topic + ': ' + n + ' min').join('\n') +
        '\nTotal: ' +
        [...totals.values()].reduce((a, b) => a + b, 0) +
        ' min'
      )
    },
    'Writing: 40 min\nCoding: 45 min\nTotal: 85 min',
    'business',
  ),
  form(
    955,
    'إنشاء ورقة بطاقات أعمال',
    'Business card sheet',
    'business-cards',
    [
      name('Ada Lovelace'),
      f('Role and company', 'الدور والمؤسسة', 'Developer · Open Kit'),
      f('Contact', 'التواصل', 'ada@example.com'),
      n('Copies', 'النسخ', 6, true),
    ],
    ([name, role, contact, quantity]) =>
      table(
        ['Name', 'Role', 'Contact'],
        Array.from({ length: between(integer(quantity), 1, 20) }, () => [name, role, contact]),
      ),
  ),
  form(
    956,
    'إنشاء ورقة ملصقات عناوين',
    'Address labels',
    'address-labels',
    [tableFields('Ada | 10 Example Street | Riyadh\nLin | 12 Example Street | Riyadh')],
    ([input]) => table(['Recipient', 'Street address', 'City / postcode'], rows(input, 3)),
  ),
  form(
    957,
    'إنشاء تنسيق عنوان الظرف',
    'Envelope address layout',
    'envelope-address',
    [
      b('Return address', 'عنوان المرسل', 'Open Kit\nRiyadh'),
      b('Recipient address', 'عنوان المرسل إليه', 'Ada Lovelace\n10 Example Street'),
    ],
    ([sender, receiver]) =>
      '<section style="width:220mm;height:110mm;position:relative;font:12pt sans-serif;border:1px dotted #aaa"><address style="position:absolute;top:8mm;left:8mm">' +
      itemList(sender).map(escapeMarkup).join('<br>') +
      '</address><address style="position:absolute;top:45mm;left:85mm">' +
      itemList(receiver).map(escapeMarkup).join('<br>') +
      '</address></section>',
  ),
  form(
    960,
    'إنشاء بطاقات أسماء للاجتماع',
    'Meeting name placards',
    'name-placards',
    [list('Ada Lovelace\nLin')],
    ([input]) =>
      distinct(input, 1, 100)
        .map(
          (value) =>
            '<section style="border:1px dashed #777;padding:2em;page-break-inside:avoid;text-align:center"><h2>' +
            escapeMarkup(value) +
            '</h2><hr><h2>' +
            escapeMarkup(value) +
            '</h2></section>',
        )
        .join(''),
  ),
  form(
    961,
    'إنشاء تذكرة حضور فعالية',
    'Event ticket',
    'event-ticket',
    [
      title('Open Kit meetup'),
      name('Ada Lovelace'),
      d('Event date', 'تاريخ الفعالية', '2026-11-28'),
      f('Ticket ID', 'معرّف التذكرة', 'OK-010'),
    ],
    ([event, person, day, id]) =>
      '<h2>' + escapeMarkup(event) + '</h2>' + table(['Attendee', 'Date', 'Ticket ID'], [[person, day, id]]),
  ),
  form(
    964,
    'إنشاء نموذج مطالبة مصروفات',
    'Expense claim',
    'expense-claim',
    [name('Ada Lovelace'), tableFields('2026-11-28 | Taxi | 45.50'), f('Currency', 'العملة', 'SAR')],
    ([name, items, currency]) => {
      if (!/^[A-Z]{3}$/.test(currency)) invalid()
      const data = rows(items, 3).map(([date, item, cost]) => [
        iso(day(date)),
        item,
        dollars(nonnegative(number(cost))),
      ])
      return (
        '<p>' +
        escapeMarkup(name) +
        '</p>' +
        table(['Date', 'Expense', 'Amount'], data) +
        '<p>Total ' +
        currency +
        ' ' +
        dollars(data.reduce((sum, [, , value]) => sum + number(value), 0)) +
        '</p><p>Approval: __________________</p>'
      )
    },
  ),
  form(
    965,
    'إنشاء نموذج طلب إجازة',
    'Time-off request',
    'time-off',
    [
      name('Ada Lovelace'),
      d('First day', 'أول يوم', '2026-12-02'),
      d('Last day', 'آخر يوم', '2026-12-03'),
      f('Reason or type', 'السبب أو النوع', 'Annual leave'),
    ],
    ([name, first, last, reason]) => {
      if (day(last) < day(first)) invalid()
      return (
        table(['Employee', 'First day', 'Last day', 'Type or reason'], [[name, first, last, reason]]) +
        '<p>Approval: __________________</p>'
      )
    },
  ),
  form(
    966,
    'إنشاء نموذج استبيان للتقييم',
    'Feedback survey',
    'feedback-survey',
    [title('Workshop feedback'), list('How useful was the session?\nWhat should change?')],
    ([title, questions]) =>
      '<h2>' +
      escapeMarkup(title) +
      '</h2>' +
      itemList(questions)
        .map(
          (question, i) =>
            '<label for="q' +
            i +
            '">' +
            escapeMarkup(question) +
            '</label><br><textarea id="q' +
            i +
            '" rows="3" cols="60"></textarea><p></p>',
        )
        .join(''),
  ),
  form(
    967,
    'إنشاء نموذج تسليم واستلام معدات',
    'Equipment checkout',
    'equipment-checkout',
    [name('Ada Lovelace'), tableFields('OK-01 | Laptop | 2026-11-28 | 2026-12-01')],
    ([name, items]) =>
      '<p>' +
      escapeMarkup(name) +
      '</p>' +
      table(
        ['Asset ID', 'Item', 'Out', 'Due', 'Returned'],
        rows(items, 4).map(([id, item, a, b]) => {
          if (day(b) < day(a)) invalid()
          return [id, item, a, b, '□']
        }),
      ),
  ),
]
