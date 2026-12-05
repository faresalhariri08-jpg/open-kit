import { aboveZero, between, decimal, format, integer, invalid, number, operation, outputFile, pair } from './model'

type Parameter = readonly [english: string, arabic: string, example: number, positive?: boolean]
type Formula = (value: number, a: number, b: number, c: number) => number
type Distribution = {
  name: ReturnType<typeof pair>
  parameters: readonly Parameter[]
  cdf: Formula
  density: Formula
  quantile: Formula
  median: number
  medianDensity: number
}

const location = ['Location', 'معامل الموقع', 0] as const
const scale = ['Scale', 'معامل المقياس', 1, true] as const
const shape = ['Shape', 'معامل الشكل', 2, true] as const
const minimum = ['Minimum', 'الحد الأدنى', 0] as const
const width = ['Width', 'عرض المجال', 2, true] as const
const negativeLog = (p: number) => -Math.log1p(-p)
const logistic = (x: number) => 1 / (1 + Math.exp(-x))
const logOdds = (p: number) => Math.log(p) - Math.log1p(-p)
const LN2 = Math.LN2
const PI = Math.PI
const interior = (x: number) => x > 0 && x < 1

const distributions: Distribution[] = [
  { name: pair('Continuous Uniform', 'التوزيع المنتظم المستمر'), parameters: [minimum, width],
    cdf: (x, a, w) => Math.max(0, Math.min(1, (x - a) / w)),
    density: (x, a, w) => x >= a && x <= a + w ? 1 / w : 0,
    quantile: (p, a, w) => a + w * p, median: 1, medianDensity: 0.5 },
  { name: pair('Exponential', 'التوزيع الأسي'), parameters: [scale],
    cdf: (x, s) => x <= 0 ? 0 : -Math.expm1(-x / s),
    density: (x, s) => x < 0 ? 0 : Math.exp(-x / s) / s,
    quantile: (p, s) => s * negativeLog(p), median: LN2, medianDensity: 0.5 },
  { name: pair('Logistic', 'التوزيع اللوجستي'), parameters: [location, scale],
    cdf: (x, a, s) => logistic((x - a) / s),
    density: (x, a, s) => { const tail = Math.exp(-Math.abs((x - a) / s)); return tail / ((1 + tail) ** 2 * s) },
    quantile: (p, a, s) => a + s * logOdds(p), median: 0, medianDensity: 0.25 },
  { name: pair('Laplace', 'توزيع لابلاس'), parameters: [location, scale],
    cdf: (x, a, s) => x < a ? Math.exp((x - a) / s) / 2 : 1 - Math.exp((a - x) / s) / 2,
    density: (x, a, s) => Math.exp(-Math.abs(x - a) / s) / (2 * s),
    quantile: (p, a, s) => a + s * (p < 0.5 ? Math.log(2 * p) : -Math.log(2 * (1 - p))),
    median: 0, medianDensity: 0.5 },
  { name: pair('Cauchy', 'توزيع كوشي'), parameters: [location, scale],
    cdf: (x, a, s) => x < a ? Math.atan(s / (a - x)) / PI : 1 - Math.atan(s / (x - a)) / PI,
    density: (x, a, s) => 1 / (PI * s * (1 + ((x - a) / s) ** 2)),
    quantile: (p, a, s) => p === 0.5 ? a : p < 0.5 ? a - s / Math.tan(PI * p) : a + s / Math.tan(PI * (1 - p)),
    median: 0, medianDensity: 1 / PI },
  { name: pair('Gumbel Maxima', 'توزيع غامبل للقيم العظمى'), parameters: [location, scale],
    cdf: (x, a, s) => Math.exp(-Math.exp((a - x) / s)),
    density: (x, a, s) => { const z = (a - x) / s; return Math.exp(z - Math.exp(z)) / s },
    quantile: (p, a, s) => a - s * Math.log(-Math.log(p)),
    median: -Math.log(LN2), medianDensity: LN2 / 2 },
  { name: pair('Gumbel Minima', 'توزيع غامبل للقيم الصغرى'), parameters: [location, scale],
    cdf: (x, a, s) => -Math.expm1(-Math.exp((x - a) / s)),
    density: (x, a, s) => { const z = (x - a) / s; return Math.exp(z - Math.exp(z)) / s },
    quantile: (p, a, s) => a + s * Math.log(negativeLog(p)),
    median: Math.log(LN2), medianDensity: LN2 / 2 },
  { name: pair('Rayleigh', 'توزيع رايلي'), parameters: [scale],
    cdf: (x, s) => x <= 0 ? 0 : -Math.expm1(-0.5 * (x / s) ** 2),
    density: (x, s) => x <= 0 ? 0 : Math.exp(Math.log(x / s) - 0.5 * (x / s) ** 2) / s,
    quantile: (p, s) => s * Math.sqrt(2 * negativeLog(p)),
    median: Math.sqrt(2 * LN2), medianDensity: Math.sqrt(2 * LN2) / 2 },
  { name: pair('Weibull', 'توزيع ويبل'), parameters: [scale, shape],
    cdf: (x, s, k) => x <= 0 ? 0 : -Math.expm1(-((x / s) ** k)),
    density: (x, s, k) => x < 0 ? 0 : x === 0 ? (k > 1 ? 0 : k === 1 ? 1 / s : Infinity)
      : k / s * Math.exp((k - 1) * Math.log(x / s) - (x / s) ** k),
    quantile: (p, s, k) => s * negativeLog(p) ** (1 / k),
    median: Math.sqrt(LN2), medianDensity: Math.sqrt(LN2) },
  { name: pair('Log-Logistic', 'التوزيع اللوغاريتمي اللوجستي'), parameters: [scale, shape],
    cdf: (x, s, k) => x <= 0 ? 0 : logistic(k * Math.log(x / s)),
    density: (x, s, k) => {
      if (x < 0) return 0
      if (x === 0) return k > 1 ? 0 : k === 1 ? 1 / s : Infinity
      const tail = Math.exp(-Math.abs(k * Math.log(x / s)))
      return Math.exp(Math.log(k) - Math.log(x) + Math.log(tail) - 2 * Math.log1p(tail))
    },
    quantile: (p, s, k) => s * Math.exp(logOdds(p) / k), median: 1, medianDensity: 0.5 },
  { name: pair('Power Function', 'توزيع دالة القوة'), parameters: [shape],
    cdf: (x, k) => x <= 0 ? 0 : x >= 1 ? 1 : x ** k,
    density: (x, k) => x < 0 || x > 1 ? 0 : k * x ** (k - 1),
    quantile: (p, k) => p ** (1 / k), median: Math.SQRT1_2, medianDensity: Math.SQRT2 },
  { name: pair('Kumaraswamy', 'توزيع كوماراسوامي'), parameters: [shape, ['Second shape', 'معامل الشكل الثاني', 1, true]],
    cdf: (x, a, b) => x <= 0 ? 0 : x >= 1 ? 1 : -Math.expm1(b * Math.log1p(-(x ** a))),
    density: (x, a, b) => x < 0 || x > 1 ? 0 : a * b * x ** (a - 1) * (1 - x ** a) ** (b - 1),
    quantile: (p, a, b) => (-Math.expm1(-negativeLog(p) / b)) ** (1 / a),
    median: Math.SQRT1_2, medianDensity: Math.SQRT2 },
  { name: pair('Pareto Type I', 'توزيع باريتو من النوع الأول'), parameters: [['Positive minimum', 'الحد الأدنى الموجب', 1, true], shape],
    cdf: (x, m, k) => x < m ? 0 : -Math.expm1(k * Math.log(m / x)),
    density: (x, m, k) => x < m ? 0 : k / x * (m / x) ** k,
    quantile: (p, m, k) => m * Math.exp(negativeLog(p) / k),
    median: Math.SQRT2, medianDensity: Math.SQRT1_2 },
  { name: pair('Lomax', 'توزيع لوماكس'), parameters: [scale, shape],
    cdf: (x, s, k) => x < 0 ? 0 : -Math.expm1(-k * Math.log1p(x / s)),
    density: (x, s, k) => x < 0 ? 0 : k / s * Math.exp(-(k + 1) * Math.log1p(x / s)),
    quantile: (p, s, k) => s * Math.expm1(negativeLog(p) / k),
    median: Math.SQRT2 - 1, medianDensity: Math.SQRT1_2 },
  { name: pair('Triangular', 'التوزيع المثلثي'), parameters: [minimum, width, ['Mode position within the range (0–1)', 'موضع المنوال ضمن المجال (٠–١)', 0.5]],
    cdf: (x, a, w, mode) => {
      const z = (x - a) / w
      return z <= 0 ? 0 : z >= 1 ? 1 : z < mode ? z ** 2 / mode : 1 - (1 - z) ** 2 / (1 - mode)
    },
    density: (x, a, w, mode) => {
      const z = (x - a) / w
      return z <= 0 || z >= 1 ? 0 : 2 / w * (z < mode ? z / mode : (1 - z) / (1 - mode))
    },
    quantile: (p, a, w, mode) => a + w * (p < mode ? Math.sqrt(p * mode) : 1 - Math.sqrt((1 - p) * (1 - mode))),
    median: 1, medianDensity: 1 },
  { name: pair('Arcsine', 'توزيع جيب الزاوية العكسي'), parameters: [],
    cdf: (x) => x <= 0 ? 0 : x >= 1 ? 1 : 2 / PI * Math.asin(Math.sqrt(x)),
    density: (x) => x === 0 || x === 1 ? Infinity : interior(x) ? 1 / (PI * Math.sqrt(x * (1 - x))) : 0,
    quantile: (p) => Math.sin(PI * p / 2) ** 2, median: 0.5, medianDensity: 2 / PI },
  { name: pair('Hyperbolic Secant', 'توزيع القاطع الزائدي'), parameters: [location, scale],
    cdf: (x, a, s) => 2 / PI * Math.atan(Math.exp(PI / 2 * ((x - a) / s))),
    density: (x, a, s) => 0.5 / (s * Math.cosh(PI / 2 * ((x - a) / s))),
    quantile: (p, a, s) => p === 0.5 ? a : a + (p < 0.5 ? 1 : -1) * s * 2 / PI * Math.log(Math.tan(PI / 2 * Math.min(p, 1 - p))),
    median: 0, medianDensity: 0.5 },
  { name: pair('Frechet', 'توزيع فريشيه'), parameters: [scale, shape],
    cdf: (x, s, k) => x <= 0 ? 0 : Math.exp(-((s / x) ** k)),
    density: (x, s, k) => x <= 0 ? 0 : k / s * Math.exp((k + 1) * Math.log(s / x) - (s / x) ** k),
    quantile: (p, s, k) => s * (-Math.log(p)) ** (-1 / k),
    median: 1 / Math.sqrt(LN2), medianDensity: LN2 ** 1.5 },
  { name: pair('Gompertz', 'توزيع غومبرتز'), parameters: [scale, ['Shape', 'معامل الشكل', 1, true]],
    cdf: (x, s, k) => x < 0 ? 0 : -Math.expm1(-k * Math.expm1(x / s)),
    density: (x, s, k) => x < 0 ? 0 : Math.exp(Math.log(k / s) + x / s - k * Math.expm1(x / s)),
    quantile: (p, s, k) => s * Math.log1p(negativeLog(p) / k),
    median: Math.log1p(LN2), medianDensity: (1 + LN2) / 2 },
  { name: pair('Half Logistic', 'التوزيع نصف اللوجستي'), parameters: [scale],
    cdf: (x, s) => x < 0 ? 0 : Math.tanh(x / (2 * s)),
    density: (x, s) => { const tail = Math.exp(-x / s); return x < 0 ? 0 : 2 * tail / (s * (1 + tail) ** 2) },
    quantile: (p, s) => s * (Math.log1p(p) - Math.log1p(-p)),
    median: Math.log(3), medianDensity: 0.375 },
]

const functions = [
  pair('Density Calculator', 'حساب الكثافة'),
  pair('Cumulative Probability Calculator', 'حساب الاحتمال التراكمي'),
  pair('Interval Probability Calculator', 'حساب احتمال المجال'),
  pair('Quantile Calculator', 'حساب القيمة الكمية'),
  pair('Sample Generator', 'توليد عينة'),
]
const probabilityBetween = (p: number) => interior(p) ? p : invalid(
  'Enter a probability strictly between 0 and 1.',
  'أدخل احتمالًا أكبر من صفر وأصغر من واحد.',
)
const xLabel = pair('Evaluation point', 'نقطة التقييم')
const xField = (x: number) => decimal(xLabel, x)

function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return (state + 0.5) / 2 ** 32
  }
}

function build(distribution: Distribution, index: number) {
  const { name, parameters, cdf, density, quantile, median, medianDensity } = distribution
  const prefix = parameters.map(([en, ar, sample]) => decimal(pair(en, ar), sample))
  const first = 1201 + index * functions.length
  const descriptions = [
    pair('Evaluate the probability density at one point.', 'احسب كثافة الاحتمال عند نقطة واحدة.'),
    pair('Calculate the probability that a value is at or below the point.', 'احسب احتمال أن تكون القيمة عند نقطة معينة أو أقل منها.'),
    pair('Calculate the probability that a value falls between two bounds.', 'احسب احتمال وقوع القيمة بين حدّين.'),
    pair('Find the value at a specified cumulative probability.', 'أوجد القيمة الموافقة لاحتمال تراكمي محدد.'),
    pair('Generate a reproducible CSV sample using inverse-transform sampling.', 'ولّد عينة CSV قابلة لإعادة الإنتاج باستخدام التحويل العكسي.'),
  ]
  const create = (
    offset: number,
    fields: typeof prefix,
    run: (values: number[], model: [number, number, number]) => ReturnType<typeof outputFile> | string,
    expected: string | RegExp,
  ) => operation(
    first + offset, functions[offset][1] + ' · ' + name[1], 'education', [...prefix, ...fields],
    (inputs) => {
      const params = parameters.map((parameter, position) => {
        const value = number(inputs[position])
        const validated = parameter[3] ? aboveZero(value) : value
        return parameter[0].startsWith('Mode position') ? probabilityBetween(validated) : validated
      })
      const model: [number, number, number] = [params[0] ?? 0, params[1] ?? 0, params[2] ?? 0]
      return run(inputs.slice(parameters.length).map(number), model)
    },
    expected, pair(name[0] + '. ' + descriptions[offset][0], name[1] + '. ' + descriptions[offset][1]),
  )
  const upperQuartile = quantile(0.75, ...parameters.map(p => p[2]) as [number, number, number])
  return [
    create(0, [xField(median)], ([x], params) => format(density(x, ...params), 8), format(medianDensity, 8)),
    create(1, [xField(median)], ([x], params) => format(cdf(x, ...params), 8), '0.5'),
    create(2, [decimal(pair('Lower bound', 'الحدّ الأدنى'), median), decimal(pair('Upper bound', 'الحدّ الأعلى'), upperQuartile)],
      ([low, high], params) => {
        if (low > high) invalid('The lower bound must be at or below the upper bound.', 'يجب ألا يتجاوز الحدّ الأدنى الحدّ الأعلى.')
        return format(cdf(high, ...params) - cdf(low, ...params), 8)
      }, '0.25'),
    create(3, [decimal(pair('Cumulative probability (0–1)', 'الاحتمال التراكمي (٠–١)'), 0.5)],
      ([p], params) => format(quantile(probabilityBetween(p), ...params), 8), format(median, 8)),
    create(4, [
      decimal(pair('Number of rows (1–1,000)', 'عدد الصفوف (١–١٠٠٠)'), 5, true),
      decimal(pair('Seed (0–4,294,967,295)', 'بذرة التوليد (٠–٤٢٩٤٩٦٧٢٩٥)'), 42, true),
    ], ([count, seed], params) => {
      const random = seeded(between(integer(String(seed)), 0, 2 ** 32 - 1))
      const rows = Array.from({ length: between(count, 1, 1000) }, () => format(quantile(random(), ...params)))
      return outputFile('value\n' + rows.join('\n') + '\n', 'probability-sample.csv', 'text/csv')
    }, /^value\n(?:[-0-9.e+]+\n){5}$/),
  ]
}

export const catalog = distributions.flatMap((distribution, index) => functions.map(([label], feature) => ({
  id: 1201 + index * functions.length + feature,
  title: distribution.name[0] + ' ' + label,
  kind: 'Statistics continuous probability distribution ' + label,
})))
export const operations = distributions.flatMap(build)
