import {
  aboveZero,
  between,
  block,
  choice,
  decimal,
  escapeMarkup,
  format,
  integer,
  invalid,
  itemList,
  number,
  numbers,
  operation,
  pair,
  svg,
  text,
  type FieldSpec,
  type Operation,
} from './model'

const p = pair
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const n = (en: string, ar: string, sample: number, whole = false) => decimal(p(en, ar), sample, whole)
const tool = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  run: Parameters<typeof operation>[4],
  expected: Operation['expected'],
  desc?: Operation['description'],
) => operation(id, ar, 'education', fields, run, expected, desc)
const radians = (value: number) => (value * Math.PI) / 180
const degrees = (value: number) => (value * 180) / Math.PI

function probability(value: number) {
  return format(Math.min(1, Math.max(0, value)), 7)
}
function logGamma(x: number): number {
  const coefficients = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.5073432786869,
    -0.1385710952657201, 9.984369578019572e-6, 1.5056327351493116e-7,
  ]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x)
  const z = x - 1,
    t = z + 7.5
  const sum = coefficients.reduce((result, value, i) => result + value / (z + i + 1), 0.9999999999998099)
  return (z + 0.5) * Math.log(t) - t + Math.log(sum) + 0.5 * Math.log(2 * Math.PI)
}
const guard = (x: number) => (Math.abs(x) >= 1e-30 ? x : Math.sign(x || 1) * 1e-30)
function betaFraction(a: number, b: number, x: number) {
  let c = 1
  let d = 1 / guard(1 - ((a + b) * x) / (a + 1))
  let result = d
  for (let m = 1; m <= 500; m++) {
    const even = 2 * m
    const numerator = (m * (b - m) * x) / ((a + even - 1) * (a + even))
    d = 1 / guard(1 + numerator * d)
    c = guard(1 + numerator / c)
    result *= d * c
    const next = (-(a + m) * (a + b + m) * x) / ((a + even) * (a + even + 1))
    d = 1 / guard(1 + next * d)
    c = guard(1 + next / c)
    result *= d * c
    if (Math.abs(d * c - 1) < 1e-13) return result
  }
  return invalid('The probability calculation did not converge.', 'لم يتقارب حساب الاحتمال.')
}
function beta(a: number, b: number, x: number): number {
  if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1
  if (x > (a + 1) / (a + b + 2)) return 1 - beta(b, a, 1 - x)
  return (
    (Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x)) *
      betaFraction(a, b, x)) /
    a
  )
}
function gammaTail(a: number, x: number) {
  if (!x) return 1
  const scale = Math.exp(a * Math.log(x) - x - logGamma(a))
  if (x < a + 1) {
    let term = 1 / a,
      sum = term
    for (let i = 1; i <= 2000; i++) {
      term *= x / (a + i)
      sum += term
      if (Math.abs(term) <= Math.abs(sum) * 1e-13) return 1 - scale * sum
    }
  } else {
    let b = x + 1 - a,
      c = 1e30,
      d = 1 / b
    let result = d
    for (let i = 1; i <= 2000; i++) {
      const num = -i * (i - a)
      b += 2
      d = 1 / guard(num * d + b)
      c = guard(b + num / c)
      result *= c * d
      if (Math.abs(c * d - 1) < 1e-13) return scale * result
    }
  }
  return invalid('The probability calculation did not converge.', 'لم يتقارب حساب الاحتمال.')
}
function sampleStats(values: number[]) {
  if (values.length < 2) invalid('Provide at least two observations per sample.', 'أدخل ملاحظتين على الأقل لكل عينة.')
  const center = values.reduce((sum, x) => sum + x, 0) / values.length
  const variance = values.reduce((sum, x) => sum + (x - center) ** 2, 0) / (values.length - 1)
  return [center, variance / values.length]
}

function polynomial(coefficients: number[]): number[] {
  const evaluate = (x: number) => coefficients.reduce((y, c) => y * x + c, 0)
  if (coefficients.length === 2) return [-coefficients[1] / coefficients[0]]
  const limit = 1 + Math.max(...coefficients.slice(1).map((x) => Math.abs(x / coefficients[0])))
  const critical = polynomial(coefficients.slice(0, -1).map((c, i) => c * (coefficients.length - i - 1)))
  const bounds = [-limit, ...critical.filter((x) => Math.abs(x) < limit), limit]
  const roots = critical.filter(
    (x) => Math.abs(evaluate(x)) < 1e-11 * coefficients.reduce((y, c) => y * Math.abs(x) + Math.abs(c), 0),
  )
  for (let i = 1; i < bounds.length; i++) {
    let lo = bounds[i - 1],
      hi = bounds[i]
    const sign = Math.sign(evaluate(lo))
    if (!sign || sign === Math.sign(evaluate(hi))) continue
    for (let j = 0; j < 90; j++) {
      const mid = (lo + hi) / 2
      if (Math.sign(evaluate(mid)) === sign) lo = mid
      else hi = mid
    }
    roots.push((lo + hi) / 2)
  }
  return roots
    .sort((x, y) => x - y)
    .filter((x, i, previous) => i === 0 || Math.abs(x - previous[i - 1]) > 1e-6 * Math.max(1, Math.abs(x)))
}

function points(value: string, dimensions: number) {
  const parsed = itemList(value).map(numbers)
  if (parsed.length === 0 || parsed.length > 1000 || parsed.some((coords) => coords.length !== dimensions))
    invalid('Enter up to 1,000 coordinate rows with the same dimensions.', 'أدخل حتى ١٠٠٠ صف إحداثيات بالأبعاد نفسها.')
  return parsed
}
const colorBand = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white']
const tolerances = new Map([
  ['brown', 1],
  ['red', 2],
  ['green', 0.5],
  ['blue', 0.25],
  ['violet', 0.1],
  ['gray', 0.05],
  ['gold', 5],
  ['silver', 10],
  ['none', 20],
])
const ppm = new Map([
  ['black', 250],
  ['brown', 100],
  ['red', 50],
  ['orange', 15],
  ['yellow', 25],
  ['green', 20],
  ['blue', 10],
  ['violet', 5],
  ['gray', 1],
])

type Size = { width: number; height: number }
const paper = choice(p('Paper size', 'حجم الورق'), [
  ['a4', 'A4', 'A4'],
  ['letter', 'US Letter', 'ليتر أمريكي'],
])
const pageSize = (size: string): Size => (size === 'a4' ? { width: 210, height: 297 } : { width: 215.9, height: 279.4 })
function printable(content: string, width: number, height: number, filename: string) {
  const drawing = svg('<rect width="100%" height="100%" fill="#fff"/>' + content, width, height, filename + '.svg')
  const sized = drawing.text!.replace(
    'width="' + width + '" height="' + height + '"',
    'width="' + width + 'mm" height="' + height + 'mm"',
  )
  return {
    ...drawing,
    text: filename + '.svg',
    file: { name: filename + '.svg', blob: new Blob([sized], { type: 'image/svg+xml' }) },
  }
}
function pathSegments(parts: string[], color = '#91a2bc', width = 0.2) {
  return '<path d="' + parts.join(' ') + '" stroke="' + color + '" stroke-width="' + width + '" fill="none"/>'
}
function paperDrawing(size: string, gapValue: string, kind: 'horizontal' | 'graph' | 'staff') {
  const gap = between(number(gapValue), 1.5, 30)
  const { width, height } = pageSize(size)
  const padding = 12
  const horizontal: string[] = [],
    vertical: string[] = []
  for (let y = padding; y <= height - padding; y += gap) {
    if (
      kind !== 'staff' ||
      (Math.round((y - padding) / gap) % 8 < 5 &&
        y + Math.max(0, 4 - (Math.round((y - padding) / gap) % 8)) * gap <= height - padding)
    )
      horizontal.push('M' + padding + ' ' + y + 'H' + (width - padding))
  }
  if (kind === 'graph')
    for (let x = padding; x <= width - padding; x += gap)
      vertical.push('M' + x + ' ' + padding + 'V' + (padding + (horizontal.length - 1) * gap))
  if (kind === 'horizontal') vertical.push('M25 ' + padding + 'V' + (height - padding))
  return printable(
    pathSegments(horizontal, kind === 'staff' ? '#20232b' : '#8295b1') +
      pathSegments(vertical, kind === 'horizontal' ? '#9d415a' : '#8295b1'),
    width,
    height,
    kind === 'horizontal' ? 'notebook-paper' : kind === 'staff' ? 'music-staff-paper' : 'graph-paper',
  )
}
const layoutDesc = p(
  'Download a measurement-scale SVG for printing at 100% or Actual size.',
  'نزّل SVG بمقياس حقيقي للطباعة بنسبة ١٠٠٪ أو بالحجم الفعلي.',
)
const unitMap = {
  kg: [1, 0, 0],
  g: [1, 0, 0],
  lb: [1, 0, 0],
  m: [0, 1, 0],
  km: [0, 1, 0],
  cm: [0, 1, 0],
  ft: [0, 1, 0],
  s: [0, 0, 1],
  min: [0, 0, 1],
  h: [0, 0, 1],
  Hz: [0, 0, -1],
  N: [1, 1, -2],
  J: [1, 2, -2],
  W: [1, 2, -3],
  Pa: [1, -1, -2],
}
function dimensions(formula: string) {
  const reduced = [0, 0, 0]
  for (const [index, part] of formula.replace(/\s+/g, '').split('/').entries()) {
    if (index > 1 || !part)
      invalid('Use unit products and at most one slash.', 'استخدم ضرب الوحدات وشرطة قسمة واحدة على الأكثر.')
    for (const factor of part.split(/[*·]/)) {
      if (factor === '1') continue
      const match = /^([a-zA-Z]+)(?:\^([-+]?\d{1,2}))?$/.exec(factor)
      if (!match || !Object.hasOwn(unitMap, match[1]))
        invalid(
          'Use recognized units such as kg, m, s, N, J, or Pa.',
          'استخدم وحدات معروفة مثل kg أو m أو s أو N أو J أو Pa.',
        )
      unitMap[match[1] as keyof typeof unitMap].forEach(
        (power, i) => (reduced[i] += power * Number(match[2] ?? 1) * (index ? -1 : 1)),
      )
    }
  }
  return reduced
}
function canonical(powers: number[]) {
  return (
    powers
      .map((power, i) => (power ? ['kg', 'm', 's'][i] + (power === 1 ? '' : '^' + power) : ''))
      .filter(Boolean)
      .join('·') || '1'
  )
}
const coordinates = b('Coordinate rows (x, y)', 'صفوف الإحداثيات (س، ص)', '1,2\n3,5')
const worksheetGap = (sample: number) => n('Line spacing (mm)', 'تباعد الخطوط (مم)', sample)

export const operations: Operation[] = [
  tool(
    591,
    'إيجاد الجذور الحقيقية لمتعدد الحدود',
    [f('Coefficients highest degree first', 'المعاملات بدءًا بأعلى أس', '1, -6, 11, -6')],
    ([value]) => {
      const coefficients = numbers(value)
      if (coefficients.length < 2 || coefficients.length > 9 || !coefficients[0])
        invalid('Use degree 1 to 8 and a nonzero leading coefficient.', 'استخدم درجة من ١ إلى ٨ ومعاملاً أول غير صفري.')
      const roots = polynomial(coefficients)
      return roots.length ? roots.map((x) => format(Math.abs(x) < 1e-13 ? 0 : x, 8)).join('\n') : '∅'
    },
    '1\n2\n3',
    p(
      'Approximate distinct real roots for a polynomial of degree 1–8.',
      'قرّب الجذور الحقيقية المميزة لمتعدد حدود درجته من ١ إلى ٨.',
    ),
  ),
  tool(
    622,
    'حاسبة اختبار ت لعينتين مستقلتين',
    [b('Sample A', 'العينة أ', '1,2,3'), b('Sample B', 'العينة ب', '2,3,4')],
    ([x, y]) => {
      const a = numbers(x),
        b = numbers(y)
      const [meanA, va] = sampleStats(a),
        [meanB, vb] = sampleStats(b)
      if (va + vb === 0)
        invalid('At least one sample must have nonzero variance.', 'يلزم تباين غير صفري في عينة واحدة على الأقل.')
      const statistic = (meanA - meanB) / Math.sqrt(va + vb)
      const df = (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1))
      return (
        't = ' +
        format(statistic, 7) +
        '\ndf = ' +
        format(df, 7) +
        '\np (two-sided) = ' +
        probability(beta(df / 2, 0.5, df / (df + statistic ** 2)))
      )
    },
    't = -1.224745\ndf = 4\np (two-sided) = 0.2878641',
    p(
      'Calculate Welch’s two-sided t-test for two independent samples.',
      'احسب اختبار ويلش ثنائي الطرف لعينتين مستقلتين.',
    ),
  ),
  tool(
    623,
    'اختبار كاي تربيع لحسن المطابقة',
    [b('Observed counts', 'الأعداد المرصودة', '12, 8'), b('Expected counts', 'الأعداد المتوقعة', '10, 10')],
    ([x, y]) => {
      const a = numbers(x),
        b = numbers(y)
      if (
        a.length !== b.length ||
        a.length < 2 ||
        a.length > 1000 ||
        a.some((x) => !Number.isSafeInteger(x) || x < 0) ||
        b.some((x) => x <= 0)
      )
        invalid()
      const total = a.reduce((sum, v) => sum + v, 0),
        predicted = b.reduce((sum, v) => sum + v, 0)
      if (Math.abs(total - predicted) > 1e-8 * total)
        invalid('Observed and expected totals must match.', 'يجب أن يتساوى المجموع المرصود والمتوقع.')
      const chi = a.reduce((sum, value, i) => sum + (value - b[i]) ** 2 / b[i], 0),
        df = a.length - 1
      return (
        'χ² = ' +
        format(chi) +
        '\ndf = ' +
        df +
        '\np = ' +
        probability(gammaTail(df / 2, chi / 2)) +
        (b.some((value) => value < 5) ? '\nExpected counts below 5 can make this approximation unreliable.' : '')
      )
    },
    'χ² = 0.8\ndf = 1\np = 0.3710934',
  ),
  tool(
    648,
    'التحقق من اختصار أبعاد الوحدات',
    [f('Expression (e.g. kg*m/s^2)', 'التعبير مثل kg*m/s^2', 'kg*m/s^2'), f('Expected unit', 'الوحدة المتوقعة', 'N')],
    ([given, target]) => {
      const a = canonical(dimensions(given)),
        b = canonical(dimensions(target))
      return given + ' → ' + a + '\n' + target + ' → ' + b + '\n' + (a === b ? '✓' : '✕')
    },
    'kg*m/s^2 → kg·m·s^-2\nN → kg·m·s^-2\n✓',
    p(
      'Compare mass, length and time dimensions. Unit scale factors are omitted.',
      'قارن أبعاد الكتلة والطول والزمن دون معاملات التحويل.',
    ),
  ),
  tool(
    793,
    'فك ترميز ألوان المقاومات',
    [f('Band colors in order, separated by spaces', 'ألوان الحلقات بالترتيب مفصولة بمسافات', 'brown black red gold')],
    ([value]) => {
      const colors = value.toLowerCase().trim().split(/\s+/)
      if (colors.length < 4 || colors.length > 6) invalid()
      const significant = colors.slice(0, colors.length === 4 ? 2 : 3).map((color) => colorBand.indexOf(color))
      const multiplierColor = colors[significant.length]
      const multiplier =
        multiplierColor === 'gold' ? -1 : multiplierColor === 'silver' ? -2 : colorBand.indexOf(multiplierColor)
      const tolerance = tolerances.get(colors[significant.length + 1])
      const temperature = colors.length === 6 ? ppm.get(colors[5]) : undefined
      if (
        significant.some((digit) => digit < 0) ||
        !significant[0] ||
        (multiplier === -1 && multiplierColor !== 'gold') ||
        tolerance === undefined ||
        (colors.length === 6 && temperature === undefined)
      )
        invalid()
      return (
        format(Number(significant.join('')) * 10 ** multiplier) +
        ' Ω ±' +
        tolerance +
        '%' +
        (temperature === undefined ? '' : '\n' + temperature + ' ppm/K')
      )
    },
    '1000 Ω ±5%',
  ),
  tool(
    802,
    'حل أضلاع المثلث وزواياه',
    [
      choice(p('Known quantities', 'الكميات المعروفة'), [
        ['sss', 'Sides a, b, c', 'الأضلاع أ، ب، ج'],
        ['sas', 'Sides a and b, angle C', 'الضلعان أ وب والزاوية ج'],
        ['asa', 'Angles A and B, side c', 'الزاويتان أ وب والضلع ج'],
      ]),
      f('Three values in that order', 'القيم الثلاث بالترتيب نفسه', '3, 4, 5'),
    ],
    ([mode, values]) => {
      const input = numbers(values)
      if (input.length !== 3) invalid()
      const [x, y, z] = input.map(aboveZero)
      let a = x,
        b = y,
        c = z
      if (mode === 'sas') {
        if (z >= 180) invalid()
        c = Math.sqrt((a - b) ** 2 + 4 * a * b * Math.sin(radians(z / 2)) ** 2)
      } else if (mode === 'asa') {
        const angle = 180 - x - y
        if (angle <= 0) invalid()
        a = (c * Math.sin(radians(x))) / Math.sin(radians(angle))
        b = (c * Math.sin(radians(y))) / Math.sin(radians(angle))
      }
      if (a + b <= c || a + c <= b || b + c <= a) invalid('The sides cannot form a triangle.', 'الأضلاع لا تكوّن مثلثًا.')
      const opposite = (side: number, first: number, second: number) =>
        degrees(Math.acos(Math.max(-1, Math.min(1, (first ** 2 + second ** 2 - side ** 2) / (2 * first * second)))))
      return (
        'a, b, c: ' +
        [a, b, c].map((v) => format(v, 8)).join(', ') +
        '\nA, B, C: ' +
        [opposite(a, b, c), opposite(b, a, c), opposite(c, a, b)].map((v) => format(v, 7) + '°').join(', ')
      )
    },
    'a, b, c: 3, 4, 5\nA, B, C: 36.8699°, 53.1301°, 90°',
  ),
  {
    ...tool(
      823,
      'محول الإطار الإحداثي الهندسي ثنائي الأبعاد',
      [
        coordinates,
        f('New origin (x, y) in the old frame', 'الأصل الجديد في الإطار القديم (س، ص)', '1,2'),
        n('New axes rotation (degrees CCW)', 'دوران المحاور الجديدة عكس عقارب الساعة بالدرجات', 90),
      ],
      ([rows, center, rotation]) => {
        const [[x0, y0]] = points(center, 2),
          r = radians(number(rotation))
        return points(rows, 2)
          .map(([x, y]) => {
            const dx = x - x0,
              dy = y - y0
            return [dx * Math.cos(r) + dy * Math.sin(r), dy * Math.cos(r) - dx * Math.sin(r)]
              .map((v) => format(v, 9))
              .join(', ')
          })
          .join('\n')
      },
      '0, 0\n3, -2',
    ),
    category: 'general',
  },
  {
    ...tool(
      824,
      'حاسبة الصندوق المحيط بمجموعة نقاط',
      [b('Coordinate rows (x, y or x, y, z)', 'صفوف الإحداثيات (س، ص أو س، ص، ع)', '-1,4,7\n2,2,5')],
      ([value]) => {
        const first = numbers(itemList(value)[0] ?? ''),
          rows = points(value, between(first.length, 2, 3))
        const min = first.map((_, i) => Math.min(...rows.map((row) => row[i])))
        const max = first.map((_, i) => Math.max(...rows.map((row) => row[i])))
        return (
          'Min: ' +
          min.join(', ') +
          '\nMax: ' +
          max.join(', ') +
          '\nSize: ' +
          max.map((x, i) => format(x - min[i])).join(', ')
        )
      },
      'Min: -1, 2, 5\nMax: 2, 4, 7\nSize: 3, 2, 2',
    ),
    category: 'general',
  },
  operation(
    855,
    'مولد بطاقة قياس طول القدم',
    'general',
    [paper, n('Guide length (mm)', 'طول الدليل بالملليمتر', 260, true)],
    ([size, length]) => {
      const { width, height } = pageSize(size),
        limit = between(integer(length), 100, Math.floor(height - 24))
      const guide: string[] = []
      const labels: string[] = []
      for (let i = 0; i <= limit; i++) {
        guide.push('M50 ' + (12 + i) + 'h' + (i % 10 === 0 ? 10 : i % 5 === 0 ? 6 : 3))
        if (i % 10 === 0) labels.push('<text x="63" y="' + (13 + i) + '" font-size="3">' + i + ' mm</text>')
      }
      return printable(
        pathSegments(['M20 12h90', 'M50 12V' + (12 + limit), ...guide], '#191b23', 0.3) +
          labels.join('') +
          '<text x="120" y="20" font-size="4">Heel at zero</text><text x="120" y="29" font-size="3">Print at 100%</text>',
        width,
        height,
        'foot-measuring-card',
      )
    },
    'foot-measuring-card.svg',
    layoutDesc,
  ),
  operation(
    875,
    'مولد مسطرة وأدلة قياس قابلة للطباعة',
    'general',
    [paper, n('Ruler length (mm)', 'طول المسطرة بالملليمتر', 150, true)],
    ([size, length]) => {
      const { width, height } = pageSize(size),
        limit = between(integer(length), 20, Math.floor(width - 24))
      const marks: string[] = ['M12 20h' + limit],
        labels: string[] = []
      for (let i = 0; i <= limit; i++) {
        marks.push('M' + (12 + i) + ' 20v' + (i % 10 === 0 ? 8 : i % 5 === 0 ? 6 : 3))
        if (i % 10 === 0)
          labels.push(
            '<text text-anchor="middle" x="' +
              (12 + i) +
              '" y="33" font-size="3">' +
              escapeMarkup(String(i)) +
              '</text>',
          )
      }
      return printable(
        pathSegments(marks, '#20232b', 0.2) +
          labels.join('') +
          '<text x="12" y="39" font-size="3">mm · Print at 100%</text>',
        width,
        height,
        'printable-ruler',
      )
    },
    'printable-ruler.svg',
    layoutDesc,
  ),
  operation(
    970,
    'مولد ورق دفتر للطباعة',
    'design',
    [paper, worksheetGap(7)],
    ([size, gap]) => paperDrawing(size, gap, 'horizontal'),
    'notebook-paper.svg',
    layoutDesc,
  ),
  operation(
    971,
    'مولد ورق رسم بياني للطباعة',
    'design',
    [paper, worksheetGap(5)],
    ([size, gap]) => paperDrawing(size, gap, 'graph'),
    'graph-paper.svg',
    layoutDesc,
  ),
  operation(
    972,
    'مولد ورق مدرج موسيقي للطباعة',
    'design',
    [paper, worksheetGap(2)],
    ([size, gap]) => paperDrawing(size, gap, 'staff'),
    'music-staff-paper.svg',
    layoutDesc,
  ),
]
