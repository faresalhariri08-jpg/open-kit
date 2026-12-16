import {
  aboveZero,
  between,
  decimal,
  format,
  invalid,
  nonnegative,
  number,
  operation,
  pair,
  text,
  type FieldSpec,
  type Operation,
} from './model'
import type { Category } from '../registry'

type Entry = {
  title: string
  arabic: string
  category: Category
  kind: string
  fields: FieldSpec[]
  run: (inputs: string[]) => string
  expected: string
}
type NumericField = readonly [english: string, arabic: string, sample: number, integer?: boolean]

const pos = (value: number) => aboveZero(value)
const nn = (value: number) => nonnegative(value)
const pct = (value: number) => between(value, 0, 100)
const whole = (value: number, min: number, max: number) => {
  if (!Number.isSafeInteger(value)) invalid('Enter a whole number.', 'أدخل عددًا صحيحًا.')
  return between(value, min, max)
}
const channel = (value: number) => whole(value, 0, 255)

function calc(
  title: string,
  arabic: string,
  category: Category,
  kind: string,
  fields: readonly NumericField[],
  formula: (values: number[]) => number | string,
  expected: string,
  unit = '',
): Entry {
  return {
    title,
    arabic,
    category,
    kind,
    fields: fields.map(([en, ar, sample, integer]) => decimal(pair(en, ar), sample, integer)),
    run: (inputs) => {
      const answer = formula(inputs.map(number))
      return typeof answer === 'number' ? format(answer) + unit : answer
    },
    expected,
  }
}
function transform(
  title: string,
  arabic: string,
  category: Category,
  kind: string,
  fields: FieldSpec[],
  run: (inputs: string[]) => string,
  expected: string,
): Entry {
  return { title, arabic, category, kind, fields, run, expected }
}
const colorField = (en: string, ar: string, sample: string): FieldSpec => ({
  label: pair(en, ar),
  kind: 'color',
  sample,
})
const numField = (en: string, ar: string, sample: number): FieldSpec => decimal(pair(en, ar), sample)

// --- Color helpers -----------------------------------------------------------
type RGB = [number, number, number]
function parseHex(value: string): RGB {
  const normalized = value.trim().toLowerCase().replace(/^#/, '')
  if (!/^(?:[a-f\d]{3}|[a-f\d]{6})$/.test(normalized))
    invalid('Enter a valid HEX color such as #336699.', 'أدخل لون HEX صالحًا مثل ‎#336699.')
  const full = normalized.length === 3 ? [...normalized].map((c) => c + c).join('') : normalized
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as RGB
}
const toHex = (rgb: readonly number[]) =>
  '#' + rgb.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')
function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const [red, green, blue] = [r / 255, g / 255, b / 255]
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const diff = max - min
  const light = (max + min) / 2
  if (!diff) return [0, 0, light]
  const sector = max === red ? (green - blue) / diff : max === green ? 2 + (blue - red) / diff : 4 + (red - green) / diff
  return [((60 * sector) % 360 + 360) % 360, diff / (1 - Math.abs(2 * light - 1)), light]
}
function hslToRgb(hue: number, saturation: number, light: number): RGB {
  const h = (((hue % 360) + 360) % 360) / 60
  const chroma = (1 - Math.abs(2 * light - 1)) * saturation
  const x = chroma * (1 - Math.abs((h % 2) - 1))
  const m = light - chroma / 2
  const sectors: RGB[] = [
    [chroma, x, 0],
    [x, chroma, 0],
    [0, chroma, x],
    [0, x, chroma],
    [x, 0, chroma],
    [chroma, 0, x],
  ]
  return sectors[Math.floor(h) % 6].map((v) => (v + m) * 255) as RGB
}
const linearChannel = (x: number) => {
  const c = x / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const relativeLuminance = ([r, g, b]: RGB) =>
  0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b)
function labColor(rgb: RGB): [number, number, number] {
  const [r, g, b] = rgb.map(linearChannel)
  const xyz: RGB = [
    (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047,
    r * 0.2126729 + g * 0.7151522 + b * 0.072175,
    (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883,
  ]
  const f = xyz.map((v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116))
  return [116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])]
}
const fixed2 = (value: number) => (Object.is(Math.round(value * 100), -0) ? '0.00' : value.toFixed(2))
const simulate = (rgb: RGB, matrix: readonly (readonly number[])[]) =>
  toHex(matrix.map((row) => row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))

const entries: Entry[] = [
  // --- Business 1801–1805: course and training operations -------------------
  calc('Course Cohort Break-Even Enrollment Calculator', 'حاسبة عدد المسجلين لتعادل دفعة دورة', 'business',
    'business education cohort break-even enrollment',
    [['Fixed course cost', 'التكلفة الثابتة للدورة', 12000], ['Price per learner', 'سعر المتعلم الواحد', 300], ['Variable cost per learner', 'التكلفة المتغيرة لكل متعلم', 100]],
    ([fixed, price, variable]) => {
      nn(fixed); pos(price); nn(variable)
      if (price <= variable) invalid('The price must exceed the variable cost per learner.', 'يجب أن يتجاوز السعر التكلفة المتغيرة لكل متعلم.')
      return Math.ceil(fixed / (price - variable))
    }, '60 learners', ' learners'),
  calc('Instructor Teaching Utilization Calculator', 'حاسبة نسبة استغلال وقت تدريس المدرب', 'business',
    'business education instructor utilization teaching hours',
    [['Teaching hours', 'ساعات التدريس', 18], ['Available hours', 'الساعات المتاحة', 24]],
    ([teaching, available]) => {
      nn(teaching); pos(available)
      if (teaching > available) invalid('Teaching hours cannot exceed available hours.', 'لا يمكن أن تتجاوز ساعات التدريس الساعات المتاحة.')
      return (teaching / available) * 100
    }, '75%', '%'),
  calc('Training Cost per Learner-Hour Calculator', 'حاسبة تكلفة التدريب لكل ساعة متعلم', 'business',
    'business education training cost learner hour',
    [['Total training cost', 'إجمالي تكلفة التدريب', 9000], ['Learners', 'عدد المتعلمين', 30, true], ['Training hours', 'ساعات التدريب', 10]],
    ([cost, learners, hours]) => nn(cost) / (whole(learners, 1, 1_000_000) * pos(hours)),
    '30 per learner-hour', ' per learner-hour'),
  calc('Expected Course Refund Liability Calculator', 'حاسبة التزام استرداد رسوم الدورة المتوقع', 'business',
    'business education refund liability dropout',
    [['Enrolled learners', 'المتعلمون المسجلون', 200, true], ['Expected dropout rate (%)', 'نسبة التسرب المتوقعة (%)', 15], ['Fee per learner', 'رسوم المتعلم الواحد', 400], ['Refund share (%)', 'نسبة الاسترداد (%)', 80]],
    ([enrolled, dropout, fee, refund]) =>
      whole(enrolled, 0, 10_000_000) * (pct(dropout) / 100) * nn(fee) * (pct(refund) / 100), '9600'),
  calc('Classroom Seat Revenue at Occupancy Calculator', 'حاسبة إيراد مقاعد القاعة عند نسبة إشغال', 'business',
    'business education classroom seat occupancy revenue',
    [['Seats', 'عدد المقاعد', 120, true], ['Occupancy (%)', 'نسبة الإشغال (%)', 75], ['Price per seat', 'سعر المقعد الواحد', 50]],
    ([seats, occupancy, price]) => whole(seats, 0, 1_000_000) * (pct(occupancy) / 100) * nn(price), '4500'),

  // --- Education 1806–1825: mathematics -------------------------------------
  calc('Arithmetic Sequence Term Calculator', 'حاسبة حد المتتالية الحسابية', 'education',
    'education mathematics arithmetic sequence nth term',
    [['First term', 'الحد الأول', 3], ['Common difference', 'الفرق المشترك', 4], ['Term number', 'رقم الحد', 10, true]],
    ([first, diff, n]) => first + (whole(n, 1, 1_000_000) - 1) * diff, '39'),
  calc('Geometric Sequence Term Calculator', 'حاسبة حد المتتالية الهندسية', 'education',
    'education mathematics geometric sequence nth term',
    [['First term', 'الحد الأول', 2], ['Common ratio', 'النسبة المشتركة', 3], ['Term number', 'رقم الحد', 5, true]],
    ([first, ratio, n]) => first * ratio ** (whole(n, 1, 10_000) - 1), '162'),
  calc('Arithmetic Series Sum Calculator', 'حاسبة مجموع المتسلسلة الحسابية', 'education',
    'education mathematics arithmetic series sum',
    [['First term', 'الحد الأول', 3], ['Common difference', 'الفرق المشترك', 4], ['Number of terms', 'عدد الحدود', 10, true]],
    ([first, diff, n]) => (whole(n, 1, 1_000_000) / 2) * (2 * first + (n - 1) * diff), '210'),
  calc('Finite Geometric Series Sum Calculator', 'حاسبة مجموع المتسلسلة الهندسية المنتهية', 'education',
    'education mathematics finite geometric series sum',
    [['First term', 'الحد الأول', 2], ['Common ratio', 'النسبة المشتركة', 3], ['Number of terms', 'عدد الحدود', 5, true]],
    ([first, ratio, n]) => {
      whole(n, 1, 10_000)
      return ratio === 1 ? first * n : (first * (ratio ** n - 1)) / (ratio - 1)
    }, '242'),
  calc('Slope Between Two Points Calculator', 'حاسبة ميل الخط بين نقطتين', 'education',
    'education mathematics slope two points coordinate geometry',
    [['First x', 'س الأولى', 1], ['First y', 'ص الأولى', 2], ['Second x', 'س الثانية', 5], ['Second y', 'ص الثانية', 10]],
    ([x1, y1, x2, y2]) => {
      if (x1 === x2) invalid('A vertical line has an undefined slope.', 'ميل الخط العمودي غير معرّف.')
      return (y2 - y1) / (x2 - x1)
    }, '2'),
  calc('Segment Midpoint Calculator', 'حاسبة نقطة منتصف قطعة مستقيمة', 'education',
    'education mathematics midpoint segment coordinates',
    [['First x', 'س الأولى', 1], ['First y', 'ص الأولى', 2], ['Second x', 'س الثانية', 5], ['Second y', 'ص الثانية', 10]],
    ([x1, y1, x2, y2]) => `${format((x1 + x2) / 2)}, ${format((y1 + y2) / 2)}`, '3, 6'),
  calc('Coordinate Distance Calculator', 'حاسبة المسافة بين نقطتين إحداثيتين', 'education',
    'education mathematics distance formula coordinates',
    [['First x', 'س الأولى', 0], ['First y', 'ص الأولى', 0], ['Second x', 'س الثانية', 3], ['Second y', 'ص الثانية', 4]],
    ([x1, y1, x2, y2]) => Math.hypot(x2 - x1, y2 - y1), '5'),
  calc('Heron Triangle Area from Three Sides Calculator', 'حاسبة مساحة المثلث بصيغة هيرون من أضلاعه الثلاثة', 'education',
    'education mathematics heron formula triangle area sides',
    [['Side a', 'الضلع أ', 3], ['Side b', 'الضلع ب', 4], ['Side c', 'الضلع ج', 5]],
    ([a, b, c]) => {
      pos(a); pos(b); pos(c)
      if (a + b <= c || a + c <= b || b + c <= a)
        invalid('The sides must satisfy the triangle inequality.', 'يجب أن تحقق الأضلاع متباينة المثلث.')
      const s = (a + b + c) / 2
      return Math.sqrt(s * (s - a) * (s - b) * (s - c))
    }, '6'),
  calc('Pythagorean Hypotenuse Calculator', 'حاسبة وتر المثلث القائم', 'education',
    'education mathematics pythagorean hypotenuse legs',
    [['First leg', 'الضلع القائم الأول', 3], ['Second leg', 'الضلع القائم الثاني', 4]],
    ([a, b]) => Math.hypot(pos(a), pos(b)), '5'),
  calc('Right-Triangle Missing Leg Calculator', 'حاسبة الضلع القائم المجهول في مثلث قائم', 'education',
    'education mathematics pythagorean missing leg',
    [['Hypotenuse', 'الوتر', 5], ['Known leg', 'الضلع القائم المعلوم', 3]],
    ([hypotenuse, leg]) => {
      pos(hypotenuse); pos(leg)
      if (leg >= hypotenuse) invalid('The known leg must be shorter than the hypotenuse.', 'يجب أن يكون الضلع المعلوم أقصر من الوتر.')
      return Math.sqrt(hypotenuse ** 2 - leg ** 2)
    }, '4'),
  calc('Polygon Interior Angle Sum Calculator', 'حاسبة مجموع الزوايا الداخلية لمضلع', 'education',
    'education mathematics polygon interior angle sum',
    [['Number of sides', 'عدد الأضلاع', 6, true]],
    ([n]) => (whole(n, 3, 10_000) - 2) * 180, '720°', '°'),
  calc('Regular Polygon Exterior Angle Calculator', 'حاسبة الزاوية الخارجية لمضلع منتظم', 'education',
    'education mathematics regular polygon exterior angle',
    [['Number of sides', 'عدد الأضلاع', 8, true]],
    ([n]) => 360 / whole(n, 3, 10_000), '45°', '°'),
  calc('Trapezoid Area from Parallel Sides Calculator', 'حاسبة مساحة شبه المنحرف من قاعدتيه المتوازيتين', 'education',
    'education mathematics trapezoid area parallel sides height',
    [['First parallel side', 'القاعدة المتوازية الأولى', 6], ['Second parallel side', 'القاعدة المتوازية الثانية', 10], ['Height', 'الارتفاع', 4]],
    ([a, b, h]) => ((pos(a) + pos(b)) / 2) * pos(h), '32'),
  calc('Cylinder Volume Calculator', 'حاسبة حجم الأسطوانة', 'education',
    'education mathematics cylinder volume radius height',
    [['Radius', 'نصف القطر', 3], ['Height', 'الارتفاع', 5]],
    ([r, h]) => Math.PI * pos(r) ** 2 * pos(h), '141.371669412'),
  calc('Sphere Surface Area Calculator', 'حاسبة مساحة سطح الكرة', 'education',
    'education mathematics sphere surface area radius',
    [['Radius', 'نصف القطر', 3]],
    ([r]) => 4 * Math.PI * pos(r) ** 2, '113.097335529'),
  calc('Cone Volume Calculator', 'حاسبة حجم المخروط', 'education',
    'education mathematics cone volume radius height',
    [['Radius', 'نصف القطر', 3], ['Height', 'الارتفاع', 4]],
    ([r, h]) => (Math.PI * pos(r) ** 2 * pos(h)) / 3, '37.6991118431'),
  calc('Rectangular Box Space Diagonal Calculator', 'حاسبة قطر متوازي المستطيلات الفراغي', 'education',
    'education mathematics rectangular box space diagonal',
    [['Length', 'الطول', 3], ['Width', 'العرض', 4], ['Height', 'الارتفاع', 12]],
    ([l, w, h]) => Math.hypot(pos(l), pos(w), pos(h)), '13'),
  calc('Doubling Time at Constant Growth Rate Calculator', 'حاسبة زمن التضاعف عند معدل نمو ثابت', 'education',
    'education mathematics doubling time exponential growth rate',
    [['Growth rate per period (%)', 'معدل النمو في الفترة (%)', 7]],
    ([rate]) => Math.LN2 / Math.log1p(between(rate, 0.000001, 1000) / 100),
    '10.2447683511 periods', ' periods'),
  calc('Logarithm Change-of-Base Calculator', 'حاسبة اللوغاريتم بتغيير الأساس', 'education',
    'education mathematics logarithm change of base',
    [['Value', 'القيمة', 32], ['Base', 'الأساس', 2]],
    ([value, base]) => {
      pos(value); pos(base)
      if (base === 1) invalid('The logarithm base cannot be 1.', 'لا يمكن أن يكون أساس اللوغاريتم ١.')
      return Math.log(value) / Math.log(base)
    }, '5'),
  calc('Harmonic Sum Calculator', 'حاسبة المجموع التوافقي', 'education',
    'education mathematics harmonic series partial sum',
    [['Number of terms', 'عدد الحدود', 4, true]],
    ([n]) => {
      whole(n, 1, 100_000)
      let sum = 0
      for (let i = 1; i <= n; i++) sum += 1 / i
      return sum
    }, '2.08333333333'),

  // --- Education 1826–1845: science -----------------------------------------
  calc('Average Velocity from Displacement and Time Calculator', 'حاسبة السرعة المتوسطة من الإزاحة والزمن', 'education',
    'education science physics average velocity displacement',
    [['Displacement (m)', 'الإزاحة (م)', 100], ['Time (s)', 'الزمن (ث)', 20]],
    ([displacement, time]) => displacement / pos(time), '5 m/s', ' m/s'),
  calc('Acceleration from Velocity Change Calculator', 'حاسبة التسارع من تغير السرعة', 'education',
    'education science physics acceleration velocity change',
    [['Initial velocity (m/s)', 'السرعة الابتدائية (م/ث)', 10], ['Final velocity (m/s)', 'السرعة النهائية (م/ث)', 30], ['Time (s)', 'الزمن (ث)', 5]],
    ([initial, final, time]) => (final - initial) / pos(time), '4 m/s²', ' m/s²'),
  calc('Net Force from Mass and Acceleration Calculator', 'حاسبة القوة المحصلة من الكتلة والتسارع', 'education',
    'education science physics newton second law force',
    [['Mass (kg)', 'الكتلة (كغ)', 5], ['Acceleration (m/s²)', 'التسارع (م/ث²)', 4]],
    ([mass, acceleration]) => pos(mass) * acceleration, '20 N', ' N'),
  calc('Kinetic Energy Calculator', 'حاسبة طاقة الحركة', 'education',
    'education science physics kinetic energy mass speed',
    [['Mass (kg)', 'الكتلة (كغ)', 2], ['Speed (m/s)', 'السرعة (م/ث)', 10]],
    ([mass, speed]) => 0.5 * pos(mass) * nn(speed) ** 2, '100 J', ' J'),
  calc('Gravitational Potential Energy Calculator', 'حاسبة طاقة الوضع الجاذبية', 'education',
    'education science physics gravitational potential energy height',
    [['Mass (kg)', 'الكتلة (كغ)', 5], ['Height (m)', 'الارتفاع (م)', 10], ['Gravity (m/s²)', 'تسارع الجاذبية (م/ث²)', 9.8]],
    ([mass, height, gravity]) => pos(mass) * nn(height) * pos(gravity), '490 J', ' J'),
  calc('Mechanical Work from Force Distance and Angle Calculator', 'حاسبة الشغل الميكانيكي من القوة والمسافة والزاوية', 'education',
    'education science physics mechanical work force angle',
    [['Force (N)', 'القوة (نيوتن)', 20], ['Distance (m)', 'المسافة (م)', 6], ['Angle (degrees)', 'الزاوية (درجة)', 60]],
    ([force, distance, angle]) =>
      nn(force) * nn(distance) * Math.cos((between(angle, -360, 360) * Math.PI) / 180), '60 J', ' J'),
  calc('Mechanical Power from Work and Time Calculator', 'حاسبة القدرة الميكانيكية من الشغل والزمن', 'education',
    'education science physics mechanical power work time',
    [['Work (J)', 'الشغل (جول)', 600], ['Time (s)', 'الزمن (ث)', 30]],
    ([work, time]) => work / pos(time), '20 W', ' W'),
  calc('Momentum from Mass and Velocity Calculator', 'حاسبة كمية الحركة من الكتلة والسرعة', 'education',
    'education science physics momentum mass velocity',
    [['Mass (kg)', 'الكتلة (كغ)', 5], ['Velocity (m/s)', 'السرعة (م/ث)', 6]],
    ([mass, velocity]) => pos(mass) * velocity, '30 kg·m/s', ' kg·m/s'),
  calc('Density from Mass and Volume Calculator', 'حاسبة الكثافة من الكتلة والحجم', 'education',
    'education science density mass volume',
    [['Mass (g)', 'الكتلة (غ)', 200], ['Volume (cm³)', 'الحجم (سم³)', 50]],
    ([mass, volume]) => nn(mass) / pos(volume), '4 g/cm³', ' g/cm³'),
  calc('Pressure from Force and Area Calculator', 'حاسبة الضغط من القوة والمساحة', 'education',
    'education science physics pressure force area pascal',
    [['Force (N)', 'القوة (نيوتن)', 100], ['Area (m²)', 'المساحة (م²)', 0.5]],
    ([force, area]) => nn(force) / pos(area), '200 Pa', ' Pa'),
  calc('Coulomb Force Between Two Charges Calculator', 'حاسبة قوة كولوم بين شحنتين', 'education',
    'education science physics coulomb electrostatic force charges',
    [['First charge (C)', 'الشحنة الأولى (كولوم)', 0.000001], ['Second charge (C)', 'الشحنة الثانية (كولوم)', 0.000002], ['Separation (m)', 'المسافة بينهما (م)', 0.1]],
    ([q1, q2, r]) => (8.9875517873681764e9 * Math.abs(q1 * q2)) / pos(r) ** 2,
    '1.79751035747 N', ' N'),
  calc('Newtonian Gravitational Force Calculator', 'حاسبة قوة الجاذبية النيوتونية', 'education',
    'education science physics newton gravitation masses distance',
    [['First mass (kg)', 'الكتلة الأولى (كغ)', 1000], ['Second mass (kg)', 'الكتلة الثانية (كغ)', 1000], ['Separation (m)', 'المسافة بينهما (م)', 10]],
    ([m1, m2, r]) => (6.6743e-11 * pos(m1) * pos(m2)) / pos(r) ** 2, '6.6743e-7 N', ' N'),
  calc('pH from Hydrogen Ion Concentration Calculator', 'حاسبة الأس الهيدروجيني من تركيز أيونات الهيدروجين', 'education',
    'education science chemistry ph hydrogen ion concentration',
    [['Hydrogen ion concentration (mol/L)', 'تركيز أيونات الهيدروجين (مول/لتر)', 0.001]],
    ([concentration]) => -Math.log10(pos(concentration)), '3'),
  calc('Hydrogen Ion Concentration from pH Calculator', 'حاسبة تركيز أيونات الهيدروجين من الأس الهيدروجيني', 'education',
    'education science chemistry hydrogen ion concentration ph',
    [['pH', 'الأس الهيدروجيني', 3]],
    ([ph]) => 10 ** -between(ph, -10, 20), '0.001 mol/L', ' mol/L'),
  calc('Amount from Particle Count Using Avogadro Calculator', 'حاسبة كمية المادة من عدد الجسيمات باستخدام عدد أفوجادرو', 'education',
    'education science chemistry moles particles avogadro',
    [['Particle count', 'عدد الجسيمات', 1204400000000000000000000]],
    ([particles]) => nn(particles) / 6.022e23, '2 mol', ' mol'),
  calc('Boyle Law Final Pressure Calculator', 'حاسبة الضغط النهائي بقانون بويل', 'education',
    'education science chemistry boyle law gas pressure volume',
    [['Initial pressure', 'الضغط الابتدائي', 100], ['Initial volume', 'الحجم الابتدائي', 2], ['Final volume', 'الحجم النهائي', 4]],
    ([pressure, v1, v2]) => (pos(pressure) * pos(v1)) / pos(v2), '50'),
  calc('Charles Law Final Volume Calculator', 'حاسبة الحجم النهائي بقانون شارل', 'education',
    'education science chemistry charles law gas volume kelvin',
    [['Initial volume', 'الحجم الابتدائي', 2], ['Initial temperature (K)', 'درجة الحرارة الابتدائية (كلفن)', 300], ['Final temperature (K)', 'درجة الحرارة النهائية (كلفن)', 450]],
    ([volume, t1, t2]) => (pos(volume) * pos(t2)) / pos(t1), '3'),
  calc('Torque from Force Lever Arm and Angle Calculator', 'حاسبة عزم الدوران من القوة وذراع الرافعة والزاوية', 'education',
    'education science physics torque lever arm angle',
    [['Force (N)', 'القوة (نيوتن)', 50], ['Lever arm (m)', 'ذراع الرافعة (م)', 0.4], ['Angle (degrees)', 'الزاوية (درجة)', 90]],
    ([force, arm, angle]) =>
      nn(force) * nn(arm) * Math.sin((between(angle, -360, 360) * Math.PI) / 180), '20 N·m', ' N·m'),
  calc('Centripetal Acceleration Calculator', 'حاسبة التسارع المركزي', 'education',
    'education science physics centripetal acceleration circular motion',
    [['Speed (m/s)', 'السرعة (م/ث)', 10], ['Radius (m)', 'نصف القطر (م)', 5]],
    ([speed, radius]) => nn(speed) ** 2 / pos(radius), '20 m/s²', ' m/s²'),
  calc('Thin Lens Image Distance Calculator', 'حاسبة بعد الصورة في عدسة رقيقة', 'education',
    'education science physics thin lens image distance focal length',
    [['Focal length (cm)', 'البعد البؤري (سم)', 10], ['Object distance (cm)', 'بعد الجسم (سم)', 30]],
    ([focal, object]) => {
      pos(focal); pos(object)
      if (object === focal) invalid('An object at the focal point forms an image at infinity.', 'الجسم عند البؤرة يكوّن صورة عند اللانهاية.')
      return 1 / (1 / focal - 1 / object)
    }, '15 cm', ' cm'),

  // --- Education 1846–1865: study, lab, and school planning -----------------
  calc('Percent Error from Experimental Value Calculator', 'حاسبة نسبة الخطأ من القيمة التجريبية', 'education',
    'education lab percent error experimental accepted value',
    [['Experimental value', 'القيمة التجريبية', 9.8], ['Accepted value', 'القيمة المقبولة', 10]],
    ([experimental, accepted]) => {
      if (accepted === 0) invalid('The accepted value cannot be zero.', 'لا يمكن أن تكون القيمة المقبولة صفرًا.')
      return (Math.abs(experimental - accepted) / Math.abs(accepted)) * 100
    }, '2%', '%'),
  calc('Combined Standard Uncertainty Calculator', 'حاسبة عدم اليقين القياسي المدمج', 'education',
    'education lab combined standard uncertainty propagation',
    [['First uncertainty', 'عدم اليقين الأول', 3], ['Second uncertainty', 'عدم اليقين الثاني', 4]],
    ([a, b]) => Math.hypot(nn(a), nn(b)), '5'),
  calc('Relative Uncertainty Percentage Calculator', 'حاسبة نسبة عدم اليقين النسبي', 'education',
    'education lab relative uncertainty percentage measurement',
    [['Absolute uncertainty', 'عدم اليقين المطلق', 0.2], ['Measured value', 'القيمة المقاسة', 10]],
    ([uncertainty, value]) => {
      if (value === 0) invalid('The measured value cannot be zero.', 'لا يمكن أن تكون القيمة المقاسة صفرًا.')
      return (nn(uncertainty) / Math.abs(value)) * 100
    }, '2%', '%'),
  calc('Attendance Percentage from Sessions Attended Calculator', 'حاسبة نسبة الحضور من الجلسات المحضورة', 'education',
    'education study attendance percentage sessions',
    [['Sessions attended', 'الجلسات المحضورة', 45, true], ['Total sessions', 'إجمالي الجلسات', 50, true]],
    ([attended, total]) => {
      whole(attended, 0, 1_000_000); whole(total, 1, 1_000_000)
      if (attended > total) invalid('Attended sessions cannot exceed total sessions.', 'لا يمكن أن تتجاوز الجلسات المحضورة إجمالي الجلسات.')
      return (attended / total) * 100
    }, '90%', '%'),
  calc('Maximum Absences at Attendance Threshold Calculator', 'حاسبة أقصى غياب عند حد الحضور المطلوب', 'education',
    'education study maximum absences attendance threshold',
    [['Total sessions', 'إجمالي الجلسات', 60, true], ['Required attendance (%)', 'الحضور المطلوب (%)', 90]],
    ([total, threshold]) => Math.floor(whole(total, 1, 1_000_000) * (1 - pct(threshold) / 100) + 1e-9),
    '6 absences', ' absences'),
  calc('Credit Hours per Term to Graduate Calculator', 'حاسبة الساعات المعتمدة في الفصل للتخرج', 'education',
    'education study credit hours per term graduation plan',
    [['Remaining credit hours', 'الساعات المعتمدة المتبقية', 90], ['Remaining terms', 'الفصول المتبقية', 6, true]],
    ([credits, terms]) => nn(credits) / whole(terms, 1, 100), '15 credit hours per term', ' credit hours per term'),
  calc('Study Sessions Needed for Topic Backlog Calculator', 'حاسبة جلسات المذاكرة اللازمة لموضوعات متراكمة', 'education',
    'education study sessions needed topic backlog planning',
    [['Topics', 'عدد الموضوعات', 24, true], ['Minutes per topic', 'الدقائق لكل موضوع', 25], ['Minutes per session', 'دقائق الجلسة الواحدة', 50]],
    ([topics, perTopic, perSession]) =>
      Math.ceil((whole(topics, 0, 1_000_000) * pos(perTopic)) / pos(perSession)), '12 sessions', ' sessions'),
  calc('Revision Pages per Day Calculator', 'حاسبة صفحات المراجعة في اليوم', 'education',
    'education study revision pages per day plan',
    [['Pages to revise', 'الصفحات المطلوب مراجعتها', 240, true], ['Days available', 'الأيام المتاحة', 12, true]],
    ([pages, days]) => Math.ceil(whole(pages, 0, 10_000_000) / whole(days, 1, 100_000)),
    '20 pages per day', ' pages per day'),
  calc('Exam Minutes per Question Calculator', 'حاسبة دقائق الامتحان لكل سؤال', 'education',
    'education study exam minutes per question pacing',
    [['Exam minutes', 'دقائق الامتحان', 120], ['Questions', 'عدد الأسئلة', 40, true]],
    ([minutes, questions]) => pos(minutes) / whole(questions, 1, 100_000),
    '3 minutes per question', ' minutes per question'),
  calc('Exam Pacing Checkpoint Calculator', 'حاسبة نقطة ضبط إيقاع الامتحان', 'education',
    'education study exam pacing checkpoint elapsed time',
    [['Exam minutes', 'دقائق الامتحان', 120], ['Total questions', 'إجمالي الأسئلة', 40, true], ['Checkpoint question', 'سؤال نقطة الضبط', 10, true]],
    ([minutes, total, checkpoint]) => {
      pos(minutes); whole(total, 1, 100_000); whole(checkpoint, 1, 100_000)
      if (checkpoint > total) invalid('The checkpoint cannot exceed the total questions.', 'لا يمكن أن تتجاوز نقطة الضبط إجمالي الأسئلة.')
      return (minutes * checkpoint) / total
    }, '30 minutes elapsed', ' minutes elapsed'),
  calc('Flashcard Mastery Percentage Calculator', 'حاسبة نسبة إتقان البطاقات التعليمية', 'education',
    'education study flashcard mastery percentage',
    [['Mastered cards', 'البطاقات المتقنة', 84, true], ['Total cards', 'إجمالي البطاقات', 120, true]],
    ([mastered, total]) => {
      whole(mastered, 0, 10_000_000); whole(total, 1, 10_000_000)
      if (mastered > total) invalid('Mastered cards cannot exceed total cards.', 'لا يمكن أن تتجاوز البطاقات المتقنة إجمالي البطاقات.')
      return (mastered / total) * 100
    }, '70%', '%'),
  calc('Practice Question Allocation per Topic Calculator', 'حاسبة توزيع أسئلة التدريب على الموضوعات', 'education',
    'education study practice question allocation topics',
    [['Practice questions', 'أسئلة التدريب', 200, true], ['Topics', 'عدد الموضوعات', 8, true]],
    ([questions, topics]) => {
      whole(questions, 0, 10_000_000); whole(topics, 1, 100_000)
      return `${Math.floor(questions / topics)} per topic, ${questions % topics} remaining`
    }, '25 per topic, 0 remaining'),
  calc('Vocabulary Retention Forgetting Curve Calculator', 'حاسبة احتفاظ المفردات بمنحنى النسيان', 'education',
    'education study vocabulary retention forgetting curve stability',
    [['Initial retention (%)', 'الاحتفاظ الابتدائي (%)', 100], ['Days since study', 'الأيام منذ المذاكرة', 7], ['Memory stability (days)', 'ثبات الذاكرة (يوم)', 14]],
    ([initial, days, stability]) => pct(initial) * Math.exp(-nn(days) / pos(stability)),
    '60.6530659713%', '%'),
  calc('Adjusted Typing Speed from Accuracy Calculator', 'حاسبة سرعة الكتابة المعدلة بالدقة', 'education',
    'education study adjusted typing speed accuracy wpm',
    [['Gross speed (wpm)', 'السرعة الإجمالية (كلمة/دقيقة)', 60], ['Accuracy (%)', 'الدقة (%)', 95]],
    ([speed, accuracy]) => nn(speed) * (pct(accuracy) / 100), '57 wpm', ' wpm'),
  calc('Typing Error Rate Calculator', 'حاسبة نسبة أخطاء الكتابة', 'education',
    'education study typing error rate characters',
    [['Errors', 'عدد الأخطاء', 15, true], ['Characters typed', 'المحارف المكتوبة', 300, true]],
    ([errors, characters]) => {
      whole(errors, 0, 10_000_000); whole(characters, 1, 10_000_000)
      if (errors > characters) invalid('Errors cannot exceed characters typed.', 'لا يمكن أن تتجاوز الأخطاء المحارف المكتوبة.')
      return (errors / characters) * 100
    }, '5%', '%'),
  calc('Square-Root Grade Curve Calculator', 'حاسبة منحنى الدرجات بالجذر التربيعي', 'education',
    'education study square root grade curve score',
    [['Raw score (%)', 'الدرجة الخام (%)', 64]],
    ([score]) => 10 * Math.sqrt(pct(score)), '80%', '%'),
  calc('Class Percentile Rank Calculator', 'حاسبة الرتبة المئينية في الفصل', 'education',
    'education study class percentile rank scores',
    [['Scores below', 'الدرجات الأقل', 18, true], ['Equal scores', 'الدرجات المساوية', 2, true], ['Total scores', 'إجمالي الدرجات', 25, true]],
    ([below, equal, total]) => {
      whole(below, 0, 10_000_000); whole(equal, 0, 10_000_000); whole(total, 1, 10_000_000)
      if (below + equal > total) invalid('Below plus equal scores cannot exceed the total.', 'لا يمكن أن يتجاوز مجموع الأقل والمساوي الإجمالي.')
      return ((below + equal / 2) / total) * 100
    }, '76th percentile', 'th percentile'),
  calc('Syllabus Topic Time Allocation Calculator', 'حاسبة توزيع وقت موضوع في المنهج', 'education',
    'education study syllabus topic weighted time allocation',
    [['Total course minutes', 'إجمالي دقائق المقرر', 600], ['Topic weight', 'وزن الموضوع', 3], ['Total topic weights', 'إجمالي أوزان الموضوعات', 12]],
    ([minutes, weight, totalWeight]) => {
      pos(minutes); nn(weight); pos(totalWeight)
      if (weight > totalWeight) invalid('The topic weight cannot exceed the total weights.', 'لا يمكن أن يتجاوز وزن الموضوع إجمالي الأوزان.')
      return (minutes * weight) / totalWeight
    }, '150 minutes', ' minutes'),
  calc('Note Compression Ratio Calculator', 'حاسبة نسبة اختصار الملاحظات', 'education',
    'education study note compression ratio words reduction',
    [['Original words', 'كلمات النص الأصلي', 2000, true], ['Note words', 'كلمات الملاحظات', 500, true]],
    ([original, notes]) => {
      whole(original, 1, 100_000_000); whole(notes, 1, 100_000_000)
      if (notes > original) invalid('Note words cannot exceed original words.', 'لا يمكن أن تتجاوز كلمات الملاحظات كلمات النص الأصلي.')
      return `${format(original / notes)}:1 (${format((1 - notes / original) * 100)}% reduction)`
    }, '4:1 (75% reduction)'),
  calc('Active Recall Score Calculator', 'حاسبة درجة الاستدعاء النشط', 'education',
    'education study active recall score attempts',
    [['Correct recalls', 'الاستدعاءات الصحيحة', 36, true], ['Recall attempts', 'محاولات الاستدعاء', 45, true]],
    ([correct, attempts]) => {
      whole(correct, 0, 10_000_000); whole(attempts, 1, 10_000_000)
      if (correct > attempts) invalid('Correct recalls cannot exceed attempts.', 'لا يمكن أن تتجاوز الاستدعاءات الصحيحة المحاولات.')
      return (correct / attempts) * 100
    }, '80%', '%'),

  // --- Design 1866–1882: color ----------------------------------------------
  calc('RGB to CMYK Percentage Converter', 'محول RGB إلى نسب CMYK', 'design',
    'design color rgb to cmyk percentage conversion print',
    [['Red (0–255)', 'الأحمر (٠–٢٥٥)', 255, true], ['Green (0–255)', 'الأخضر (٠–٢٥٥)', 128, true], ['Blue (0–255)', 'الأزرق (٠–٢٥٥)', 0, true]],
    ([r, g, b]) => {
      const [red, green, blue] = [channel(r) / 255, channel(g) / 255, channel(b) / 255]
      const k = 1 - Math.max(red, green, blue)
      const part = (v: number) => (k === 1 ? 0 : ((1 - v - k) / (1 - k)) * 100)
      return `C ${format(part(red))}%, M ${format(part(green))}%, Y ${format(part(blue))}%, K ${format(k * 100)}%`
    }, 'C 0%, M 49.8039215686%, Y 100%, K 0%'),
  calc('CMYK to RGB Converter', 'محول CMYK إلى RGB', 'design',
    'design color cmyk to rgb conversion print',
    [['Cyan (%)', 'السماوي (%)', 0], ['Magenta (%)', 'الأرجواني (%)', 50], ['Yellow (%)', 'الأصفر (%)', 100], ['Black (%)', 'الأسود (%)', 0]],
    ([c, m, y, k]) => {
      const part = (v: number) => Math.round(255 * (1 - pct(v) / 100) * (1 - pct(k) / 100))
      return `rgb(${part(c)}, ${part(m)}, ${part(y)})`
    }, 'rgb(255, 128, 0)'),
  transform('Hex Color Channel Average Mixer', 'خالط متوسط قنوات لونين HEX', 'design',
    'design color hex average mix two colors',
    [colorField('First color', 'اللون الأول', '#000000'), colorField('Second color', 'اللون الثاني', '#ffffff')],
    ([a, b]) => {
      const first = parseHex(a)
      const second = parseHex(b)
      return toHex(first.map((v, i) => (v + second[i]) / 2))
    }, '#808080'),
  transform('Weighted Hex Color Mixer', 'خالط لونين HEX بأوزان', 'design',
    'design color weighted hex mix blend percentage',
    [colorField('First color', 'اللون الأول', '#000000'), colorField('Second color', 'اللون الثاني', '#ffffff'),
      numField('First color weight (%)', 'وزن اللون الأول (%)', 75)],
    ([a, b, weight]) => {
      const first = parseHex(a)
      const second = parseHex(b)
      const w = pct(number(weight)) / 100
      return toHex(first.map((v, i) => v * w + second[i] * (1 - w)))
    }, '#404040'),
  transform('Hex Color Grayscale Luminance Converter', 'محول لون HEX إلى رمادي بالإضاءة', 'design',
    'design color hex grayscale luminance rec709',
    [colorField('Color', 'اللون', '#ff0000')],
    ([value]) => {
      const [r, g, b] = parseHex(value)
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b
      return toHex([gray, gray, gray])
    }, '#363636'),
  transform('Hex Color Inversion Converter', 'محول عكس لون HEX', 'design',
    'design color hex invert negative complement channels',
    [colorField('Color', 'اللون', '#123456')],
    ([value]) => toHex(parseHex(value).map((v) => 255 - v)), '#edcba9'),
  transform('Hue Rotation Color Transformer', 'محول تدوير درجة لون HEX', 'design',
    'design color hue rotation shift hex hsl',
    [colorField('Color', 'اللون', '#ff0000'), numField('Hue rotation (degrees)', 'تدوير درجة اللون (درجة)', 120)],
    ([value, degrees]) => {
      const [hue, saturation, light] = rgbToHsl(parseHex(value))
      return toHex(hslToRgb(hue + between(number(degrees), -3600, 3600), saturation, light))
    }, '#00ff00'),
  transform('Saturation Scaling Color Transformer', 'محول قياس تشبع لون HEX', 'design',
    'design color saturation scale factor hex hsl',
    [colorField('Color', 'اللون', '#ff8080'), numField('Saturation factor (0–2)', 'عامل التشبع (٠–٢)', 0.5)],
    ([value, factor]) => {
      const [hue, saturation, light] = rgbToHsl(parseHex(value))
      return toHex(hslToRgb(hue, Math.min(1, saturation * between(number(factor), 0, 2)), light))
    }, '#dfa0a0'),
  transform('Lightness Shift Color Transformer', 'محول إزاحة إضاءة لون HEX', 'design',
    'design color lightness shift points hex hsl',
    [colorField('Color', 'اللون', '#808080'), numField('Lightness shift (points)', 'إزاحة الإضاءة (نقطة)', 10)],
    ([value, shift]) => {
      const [hue, saturation, light] = rgbToHsl(parseHex(value))
      const shifted = Math.max(0, Math.min(1, light + between(number(shift), -100, 100) / 100))
      return toHex(hslToRgb(hue, saturation, shifted))
    }, '#9a9a9a'),
  transform('Protanopia Color Simulation Converter', 'محول محاكاة عمى اللون الأحمر', 'design',
    'design color protanopia simulation color blindness',
    [colorField('Color', 'اللون', '#ff0000')],
    ([value]) => simulate(parseHex(value), [[0.567, 0.433, 0], [0.558, 0.442, 0], [0, 0.242, 0.758]]),
    '#918e00'),
  transform('Deuteranopia Color Simulation Converter', 'محول محاكاة عمى اللون الأخضر', 'design',
    'design color deuteranopia simulation color blindness',
    [colorField('Color', 'اللون', '#ff0000')],
    ([value]) => simulate(parseHex(value), [[0.625, 0.375, 0], [0.7, 0.3, 0], [0, 0.3, 0.7]]),
    '#9fb300'),
  transform('Tritanopia Color Simulation Converter', 'محول محاكاة عمى اللون الأزرق', 'design',
    'design color tritanopia simulation color blindness',
    [colorField('Color', 'اللون', '#ff0000')],
    ([value]) => simulate(parseHex(value), [[0.95, 0.05, 0], [0, 0.433, 0.567], [0, 0.475, 0.525]]),
    '#f20000'),
  transform('CIE Lab Color Difference Calculator', 'حاسبة فرق اللون CIE Lab', 'design',
    'design color cie lab delta e color difference',
    [colorField('First color', 'اللون الأول', '#000000'), colorField('Second color', 'اللون الثاني', '#ffffff')],
    ([a, b]) => {
      const first = labColor(parseHex(a))
      const second = labColor(parseHex(b))
      return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]).toFixed(4)
    }, '100.0000'),
  transform('Hex to CIE Lab Converter', 'محول لون HEX إلى CIE Lab', 'design',
    'design color hex to cie lab conversion d65',
    [colorField('Color', 'اللون', '#ffffff')],
    ([value]) => {
      const [l, a, b] = labColor(parseHex(value))
      return `L* ${fixed2(l)}, a* ${fixed2(a)}, b* ${fixed2(b)}`
    }, 'L* 100.00, a* 0.00, b* 0.00'),
  calc('HSV to Hex Color Converter', 'محول HSV إلى لون HEX', 'design',
    'design color hsv hsb to hex conversion',
    [['Hue (0–360)', 'درجة اللون (٠–٣٦٠)', 120], ['Saturation (%)', 'التشبع (%)', 100], ['Value (%)', 'القيمة (%)', 100]],
    ([hue, saturation, value]) => {
      between(hue, 0, 360)
      const s = pct(saturation) / 100
      const v = pct(value) / 100
      const chroma = v * s
      const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
      const m = v - chroma
      const sectors: RGB[] = [[chroma, x, 0], [x, chroma, 0], [0, chroma, x], [0, x, chroma], [x, 0, chroma], [chroma, 0, x]]
      return toHex(sectors[Math.floor(hue / 60) % 6].map((part) => (part + m) * 255))
    }, '#00ff00'),
  calc('HWB to Hex Color Converter', 'محول HWB إلى لون HEX', 'design',
    'design color hwb to hex conversion',
    [['Hue (0–360)', 'درجة اللون (٠–٣٦٠)', 240], ['Whiteness (%)', 'البياض (%)', 0], ['Blackness (%)', 'السواد (%)', 0]],
    ([hue, whiteness, blackness]) => {
      between(hue, 0, 360)
      const w = pct(whiteness) / 100
      const b = pct(blackness) / 100
      if (w + b >= 1) {
        const gray = (w / (w + b)) * 255
        return toHex([gray, gray, gray])
      }
      const pure = hslToRgb(hue, 1, 0.5)
      return toHex(pure.map((v) => v * (1 - w - b) + w * 255))
    }, '#0000ff'),
  transform('Relative Luminance from Hex Color Calculator', 'حاسبة الإضاءة النسبية من لون HEX', 'design',
    'design color relative luminance wcag hex',
    [colorField('Color', 'اللون', '#ffffff')],
    ([value]) => format(relativeLuminance(parseHex(value))), '1'),

  // --- Design 1883–1892: typography -----------------------------------------
  calc('Pixel to Rem Typography Converter', 'محول بكسل الخط إلى rem', 'design',
    'design typography px to rem root font size',
    [['Pixels', 'البكسل', 24], ['Root font size (px)', 'حجم خط الجذر (بكسل)', 16]],
    ([pixels, root]) => nn(pixels) / pos(root), '1.5rem', 'rem'),
  calc('Rem to Pixel Typography Converter', 'محول rem إلى بكسل الخط', 'design',
    'design typography rem to px root font size',
    [['Rem', 'قيمة rem', 1.5], ['Root font size (px)', 'حجم خط الجذر (بكسل)', 16]],
    ([rem, root]) => nn(rem) * pos(root), '24px', 'px'),
  calc('Point to Pixel Typography Converter', 'محول نقطة الخط إلى بكسل', 'design',
    'design typography pt to px point conversion',
    [['Points', 'النقاط', 12]],
    ([points]) => (nn(points) * 96) / 72, '16px', 'px'),
  calc('Em Letter Spacing to Pixel Converter', 'محول تباعد الأحرف em إلى بكسل', 'design',
    'design typography letter spacing em to px tracking',
    [['Letter spacing (em)', 'تباعد الأحرف (em)', 0.1], ['Font size (px)', 'حجم الخط (بكسل)', 20]],
    ([spacing, size]) => between(spacing, -10, 10) * pos(size), '2px', 'px'),
  calc('Line Height in Pixels Calculator', 'حاسبة ارتفاع السطر بالبكسل', 'design',
    'design typography line height pixels ratio leading',
    [['Font size (px)', 'حجم الخط (بكسل)', 16], ['Line-height ratio', 'نسبة ارتفاع السطر', 1.5]],
    ([size, ratio]) => pos(size) * pos(ratio), '24px', 'px'),
  calc('Fluid Typography Clamp Generator', 'مولد clamp لحجم خط مرن', 'design',
    'design typography fluid type css clamp viewport',
    [['Minimum size (px)', 'الحجم الأدنى (بكسل)', 16], ['Maximum size (px)', 'الحجم الأقصى (بكسل)', 24],
      ['Minimum viewport (px)', 'عرض الشاشة الأدنى (بكسل)', 360], ['Maximum viewport (px)', 'عرض الشاشة الأقصى (بكسل)', 1200],
      ['Root font size (px)', 'حجم خط الجذر (بكسل)', 16]],
    ([minSize, maxSize, minViewport, maxViewport, root]) => {
      pos(minSize); pos(maxSize); pos(minViewport); pos(maxViewport); pos(root)
      if (maxSize <= minSize) invalid('The maximum size must exceed the minimum size.', 'يجب أن يتجاوز الحجم الأقصى الحجم الأدنى.')
      if (maxViewport <= minViewport) invalid('The maximum viewport must exceed the minimum viewport.', 'يجب أن يتجاوز عرض الشاشة الأقصى العرض الأدنى.')
      const slope = (maxSize - minSize) / (maxViewport - minViewport)
      const interceptRem = (minSize - slope * minViewport) / root
      return `clamp(${format(minSize / root, 6)}rem, ${format(interceptRem, 6)}rem + ${format(slope * 100, 6)}vw, ${format(maxSize / root, 6)}rem)`
    }, 'clamp(1rem, 0.785714rem + 0.952381vw, 1.5rem)'),
  calc('Baseline Grid Snap Calculator', 'حاسبة محاذاة القيمة لشبكة خط الأساس', 'design',
    'design typography baseline grid snap spacing',
    [['Value (px)', 'القيمة (بكسل)', 29], ['Grid unit (px)', 'وحدة الشبكة (بكسل)', 8]],
    ([value, grid]) => Math.round(nn(value) / pos(grid)) * grid, '32px', 'px'),
  calc('Estimated Characters per Line Calculator', 'حاسبة تقدير المحارف في السطر', 'design',
    'design typography characters per line measure column',
    [['Container width (px)', 'عرض الحاوية (بكسل)', 640], ['Average character width (px)', 'متوسط عرض المحرف (بكسل)', 8]],
    ([width, character]) => Math.floor(pos(width) / pos(character)),
    '80 characters per line', ' characters per line'),
  calc('Estimated Lines for Paragraph Calculator', 'حاسبة تقدير أسطر فقرة', 'design',
    'design typography paragraph lines words estimate',
    [['Words', 'عدد الكلمات', 320, true], ['Average word length (characters)', 'متوسط طول الكلمة (محرف)', 5], ['Characters per line', 'المحارف في السطر', 80, true]],
    ([words, length, perLine]) =>
      Math.ceil((whole(words, 0, 10_000_000) * (pos(length) + 1)) / whole(perLine, 1, 100_000)),
    '24 lines', ' lines'),
  calc('Variable Font Weight Interpolation Calculator', 'حاسبة استيفاء وزن خط متغير', 'design',
    'design typography variable font weight interpolation axis',
    [['Minimum weight', 'الوزن الأدنى', 100], ['Maximum weight', 'الوزن الأقصى', 900], ['Axis position (%)', 'موضع المحور (%)', 35]],
    ([min, max, position]) => {
      between(min, 1, 1000); between(max, 1, 1000); pct(position)
      if (max <= min) invalid('The maximum weight must exceed the minimum weight.', 'يجب أن يتجاوز الوزن الأقصى الوزن الأدنى.')
      return min + ((max - min) * position) / 100
    }, '380'),

  // --- Design 1893–1900: layout ---------------------------------------------
  calc('Golden Ratio Layout Split Calculator', 'حاسبة تقسيم التخطيط بالنسبة الذهبية', 'design',
    'design layout golden ratio split proportion',
    [['Total size', 'الحجم الكلي', 1000]],
    ([total]) => {
      pos(total)
      const larger = total / ((1 + Math.sqrt(5)) / 2)
      return `${format(larger)} / ${format(total - larger)}`
    }, '618.03398875 / 381.96601125'),
  calc('Grid Column Width Calculator', 'حاسبة عرض عمود الشبكة', 'design',
    'design layout grid column width gutter container',
    [['Container width (px)', 'عرض الحاوية (بكسل)', 1200], ['Columns', 'عدد الأعمدة', 12, true], ['Gutter (px)', 'المسافة بين الأعمدة (بكسل)', 24]],
    ([width, columns, gutter]) => {
      pos(width); whole(columns, 1, 1000); nn(gutter)
      const available = width - (columns - 1) * gutter
      if (available <= 0) invalid('The gutters leave no room for columns.', 'لا تترك المسافات مكانًا للأعمدة.')
      return available / columns
    }, '78px', 'px'),
  calc('Equal Flex Item Width Calculator', 'حاسبة عرض عناصر flex المتساوية', 'design',
    'design layout flex equal item width gap padding',
    [['Container width (px)', 'عرض الحاوية (بكسل)', 1000], ['Padding per side (px)', 'الحشوة في كل جانب (بكسل)', 32],
      ['Items', 'عدد العناصر', 4, true], ['Gap (px)', 'المسافة بين العناصر (بكسل)', 20]],
    ([width, padding, items, gap]) => {
      pos(width); nn(padding); whole(items, 1, 1000); nn(gap)
      const available = width - 2 * padding - (items - 1) * gap
      if (available <= 0) invalid('Padding and gaps leave no room for items.', 'لا تترك الحشوة والمسافات مكانًا للعناصر.')
      return available / items
    }, '219px', 'px'),
  calc('CSS Grid Fraction Track Width Calculator', 'حاسبة عرض مسار كسر شبكة CSS', 'design',
    'design layout css grid fr track width gaps',
    [['Container width (px)', 'عرض الحاوية (بكسل)', 900], ['Track fraction (fr)', 'كسر المسار (fr)', 2],
      ['Total fractions (fr)', 'إجمالي الكسور (fr)', 4], ['Gap count', 'عدد المسافات', 2, true], ['Gap size (px)', 'حجم المسافة (بكسل)', 20]],
    ([width, track, total, gaps, gapSize]) => {
      pos(width); pos(track); pos(total); whole(gaps, 0, 1000); nn(gapSize)
      if (track > total) invalid('The track fraction cannot exceed the total fractions.', 'لا يمكن أن يتجاوز كسر المسار إجمالي الكسور.')
      const available = width - gaps * gapSize
      if (available <= 0) invalid('The gaps leave no room for tracks.', 'لا تترك المسافات مكانًا للمسارات.')
      return (available * track) / total
    }, '430px', 'px'),
  calc('Viewport Width Percentage to Pixels Converter', 'محول نسبة عرض الشاشة إلى بكسل', 'design',
    'design layout vw viewport width percentage pixels',
    [['Viewport width value (vw)', 'قيمة عرض الشاشة (vw)', 50], ['Viewport width (px)', 'عرض الشاشة (بكسل)', 1440]],
    ([vw, width]) => (between(vw, 0, 100) / 100) * pos(width), '720px', 'px'),
  calc('Breakpoint Pixel to Em Converter', 'محول نقطة التحول من بكسل إلى em', 'design',
    'design layout breakpoint px to em media query',
    [['Breakpoint (px)', 'نقطة التحول (بكسل)', 768], ['Root font size (px)', 'حجم خط الجذر (بكسل)', 16]],
    ([breakpoint, root]) => pos(breakpoint) / pos(root), '48em', 'em'),
  calc('Concentric Border Radius Calculator', 'حاسبة نصف قطر الحواف متحدة المركز', 'design',
    'design layout concentric border radius padding inner',
    [['Outer radius (px)', 'نصف القطر الخارجي (بكسل)', 24], ['Padding (px)', 'الحشوة (بكسل)', 8]],
    ([outer, padding]) => {
      nn(outer); nn(padding)
      if (padding > outer) invalid('Padding cannot exceed the outer radius.', 'لا يمكن أن تتجاوز الحشوة نصف القطر الخارجي.')
      return outer - padding
    }, '16px', 'px'),
  transform('Responsive Image Srcset Widths Generator', 'مولد عروض srcset للصور المتجاوبة', 'design',
    'design layout responsive image srcset widths multipliers',
    [numField('Base width (px)', 'العرض الأساسي (بكسل)', 400),
      text(pair('Multipliers separated by commas', 'المضاعفات مفصولة بفواصل'), '1, 2, 3')],
    ([base, multipliers]) => {
      const width = whole(number(base), 1, 100_000)
      const parts = multipliers.split(',').map((part) => part.trim()).filter(Boolean)
      if (parts.length === 0 || parts.length > 20)
        invalid('Enter 1 to 20 multipliers.', 'أدخل من مضاعف واحد إلى ٢٠ مضاعفًا.')
      const values = parts.map((part) => between(number(part), 0.01, 10))
      const widths = values.map((value) => Math.round(width * value))
      if (new Set(widths).size !== widths.length)
        invalid('The multipliers must produce distinct widths.', 'يجب أن تنتج المضاعفات عروضًا متميزة.')
      return widths.map((value) => `${value}w`).join(', ')
    }, '400w, 800w, 1200w'),
]

export const catalog = entries.map((entry, index) => ({
  id: 1801 + index,
  title: entry.title,
  kind: entry.kind,
}))

export const operations: Operation[] = entries.map((entry, index) =>
  operation(1801 + index, entry.arabic, entry.category, entry.fields, entry.run, entry.expected),
)
