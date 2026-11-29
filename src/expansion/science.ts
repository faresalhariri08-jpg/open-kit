import {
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
  operation,
  outputFile,
  pair,
  svg,
  text,
  type Operation,
} from './model'
import { csvString, rectangular } from './data'

const p = pair
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const n = (en: string, ar: string, sample: number, whole = false) => decimal(p(en, ar), sample, whole)
function massTable() {
  // Values rounded from the CIAAW abridged standard atomic weights. Radioactive-only elements have no standard weight.
  const data =
    'H 1.008 He 4.0026 Li 6.94 Be 9.0122 B 10.81 C 12.011 N 14.007 O 15.999 F 18.998 Ne 20.18 Na 22.99 Mg 24.305 Al 26.982 Si 28.085 P 30.974 S 32.06 Cl 35.45 Ar 39.95 K 39.098 Ca 40.078 Sc 44.956 Ti 47.867 V 50.942 Cr 51.996 Mn 54.938 Fe 55.845 Co 58.933 Ni 58.693 Cu 63.546 Zn 65.38 Ga 69.723 Ge 72.63 As 74.922 Se 78.971 Br 79.904 Kr 83.798 Rb 85.468 Sr 87.62 Y 88.906 Zr 91.222 Nb 92.906 Mo 95.95 Ru 101.07 Rh 102.91 Pd 106.42 Ag 107.87 Cd 112.41 In 114.82 Sn 118.71 Sb 121.76 Te 127.6 I 126.9 Xe 131.29 Cs 132.91 Ba 137.33 La 138.91 Ce 140.12 Pr 140.91 Nd 144.24 Sm 150.36 Eu 151.96 Gd 157.25 Tb 158.93 Dy 162.5 Ho 164.93 Er 167.26 Tm 168.93 Yb 173.05 Lu 174.97 Hf 178.49 Ta 180.95 W 183.84 Re 186.21 Os 190.23 Ir 192.22 Pt 195.08 Au 196.97 Hg 200.59 Tl 204.38 Pb 207.2 Bi 208.98 Th 232.04 Pa 231.04 U 238.03'.split(
      ' ',
    )
  const table = new Map<string, number>()
  for (let i = 0; i < data.length; i += 2) table.set(data[i], Number(data[i + 1]))
  return table
}
const masses = massTable()
const elements = new Set([
  ...masses.keys(),
  ...'Tc Pm Po At Rn Fr Ra Ac Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '),
])
function parseFormula(input: string) {
  const clean = input
    .trim()
    .replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080))
    .replace(/[\s]/g, '')
  if (!clean || clean.length > 260) invalid()
  const all = new Map<string, bigint>()
  function merge(target: Map<string, bigint>, value: Map<string, bigint>, mult: bigint) {
    for (const [name, count] of value) {
      const x = (target.get(name) ?? 0n) + count * mult
      if (x > 1_000_000_000n) invalid()
      target.set(name, x)
    }
  }
  for (const component of clean.split(/[·.]/)) {
    let index = 0
    function digits() {
      const m = /^\d{1,6}/.exec(component.slice(index))
      if (!m) return 1n
      index += m[0].length
      const count = BigInt(m[0])
      if (!count) invalid()
      return count
    }
    const mult = digits()
    function group(close: string, depth: number): Map<string, bigint> {
      if (depth > 12) invalid()
      const result = new Map<string, bigint>()
      while (index < component.length && component[index] !== close) {
        const ch = component[index]
        if (ch === '(' || ch === '[') {
          index++
          const end = ch === '(' ? ')' : ']',
            nested = group(end, depth + 1)
          if (component[index++] !== end) invalid()
          merge(result, nested, digits())
        } else {
          const m = /^[A-Z][a-z]?/.exec(component.slice(index))
          if (!m || !elements.has(m[0]))
            invalid('Unknown element or malformed formula.', 'عنصر غير معروف أو صيغة غير صالحة.')
          index += m[0].length
          merge(result, new Map([[m[0], 1n]]), digits())
        }
      }
      if (!result.size) invalid()
      return result
    }
    merge(all, group('', 0), mult)
  }
  return all
}
const abs = (x: bigint) => (x < 0n ? -x : x)
function gcd(a: bigint, b: bigint): bigint {
  a = abs(a)
  b = abs(b)
  while (b) {
    const r = a % b
    a = b
    b = r
  }
  return a
}
type Fraction = [bigint, bigint]
function fraction(a: bigint, b = 1n): Fraction {
  if (!b) invalid()
  const d = gcd(a, b) * (b < 0n ? -1n : 1n)
  return [a / d, b / d]
}
const times = (a: Fraction, b: Fraction) => fraction(a[0] * b[0], a[1] * b[1])
const minus = (a: Fraction, b: Fraction) => fraction(a[0] * b[1] - b[0] * a[1], a[1] * b[1])
const divide = (a: Fraction, b: Fraction) => fraction(a[0] * b[1], a[1] * b[0])
function balance(value: string) {
  const groups = value.split(/(?:->|→|=)/)
  if (groups.length !== 2) invalid()
  const species = groups.map((value) => value.split('+').map((x) => x.trim()))
  const all = species.flat()
  if (all.length < 3 || all.length > 12 || all.some((x) => /^\d/.test(x)))
    invalid('Enter both sides using uncoefficiented neutral species.', 'أدخل طرفي المعادلة دون معاملات لمواد متعادلة.')
  const counts = all.map(parseFormula)
  const keys = [...new Set(counts.flatMap((map) => [...map.keys()]))]
  const matrix: Fraction[][] = keys.map((name) =>
    counts.map((map, x) => fraction((map.get(name) ?? 0n) * (x < species[0].length ? 1n : -1n))),
  )
  const pivots: number[] = []
  for (let col = 0; col < all.length; col++) {
    const row = pivots.length,
      candidate = matrix.findIndex((c, i) => i >= row && c[col][0] !== 0n)
    if (candidate < 0) continue
    const tmp = matrix[row]
    matrix[row] = matrix[candidate]
    matrix[candidate] = tmp
    const base = matrix[row][col]
    matrix[row] = matrix[row].map((x) => divide(x, base))
    pivots.push(col)
    for (let i = 0; i < matrix.length; i++) {
      if (i === row || matrix[i][col][0] === 0n) continue
      const factor = matrix[i][col]
      matrix[i] = matrix[i].map((x, j) => minus(x, times(factor, matrix[row][j])))
    }
  }
  const free = all.map((_, i) => i).filter((i) => !pivots.includes(i))
  if (free.length !== 1)
    invalid('The equation has no unique balancing ratio.', 'لا تحتوي المعادلة على نسبة موازنة فريدة.')
  const result = all.map((_, i) =>
    i === free[0] ? fraction(1n) : times(fraction(-1n), matrix[pivots.indexOf(i)][free[0]]),
  )
  if (result.some((v) => v[0] <= 0n))
    invalid(
      'The equation cannot be balanced with all species on the given sides.',
      'لا يمكن موازنة كل المواد في الأطراف المدخلة.',
    )
  const denominator = result.reduce((a, x) => (a * x[1]) / gcd(a, x[1]), 1n)
  const coefficients = result.map(([a, b]) => (denominator / b) * a)
  const div = coefficients.reduce(gcd)
  const output = all.map((formula, i) => (coefficients[i] / div === 1n ? '' : coefficients[i] / div + ' ') + formula)
  return output.slice(0, species[0].length).join(' + ') + ' → ' + output.slice(species[0].length).join(' + ')
}
const chemistry = (
  id: number,
  ar: string,
  fields: Operation['fields'],
  run: Parameters<typeof operation>[4],
  expected: Operation['expected'],
  description?: Operation['description'],
) => operation(id, ar, 'education', fields, run, expected, description)
const limit = (value: string, max = 100000) => between(number(value), 0.0001, max)
type Rect = { x: number; y: number; w: number; h: number }
export const operations: Operation[] = [
  chemistry(
    776,
    'حساب الكتلة المولية للصيغة الكيميائية',
    [f('Chemical formula', 'الصيغة الكيميائية', 'H2O')],
    ([value]) => {
      const table = [...parseFormula(value)]
      const total = table.reduce((sum, [el, n]) => {
        const weight = masses.get(el)
        if (weight === undefined)
          invalid('This element has no standard atomic weight.', 'هذا العنصر لا يملك وزنًا ذريًا قياسيًا.')
        return sum + Number(n) * weight
      }, 0)
      return format(total, 10) + ' g/mol\n' + table.map(([symbol, n]) => symbol + ' × ' + n).join(', ')
    },
    '18.015 g/mol\nH × 2, O × 1',
    p(
      'Calculate molar mass for formulas, grouped compounds and hydrates using rounded CIAAW atomic weights.',
      'احسب الكتلة المولية للصيغ والمجموعات والهيدرات باستخدام الأوزان الذرية المقربة لـ CIAAW.',
    ),
  ),
  chemistry(
    780,
    'حاسبة التخفيف المتسلسل',
    [
      n('Initial concentration (arbitrary units)', 'التركيز الأولي بوحدات موحدة', 100),
      n('Dilution factor per step', 'معامل التخفيف لكل خطوة', 10),
      n('Final volume per step (mL)', 'الحجم النهائي لكل خطوة بالملليلتر', 10),
      n('Number of steps', 'عدد الخطوات', 3, true),
    ],
    ([source, factor, volume, steps]) => {
      const first = limit(source, 1e15),
        ratio = between(number(factor), 1.0000001, 100000),
        final = limit(volume),
        count = between(integer(steps), 1, 30)
      const transfer = final / ratio
      return csvString([
        ['step', 'concentration', 'transfer_ml', 'diluent_ml'],
        ...Array.from({ length: count }, (_, i) => [
          String(i + 1),
          format(first / ratio ** (i + 1)),
          format(transfer),
          format(final - transfer),
        ]),
      ])
    },
    'step,concentration,transfer_ml,diluent_ml\n1,10,1,9\n2,1,1,9\n3,0.1,1,9',
  ),
  chemistry(
    785,
    'موازنة المعادلات الكيميائية المحايدة',
    [f('Unbalanced equation', 'معادلة غير موزونة', 'H2 + O2 -> H2O')],
    ([value]) => balance(value),
    '2 H2 + O2 → 2 H2O',
  ),
  chemistry(
    787,
    'حساب الصيغة الأولية من كتل العناصر',
    [
      b(
        'One element per line: symbol, mass (g or percent)',
        'عنصر واحد في كل سطر: الرمز، الكتلة بالغرام أو النسبة',
        'C,40.0\nH,6.71\nO,53.29',
      ),
    ],
    ([data]) => {
      const rows = itemList(data).map((row) => {
        const [name, value, rest] = row.split(',').map((s) => s.trim()),
          weight = masses.get(name)
        if (!value || rest || weight === undefined) invalid()
        return { name, moles: limit(value) / weight }
      })
      if (rows.length < 2 || rows.length > 20 || new Set(rows.map((x) => x.name)).size !== rows.length) invalid()
      const base = Math.min(...rows.map((r) => r.moles))
      const ratios = rows.map((row) => row.moles / base)
      for (let scale = 1; scale <= 16; scale++) {
        const cuts = ratios.map((r) => Math.round(r * scale))
        if (cuts.some((c, i) => c > 300 || Math.abs(c - ratios[i] * scale) > 0.06)) continue
        const first = rows.findIndex((r) => r.name === 'C')
        const rowsWithCounts = rows
          .map((r, i) => ({ ...r, count: cuts[i] }))
          .sort((a, b) => {
            const rank = (x: string) => (first >= 0 ? (x === 'C' ? -2 : x === 'H' ? -1 : 0) : 0)
            return rank(a.name) - rank(b.name) || a.name.localeCompare(b.name)
          })
        return rowsWithCounts.map(({ name, count }) => name + (count === 1 ? '' : count)).join('')
      }
      return invalid(
        'No simple ratio fits the measurements within tolerance.',
        'لا تتوافق القياسات مع نسبة بسيطة ضمن هامش الخطأ.',
      )
    },
    'CH2O',
  ),
  chemistry(
    796,
    'رسم مسار المقذوف من شروط البداية',
    [
      n('Initial speed (m/s)', 'السرعة الأولية بالمتر/ثانية', 20),
      n('Launch angle (degrees)', 'زاوية الإطلاق بالدرجات', 45),
      n('Launch height (m)', 'ارتفاع الإطلاق بالمتر', 0),
      n('Gravity (m/s²)', 'الجاذبية بالمتر/ثانية²', 9.81),
    ],
    ([s, a, y, g]) => {
      const speed = limit(s, 20000),
        rad = (between(number(a), 0, 90) * Math.PI) / 180,
        h = between(number(y), 0, 100000),
        gravity = limit(g, 500)
      const vx = speed * Math.cos(rad),
        vy = speed * Math.sin(rad),
        time = (vy + Math.sqrt(vy * vy + 2 * gravity * h)) / gravity
      if (time <= 0) invalid()
      const range = vx * time,
        top = h + (vy * vy) / (2 * gravity)
      const points = Array.from({ length: 151 }, (_, i) => {
        const t = (i * time) / 150,
          x = 30 + (range < 1e-8 ? 0 : (680 * t) / time),
          height = h + vy * t - (gravity * t * t) / 2
        return format(x, 6) + ',' + format(280 - (250 * Math.max(0, height)) / Math.max(0.001, top), 6)
      })
      const image = svg(
        '<rect width="740" height="310" fill="#231d25"/><path d="M30 20V280H715" fill="none" stroke="#ddd"/><polyline points="' +
          points.join(' ') +
          '" fill="none" stroke="#cf79a0" stroke-width="3"/>',
        740,
        310,
        'projectile.svg',
      )
      return {
        ...image,
        text:
          'Flight time: ' +
          format(time, 6) +
          ' s\nRange: ' +
          format(range < 1e-8 ? 0 : range, 6) +
          ' m\nPeak height: ' +
          format(top, 6) +
          ' m',
      }
    },
    'Flight time: 2.88321 s\nRange: 40.7747 m\nPeak height: 10.1937 m',
    p(
      'Model ideal projectile motion on a flat surface with constant gravity and no air resistance.',
      'احسب حركة مقذوف مثالية على سطح مستوٍ بجاذبية ثابتة دون مقاومة الهواء.',
    ),
  ),
  operation(
    817,
    'تحسين قائمة القص من قطع خام طولية',
    'general',
    [
      n('Stock length (mm)', 'طول الخام بالملليمتر', 2400),
      n('Saw kerf (mm)', 'عرض القطع بالملليمتر', 3),
      b('One size per line: length, quantity', 'مقاس لكل سطر: الطول، الكمية', '900,3\n600,2'),
    ],
    ([size, blade, value]) => {
      const stock = limit(size),
        kerf = between(number(blade), 0, 100)
      const pieces = itemList(value)
        .flatMap((line) => {
          const [a, b, extra] = line.split(',')
          if (!a || !b || extra) invalid()
          return Array.from({ length: between(integer(b), 1, 100) }, () => limit(a, stock))
        })
        .sort((a, b) => b - a)
      if (!pieces.length || pieces.length > 500) invalid()
      const bins: { size: number; cuts: number[] }[] = []
      for (const length of pieces) {
        const existing = bins.find((b) => b.size >= length + kerf - 1e-9)
        if (existing) {
          existing.cuts.push(length)
          existing.size -= length + kerf
        } else bins.push({ size: stock - length, cuts: [length] })
      }
      return (
        'Stock pieces: ' +
        bins.length +
        '\n' +
        bins
          .map(
            ({ size, cuts }, i) =>
              i + 1 + ': ' + cuts.join(' + ') + ' mm · leftover ' + format(Math.max(0, size)) + ' mm',
          )
          .join('\n')
      )
    },
    /^Stock pieces: 2/,
    p(
      'Estimate a cutting plan using first-fit decreasing and a kerf allowance between cuts.',
      'قدّر خطة قص باستخدام أول موضع مناسب حسب الترتيب التنازلي مع احتساب عرض الشق بين القطع.',
    ),
  ),
  operation(
    818,
    'إنشاء مخطط قص ألواح مستطيلة',
    'general',
    [
      n('Sheet width (mm)', 'عرض اللوح بالملليمتر', 1000),
      n('Sheet height (mm)', 'ارتفاع اللوح بالملليمتر', 700),
      n('Cut gap (mm)', 'فاصل القطع بالملليمتر', 4),
      b('One item per line: width, height, quantity', 'عنصر لكل سطر: العرض، الارتفاع، العدد', '400,300,3\n250,200,2'),
    ],
    ([a, b, c, value]) => {
      const width = limit(a),
        height = limit(b),
        gap = between(number(c), 0, 50)
      const parts = itemList(value)
        .flatMap((line) => {
          const [w, h, n, rest] = line.split(',')
          if (!w || !h || !n || rest) invalid()
          return Array.from({ length: between(integer(n), 1, 40) }, () => ({ w: limit(w), h: limit(h) }))
        })
        .sort((a, b) => b.w * b.h - a.w * a.h)
      if (!parts.length || parts.length > 120) invalid()
      const layout: { empty: Rect[]; items: Rect[] }[] = []
      const place = (sheet: (typeof layout)[number], part: { w: number; h: number }) => {
        const options = [part, { w: part.h, h: part.w }]
        for (let i = 0; i < sheet.empty.length; i++) {
          const box = sheet.empty[i],
            dims = options.find((p) => p.w <= box.w + 1e-8 && p.h <= box.h + 1e-8)
          if (!dims) continue
          sheet.empty.splice(i, 1)
          sheet.items.push({ x: box.x, y: box.y, ...dims })
          const right = { x: box.x + dims.w + gap, y: box.y, w: box.w - dims.w - gap, h: dims.h }
          const bottom = { x: box.x, y: box.y + dims.h + gap, w: box.w, h: box.h - dims.h - gap }
          sheet.empty.push(...[right, bottom].filter((r) => r.w > 0 && r.h > 0))
          return true
        }
        return false
      }
      for (const part of parts) {
        if (layout.some((sheet) => place(sheet, part))) continue
        const next = { empty: [{ x: 0, y: 0, w: width, h: height }], items: [] }
        if (!place(next, part) || layout.length >= 20) invalid()
        layout.push(next)
      }
      const ratio = 280 / Math.max(width, height),
        labels = layout.map((_, i) => 'Sheet ' + (i + 1))
      const spanX = width * ratio + 24,
        spanY = height * ratio + 38
      const chart = layout
        .map(({ items }, i) => {
          const x = (i % 3) * spanX + 9,
            y = Math.floor(i / 3) * spanY + 20
          return (
            '<rect x="' +
            x +
            '" y="' +
            y +
            '" width="' +
            width * ratio +
            '" height="' +
            height * ratio +
            '" fill="#2a2330"/>' +
            '<text x="' +
            x +
            '" y="' +
            (y - 5) +
            '" font-size="11">' +
            labels[i] +
            '</text>' +
            items
              .map(
                (r) =>
                  '<rect x="' +
                  (x + r.x * ratio) +
                  '" y="' +
                  (y + r.y * ratio) +
                  '" width="' +
                  r.w * ratio +
                  '" height="' +
                  r.h * ratio +
                  '" fill="#975170" stroke="#fff" stroke-width=".4"/>',
              )
              .join('')
          )
        })
        .join('')
      return {
        ...svg(chart, spanX * Math.min(3, layout.length), spanY * Math.ceil(layout.length / 3), 'sheet-cut-layout.svg'),
        text: 'Sheets: ' + layout.length + '\nParts: ' + parts.length,
      }
    },
    'Sheets: 1\nParts: 5',
    p(
      'Generate a guillotine-style cutting layout with optional rotation and a cut gap.',
      'أنشئ مخطط قص مستقيم مع إمكانية تدوير القطع وإضافة فاصل بينها.',
    ),
  ),
  operation(
    820,
    'جدول مقارنة مقاسات رؤوس الحفر',
    'general',
    [
      n('Target size (mm)', 'المقاس المستهدف بالملليمتر', 6.35),
      choice(p('Reference series', 'سلسلة المقاسات'), [
        ['all', 'Metric and fractional inch', 'متري وكسور البوصة'],
        ['metric', 'Metric 0.5 mm steps', 'متري بخطوات ٠٫٥ مم'],
        ['imperial', 'Fractional inch 1/64 steps', 'كسور البوصة بخطوات ١/٦٤'],
      ]),
    ],
    ([value, series]) => {
      const target = between(number(value), 0.3, 30)
      function fractionName(i: number) {
        const d = Number(gcd(BigInt(i), 64n))
        return i / d + '/' + 64 / d + ' in'
      }
      const list = [
        ...(series === 'imperial'
          ? []
          : Array.from({ length: 60 }, (_, i) => ({ name: (i + 1) * 0.5 + ' mm', mm: (i + 1) * 0.5 }))),
        ...(series === 'metric'
          ? []
          : Array.from({ length: 64 }, (_, i) => ({ name: fractionName(i + 1), mm: ((i + 1) * 25.4) / 64 }))),
      ]
        .sort((a, b) => Math.abs(a.mm - target) - Math.abs(b.mm - target) || a.mm - b.mm)
        .slice(0, 8)
      return list.map((r) => r.name + '\t' + format(r.mm, 8) + ' mm\tΔ ' + format(r.mm - target, 6)).join('\n')
    },
    /^1\/4 in\t6\.35 mm\tΔ 0/,
  ),
]
