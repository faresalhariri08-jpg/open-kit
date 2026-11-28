import {
  aboveZero,
  between,
  block,
  calculation,
  choice,
  decimal,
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
  type Operation,
} from './model'

const p = pair
const c = (
  id: number,
  ar: string,
  fields: Parameters<typeof calculation>[3],
  fn: Parameters<typeof calculation>[4],
  expected: number | string,
  unit = '',
) => calculation(id, ar, 'education', fields, fn, expected, unit)
const f = (name: string, ar: string, sample: string) => text(p(name, ar), sample)
const n = (name: string, ar: string, sample: number, int = false) => decimal(p(name, ar), sample, int)
const series = (sample: string) =>
  block(p('Numbers separated by commas or spaces', 'أرقام تفصلها فواصل أو مسافات'), sample)
const one = (id: number, ar: string, sample: string, fn: (v: number[]) => string | number, expected: string | number) =>
  operation(id, ar, 'education', [series(sample)], ([value]) => String(fn(numbers(value))), String(expected))
const safeWhole = (value: number, min = 0, max = 1_000_000) =>
  Number.isSafeInteger(value) ? between(value, min, max) : invalid('Enter a whole number.', 'أدخل عددًا صحيحًا.')

type Formula = (x: number) => number
const functions = new Map<string, (v: number) => number>([
  ['sin', Math.sin],
  ['cos', Math.cos],
  ['tan', Math.tan],
  ['ln', Math.log],
  ['log', Math.log10],
  ['sqrt', Math.sqrt],
  ['abs', Math.abs],
  ['exp', Math.exp],
  ['floor', Math.floor],
  ['ceil', Math.ceil],
  ['asin', Math.asin],
  ['acos', Math.acos],
  ['atan', Math.atan],
])
function expression(input: string): Formula {
  const source = input.toLowerCase().trim().replaceAll('×', '*').replaceAll('÷', '/').replaceAll('π', 'pi')
  if (source.length > 512) invalid('Use a formula up to 512 characters.', 'استخدم صيغة لا تتجاوز ٥١٢ محرفًا.')
  const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[+\-*/^()%]|\S/g) ?? []
  let i = 0
  function primary(): Formula {
    const token = tokens[i++]
    if (token === '(') {
      const inner = binary(0)
      if (tokens[i++] !== ')') invalid('Close each pair of parentheses.', 'أغلق كل زوج من الأقواس.')
      return inner
    }
    if (token === 'x') return (x) => x
    if (token === 'pi') return () => Math.PI
    if (token === 'e') return () => Math.E
    if (token && /^(?:\d|\.)/.test(token)) {
      const value = number(token)
      return () => value
    }
    const fn = functions.get(token)
    if (fn && tokens[i] === '(') {
      const inner = primary()
      return (x) => fn(inner(x))
    }
    return invalid(
      'Use numbers, x, pi, e, arithmetic, or supported functions such as sqrt and sin.',
      'استخدم الأرقام أو x أو pi أو e أو العمليات الحسابية أو الدوال مثل sqrt وsin.',
    )
  }
  const precedence = new Map([
    ['+', 1],
    ['-', 1],
    ['*', 2],
    ['/', 2],
    ['%', 2],
    ['^', 4],
  ])
  function binary(min: number): Formula {
    const symbol = tokens[i]
    let left: Formula
    if (symbol === '+' || symbol === '-') {
      i++
      const sub = binary(3)
      left = (x) => (symbol === '-' ? -sub(x) : sub(x))
    } else left = primary()
    while (i < tokens.length) {
      const symbol = tokens[i]
      const weight = precedence.get(symbol) ?? 0
      if (weight <= min) break
      i++
      const first = left
      const second = binary(symbol === '^' ? weight - 1 : weight)
      left = (x) => {
        const a = first(x)
        const b = second(x)
        switch (symbol) {
          case '+':
            return a + b
          case '-':
            return a - b
          case '*':
            return a * b
          case '/':
            return a / b
          case '%':
            return a % b
          default:
            return a ** b
        }
      }
    }
    return left
  }
  const result = binary(0)
  if (i !== tokens.length) invalid('Check the operators and parentheses.', 'تحقق من العمليات والأقواس.')
  return result
}
function gcd(a: bigint, b: bigint) {
  if (a < 0n) a = -a
  if (b < 0n) b = -b
  while (b) [a, b] = [b, a % b]
  return a
}
function big(value: string) {
  if (!/^[+-]?\d{1,500}$/.test(value.trim()))
    invalid('Enter a whole number up to 500 digits.', 'أدخل عددًا صحيحًا حتى ٥٠٠ رقم.')
  return BigInt(value.trim())
}
function fraction(value: string): [bigint, bigint] {
  const [top, bottom = '1', ...remaining] = value.trim().split('/')
  if (remaining.length) invalid()
  const denominator = big(bottom)
  if (denominator === 0n) invalid('Denominator must be nonzero.', 'يجب ألا يساوي المقام صفرًا.')
  const numerator = big(top)
  return denominator < 0n ? [-numerator, -denominator] : [numerator, denominator]
}
function fractional(a: bigint, b: bigint) {
  if (!b) invalid('Cannot divide by zero.', 'القسمة على صفر غير معرّفة.')
  const d = gcd(a, b) * (b < 0n ? -1n : 1n)
  return b / d === 1n ? String(a / d) : a / d + '/' + b / d
}
function factorial(value: number) {
  let result = 1n
  for (let n = 2; n <= value; n++) result *= BigInt(n)
  return result
}
function mean(values: number[]) {
  return values.reduce((sum, item) => sum + item, 0) / values.length
}
function variance(values: number[], delta: number) {
  const center = mean(values)
  return values.reduce((sum, item) => sum + (item - center) ** 2, 0) / aboveZero(values.length - delta)
}
function ascending(values: number[]) {
  return [...values].sort((a, b) => a - b)
}
function quantile(sorted: number[], fraction: number) {
  const index = between(fraction, 0, 1) * (sorted.length - 1)
  const lo = Math.floor(index)
  const hi = Math.ceil(index)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (index - lo)
}
function matrix(value: string) {
  const rows = itemList(value).map(numbers)
  if (!rows.length || rows.length > 30 || rows[0].length > 30 || !rows.every((row) => row.length === rows[0].length)) {
    invalid(
      'Enter a rectangular matrix up to 30 by 30, one row per line.',
      'أدخل مصفوفة مستطيلة حتى ٣٠ × ٣٠، صف لكل سطر.',
    )
  }
  return rows
}
const matrixResult = (matrix: number[][]) => matrix.map((row) => row.map((value) => format(value)).join(' ')).join('\n')
function eliminate(source: number[][], columns: number) {
  const rows = source.map((row) => [...row])
  let pivot = 0
  let det = 1
  for (let col = 0; col < columns && pivot < rows.length; col++) {
    let next = pivot
    for (let i = pivot + 1; i < rows.length; i++) if (Math.abs(rows[i][col]) > Math.abs(rows[next][col])) next = i
    if (Math.abs(rows[next][col]) < 1e-12) continue
    if (next !== pivot) {
      const old = rows[pivot]
      rows[pivot] = rows[next]
      rows[next] = old
      det = -det
    }
    const scale = rows[pivot][col]
    det *= scale
    rows[pivot] = rows[pivot].map((value) => value / scale)
    for (let i = 0; i < rows.length; i++) {
      if (i === pivot) continue
      const coefficient = rows[i][col]
      rows[i] = rows[i].map((value, j) => (j === col ? 0 : value - coefficient * rows[pivot][j]))
    }
    pivot++
  }
  return { rows, rank: pivot, determinant: pivot === columns ? det : 0 }
}
function samples(rows: number[][]) {
  if (rows.length < 2 || rows.some((row) => row.length !== 2))
    invalid('Enter at least two x, y pairs.', 'أدخل زوجين على الأقل من x وy.')
  const x = mean(rows.map((row) => row[0]))
  const y = mean(rows.map((row) => row[1]))
  const xx = rows.reduce((sum, [a]) => sum + (a - x) ** 2, 0)
  const yy = rows.reduce((sum, [, b]) => sum + (b - y) ** 2, 0)
  const xy = rows.reduce((sum, [a, b]) => sum + (a - x) * (b - y), 0)
  return { x, y, xx, yy, xy }
}
function chart(points: number[][], line: boolean, name: string) {
  const xs = points.map((point) => point[0])
  const ys = points.map((point) => point[1])
  const xMin = Math.min(...xs),
    xMax = Math.max(...xs)
  const yMin = Math.min(...ys),
    yMax = Math.max(...ys)
  const xAt = (x: number) => 42 + ((x - xMin) / (xMax - xMin || 1)) * 560
  const yAt = (y: number) => 260 - ((y - yMin) / (yMax - yMin || 1)) * 230
  const pixels = points.map(([x, y]) => [xAt(x).toFixed(2), yAt(y).toFixed(2)] as const)
  const data = line
    ? '<polyline fill="none" stroke="#881337" stroke-width="2" points="' +
      pixels.map((point) => point.join(',')).join(' ') +
      '"/>'
    : pixels.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#881337"/>`).join('')
  const info = `<g fill="#111" font-family="sans-serif" font-size="12"><text x="42" y="282">${format(xMin)}</text><text x="602" y="282" text-anchor="end">${format(xMax)}</text><text x="6" y="36">${format(yMax)}</text><text x="6" y="260">${format(yMin)}</text></g>`
  return {
    ...svg(
      '<rect width="640" height="300" fill="#fff"/><path d="M42 25V260H608" fill="none" stroke="#111"/>' + data + info,
      640,
      300,
      name,
    ),
    text: points.length + ' points',
  }
}
function seedSample(values: number[], count: number, seed: number) {
  const result = [...values]
  let state = seed >>> 0
  for (let i = 0; i < count; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const index = i + Math.floor((state / 4294967296) * (result.length - i))
    const previous = result[i]
    result[i] = result[index]
    result[index] = previous
  }
  return result.slice(0, count)
}
function normalCdf(z: number) {
  if (z === 0) return 0.5
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return (1 + Math.sign(z) * erf) / 2
}
const dataPair = (id: number, ar: string, fn: (rows: number[][]) => string, expected: string) =>
  operation(
    id,
    ar,
    'education',
    [block(p('x and y pairs, one per line', 'أزواج س وص، زوج لكل سطر'), '1,2\n2,4\n3,6')],
    ([input]) => fn(matrix(input)),
    expected,
  )

type Unit = readonly [symbol: string, scale: number, offset?: number]
function conversion(id: number, ar: string, units: readonly Unit[], expected: string, count = 1) {
  function unitChoice(label: [string, string], index: number) {
    return choice(
      label,
      units.map(([symbol]) => [symbol, symbol, symbol]),
      units[index][0],
    )
  }
  return operation(
    id,
    ar,
    'general',
    [n('Value', 'القيمة', count), unitChoice(['From', 'من'], 0), unitChoice(['To', 'إلى'], 1)],
    ([value, from, to]) => {
      const source = units.find(([symbol]) => symbol === from)!
      const target = units.find(([symbol]) => symbol === to)!
      const base = number(value) * source[1] + (source[2] ?? 0)
      return format((base - (target[2] ?? 0)) / target[1]) + ' ' + to
    },
    expected,
  )
}
const opSymbol = choice(p('Operation', 'العملية'), [
  ['+', 'Add', 'جمع'],
  ['-', 'Subtract', 'طرح'],
  ['*', 'Multiply', 'ضرب'],
  ['/', 'Divide', 'قسمة'],
])
const formulaInput = (sample: string) => f('Expression (use * for multiplication)', 'التعبير (استخدم * للضرب)', sample)
const matrixA = (sample: string) => block(p('Matrix rows', 'صفوف المصفوفة'), sample)
const dataMode = choice(p('Dataset', 'مجموعة البيانات'), [
  ['sample', 'Sample', 'عيّنة'],
  ['population', 'Population', 'مجتمع إحصائي'],
])

export const operations: Operation[] = [
  operation(
    576,
    'آلة حاسبة علمية',
    'education',
    [formulaInput('2^3 + sqrt(16)')],
    ([value]) => format(expression(value)(NaN)),
    '12',
    p(
      'Evaluate arithmetic and scientific functions using radians for angles.',
      'احسب التعابير الرياضية والدوال العلمية باستخدام الراديان للزوايا.',
    ),
  ),
  operation(
    577,
    'حاسبة الكسور',
    'education',
    [f('First fraction', 'الكسر الأول', '1/2'), opSymbol, f('Second fraction', 'الكسر الثاني', '1/3')],
    ([a, op, b]) => {
      const [x, y] = fraction(a)
      const [z, w] = fraction(b)
      if (op === '*') return fractional(x * z, y * w)
      if (op === '/') return fractional(x * w, y * z)
      return fractional(x * w + (op === '+' ? 1n : -1n) * y * z, y * w)
    },
    '5/6',
  ),
  operation(
    578,
    'تحويل الكسور والأعداد الكسرية',
    'education',
    [f('Fraction or mixed number', 'كسر أو عدد كسري', '7/3')],
    ([value]) => {
      const parts = value.trim().split(/\s+/)
      if (parts.length === 2) {
        const whole = big(parts[0])
        const [top, bottom] = fraction(parts[1])
        if (top < 0n || top >= bottom) invalid()
        return fractional(whole * bottom + (parts[0].startsWith('-') ? -top : top), bottom)
      }
      const [top, bottom] = fraction(value)
      const sign = top < 0n ? '-' : ''
      const abs = top < 0n ? -top : top
      const rest = abs % bottom
      return sign + abs / bottom + (rest ? ' ' + fractional(rest, bottom) : '')
    },
    '2 1/3',
  ),
  c(
    579,
    'حاسبة النسبة المئوية',
    [
      ['Percentage', 'النسبة المئوية', 25],
      ['Base value', 'القيمة الأساسية', 80],
    ],
    (rate, base) => (rate * base) / 100,
    20,
  ),
  c(
    580,
    'حاسبة التغير المئوي',
    [
      ['Original value', 'القيمة الأصلية', 80],
      ['New value', 'القيمة الجديدة', 100],
    ],
    (a, b) => ((b - a) / Math.abs(a)) * 100,
    25,
    '%',
  ),
  c(
    581,
    'حل التناسب',
    [
      ['A', 'أ', 2],
      ['B', 'ب', 3],
      ['C in A/B = C/x', 'ج في أ/ب = ج/س', 10],
    ],
    (a, b, d) => (b === 0 ? invalid() : (b * d) / a),
    15,
  ),
  operation(
    582,
    'حاسبة القاسم المشترك الأكبر',
    'education',
    [f('First integer', 'العدد الصحيح الأول', '36'), f('Second integer', 'العدد الصحيح الثاني', '60')],
    ([a, b]) => String(gcd(big(a), big(b))),
    '12',
  ),
  operation(
    583,
    'حاسبة المضاعف المشترك الأصغر',
    'education',
    [f('First integer', 'العدد الصحيح الأول', '6'), f('Second integer', 'العدد الصحيح الثاني', '8')],
    ([a, b]) => {
      const x = big(a),
        y = big(b)
      const value = x && y ? (x / gcd(x, y)) * y : 0n
      return String(value < 0n ? -value : value)
    },
    '24',
  ),
  c(
    584,
    'اختبار العدد الأولي',
    [['Integer (2–1,000,000,000)', 'عدد صحيح من ٢ إلى مليار', 197]],
    (value) => {
      safeWhole(value, 2, 1_000_000_000)
      for (let i = 2; i * i <= value; i++) if (value % i === 0) return 'Composite · factor ' + i
      return 'Prime'
    },
    'Prime',
  ),
  c(
    585,
    'التحليل إلى عوامل أولية',
    [['Integer (2–1,000,000,000)', 'عدد صحيح من ٢ إلى مليار', 84]],
    (value) => {
      let remainder = safeWhole(value, 2, 1_000_000_000)
      const factors: number[] = []
      for (let i = 2; i * i <= remainder; i++)
        while (remainder % i === 0) {
          factors.push(i)
          remainder /= i
        }
      if (remainder > 1) factors.push(remainder)
      return factors.join(' × ')
    },
    '2 × 2 × 3 × 7',
  ),
  operation(
    586,
    'حاسبة الحساب المعياري',
    'education',
    [f('Integer', 'عدد صحيح', '-13'), f('Positive modulus', 'معامل موجب', '5')],
    ([a, b]) => {
      const x = big(a),
        m = big(b)
      if (m < 1n) invalid()
      return String(((x % m) + m) % m)
    },
    '2',
  ),
  c(
    587,
    'حاسبة المضروب',
    [['Whole number (0–1000)', 'عدد صحيح من ٠ إلى ١٠٠٠', 7]],
    (n) => String(factorial(safeWhole(n, 0, 1000))),
    '5040',
  ),
  c(
    588,
    'حاسبة التباديل والتوافيق',
    [
      ['Item count (n)', 'عدد العناصر (ن)', 5],
      ['Items chosen (r)', 'عدد العناصر المختارة', 2],
    ],
    (n, r) => {
      safeWhole(n, 0, 500)
      safeWhole(r, 0, n)
      const p = factorial(n) / factorial(n - r)
      return 'Permutations: ' + p + '\nCombinations: ' + p / factorial(r)
    },
    'Permutations: 20\nCombinations: 10',
  ),
  c(
    589,
    'حل المعادلة التربيعية',
    [
      ['a in ax² + bx + c = 0', 'أ في المعادلة التربيعية', 1],
      ['b', 'ب', -5],
      ['c', 'ج', 6],
    ],
    (a, b, c) => {
      if (a === 0) invalid('The quadratic coefficient a must be nonzero.', 'يجب ألا يساوي المعامل التربيعي أ صفرًا.')
      const d = b * b - 4 * a * c
      if (d < 0) return format(-b / (2 * a)) + ' ± ' + format(Math.sqrt(-d) / Math.abs(2 * a)) + 'i'
      if (d === 0) return format(-b / (2 * a))
      const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(d))
      return [q / a, c / q]
        .sort((x, y) => x - y)
        .map((x) => format(x))
        .join(', ')
    },
    '2, 3',
  ),
  operation(
    590,
    'حل نظام معادلات خطية',
    'education',
    [
      block(
        p('Augmented matrix; last column is the constant', 'مصفوفة موسّعة، العمود الأخير هو الثابت'),
        '1,1,5\n1,-1,1',
      ),
    ],
    ([input]) => {
      const values = matrix(input)
      const n = values.length
      if (values[0].length !== n + 1) invalid()
      const result = eliminate(values, n)
      if (result.rows.some((row) => row.slice(0, n).every((v) => Math.abs(v) < 1e-12) && Math.abs(row[n]) >= 1e-12))
        return 'No solution'
      if (result.rank < n) return 'Infinitely many solutions'
      return result.rows.map((row, i) => 'x' + (i + 1) + ' = ' + format(row[n])).join('\n')
    },
    'x1 = 3\nx2 = 2',
  ),
  operation(
    592,
    'قسمة كثيرات الحدود',
    'education',
    [
      block(p('Dividend coefficients, highest degree first', 'معاملات المقسوم، الأعلى درجة أولًا'), '1,-3,2'),
      block(p('Divisor coefficients, highest degree first', 'معاملات المقسوم عليه، الأعلى درجة أولًا'), '1,-1'),
    ],
    ([left, right]) => {
      const a = numbers(left),
        b = numbers(right)
      if (b[0] === 0 || a.length + b.length > 200) invalid()
      const q: number[] = []
      for (let i = 0; i <= a.length - b.length; i++) {
        const factor = a[i] / b[0]
        q.push(factor)
        for (let j = 0; j < b.length; j++) a[i + j] -= factor * b[j]
      }
      return (
        'Quotient: ' +
        (q.length ? q : [0]).map((v) => format(v)).join(', ') +
        '\nRemainder: ' +
        (a.slice(q.length).length ? a.slice(q.length) : [0]).map((v) => format(v)).join(', ')
      )
    },
    'Quotient: 1, -2\nRemainder: 0',
  ),
  operation(
    593,
    'عمليات على المصفوفات',
    'education',
    [
      matrixA('1,2\n3,4'),
      matrixA('2,0\n0,2'),
      choice(p('Operation', 'العملية'), [
        ['product', 'Multiply A × B', 'اضرب أ × ب'],
        ['sum', 'Add A + B', 'اجمع أ + ب'],
        ['difference', 'Subtract A − B', 'اطرح أ − ب'],
      ]),
    ],
    ([first, second, op]) => {
      const a = matrix(first),
        b = matrix(second)
      if (op === 'product') {
        if (a[0].length !== b.length) invalid()
        return matrixResult(a.map((row) => b[0].map((_, j) => row.reduce((sum, x, i) => sum + x * b[i][j], 0))))
      }
      if (a.length !== b.length || a[0].length !== b[0].length) invalid()
      return matrixResult(a.map((row, i) => row.map((x, j) => x + (op === 'sum' ? b[i][j] : -b[i][j]))))
    },
    '2 4\n6 8',
  ),
  operation(
    594,
    'حاسبة محدد المصفوفة',
    'education',
    [matrixA('1,2\n3,4')],
    ([value]) => {
      const rows = matrix(value)
      if (rows[0].length !== rows.length) invalid('Use a square matrix.', 'استخدم مصفوفة مربعة.')
      return format(eliminate(rows, rows.length).determinant)
    },
    '-2',
  ),
  operation(
    595,
    'اختزال المصفوفة صفّيًا',
    'education',
    [matrixA('1,2\n3,4')],
    ([value]) => {
      const rows = matrix(value)
      return matrixResult(eliminate(rows, rows[0].length).rows)
    },
    '1 0\n0 1',
  ),
  operation(
    596,
    'الضرب القياسي والمتجهي',
    'education',
    [series('1,2,3'), series('4,5,6')],
    ([first, second]) => {
      const a = numbers(first),
        b = numbers(second)
      if (a.length !== b.length) invalid()
      const dot = a.reduce((sum, v, i) => sum + v * b[i], 0)
      const cross =
        a.length === 3
          ? '\nCross: ' +
            [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
              .map((x) => format(x))
              .join(', ')
          : ''
      return 'Dot: ' + format(dot) + cross
    },
    'Dot: 32\nCross: -3, 6, -3',
  ),
  operation(
    597,
    'حاسبة الأعداد المركبة',
    'education',
    [
      n('Real part A', 'الجزء الحقيقي أ', 1),
      n('Imaginary part A', 'الجزء التخيلي أ', 2),
      opSymbol,
      n('Real part B', 'الجزء الحقيقي ب', 3),
      n('Imaginary part B', 'الجزء التخيلي ب', 4),
    ],
    ([ar, ai, op, br, bi]) => {
      const [a, b, c, d] = [ar, ai, br, bi].map(number)
      const denom = c * c + d * d
      const [x, y] =
        op === '+'
          ? [a + c, b + d]
          : op === '-'
            ? [a - c, b - d]
            : op === '*'
              ? [a * c - b * d, a * d + b * c]
              : [(a * c + b * d) / denom, (b * c - a * d) / denom]
      return format(x) + (y < 0 ? ' − ' : ' + ') + format(Math.abs(y)) + 'i'
    },
    '4 + 6i',
  ),
  operation(
    598,
    'رسم منحنى دالة',
    'education',
    [formulaInput('x^2'), n('From x', 'من س', -2), n('To x', 'إلى س', 2)],
    ([value, min, max]) => {
      const fn = expression(value),
        a = number(min),
        b = number(max)
      if (a >= b) invalid()
      const points = Array.from({ length: 201 }, (_, i) => {
        const x = a + ((b - a) * i) / 200
        return [x, fn(x)]
      })
      if (points.some((point) => !Number.isFinite(point[1])))
        invalid('Choose an interval where the expression is finite.', 'اختر مجالًا تكون فيه الدالة محدودة.')
      return chart(points, true, 'function.svg')
    },
    '201 points',
  ),
  operation(
    599,
    'حساب المشتقة عدديًا',
    'education',
    [formulaInput('x^2'), n('Evaluate at x', 'احسب عند س', 3), n('Step size', 'حجم الخطوة', 0.001)],
    ([value, x, step]) => {
      const fn = expression(value),
        a = number(x),
        h = aboveZero(number(step))
      return format((fn(a + h) - fn(a - h)) / (2 * h), 8)
    },
    '6',
  ),
  operation(
    600,
    'حساب التكامل عدديًا',
    'education',
    [formulaInput('x^2'), n('Lower bound', 'الحد الأدنى', 0), n('Upper bound', 'الحد الأعلى', 3)],
    ([value, min, max]) => {
      const fn = expression(value),
        a = number(min),
        b = number(max)
      if (a === b) return '0'
      const n = 1000,
        h = (b - a) / n
      let total = fn(a) + fn(b)
      for (let i = 1; i < n; i++) total += (i % 2 ? 4 : 2) * fn(a + i * h)
      return format((total * h) / 3)
    },
    '9',
  ),
  one(
    601,
    'حساب المتوسط والوسيط والمنوال',
    '1,2,2,3',
    (values) => {
      const counts = new Map<number, number>()
      values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1))
      const max = Math.max(...counts.values())
      const modes = ascending([...counts.keys()].filter((k) => counts.get(k) === max))
      return (
        'Mean: ' +
        format(mean(values)) +
        '\nMedian: ' +
        format(quantile(ascending(values), 0.5)) +
        '\nMode: ' +
        (max === 1 && modes.length > 1 ? '—' : modes.join(', '))
      )
    },
    'Mean: 2\nMedian: 2\nMode: 2',
  ),
  operation(
    602,
    'حساب التباين والانحراف المعياري',
    'education',
    [series('2,4,6'), dataMode],
    ([input, mode]) => {
      const v = variance(numbers(input), mode === 'sample' ? 1 : 0)
      return 'Variance: ' + format(v) + '\nStandard deviation: ' + format(Math.sqrt(v))
    },
    'Variance: 4\nStandard deviation: 2',
  ),
  operation(
    603,
    'حساب المئينات والرُبيعات',
    'education',
    [series('1,2,3,4,5'), n('Percentile (0–100)', 'المئين (٠–١٠٠)', 80)],
    ([input, p]) => {
      const values = ascending(numbers(input))
      return [
        'P' + format(number(p)) + ': ' + format(quantile(values, number(p) / 100)),
        ...[0.25, 0.5, 0.75].map((q, i) => 'Q' + (i + 1) + ': ' + format(quantile(values, q))),
      ].join('\n')
    },
    'P80: 4.2\nQ1: 2\nQ2: 3\nQ3: 4',
  ),
  c(
    604,
    'حساب الدرجة المعيارية',
    [
      ['Value', 'القيمة', 22],
      ['Mean', 'المتوسط', 16],
      ['Standard deviation', 'الانحراف المعياري', 3],
    ],
    (value, center, sd) => (value - center) / aboveZero(sd),
    2,
  ),
  one(
    605,
    'كشف القيم المتطرفة بالمدى الربيعي',
    '1,2,3,4,5,100',
    (values) => {
      const list = ascending(values),
        q1 = quantile(list, 0.25),
        q3 = quantile(list, 0.75),
        spread = 1.5 * (q3 - q1)
      return list.filter((v) => v < q1 - spread || v > q3 + spread).join(', ') || '—'
    },
    '100',
  ),
  operation(
    606,
    'حساب المتوسط المرجّح',
    'education',
    [series('10,20'), block(p('Weights', 'الأوزان'), '1,3')],
    ([input, weights]) => {
      const values = numbers(input),
        w = numbers(weights)
      if (values.length !== w.length || w.some((x) => x < 0)) invalid()
      return format(
        values.reduce((sum, value, i) => sum + value * w[i], 0) / aboveZero(w.reduce((sum, value) => sum + value, 0)),
      )
    },
    '17.5',
  ),
  one(
    607,
    'حساب المتوسط الهندسي',
    '1,4,16',
    (values) => format(Math.exp(mean(values.map((x) => Math.log(aboveZero(x)))))),
    '4',
  ),
  operation(
    608,
    'حساب المتوسط المتحرك',
    'education',
    [series('1,2,3,4'), n('Window size', 'حجم النافذة', 2, true)],
    ([input, size]) => {
      const values = numbers(input)
      const width = between(integer(size), 1, values.length)
      let sum = values.slice(0, width).reduce((a, b) => a + b, 0)
      const result = [format(sum / width)]
      for (let i = width; i < values.length; i++) {
        sum += values[i] - values[i - width]
        result.push(format(sum / width))
      }
      return result.join(', ')
    },
    '1.5, 2.5, 3.5',
  ),
  operation(
    609,
    'إنشاء مدرج تكراري',
    'education',
    [series('1,2,3,4,5'), n('Number of bins', 'عدد الفئات', 2, true)],
    ([input, bins]) => {
      const values = numbers(input),
        n = between(integer(bins), 1, 50)
      const lo = Math.min(...values),
        hi = Math.max(...values),
        width = (hi - lo) / n || 1
      const counts = Array.from({ length: n }, () => 0)
      values.forEach((v) => counts[Math.min(n - 1, Math.floor((v - lo) / width))]++)
      const bar = 560 / n,
        peak = Math.max(...counts)
      const body = counts
        .map((count, i) => {
          const h = (215 * count) / peak
          return `<rect x="${40 + i * bar}" y="${245 - h}" width="${bar - 1}" height="${h}" fill="#881337"/>`
        })
        .join('')
      return {
        ...svg('<rect width="640" height="280" fill="#fff"/>' + body, 640, 280, 'histogram.svg'),
        text: counts
          .map((count, i) => format(lo + i * width) + '–' + format(lo + (i + 1) * width) + ': ' + count)
          .join('\n'),
      }
    },
    '1–3: 2\n3–5: 3',
  ),
  operation(
    610,
    'إنشاء مخطط صندوقي',
    'education',
    [series('1,2,3,4,5')],
    ([input]) => {
      const sorted = ascending(numbers(input))
      const [a, b, c, d, e] = [0, 0.25, 0.5, 0.75, 1].map((q) => quantile(sorted, q))
      const x = (v: number) => 30 + (580 * (v - a)) / (e - a || 1)
      return {
        ...svg(
          `<rect width="640" height="120" fill="#fff"/><path d="M${x(a)} 60H${x(e)} M${x(a)} 45v30 M${x(e)} 45v30" stroke="#881337"/><rect x="${x(b)}" y="38" width="${x(d) - x(b)}" height="44" fill="#fce7f3" stroke="#881337"/><path d="M${x(c)} 38v44" stroke="#881337"/>`,
          640,
          120,
          'box-plot.svg',
        ),
        text: [a, b, c, d, e].map((v) => format(v)).join(', '),
      }
    },
    '1, 2, 3, 4, 5',
  ),
  operation(
    611,
    'إنشاء مخطط مبعثر',
    'education',
    [block(p('x and y pairs, one per line', 'أزواج س وص، زوج لكل سطر'), '1,2\n2,4\n3,3')],
    ([input]) => {
      const rows = matrix(input)
      if (rows.some((row) => row.length !== 2)) invalid()
      return chart(rows, false, 'scatter.svg')
    },
    '3 points',
  ),
  dataPair(
    612,
    'حاسبة معامل الارتباط',
    (rows) => {
      const { xx, xy, yy } = samples(rows)
      return format(xy / Math.sqrt(aboveZero(xx) * aboveZero(yy)))
    },
    '1',
  ),
  dataPair(
    613,
    'حاسبة الانحدار الخطي',
    (rows) => {
      const { x, y, xx, xy } = samples(rows)
      const slope = xy / aboveZero(xx)
      return 'Slope: ' + format(slope) + '\nIntercept: ' + format(y - slope * x)
    },
    'Slope: 2\nIntercept: 0',
  ),
  dataPair(
    614,
    'حاسبة معامل التحديد',
    (rows) => {
      const { xx, xy, yy } = samples(rows)
      return format(xy ** 2 / (aboveZero(xx) * aboveZero(yy)))
    },
    '1',
  ),
  one(
    615,
    'إنشاء جدول تكراري',
    '1,1,2,3',
    (values) => {
      const counts = new Map<number, number>()
      for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
      return ascending([...counts.keys()])
        .map((v) => v + '\t' + counts.get(v))
        .join('\n')
    },
    '1\t2\n2\t1\n3\t1',
  ),
  operation(
    616,
    'حاسبة جدول التوافق',
    'education',
    [matrixA('10,20\n20,40')],
    ([input]) => {
      const rows = matrix(input)
      if (rows.length < 2 || rows[0].length < 2 || rows.some((row) => row.some((v) => v < 0))) invalid()
      const totals = rows.map((row) => row.reduce((a, b) => a + b))
      const cols = rows[0].map((_, i) => rows.reduce((sum, row) => sum + row[i], 0))
      const total = aboveZero(totals.reduce((a, b) => a + b))
      return (
        'Row totals: ' +
        totals.join(', ') +
        '\nColumn totals: ' +
        cols.join(', ') +
        '\nExpected counts:\n' +
        matrixResult(totals.map((row) => cols.map((col) => (row * col) / total)))
      )
    },
    'Row totals: 30, 60\nColumn totals: 30, 60\nExpected counts:\n10 20\n20 40',
  ),
  c(
    617,
    'حاسبة احتمال ثنائي الحدين',
    [
      ['Trials n', 'عدد التجارب', 4],
      ['Successes k', 'عدد النجاحات', 2],
      ['Probability p (0–1)', 'الاحتمال (٠–١)', 0.5],
    ],
    (n, k, p) => {
      safeWhole(n, 0, 500)
      safeWhole(k, 0, n)
      between(p, 0, 1)
      const combinations = Number(factorial(n) / factorial(k) / factorial(n - k))
      return combinations * p ** k * (1 - p) ** (n - k)
    },
    0.375,
  ),
  c(
    618,
    'حاسبة احتمال بواسون',
    [
      ['Mean λ', 'المتوسط λ', 0],
      ['Event count', 'عدد الأحداث', 0],
    ],
    (lambda, k) => {
      between(lambda, 0, 100_000)
      safeWhole(k, 0, 10_000)
      if (lambda === 0) return k === 0 ? 1 : 0
      let logFactorial = 0
      for (let i = 2; i <= k; i++) logFactorial += Math.log(i)
      return Math.exp(k * Math.log(lambda) - lambda - logFactorial)
    },
    1,
  ),
  c(
    619,
    'حاسبة احتمال التوزيع الطبيعي',
    [
      ['Value', 'القيمة', 55],
      ['Mean', 'المتوسط', 55],
      ['Standard deviation', 'الانحراف المعياري', 10],
    ],
    (value, mean, sd) => normalCdf((value - mean) / aboveZero(sd)),
    0.5,
  ),
  c(
    620,
    'حاسبة فاصل الثقة للمتوسط',
    [
      ['Sample mean', 'متوسط العينة', 100],
      ['Known population SD', 'الانحراف المعياري المعروف', 10],
      ['Sample size', 'حجم العينة', 100],
      ['z score (1.96 for 95%)', 'الدرجة المعيارية (١٫٩٦ لمستوى ٩٥٪)', 1.96],
    ],
    (mean, sd, n, z) => {
      const margin = (aboveZero(z) * aboveZero(sd)) / Math.sqrt(safeWhole(n, 1, 1_000_000_000))
      return '[' + format(mean - margin) + ', ' + format(mean + margin) + ']'
    },
    '[98.04, 101.96]',
  ),
  c(
    621,
    'حساب حجم العينة لنسبة',
    [
      ['Estimated proportion (0–1)', 'النسبة المقدّرة (٠–١)', 0.5],
      ['Margin of error (0–1)', 'هامش الخطأ (٠–١)', 0.05],
      ['z score (1.96 for 95%)', 'الدرجة المعيارية (١٫٩٦ لمستوى ٩٥٪)', 1.96],
    ],
    (p, margin, z) => {
      between(p, 0.000001, 0.999999)
      return Math.ceil((aboveZero(z) ** 2 * p * (1 - p)) / between(margin, 0.000001, 1) ** 2)
    },
    385,
  ),
  operation(
    624,
    'اختيار عيّنة عشوائية',
    'education',
    [series('10,20,30,40'), n('Sample size', 'حجم العينة', 2, true), n('Seed', 'البذرة', 1, true)],
    ([value, count, seed]) => {
      const values = numbers(value)
      return seedSample(values, between(integer(count), 1, values.length), integer(seed)).join(', ')
    },
    '10, 30',
  ),
  operation(
    625,
    'محاكاة احتمالية مونت كارلو',
    'education',
    [series('1,3'), n('Trials', 'عدد المحاولات', 3, true), n('Seed', 'البذرة', 1, true)],
    ([value, trials, seed]) => {
      const values = numbers(value),
        count = between(integer(trials), 1, 100_000)
      let state = integer(seed) >>> 0
      let sum = 0
      const counts = new Map<number, number>()
      for (let i = 0; i < count; i++) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        const out = values[Math.floor((state / 4294967296) * values.length)]
        counts.set(out, (counts.get(out) ?? 0) + 1)
        sum += out
      }
      return (
        'Mean: ' +
        format(sum / count, 8) +
        '\n' +
        ascending([...counts.keys()])
          .map((v) => v + ': ' + counts.get(v))
          .join('\n')
      )
    },
    'Mean: 1.6666667\n1: 2\n3: 1',
  ),
  conversion(
    626,
    'تحويل وحدات الطول',
    [
      ['m', 1],
      ['cm', 0.01],
      ['mm', 0.001],
      ['km', 1000],
      ['in', 0.0254],
      ['ft', 0.3048],
      ['mi', 1609.344],
    ],
    '100 cm',
  ),
  conversion(
    627,
    'تحويل وحدات الكتلة',
    [
      ['kg', 1],
      ['g', 0.001],
      ['mg', 0.000001],
      ['t', 1000],
      ['lb', 0.45359237],
      ['oz', 0.028349523125],
    ],
    '1000 g',
  ),
  conversion(
    628,
    'تحويل وحدات المساحة',
    [
      ['m²', 1],
      ['cm²', 0.0001],
      ['km²', 1e6],
      ['ha', 1e4],
      ['ft²', 0.09290304],
      ['acre', 4046.8564224],
    ],
    '10000 cm²',
  ),
  conversion(
    629,
    'تحويل وحدات الحجم',
    [
      ['L', 1],
      ['mL', 0.001],
      ['m³', 1000],
      ['US gal', 3.785411784],
      ['US cup', 0.2365882365],
      ['UK gal', 4.54609],
    ],
    '1000 mL',
  ),
  conversion(
    630,
    'تحويل درجات الحرارة',
    [
      ['°C', 1],
      ['°F', 5 / 9, -160 / 9],
      ['K', 1, -273.15],
    ],
    '68 °F',
    20,
  ),
  conversion(
    631,
    'تحويل وحدات السرعة',
    [
      ['m/s', 1],
      ['km/h', 1 / 3.6],
      ['mph', 0.44704],
      ['kn', 1852 / 3600],
      ['ft/s', 0.3048],
    ],
    '3.6 km/h',
  ),
  conversion(
    632,
    'تحويل وحدات الضغط',
    [
      ['bar', 100000],
      ['kPa', 1000],
      ['Pa', 1],
      ['atm', 101325],
      ['psi', 6894.757293168],
      ['Torr', 101325 / 760],
    ],
    '100 kPa',
  ),
  conversion(
    633,
    'تحويل وحدات الطاقة',
    [
      ['kWh', 3600000],
      ['kJ', 1000],
      ['J', 1],
      ['Wh', 3600],
      ['kcal', 4184],
      ['BTU IT', 1055.05585262],
    ],
    '3600 kJ',
  ),
  conversion(
    634,
    'تحويل وحدات القدرة',
    [
      ['kW', 1000],
      ['W', 1],
      ['MW', 1e6],
      ['hp (mechanical)', 745.69987158227],
      ['PS', 735.49875],
    ],
    '1000 W',
  ),
  conversion(
    635,
    'تحويل وحدات القوة',
    [
      ['kN', 1000],
      ['N', 1],
      ['dyn', 1e-5],
      ['lbf', 4.4482216152605],
      ['kgf', 9.80665],
    ],
    '1000 N',
  ),
  conversion(
    636,
    'تحويل وحدات عزم الدوران',
    [
      ['N·m', 1],
      ['N·cm', 0.01],
      ['lbf·ft', 1.3558179483314],
      ['lbf·in', 0.1129848290276],
    ],
    '100 N·cm',
  ),
  conversion(
    637,
    'تحويل وحدات الزاوية',
    [
      ['deg', 1],
      ['rad', 180 / Math.PI],
      ['grad', 0.9],
      ['turn', 360],
      ['arcmin', 1 / 60],
      ['arcsec', 1 / 3600],
    ],
    '3.14159265359 rad',
    180,
  ),
  conversion(
    638,
    'تحويل وحدات التردد',
    [
      ['kHz', 1e3],
      ['Hz', 1],
      ['MHz', 1e6],
      ['GHz', 1e9],
      ['rpm', 1 / 60],
    ],
    '1000 Hz',
  ),
  conversion(
    639,
    'تحويل وحدات الكثافة',
    [
      ['g/cm³', 1000],
      ['kg/m³', 1],
      ['g/L', 1],
      ['lb/ft³', 16.01846337396],
    ],
    '1000 kg/m³',
  ),
  conversion(
    640,
    'تحويل وحدات معدل التدفق',
    [
      ['L/s', 1],
      ['L/min', 1 / 60],
      ['m³/h', 1000 / 3600],
      ['US gal/min', 3.785411784 / 60],
    ],
    '60 L/min',
  ),
  operation(
    641,
    'تحويل وحدات استهلاك الوقود',
    'general',
    [
      n('Fuel economy', 'اقتصاد الوقود', 10),
      choice(p('From', 'من'), [
        ['l', 'L/100 km', 'لتر/١٠٠ كم'],
        ['km', 'km/L', 'كم/لتر'],
        ['us', 'mpg US', 'ميل/غالون أمريكي'],
        ['uk', 'mpg UK', 'ميل/غالون بريطاني'],
      ]),
      choice(p('To', 'إلى'), [
        ['km', 'km/L', 'كم/لتر'],
        ['l', 'L/100 km', 'لتر/١٠٠ كم'],
        ['us', 'mpg US', 'ميل/غالون أمريكي'],
        ['uk', 'mpg UK', 'ميل/غالون بريطاني'],
      ]),
    ],
    ([value, from, to]) => {
      const conversions: Record<string, number> = { l: 100, km: 1, us: 1.609344 / 3.785411784, uk: 1.609344 / 4.54609 }
      const v = aboveZero(number(value)),
        kmPerLiter = from === 'l' ? 100 / v : v * conversions[from]
      return (
        format(to === 'l' ? 100 / kmPerLiter : kmPerLiter / conversions[to]) +
        ' ' +
        { km: 'km/L', l: 'L/100 km', us: 'mpg US', uk: 'mpg UK' }[to]
      )
    },
    '10 km/L',
  ),
  conversion(
    642,
    'تحويل وحدات التخزين الرقمي',
    [
      ['MiB', 2 ** 20],
      ['KiB', 2 ** 10],
      ['GiB', 2 ** 30],
      ['TiB', 2 ** 40],
      ['B', 1],
      ['kB', 1000],
      ['MB', 1e6],
      ['GB', 1e9],
      ['TB', 1e12],
    ],
    '1024 KiB',
  ),
  conversion(
    643,
    'تحويل وحدات سرعة نقل البيانات',
    [
      ['MB/s', 8e6],
      ['Mbit/s', 1e6],
      ['kbit/s', 1e3],
      ['Gbit/s', 1e9],
      ['MiB/s', 8 * 2 ** 20],
    ],
    '8 Mbit/s',
  ),
  c(
    644,
    'حساب كثافة بكسلات الشاشة',
    [
      ['Width (px)', 'العرض بالبكسل', 1920],
      ['Height (px)', 'الارتفاع بالبكسل', 1080],
      ['Diagonal (inches)', 'القطر بالبوصة', 24],
    ],
    (w, h, d) => Math.hypot(aboveZero(w), aboveZero(h)) / aboveZero(d),
    91.7877987534,
    ' ppi',
  ),
  operation(
    645,
    'تحويل البكسل إلى الطول الفعلي والعكس',
    'general',
    [
      n('Value', 'القيمة', 300),
      n('Pixels per inch', 'بكسلات لكل بوصة', 300),
      choice(p('Direction', 'الاتجاه'), [
        ['px', 'Pixels to millimetres', 'بكسل إلى ملليمتر'],
        ['mm', 'Millimetres to pixels', 'ملليمتر إلى بكسل'],
      ]),
    ],
    ([value, ppi, mode]) =>
      mode === 'px'
        ? format((number(value) * 25.4) / aboveZero(number(ppi))) + ' mm'
        : format((number(value) * aboveZero(number(ppi))) / 25.4) + ' px',
    '25.4 mm',
  ),
  operation(
    646,
    'تحويل كسور شريط القياس',
    'general',
    [
      f('Inches as decimal or fraction (e.g. 2 3/8)', 'بوصات بالصيغة العشرية أو الكسرية', '2 3/8'),
      choice(p('Display', 'العرض'), [
        ['decimal', 'Decimal inches', 'بوصات عشرية'],
        ['fraction', 'Nearest 1/16 inch', 'الأقرب إلى ١/١٦ بوصة'],
      ]),
    ],
    ([input, mode]) => {
      const pieces = input.trim().split(/\s+/)
      if (pieces.length > 2) invalid()
      const [top, bottom] = pieces.at(-1)!.includes('/') ? fraction(pieces.at(-1)!) : [0n, 1n]
      const part = Number(top) / Number(bottom)
      const value =
        pieces.length === 2
          ? number(pieces[0]) + (pieces[0].startsWith('-') ? -part : part)
          : pieces[0].includes('/')
            ? part
            : number(pieces[0])
      if (mode === 'decimal') return format(value) + ' in'
      const units = BigInt(safeWhole(Math.round(Math.abs(value) * 16), 0, Number.MAX_SAFE_INTEGER))
      return (value < 0 ? '-' : '') + units / 16n + (units % 16n ? ' ' + fractional(units % 16n, 16n) : '') + ' in'
    },
    '2.375 in',
  ),
  c(
    647,
    'تحويل مقياس الرسم والخريطة',
    [
      ['Map length (cm)', 'الطول على الخريطة بالسنتيمتر', 2],
      ['Scale denominator (1:N)', 'مقام مقياس الرسم (١:ن)', 50000],
    ],
    (cm, scale) => (aboveZero(cm) * aboveZero(scale)) / 100_000,
    1,
    ' km',
  ),
  c(
    649,
    'التقريب إلى الأرقام المعنوية',
    [
      ['Number', 'الرقم', 0.012345],
      ['Significant figures', 'الأرقام المعنوية', 3],
    ],
    (value, places) => value.toPrecision(safeWhole(places, 1, 100)),
    '0.0123',
  ),
  operation(
    650,
    'تحويل الصيغة العلمية والهندسية',
    'general',
    [
      n('Number', 'الرقم', 12340000),
      choice(p('Notation', 'الصيغة'), [
        ['scientific', 'Scientific', 'علمية'],
        ['engineering', 'Engineering', 'هندسية'],
      ]),
    ],
    ([input, mode]) => {
      const value = number(input)
      if (mode === 'scientific' || !value) return value.toExponential()
      const exp = Math.floor(Math.log10(Math.abs(value)) / 3) * 3
      if (exp < -321) return value.toExponential()
      return format(value / 10 ** exp) + 'e' + (exp >= 0 ? '+' : '') + exp
    },
    '1.234e+7',
  ),
]
