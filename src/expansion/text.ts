import { diffWordsWithSpace } from 'diff'
import {
  allLines,
  asJson,
  between,
  block,
  choice,
  decimal,
  format,
  integer,
  invalid,
  itemList,
  number,
  operation,
  pair,
  text,
  type FieldSpec,
} from './model'

const p = pair
const body = p('Text', 'النص')
const lines = p('Lines', 'الأسطر')
const input = (sample: string) => block(body, sample, true)
const lineInput = (sample: string) => block(lines, sample)
const countField = (label: string, ar: string, sample: number) => decimal(p(label, ar), sample, true)
const words = (value: string) => value.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []
const sentenceParts = (value: string) =>
  Array.from(new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(value), (item) =>
    item.segment.trim(),
  ).filter(Boolean)
const chars = (value: string) => Array.from(value)
function transform(id: number, ar: string, sample: string, expected: string, fn: (value: string) => string) {
  return operation(id, ar, 'text', [input(sample)], ([value]) => fn(value), expected)
}
function summarize(values: string[]) {
  const counts = new Map<string, number>()
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1))
  return [...counts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], 'en'))
}
function frequency(input: string, n: number, repeat: boolean) {
  const tokens = words(input).map((word) => word.toLocaleLowerCase())
  const terms = tokens.slice(0, Math.max(0, tokens.length - n + 1)).map((_, i) => tokens.slice(i, i + n).join(' '))
  return summarize(terms)
    .filter(([, count]) => !repeat || count > 1)
    .map(([term, count]) => term + '\t' + count)
    .join('\n')
}
function graphemes(value: string) {
  return Array.from(new Intl.Segmenter().segment(value), (entry) => entry.segment)
}
function wrap(value: string, width: number) {
  return allLines(value)
    .map((line) => {
      const output: string[] = []
      let current = ''
      for (const word of line.trim().split(/\s+/u)) {
        if (current && graphemes(current + ' ' + word).length > width) {
          output.push(current)
          current = ''
        }
        const split = graphemes(word)
        while (split.length > width) output.push(split.splice(0, width).join(''))
        current += (current ? ' ' : '') + split.join('')
      }
      if (current || !output.length) output.push(current)
      return output.join('\n')
    })
    .join('\n')
}
function codepoint(value: string) {
  return 'U+' + value.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')
}
function runeMatches(value: string, re: RegExp) {
  return Array.from(value.matchAll(re), (match) => match.index! + 1 + '\t' + codepoint(match[0])).join('\n') || '—'
}
const punctuation: Record<string, string> = {
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '–': '-',
  '—': '-',
  '…': '...',
  '，': ',',
  '．': '.',
}
function syllables(word: string) {
  const normalized = word.toLowerCase().replace(/[^a-z]/g, '')
  return normalized ? Math.max(1, (normalized.replace(/(?:[^l]e|es|ed)$/, '').match(/[aeiouy]+/g) ?? []).length) : 0
}
function englishWords(value: string) {
  const found = value.match(/\b[a-z]+(?:['’-][a-z]+)*\b/gi) ?? []
  if (!found.length) invalid('Enter English words to estimate syllables.', 'أدخل كلمات إنجليزية لتقدير المقاطع.')
  return found
}
function escapeRe(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
function termMatches(value: string, term: string) {
  return [...value.matchAll(new RegExp('(?<![\\p{L}\\p{N}])' + escapeRe(term) + '(?![\\p{L}\\p{N}])', 'giu'))].length
}
function roman(value: number) {
  between(value, 1, 3999)
  const pieces = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ] as const
  let output = ''
  for (const [n, symbol] of pieces) {
    output += symbol.repeat(Math.floor(value / n))
    value %= n
  }
  return output
}
const nato =
  'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(
    ' ',
  )
const arabicLetters: Record<string, string> = {
  ا: 'ā',
  أ: 'ʾa',
  إ: 'ʾi',
  آ: 'ʾā',
  ء: 'ʾ',
  ب: 'b',
  ت: 't',
  ث: 'th',
  ج: 'j',
  ح: 'ḥ',
  خ: 'kh',
  د: 'd',
  ذ: 'dh',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 'ṣ',
  ض: 'ḍ',
  ط: 'ṭ',
  ظ: 'ẓ',
  ع: 'ʿ',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  و: 'w',
  ي: 'y',
  ى: 'ā',
  ة: 'h',
  ؤ: 'ʾ',
  ئ: 'ʾ',
  'َ': 'a',
  'ُ': 'u',
  'ِ': 'i',
  'ْ': '',
  ـ: '',
}
function parseObject(value: string): Record<string, unknown> {
  const raw: unknown = JSON.parse(value)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) invalid('Enter a JSON object.', 'أدخل كائن JSON.')
  return raw as Record<string, unknown>
}
function flattenKeys(value: Record<string, unknown>, previous = ''): [string, unknown][] {
  return Object.entries(value).flatMap(([key, v]) => {
    const full = previous + key.replaceAll('~', '~0').replaceAll('/', '~1')
    return v && typeof v === 'object' && !Array.isArray(v)
      ? flattenKeys(v as Record<string, unknown>, full + '/')
      : [[full, v]]
  })
}
const localeChoices = [
  ['en-US', 'English (US)', 'الإنجليزية (أمريكا)'],
  ['en-GB', 'English (UK)', 'الإنجليزية (بريطانيا)'],
  ['ar-SA', 'Arabic (Saudi Arabia)', 'العربية (السعودية)'],
  ['fr-FR', 'French (France)', 'الفرنسية (فرنسا)'],
  ['es-ES', 'Spanish (Spain)', 'الإسبانية (إسبانيا)'],
  ['hi-IN', 'Hindi (India)', 'الهندية (الهند)'],
] as const
const languageField = choice(p('Locale', 'الإعداد الإقليمي'), localeChoices)
const rowPair = (id: number, ar: string, fields: FieldSpec[], fn: (inputs: string[]) => string, expected: string) =>
  operation(id, ar, 'text', fields, fn, expected)

export const operations = [
  transform(
    252,
    'عدّ المحارف والبايتات',
    'A🙂',
    '2 code points\n2 graphemes\n5 UTF-8 bytes',
    (value) =>
      chars(value).length +
      ' code points\n' +
      graphemes(value).length +
      ' graphemes\n' +
      new TextEncoder().encode(value).length +
      ' UTF-8 bytes',
  ),
  transform(
    253,
    'عدّ الجمل والفقرات',
    'Hello. Hi!\n\nA third.',
    '3 sentences\n2 paragraphs',
    (value) =>
      sentenceParts(value).length +
      ' sentences\n' +
      value.split(/\r?\n[\t ]*\r?\n/).filter((p) => p.trim()).length +
      ' paragraphs',
  ),
  transform(255, 'إزالة الأسطر المكررة', 'a\nb\na', 'a\nb', (value) => [...new Set(allLines(value))].join('\n')),
  rowPair(
    256,
    'مقارنة نصية مع الفروق ضمن السطر',
    [block(p('Original', 'الأصل'), 'I like tea.'), block(p('Revised', 'المعدّل'), 'I like coffee.')],
    ([a, b]) => {
      if (a.length + b.length > 30_000)
        invalid('Use at most 30,000 characters for a diff.', 'استخدم حتى ٣٠ ألف محرف للمقارنة.')
      return diffWordsWithSpace(a, b)
        .map((part) => (part.removed ? '[-' + part.value + '-]' : part.added ? '{+' + part.value + '+}' : part.value))
        .join('')
    },
    'I like [-tea-]{+coffee+}.',
  ),
  rowPair(
    257,
    'ترتيب الأسطر أبجديًا وطبيعيًا',
    [
      lineInput('item10\nitem2\nitem1'),
      choice(p('Sort order', 'ترتيب الفرز'), [
        ['natural', 'Natural', 'طبيعي'],
        ['alpha', 'Alphabetical', 'أبجدي'],
      ]),
    ],
    ([value, mode]) =>
      allLines(value)
        .sort(new Intl.Collator(undefined, { numeric: mode === 'natural' }).compare)
        .join('\n'),
    'item1\nitem2\nitem10',
  ),
  transform(258, 'عكس ترتيب الأسطر', 'a\nb\nc', 'c\nb\na', (value) => allLines(value).reverse().join('\n')),
  rowPair(
    259,
    'خلط ترتيب الأسطر',
    [lineInput('a\nb\nc'), countField('Shuffle seed', 'بذرة الخلط', 1)],
    ([value, seed]) => {
      let state = integer(seed) >>> 0
      const rows = allLines(value)
      for (let i = rows.length - 1; i > 0; i--) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        const index = Math.floor((state / 4294967296) * (i + 1))
        ;[rows[i], rows[index]] = [rows[index], rows[i]]
      }
      return rows.join('\n')
    },
    'b\nc\na',
  ),
  transform(260, 'توحيد المسافات', '  a \t b \n   c ', 'a b\nc', (value) =>
    allLines(value)
      .map((line) => line.replace(/[^\S\r\n]+/gu, ' ').trim())
      .join('\n'),
  ),
  rowPair(
    261,
    'تحويل المسافة البادئة',
    [
      input('    a\n  b'),
      countField('Spaces per tab', 'المسافات لكل جدولة', 2),
      choice(p('Convert to', 'حوّل إلى'), [
        ['tabs', 'Tabs', 'جدولات'],
        ['spaces', 'Spaces', 'مسافات'],
      ]),
    ],
    ([value, width, mode]) => {
      const widthNumber = between(integer(width), 1, 16)
      return allLines(value)
        .map((line) =>
          line.replace(/^[ \t]+/, (indent) => {
            const count = indent.replace(/\t/g, ' '.repeat(widthNumber)).length
            return mode === 'spaces'
              ? ' '.repeat(count)
              : '\t'.repeat(Math.floor(count / widthNumber)) + ' '.repeat(count % widthNumber)
          }),
        )
        .join('\n')
    },
    '\t\ta\n\tb',
  ),
  rowPair(
    262,
    'تحويل نهايات الأسطر',
    [
      input('a\r\nb\rc'),
      choice(p('Line ending', 'نهاية السطر'), [
        ['lf', 'LF', 'LF'],
        ['crlf', 'CRLF', 'CRLF'],
        ['cr', 'CR', 'CR'],
      ]),
    ],
    ([value, style]) => allLines(value).join(style === 'crlf' ? '\r\n' : style === 'cr' ? '\r' : '\n'),
    'a\nb\nc',
  ),
  rowPair(
    263,
    'البحث والاستبدال',
    [
      input('cat and cat'),
      text(p('Find', 'ابحث عن'), 'cat'),
      text(p('Replace with', 'استبدل بـ'), 'dog', { empty: true }),
    ],
    ([value, find, replacement]) => value.replaceAll(find, () => replacement),
    'dog and dog',
  ),
  rowPair(
    264,
    'إضافة بادئة ولاحقة للأسطر',
    [
      lineInput('a\nb'),
      text(p('Prefix', 'البادئة'), '[', { empty: true }),
      text(p('Suffix', 'اللاحقة'), ']', { empty: true }),
    ],
    ([value, prefix, suffix]) =>
      allLines(value)
        .map((line) => prefix + line + suffix)
        .join('\n'),
    '[a]\n[b]',
  ),
  rowPair(
    265,
    'ترقيم الأسطر',
    [lineInput('a\nb'), countField('Starting number', 'رقم البداية', 10)],
    ([value, start]) =>
      allLines(value)
        .map((line, i) => integer(start) + i + '. ' + line)
        .join('\n'),
    '10. a\n11. b',
  ),
  rowPair(
    266,
    'تقسيم النص بفاصل',
    [input('a | b | c'), text(p('Delimiter', 'الفاصل'), '|')],
    ([value, separator]) =>
      value
        .split(separator)
        .map((piece) => piece.trim())
        .join('\n'),
    'a\nb\nc',
  ),
  rowPair(
    267,
    'دمج الأسطر بفاصل مخصّص',
    [lineInput('a\nb\nc'), text(p('Separator', 'الفاصل'), ', ', { empty: true })],
    ([value, separator]) => allLines(value).join(separator),
    'a, b, c',
  ),
  rowPair(
    268,
    'استخراج عمود من نص',
    [
      lineInput('a|b|c\nd|e|f'),
      text(p('Column delimiter', 'فاصل الأعمدة'), '|'),
      countField('Column number', 'رقم العمود', 2),
    ],
    ([value, separator, index]) =>
      allLines(value)
        .map((line) => line.split(separator)[between(integer(index), 1, 1_000) - 1] ?? '')
        .join('\n'),
    'b\ne',
  ),
  rowPair(
    269,
    'تحديد طول الأسطر',
    [lineInput('red blue bird'), countField('Maximum length', 'الطول الأقصى', 8)],
    ([value, width]) => wrap(value, between(integer(width), 1, 1000)),
    'red blue\nbird',
  ),
  rowPair(
    270,
    'تنسيق النص بعرض ثابت',
    [lineInput('a\nlong'), countField('Width', 'العرض', 3)],
    ([value, width]) => {
      const n = between(integer(width), 1, 200)
      const rows = allLines(value)
      if (rows.length * n > 500_000) invalid()
      return rows
        .map((line) => {
          const prefix = graphemes(line).slice(0, n)
          return prefix.join('') + ' '.repeat(n - prefix.length)
        })
        .join('\n')
    },
    'a  \nlon',
  ),
  transform(271, 'إزالة الأسطر الفارغة', 'a\n \n\nb', 'a\nb', (value) =>
    allLines(value)
      .filter((line) => line.trim())
      .join('\n'),
  ),
  transform(272, 'توحيد علامات الترقيم', '“Wait…”—she said.', '"Wait..."-she said.', (value) =>
    value.replace(/[‘’“”–—…，．]/g, (char) => punctuation[char]),
  ),
  transform(273, 'كشف المحارف غير المرئية', 'a\u200bb', '2\tU+200B', (value) =>
    runeMatches(value, /[\p{Cf}\p{Cc}\u00ad\u00a0\u034f\ufe00-\ufe0f]/gu),
  ),
  rowPair(
    274,
    'توحيد نص يونيكود',
    [
      input('Cafe\u0301'),
      choice(
        p('Normalization form', 'صيغة التطبيع'),
        ['NFC', 'NFD', 'NFKC', 'NFKD'].map((form) => [form, form, form]),
      ),
    ],
    ([value, form]) => value.normalize(form),
    'Café',
  ),
  rowPair(
    276,
    'حساب وقت القراءة',
    [input('read these words now'), countField('Words per minute', 'كلمات في الدقيقة', 240)],
    ([value, rate]) => format((words(value).length * 60) / between(integer(rate), 1, 2000)) + ' s',
    '1 s',
  ),
  rowPair(
    277,
    'حساب مدة الإلقاء',
    [
      input('one two three four five six'),
      countField('Speaking rate (words/min)', 'سرعة الإلقاء (كلمة/دقيقة)', 120),
      decimal(p('Pause time (seconds)', 'زمن التوقف (ثوانٍ)'), 2),
    ],
    ([value, rate, pause]) =>
      format((words(value).length * 60) / between(integer(rate), 1, 1000) + between(number(pause), 0, 86_400)) + ' s',
    '5 s',
  ),
  transform(
    279,
    'قياس سهولة القراءة الإنجليزية',
    'Cats eat fish.',
    '119.19 (Flesch Reading Ease estimate)',
    (value) => {
      const parts = englishWords(value)
      const score =
        206.835 -
        (1.015 * parts.length) / sentenceParts(value).length -
        (84.6 * parts.reduce((total, word) => total + syllables(word), 0)) / parts.length
      return score.toFixed(2) + ' (Flesch Reading Ease estimate)'
    },
  ),
  transform(280, 'تحليل تكرار الكلمات', 'red blue red', 'red\t2\nblue\t1', (value) => frequency(value, 1, false)),
  rowPair(
    281,
    'تحليل تكرار العبارات',
    [input('go home go home'), countField('Words per phrase', 'الكلمات في العبارة', 2)],
    ([value, length]) => frequency(value, between(integer(length), 2, 10), false),
    'go home\t2\nhome go\t1',
  ),
  rowPair(
    282,
    'اكتشاف العبارات المتكررة',
    [input('one two one two and three'), countField('Words per phrase', 'الكلمات في العبارة', 2)],
    ([value, length]) => frequency(value, between(integer(length), 2, 10), true),
    'one two\t2',
  ),
  transform(283, 'تحليل طول الجمل', 'Cats eat. Dogs will run.', '1\t2\tCats eat.\n2\t3\tDogs will run.', (value) =>
    sentenceParts(value)
      .map((sentence, i) => i + 1 + '\t' + words(sentence).length + '\t' + sentence)
      .join('\n'),
  ),
  rowPair(
    285,
    'كشف الكلمات الحشوية',
    [input('It is actually quite good. It is actually fine.'), lineInput('actually\nquite\nbasically')],
    ([value, terms]) =>
      itemList(terms)
        .map((term) => [term, termMatches(value, term)] as const)
        .filter(([, count]) => count)
        .map(([term, count]) => term + '\t' + count)
        .join('\n'),
    'actually\t2\nquite\t1',
  ),
  rowPair(
    288,
    'التحقق من مصطلحات دليل الأسلوب',
    [
      input('Please email the customer.'),
      block(
        p('Preferred replacement rules (one old => new per line)', 'قواعد الاستبدال (قديم => جديد لكل سطر)'),
        'customer => client',
      ),
    ],
    ([value, rules]) =>
      itemList(rules)
        .map((line) => {
          const [from, to, ...rest] = line.split('=>').map((item) => item.trim())
          if (!from || !to || rest.length)
            return invalid('Use one old => new rule per line.', 'استخدم قاعدة قديم => جديد لكل سطر.')
          const count = termMatches(value, from)
          return count ? from + ' → ' + to + '\t' + count : ''
        })
        .filter(Boolean)
        .join('\n'),
    'customer → client\t1',
  ),
  transform(289, 'استخراج الاختصارات', 'NASA and ESA. NASA helped.', 'NASA\t2\nESA\t1', (value) =>
    summarize(value.match(/\b[A-Z]{2,12}\b/g) ?? [])
      .map(([key, count]) => key + '\t' + count)
      .join('\n'),
  ),
  transform(
    290,
    'التحقق من اتساق الأحرف الكبيرة',
    'OpenKit, openkit, OPENKIT.',
    'openkit\tOpenKit, openkit, OPENKIT',
    (value) => {
      const forms = new Map<string, Set<string>>()
      for (const word of words(value)) {
        const root = word.toLowerCase()
        const group = forms.get(root) ?? new Set<string>()
        group.add(word)
        forms.set(root, group)
      }
      return [...forms]
        .filter(([, group]) => group.size > 1)
        .map(([key, group]) => key + '\t' + [...group].join(', '))
        .join('\n')
    },
  ),
  transform(
    291,
    'التحقق من توازن علامات الاقتباس',
    '“Hello,” he said. "Yes."',
    'Straight double quotes: 2\nCurly double quote balance: 0\nGuillemets balance: 0',
    (value) => {
      const count = (char: string) => value.split(char).length - 1
      return (
        'Straight double quotes: ' +
        count('"') +
        '\nCurly double quote balance: ' +
        (count('“') - count('”')) +
        '\nGuillemets balance: ' +
        (count('«') - count('»'))
      )
    },
  ),
  rowPair(
    292,
    'حساب كثافة مصطلح بحث في نص',
    [input('red blue red green'), text(p('Search phrase', 'عبارة البحث'), 'red')],
    ([value, term]) =>
      format(((termMatches(value, term) * words(term).length) / Math.max(1, words(value).length)) * 100) + '%',
    '50%',
  ),
  transform(294, 'حساب نسبة الحوار في نص', '“Help me,” she said.', '50%', (value) => {
    const dialogue = [...value.matchAll(/“([^”]*)”|"([^"]*)"|«([^»]*)»/g)].reduce(
      (total, match) => total + words(match[1] ?? match[2] ?? match[3]).length,
      0,
    )
    return format((dialogue / Math.max(1, words(value).length)) * 100) + '%'
  }),
  rowPair(
    295,
    'متابعة هدف عدد كلمات المخطوطة',
    [input('one two three four'), countField('Word goal', 'هدف الكلمات', 10)],
    ([value, goal]) => {
      const target = between(integer(goal), 1, 10_000_000)
      const count = words(value).length
      return (
        count +
        ' / ' +
        target +
        '\n' +
        Math.max(0, target - count) +
        ' remaining\n' +
        format((count / target) * 100) +
        '%'
      )
    },
    '4 / 10\n6 remaining\n40%',
  ),
  rowPair(
    296,
    'إعادة ترتيب أقسام المخطط',
    [
      lineInput('Intro\nResults\nMethod'),
      text(p('New order (line numbers)', 'الترتيب الجديد (أرقام الأسطر)'), '1,3,2'),
    ],
    ([value, order]) => {
      const rows = itemList(value)
      const positions = order.split(',').map((x) => between(integer(x), 1, rows.length))
      if (new Set(positions).size !== rows.length || positions.length !== rows.length)
        invalid('Use every line number once.', 'استخدم كل رقم سطر مرة واحدة.')
      return positions.map((i) => rows[i - 1]).join('\n')
    },
    'Intro\nMethod\nResults',
  ),
  rowPair(
    297,
    'حساب عرض كعب الكتاب',
    [
      countField('Number of pages', 'عدد الصفحات', 200),
      decimal(p('One sheet thickness in mm', 'سُمك الورقة بالملليمتر'), 0.1),
      decimal(p('Binding allowance in mm', 'هامش التجليد بالملليمتر'), 1),
    ],
    ([pages, thickness, allowance]) =>
      format(
        Math.ceil(between(integer(pages), 1, 100_000) / 2) * between(number(thickness), 0.001, 20) +
          between(number(allowance), 0, 100),
      ) + ' mm',
    '11 mm',
  ),
  rowPair(
    298,
    'تنسيق مرجع من البيانات المدخلة',
    [
      text(p('Author (Surname, Initials)', 'المؤلف (اسم العائلة، الأحرف الأولى)'), 'Doe, J.'),
      countField('Publication year', 'سنة النشر', 2024),
      text(p('Book title', 'عنوان الكتاب'), 'Local Web Tools'),
      text(p('Publisher', 'الناشر'), 'Example Press'),
    ],
    ([author, year, title, publisher]) =>
      author.trim() +
      ' (' +
      between(integer(year), 1, 9999) +
      '). ' +
      title.trim().replace(/\.$/, '') +
      '. ' +
      publisher.trim().replace(/\.$/, '') +
      '.',
    'Doe, J. (2024). Local Web Tools. Example Press.',
  ),
  transform(299, 'تنسيق معرّفات DOI وISBN', 'doi:10.1000/182', 'https://doi.org/10.1000/182', (value) => {
    const identifier = value.trim().replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i, '')
    if (/^10\.\d{4,9}\/\S+$/i.test(identifier)) return 'https://doi.org/' + identifier
    const isbn = value
      .toUpperCase()
      .replace(/^ISBN(?:-1[03])?:?\s*/, '')
      .replace(/[\s-]/g, '')
    if (
      /^\d{9}[\dX]$/.test(isbn) &&
      chars(isbn).reduce((sum, digit, i) => sum + (digit === 'X' ? 10 : Number(digit)) * (10 - i), 0) % 11 === 0
    )
      return 'ISBN-10 ' + isbn
    if (
      /^\d{13}$/.test(isbn) &&
      chars(isbn).reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10 === 0
    )
      return 'ISBN-13 ' + isbn
    return invalid('Enter a DOI or a valid ISBN-10 or ISBN-13.', 'أدخل معرّف DOI أو ISBN صالحًا من ١٠ أو ١٣ رقمًا.')
  }),
  transform(
    300,
    'التحقق من مراجع الحواشي',
    'Read[^1] and[^2].\n\n[^1]: One',
    'Missing definitions: 2\nUnused definitions: —',
    (value) => {
      const reported = new Set<string>()
      const definitions = new Set<string>()
      for (const line of allLines(value)) {
        const prefix = /^ {0,3}\[\^([^\]]+)\]:/.exec(line)
        if (prefix) definitions.add(prefix[1])
        else for (const match of line.matchAll(/\[\^([^\]]+)\]/g)) reported.add(match[1])
      }
      const missing = [...reported].filter((id) => !definitions.has(id))
      const unused = [...definitions].filter((id) => !reported.has(id))
      return (
        'Missing definitions: ' + (missing.join(', ') || '—') + '\nUnused definitions: ' + (unused.join(', ') || '—')
      )
    },
  ),
  transform(301, 'إزالة التشكيل العربي', 'عَرَبِيّ', 'عربي', (value) =>
    value.replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e4\u06e7-\u06e8\u06ea-\u06ed]/g, ''),
  ),
  transform(302, 'توحيد أشكال الحروف العربية', 'ألف إبرة آية يحيى', 'الف ابرة اية يحيي', (value) =>
    value
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ـ/g, ''),
  ),
  rowPair(
    303,
    'تحويل الأرقام العربية والغربية',
    [
      input('1 plus ٢ equals ۳'),
      choice(p('Digit set', 'مجموعة الأرقام'), [
        ['western', 'Western 0–9', 'غربية 0–9'],
        ['arabic', 'Arabic-Indic', 'عربية ٠–٩'],
        ['eastern', 'Eastern Arabic-Indic', 'عربية شرقية ۰–۹'],
      ]),
    ],
    ([value, mode]) =>
      value.replace(/[0-9٠-٩۰-۹]/g, (char) => {
        const n = char.charCodeAt(0) & 15
        return mode === 'western' ? String(n) : String.fromCharCode((mode === 'arabic' ? 0x660 : 0x6f0) + n)
      }),
    '1 plus 2 equals 3',
  ),
  transform(304, 'نقل الحروف العربية إلى اللاتينية', 'كِتاب', 'kitāb', (value) =>
    chars(value)
      .map((char, i, all) => (char === 'ّ' ? (arabicLetters[all[i - 1]] ?? '') : (arabicLetters[char] ?? char)))
      .join(''),
  ),
  transform(306, 'فحص محارف الاتجاه الثنائي', 'a\u202eb\u202c', '2\tU+202E\n4\tU+202C', (value) =>
    runeMatches(value, /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu),
  ),
  transform(310, 'تحويل إلى أبجدية الناتو الصوتية', 'OK-2', 'Oscar Kilo - 2', (value) =>
    chars(value.toUpperCase())
      .map((char) => nato[char.charCodeAt(0) - 65] ?? (char === ' ' ? '/' : char))
      .join(' '),
  ),
  transform(312, 'تحويل الأرقام الرومانية', 'MCMXCIX', '1999', (value) => {
    const normalized = value.trim().toUpperCase()
    if (/^\d+$/.test(normalized)) return roman(integer(normalized))
    if (!/^[IVXLCDM]{1,15}$/.test(normalized)) invalid()
    const values: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }
    const sum = chars(normalized).reduce(
      (total, char, i) => total + (values[char] < (values[normalized[i + 1]] ?? 0) ? -values[char] : values[char]),
      0,
    )
    if (sum < 1 || sum > 3999 || roman(sum) !== normalized)
      invalid('Enter a canonical Roman numeral.', 'أدخل رقمًا رومانيًا بالصيغة القياسية.')
    return String(sum)
  }),
  transform(313, 'تقدير مقاطع الكلمات الإنجليزية', 'running fast', 'running\t2\nfast\t1\nTotal: 3', (value) => {
    const counts = englishWords(value).map((word) => [word, syllables(word)] as const)
    return (
      counts.map(([word, count]) => word + '\t' + count).join('\n') +
      '\nTotal: ' +
      counts.reduce((sum, [, count]) => sum + count, 0)
    )
  }),
  transform(314, 'إزالة علامات التشكيل من الحروف اللاتينية', 'Café مع جِدّة', 'Cafe مع جِدّة', (value) =>
    value
      .normalize('NFD')
      .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
      .normalize('NFC'),
  ),
  transform(
    315,
    'إنشاء مسرد مصطلحات',
    'zebra = a striped animal\nAsphalt = a road surface',
    'Asphalt\t a road surface\nzebra\t a striped animal',
    (value) =>
      itemList(value)
        .map((line) => {
          const index = line.indexOf('=')
          if (index < 1) invalid('Enter one term = definition per line.', 'أدخل مصطلحًا = تعريفًا لكل سطر.')
          return line.slice(0, index).trim() + '\t ' + line.slice(index + 1).trim()
        })
        .sort((a, b) => a.localeCompare(b, 'en'))
        .join('\n'),
  ),
  rowPair(
    316,
    'التحقق من تغطية مصطلحات المسرد',
    [
      input('The browser can open a document.'),
      block(p('Required glossary terms', 'مصطلحات المسرد المطلوبة'), 'browser\nplatform'),
    ],
    ([value, terms]) =>
      itemList(terms)
        .map((term) => term + '\t' + termMatches(value, term))
        .join('\n'),
    'browser\t1\nplatform\t0',
  ),
  rowPair(
    317,
    'محاذاة الأسطر بلغتين',
    [
      block(p('First language (one segment per line)', 'اللغة الأولى (مقطع لكل سطر)'), 'Hello\nGoodbye'),
      block(p('Second language (one segment per line)', 'اللغة الثانية (مقطع لكل سطر)'), 'مرحبًا\nوداعًا'),
    ],
    ([first, second]) => {
      const left = allLines(first)
      const right = allLines(second)
      return Array.from(
        { length: Math.max(left.length, right.length) },
        (_, i) => i + 1 + '\t' + (left[i] ?? '') + '\t' + (right[i] ?? ''),
      ).join('\n')
    },
    '1\tHello\tمرحبًا\n2\tGoodbye\tوداعًا',
  ),
  rowPair(
    320,
    'التحقق من اكتمال مفاتيح الترجمة',
    [
      block(p('Source JSON', 'ملف JSON الأصلي'), '{"menu":{"open":"Open","close":"Close"}}'),
      block(p('Translated JSON', 'ملف JSON المترجم'), '{"menu":{"open":"افتح"},"extra":"مثال"}'),
    ],
    ([first, second]) => {
      const source = new Map(flattenKeys(parseObject(first)))
      const target = new Map(flattenKeys(parseObject(second)))
      return asJson({
        missing: [...source.keys()].filter((key) => !target.has(key)),
        extra: [...target.keys()].filter((key) => !source.has(key)),
      })
    },
    '{\n  "missing": [\n    "menu/close"\n  ],\n  "extra": [\n    "extra"\n  ]\n}',
  ),
  rowPair(
    321,
    'كشف اختلاف العناصر النائبة في الترجمة',
    [
      block(p('Source string', 'النص الأصلي'), 'Hello {name}: %s'),
      block(p('Translation', 'الترجمة'), 'مرحبًا {user}: %s'),
    ],
    ([first, second]) => {
      const placeholders = (value: string) => summarize(value.match(/\{[\w.-]+\}|%\d*\$?[sdif]|\$\{[\w.-]+\}/g) ?? [])
      const source = new Map(placeholders(first))
      const target = new Map(placeholders(second))
      return [...new Set([...source.keys(), ...target.keys()])]
        .filter((key) => source.get(key) !== target.get(key))
        .map((key) => key + '\t' + (source.get(key) ?? 0) + ' → ' + (target.get(key) ?? 0))
        .join('\n')
    },
    '{name}\t1 → 0\n{user}\t0 → 1',
  ),
  rowPair(
    322,
    'معاينة قواعد الجمع حسب اللغة',
    [languageField, decimal(p('Quantity', 'الكمية'), 1)],
    ([locale, qty]) => new Intl.PluralRules(locale).select(number(qty)),
    'one',
  ),
  rowPair(
    323,
    'معاينة تنسيق الأرقام حسب اللغة',
    [languageField, decimal(p('Number', 'الرقم'), 12345.67)],
    ([locale, value]) => new Intl.NumberFormat(locale, { maximumFractionDigits: 12 }).format(number(value)),
    '12,345.67',
  ),
  rowPair(
    324,
    'معاينة تنسيق التاريخ حسب اللغة',
    [languageField, text(p('Date (YYYY-MM-DD)', 'التاريخ (سنة-شهر-يوم)'), '2026-11-28')],
    ([locale, value]) => {
      const date = new Date(value + 'T12:00:00Z')
      if (!/^\d{4}-\d\d-\d\d$/.test(value) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value)
        invalid()
      return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(date)
    },
    'November 28, 2026',
  ),
]
