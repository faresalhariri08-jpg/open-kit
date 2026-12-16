import type { Category } from '../registry'
import {
  aboveZero,
  between,
  date,
  decimal,
  format,
  invalid,
  nonnegative,
  number,
  operation,
  pair,
  text,
} from './model'
import type { FieldSpec } from './model'

// Batch 5 (ids 1901-2000): everyday, home, cooking, fitness, travel,
// date/time and unit calculators and transforms. Plain arithmetic only;
// no medical, health or safety advice is given or implied by any result.

type Spec = {
  title: string
  arabic: string
  category: Category
  kind: string
  fields: FieldSpec[]
  run: (inputs: string[]) => string
  expected: string
}

type Check = (values: number[]) => void
type NumericField = readonly [english: string, arabic: string, sample: number]

const pos =
  (...indexes: number[]): Check =>
  (values) =>
    indexes.forEach((index) => aboveZero(values[index]))
const nonneg =
  (...indexes: number[]): Check =>
  (values) =>
    indexes.forEach((index) => nonnegative(values[index]))
const ints =
  (...indexes: number[]): Check =>
  (values) =>
    indexes.forEach((index) => {
      if (!Number.isInteger(values[index]))
        invalid('Enter whole numbers where a count is requested.', 'أدخل أعدادًا صحيحة حيث يُطلب عدد.')
    })
const percent =
  (index: number): Check =>
  (values) => {
    aboveZero(values[index])
    between(values[index], 0, 100)
  }
const both =
  (...checks: Check[]): Check =>
  (values) =>
    checks.forEach((check) => check(values))
const ordered =
  (smaller: number, larger: number, message: string, arabic: string): Check =>
  (values) => {
    if (values[smaller] > values[larger]) invalid(message, arabic)
  }

function calc(
  category: Category,
  kind: string,
  title: string,
  arabic: string,
  fields: readonly NumericField[],
  formula: (values: number[]) => number | string,
  expected: string,
  check?: Check,
): Spec {
  return {
    title,
    arabic,
    category,
    kind,
    fields: fields.map(([en, ar, sample]) => decimal(pair(en, ar), sample)),
    run: (inputs) => {
      const values = inputs.map(number)
      ;(check ?? pos(...values.map((_, index) => index)))(values)
      const answer = formula(values)
      return typeof answer === 'number' ? format(answer) : answer
    },
    expected,
  }
}

function custom(
  category: Category,
  kind: string,
  title: string,
  arabic: string,
  fields: FieldSpec[],
  run: (inputs: string[]) => string,
  expected: string,
): Spec {
  return { title, arabic, category, kind, fields, run, expected }
}

const design = (
  title: string,
  arabic: string,
  fields: readonly NumericField[],
  formula: (values: number[]) => number | string,
  expected: string,
  check?: Check,
) => calc('design', 'Design and home layout', title, arabic, fields, formula, expected, check)

const section =
  (kind: string) =>
  (
    title: string,
    arabic: string,
    fields: readonly NumericField[],
    formula: (values: number[]) => number | string,
    expected: string,
    check?: Check,
  ) =>
    calc('general', kind, title, arabic, fields, formula, expected, check)

const home = section('Home and everyday calculations')
const cooking = section('Cooking and kitchen math')
const fitness = section('Fitness and sports math')
const travel = section('Travel and trip math')
const dates = section('Dates and time math')
const units = section('Everyday unit conversions')

const DAY = 86_400_000

function parseDate(value: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) invalid('Enter a valid date as YYYY-MM-DD.', 'أدخل تاريخًا صالحًا بصيغة YYYY-MM-DD.')
  const [, year, month, day] = match.map(Number)
  const time = Date.UTC(year, month - 1, day)
  const parsed = new Date(time)
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  )
    invalid('Enter a real calendar date.', 'أدخل تاريخًا حقيقيًا في التقويم.')
  return time
}

function formatDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10)
}

function parseClock(value: string): number {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value.trim())
  if (!match) invalid('Enter a valid 24-hour clock time as HH:MM.', 'أدخل وقتًا صالحًا بنظام ٢٤ ساعة بصيغة HH:MM.')
  return Number(match[1]) * 60 + Number(match[2])
}

function formatClock(minutes: number): string {
  const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440
  const hours = Math.floor(wrapped / 60)
  return `${String(hours).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`
}

const specs: Spec[] = [
  // Design (1901-1905)
  design(
    'Curtain Panel Fabric Width Calculator',
    'حاسبة عرض قماش لوح الستارة',
    [
      ['Curtain rod width (cm)', 'عرض قضيب الستارة (سم)', 240],
      ['Fullness factor', 'معامل الامتلاء', 2],
      ['Number of panels', 'عدد الألواح', 2],
    ],
    ([rod, fullness, panels]) => `${format((rod * fullness) / panels)} cm`,
    '240 cm',
    both(pos(0, 2), ints(2), (v) => between(v[1], 1, 4)),
  ),
  design(
    'Picture Frame Mat Border Width Calculator',
    'حاسبة عرض الحاشية الداخلية لإطار الصورة',
    [
      ['Outer mat width (cm)', 'العرض الخارجي للحاشية (سم)', 50],
      ['Artwork width (cm)', 'عرض العمل الفني (سم)', 40],
    ],
    ([outer, artwork]) => `${format((outer - artwork) / 2)} cm`,
    '5 cm',
    both(
      pos(0, 1),
      ordered(1, 0, 'The artwork cannot be wider than the outer mat.', 'لا يمكن أن يكون العمل الفني أعرض من الحاشية الخارجية.'),
    ),
  ),
  design(
    'Gallery Wall Total Width Calculator',
    'حاسبة العرض الكلي لجدار الصور',
    [
      ['Frame width (cm)', 'عرض الإطار (سم)', 30],
      ['Number of frames', 'عدد الإطارات', 4],
      ['Gap between frames (cm)', 'المسافة بين الإطارات (سم)', 5],
    ],
    ([width, frames, gap]) => `${format(frames * width + (frames - 1) * gap)} cm`,
    '135 cm',
    both(pos(0, 1), nonneg(2), ints(1)),
  ),
  design(
    'Rug Room Coverage Percentage Calculator',
    'حاسبة نسبة تغطية السجادة للغرفة',
    [
      ['Rug length (m)', 'طول السجادة (م)', 3],
      ['Rug width (m)', 'عرض السجادة (م)', 2],
      ['Room length (m)', 'طول الغرفة (م)', 5],
      ['Room width (m)', 'عرض الغرفة (م)', 4],
    ],
    ([rl, rw, roomL, roomW]) => `${format(((rl * rw) / (roomL * roomW)) * 100)} %`,
    '30 %',
    both(pos(0, 1, 2, 3), (v) => {
      if (v[0] * v[1] > v[2] * v[3])
        invalid('The rug area cannot exceed the room area.', 'لا يمكن أن تتجاوز مساحة السجادة مساحة الغرفة.')
    }),
  ),
  design(
    'Accent Wall Stripe Width Calculator',
    'حاسبة عرض شريط الجدار المميز',
    [
      ['Wall width (cm)', 'عرض الجدار (سم)', 360],
      ['Number of stripes', 'عدد الأشرطة', 12],
    ],
    ([wall, stripes]) => `${format(wall / stripes)} cm`,
    '30 cm',
    both(pos(0, 1), ints(1)),
  ),

  // Home and everyday (1906-1925)
  home(
    'Monthly Household Water Volume Calculator',
    'حاسبة حجم الماء المنزلي الشهري',
    [
      ['Daily water use (liters)', 'الاستهلاك اليومي للماء (لتر)', 300],
      ['Days in the period', 'عدد أيام الفترة', 30],
    ],
    ([daily, days]) => `${format((daily * days) / 1000)} m³`,
    '9 m³',
    both(pos(0, 1), ints(1)),
  ),
  home(
    'Shower Water Volume Calculator',
    'حاسبة حجم ماء الاستحمام',
    [
      ['Shower flow (liters per minute)', 'تدفق الدش (لتر في الدقيقة)', 9],
      ['Shower minutes', 'دقائق الاستحمام', 8],
    ],
    ([flow, minutes]) => `${format(flow * minutes)} L`,
    '72 L',
  ),
  home(
    'Bathtub Fill Time Calculator',
    'حاسبة زمن ملء حوض الاستحمام',
    [
      ['Bathtub volume (liters)', 'حجم حوض الاستحمام (لتر)', 180],
      ['Tap flow (liters per minute)', 'تدفق الصنبور (لتر في الدقيقة)', 12],
    ],
    ([volume, flow]) => `${format(volume / flow)} min`,
    '15 min',
  ),
  home(
    'Laundry Loads Needed Calculator',
    'حاسبة عدد دورات الغسيل اللازمة',
    [
      ['Clothing weight (kg)', 'وزن الملابس (كغ)', 18],
      ['Machine capacity per load (kg)', 'سعة الغسالة لكل دورة (كغ)', 6],
    ],
    ([weight, capacity]) => `${format(Math.ceil(weight / capacity))} loads`,
    '3 loads',
  ),
  home(
    'Refrigerator Capacity per Person Calculator',
    'حاسبة سعة الثلاجة لكل شخص',
    [
      ['Refrigerator capacity (liters)', 'سعة الثلاجة (لتر)', 360],
      ['Number of people', 'عدد الأشخاص', 4],
    ],
    ([capacity, people]) => `${format(capacity / people)} L per person`,
    '90 L per person',
    both(pos(0, 1), ints(1)),
  ),
  home(
    'Freezer Storage Boxes That Fit Calculator',
    'حاسبة عدد صناديق التخزين في المجمد',
    [
      ['Freezer volume (liters)', 'حجم المجمد (لتر)', 200],
      ['Volume per box (liters)', 'حجم الصندوق الواحد (لتر)', 12],
    ],
    ([freezer, box]) => `${format(Math.floor(freezer / box))} boxes`,
    '16 boxes',
  ),
  home(
    'Room Air Changes per Hour Calculator',
    'حاسبة عدد مرات تجديد هواء الغرفة في الساعة',
    [
      ['Airflow (m³ per hour)', 'تدفق الهواء (م³ في الساعة)', 150],
      ['Room volume (m³)', 'حجم الغرفة (م³)', 50],
    ],
    ([airflow, volume]) => `${format(airflow / volume)} per hour`,
    '3 per hour',
  ),
  home(
    'Space Heater Session Energy Calculator',
    'حاسبة طاقة جلسة المدفأة',
    [
      ['Heater power (watts)', 'قدرة المدفأة (واط)', 2000],
      ['Hours used', 'ساعات الاستخدام', 3],
    ],
    ([watts, hours]) => `${format((watts * hours) / 1000)} kWh`,
    '6 kWh',
  ),
  home(
    'Light Bulb Annual Energy Calculator',
    'حاسبة الطاقة السنوية للمصباح',
    [
      ['Bulb power (watts)', 'قدرة المصباح (واط)', 10],
      ['Hours per day', 'الساعات في اليوم', 5],
      ['Days per year', 'الأيام في السنة', 365],
    ],
    ([watts, hours, days]) => `${format((watts * hours * days) / 1000)} kWh`,
    '18.25 kWh',
    both(pos(0, 1, 2), ints(2), (v) => between(v[1], 0, 24)),
  ),
  home(
    'LED Annual Energy Saving Calculator',
    'حاسبة التوفير السنوي في طاقة LED',
    [
      ['Old bulb power (watts)', 'قدرة المصباح القديم (واط)', 60],
      ['LED power (watts)', 'قدرة مصباح LED (واط)', 10],
      ['Hours per day', 'الساعات في اليوم', 5],
      ['Days per year', 'الأيام في السنة', 365],
    ],
    ([oldBulb, led, hours, days]) => `${format(((oldBulb - led) * hours * days) / 1000)} kWh`,
    '91.25 kWh',
    both(
      pos(0, 1, 2, 3),
      ints(3),
      (v) => between(v[2], 0, 24),
      ordered(1, 0, 'The LED power cannot exceed the old bulb power.', 'لا يمكن أن تتجاوز قدرة LED قدرة المصباح القديم.'),
    ),
  ),
  home(
    'Solar Panel Daily Energy Calculator',
    'حاسبة الطاقة اليومية للوح الشمسي',
    [
      ['Panel rating (watts)', 'قدرة اللوح (واط)', 400],
      ['Sun hours per day', 'ساعات الشمس في اليوم', 5],
      ['System efficiency (%)', 'كفاءة النظام (%)', 80],
    ],
    ([watts, hours, efficiency]) => `${format((watts * hours * efficiency) / 100 / 1000)} kWh`,
    '1.6 kWh',
    both(pos(0, 1), percent(2), (v) => between(v[1], 0, 24)),
  ),
  home(
    'Battery Runtime from Capacity and Load Calculator',
    'حاسبة زمن تشغيل البطارية من السعة والحمل',
    [
      ['Battery capacity (Wh)', 'سعة البطارية (واط ساعة)', 1000],
      ['Load power (watts)', 'قدرة الحمل (واط)', 250],
    ],
    ([capacity, load]) => `${format(capacity / load)} h`,
    '4 h',
  ),
  home(
    'Power Bank Phone Charges Calculator',
    'حاسبة عدد مرات شحن الهاتف من البطارية الخارجية',
    [
      ['Power bank capacity (mAh)', 'سعة البطارية الخارجية (ملي أمبير ساعة)', 20000],
      ['Phone battery capacity (mAh)', 'سعة بطارية الهاتف (ملي أمبير ساعة)', 4000],
      ['Charging efficiency (%)', 'كفاءة الشحن (%)', 85],
    ],
    ([bank, phone, efficiency]) => `${format((bank * efficiency) / 100 / phone)} charges`,
    '4.25 charges',
    both(pos(0, 1), percent(2)),
  ),
  home(
    'Moving Truck Trips Calculator',
    'حاسبة عدد رحلات شاحنة النقل',
    [
      ['Belongings volume (m³)', 'حجم الأمتعة (م³)', 36],
      ['Truck volume per trip (m³)', 'حجم الشاحنة لكل رحلة (م³)', 12],
    ],
    ([belongings, truck]) => `${format(Math.ceil(belongings / truck))} trips`,
    '3 trips',
  ),
  home(
    'Storage Boxes Needed by Volume Calculator',
    'حاسبة عدد صناديق التخزين اللازمة حسب الحجم',
    [
      ['Items volume (m³)', 'حجم الأغراض (م³)', 2.4],
      ['Volume per box (m³)', 'حجم الصندوق الواحد (م³)', 0.06],
    ],
    ([items, box]) => `${format(Math.ceil(items / box))} boxes`,
    '40 boxes',
  ),
  home(
    'Bookshelf Book Capacity Calculator',
    'حاسبة سعة رف الكتب',
    [
      ['Shelf length (cm)', 'طول الرف (سم)', 90],
      ['Average book thickness (cm)', 'متوسط سماكة الكتاب (سم)', 3],
    ],
    ([shelf, thickness]) => `${format(Math.floor(shelf / thickness))} books`,
    '30 books',
  ),
  home(
    'Closet Hangers That Fit Calculator',
    'حاسبة عدد العلّاقات التي تتسع في الخزانة',
    [
      ['Rail length (cm)', 'طول قضيب التعليق (سم)', 120],
      ['Space per hanger (cm)', 'المساحة لكل علّاقة (سم)', 4],
    ],
    ([rail, space]) => `${format(Math.floor(rail / space))} hangers`,
    '30 hangers',
  ),
  home(
    'Cleaning Solution Concentrate Calculator',
    'حاسبة كمية مركز محلول التنظيف',
    [
      ['Total solution (liters)', 'إجمالي المحلول (لتر)', 2],
      ['Dilution ratio denominator (1 to this)', 'مقام نسبة التخفيف (١ إلى هذا الرقم)', 9],
    ],
    ([total, ratio]) => `${format((total * 1000) / (ratio + 1))} ml`,
    '200 ml',
  ),
  home(
    'Garden Hose Watering Time Calculator',
    'حاسبة زمن الري بخرطوم الحديقة',
    [
      ['Target water volume (liters)', 'حجم الماء المستهدف (لتر)', 120],
      ['Hose flow (liters per minute)', 'تدفق الخرطوم (لتر في الدقيقة)', 8],
    ],
    ([target, flow]) => `${format(target / flow)} min`,
    '15 min',
  ),
  home(
    'Weekly Plant Watering Volume Calculator',
    'حاسبة حجم ري النباتات الأسبوعي',
    [
      ['Number of plants', 'عدد النباتات', 10],
      ['Water per plant (ml)', 'الماء لكل نبتة (مل)', 250],
      ['Waterings per week', 'مرات الري في الأسبوع', 3],
    ],
    ([plants, each, times]) => `${format((plants * each * times) / 1000)} L`,
    '7.5 L',
    both(pos(0, 1, 2), ints(0, 2)),
  ),
  // Cooking and kitchen (1926-1945)
  cooking(
    'Cooked Rice Weight from Dry Rice Calculator',
    'حاسبة وزن الأرز المطبوخ من الأرز الجاف',
    [
      ['Dry rice weight (g)', 'وزن الأرز الجاف (غ)', 200],
      ['Cooked-to-dry weight ratio', 'نسبة وزن المطبوخ إلى الجاف', 2.5],
    ],
    ([dry, ratio]) => `${format(dry * ratio)} g`,
    '500 g',
  ),
  cooking(
    'Dry Pasta Amount for a Group Calculator',
    'حاسبة كمية المعكرونة الجافة لمجموعة',
    [
      ['Number of people', 'عدد الأشخاص', 4],
      ['Dry pasta per person (g)', 'المعكرونة الجافة لكل شخص (غ)', 80],
    ],
    ([people, each]) => `${format(people * each)} g`,
    '320 g',
    both(pos(0, 1), ints(0)),
  ),
  cooking(
    'Soup Servings from Pot Volume Calculator',
    'حاسبة حصص الحساء من حجم القدر',
    [
      ['Pot volume (liters)', 'حجم القدر (لتر)', 3],
      ['Serving size (ml)', 'حجم الحصة (مل)', 250],
    ],
    ([pot, serving]) => `${format(Math.floor((pot * 1000) / serving))} servings`,
    '12 servings',
  ),
  cooking(
    'Baking Powder Amount for Flour Calculator',
    'حاسبة كمية البيكنج باودر للدقيق',
    [
      ['Flour (cups)', 'الدقيق (كوب)', 3],
      ['Baking powder per cup (tsp)', 'البيكنج باودر لكل كوب (ملعقة صغيرة)', 1.5],
    ],
    ([flour, perCup]) => `${format(flour * perCup)} tsp`,
    '4.5 tsp',
  ),
  cooking(
    'Marinade Volume for Meat Weight Calculator',
    'حاسبة حجم التتبيلة لوزن اللحم',
    [
      ['Meat weight (kg)', 'وزن اللحم (كغ)', 2],
      ['Marinade per kilogram (ml)', 'التتبيلة لكل كيلوغرام (مل)', 150],
    ],
    ([meat, perKg]) => `${format(meat * perKg)} ml`,
    '300 ml',
  ),
  cooking(
    'Frying Oil Volume by Pan Depth Calculator',
    'حاسبة حجم زيت القلي حسب عمق المقلاة',
    [
      ['Pan diameter (cm)', 'قطر المقلاة (سم)', 28],
      ['Oil depth (cm)', 'عمق الزيت (سم)', 1],
    ],
    ([diameter, depth]) => `${format(Math.PI * (diameter / 2) ** 2 * depth)} ml`,
    '615.752160104 ml',
  ),
  cooking(
    'Egg Count from Total Egg Weight Calculator',
    'حاسبة عدد البيض من الوزن الكلي',
    [
      ['Total egg weight (g)', 'الوزن الكلي للبيض (غ)', 600],
      ['Average weight per egg (g)', 'متوسط وزن البيضة (غ)', 50],
    ],
    ([total, each]) => `${format(Math.floor(total / each))} eggs`,
    '12 eggs',
  ),
  cooking(
    'Butter Sticks to Grams Converter',
    'تحويل أصابع الزبدة إلى غرامات',
    [['Butter (US sticks)', 'الزبدة (أصابع أمريكية)', 2]],
    ([sticks]) => `${format(sticks * 113.3980925)} g`,
    '226.796185 g',
  ),
  cooking(
    'Cups to Tablespoons Converter',
    'تحويل الأكواب إلى ملاعق كبيرة',
    [['Volume (cups)', 'الحجم (كوب)', 1.5]],
    ([cups]) => `${format(cups * 16)} tbsp`,
    '24 tbsp',
    nonneg(0),
  ),
  cooking(
    'Tablespoons to Teaspoons Converter',
    'تحويل الملاعق الكبيرة إلى ملاعق صغيرة',
    [['Volume (tablespoons)', 'الحجم (ملعقة كبيرة)', 4]],
    ([tablespoons]) => `${format(tablespoons * 3)} tsp`,
    '12 tsp',
    nonneg(0),
  ),
  cooking(
    'Fluid Ounces to Milliliters Converter',
    'تحويل الأونصات السائلة إلى مليلترات',
    [['Volume (US fluid ounces)', 'الحجم (أونصة سائلة أمريكية)', 8]],
    ([ounces]) => `${format(ounces * 29.5735295625)} ml`,
    '236.5882365 ml',
    nonneg(0),
  ),
  cooking(
    'Cake Slice Count by Slice Width Calculator',
    'حاسبة عدد شرائح الكعكة حسب عرض الشريحة',
    [
      ['Cake diameter (cm)', 'قطر الكعكة (سم)', 24],
      ['Slice width along the edge (cm)', 'عرض الشريحة على الحافة (سم)', 6],
    ],
    ([diameter, width]) => `${format(Math.floor((Math.PI * diameter) / width))} slices`,
    '12 slices',
  ),
  cooking(
    'Pizza Area per Slice Calculator',
    'حاسبة مساحة شريحة البيتزا',
    [
      ['Pizza diameter (cm)', 'قطر البيتزا (سم)', 30],
      ['Number of slices', 'عدد الشرائح', 8],
    ],
    ([diameter, slices]) => `${format((Math.PI * (diameter / 2) ** 2) / slices)} cm²`,
    '88.3572933822 cm²',
    both(pos(0, 1), ints(1)),
  ),
  cooking(
    'Sandwich Bread Slices Needed Calculator',
    'حاسبة عدد شرائح خبز الساندويتش اللازمة',
    [
      ['Number of sandwiches', 'عدد الساندويتشات', 6],
      ['Slices per sandwich', 'الشرائح لكل ساندويتش', 2],
      ['Extra slices', 'شرائح إضافية', 2],
    ],
    ([sandwiches, each, extra]) => `${format(sandwiches * each + extra)} slices`,
    '14 slices',
    both(pos(0, 1), nonneg(2), ints(0, 1, 2)),
  ),
  cooking(
    'Weekly Coffee Bean Use Calculator',
    'حاسبة استهلاك حبوب القهوة الأسبوعي',
    [
      ['Cups per day', 'الأكواب في اليوم', 2],
      ['Beans per cup (g)', 'الحبوب لكل كوب (غ)', 15],
      ['Days', 'الأيام', 7],
    ],
    ([cups, beans, days]) => `${format(cups * beans * days)} g`,
    '210 g',
    both(pos(0, 1, 2), ints(2)),
  ),
  cooking(
    'Tea Bags for a Pitcher Calculator',
    'حاسبة عدد أكياس الشاي للإبريق',
    [
      ['Pitcher volume (liters)', 'حجم الإبريق (لتر)', 2],
      ['Tea bags per liter', 'أكياس الشاي لكل لتر', 4],
    ],
    ([pitcher, perLiter]) => `${format(Math.ceil(pitcher * perLiter))} tea bags`,
    '8 tea bags',
  ),
  cooking(
    'Smoothie Total Volume Calculator',
    'حاسبة الحجم الكلي للسموذي',
    [
      ['Milk (ml)', 'الحليب (مل)', 250],
      ['Yogurt (ml)', 'الزبادي (مل)', 150],
      ['Fruit (ml)', 'الفاكهة (مل)', 200],
    ],
    ([milk, yogurt, fruit]) => `${format(milk + yogurt + fruit)} ml`,
    '600 ml',
    nonneg(0, 1, 2),
  ),
  cooking(
    'Grocery Cost per Meal Calculator',
    'حاسبة تكلفة البقالة لكل وجبة',
    [
      ['Total grocery cost (currency units)', 'إجمالي تكلفة البقالة (وحدة نقدية)', 420],
      ['Number of meals', 'عدد الوجبات', 14],
    ],
    ([total, meals]) => format(total / meals),
    '30',
    both(nonneg(0), pos(1), ints(1)),
  ),
  cooking(
    'Leftover Portions by Portion Weight Calculator',
    'حاسبة حصص بقايا الطعام حسب وزن الحصة',
    [
      ['Leftover food weight (g)', 'وزن بقايا الطعام (غ)', 900],
      ['Portion weight (g)', 'وزن الحصة (غ)', 300],
    ],
    ([leftovers, portion]) => `${format(Math.floor(leftovers / portion))} portions`,
    '3 portions',
  ),
  cooking(
    'Pancake Batter Volume per Pancake Calculator',
    'حاسبة حجم عجينة الفطيرة الواحدة',
    [
      ['Total batter volume (ml)', 'إجمالي حجم العجينة (مل)', 900],
      ['Number of pancakes', 'عدد الفطائر', 12],
    ],
    ([batter, pancakes]) => `${format(batter / pancakes)} ml`,
    '75 ml',
    both(pos(0, 1), ints(1)),
  ),

  // Fitness and sports, plain arithmetic only (1946-1960)
  fitness(
    'Steps to Distance Calculator',
    'حاسبة المسافة من عدد الخطوات',
    [
      ['Step count', 'عدد الخطوات', 10000],
      ['Stride length (m)', 'طول الخطوة (م)', 0.75],
    ],
    ([steps, stride]) => `${format((steps * stride) / 1000)} km`,
    '7.5 km',
    both(pos(0, 1), ints(0)),
  ),
  fitness(
    'Walking Time from Distance and Speed Calculator',
    'حاسبة زمن المشي من المسافة والسرعة',
    [
      ['Distance (km)', 'المسافة (كم)', 6],
      ['Walking speed (km/h)', 'سرعة المشي (كم/ساعة)', 5],
    ],
    ([distance, speed]) => `${format((distance / speed) * 60)} min`,
    '72 min',
  ),
  fitness(
    'Cycling Distance from Speed and Time Calculator',
    'حاسبة مسافة ركوب الدراجة من السرعة والزمن',
    [
      ['Cycling speed (km/h)', 'سرعة الدراجة (كم/ساعة)', 20],
      ['Riding time (hours)', 'زمن الركوب (ساعة)', 1.5],
    ],
    ([speed, hours]) => `${format(speed * hours)} km`,
    '30 km',
  ),
  fitness(
    'Swimming Distance from Lap Count Calculator',
    'حاسبة مسافة السباحة من عدد اللفات',
    [
      ['Lap count', 'عدد اللفات', 40],
      ['Pool length (m)', 'طول المسبح (م)', 25],
    ],
    ([laps, pool]) => `${format(laps * pool)} m`,
    '1000 m',
    both(pos(0, 1), ints(0)),
  ),
  fitness(
    'Pool Lengths for a Target Distance Calculator',
    'حاسبة عدد أطوال المسبح لمسافة مستهدفة',
    [
      ['Target distance (m)', 'المسافة المستهدفة (م)', 1500],
      ['Pool length (m)', 'طول المسبح (م)', 25],
    ],
    ([target, pool]) => `${format(Math.ceil(target / pool))} lengths`,
    '60 lengths',
  ),
  fitness(
    'Rowing Stroke Count Calculator',
    'حاسبة عدد ضربات التجديف',
    [
      ['Stroke rate (strokes per minute)', 'معدل الضربات (ضربة في الدقيقة)', 24],
      ['Rowing minutes', 'دقائق التجديف', 20],
    ],
    ([rate, minutes]) => `${format(rate * minutes)} strokes`,
    '480 strokes',
  ),
  fitness(
    'Jump Rope Jump Count Calculator',
    'حاسبة عدد قفزات حبل القفز',
    [
      ['Jumps per minute', 'القفزات في الدقيقة', 120],
      ['Jumping minutes', 'دقائق القفز', 5],
    ],
    ([rate, minutes]) => `${format(rate * minutes)} jumps`,
    '600 jumps',
  ),
  fitness(
    'Total Repetitions from Sets Calculator',
    'حاسبة إجمالي التكرارات من المجموعات',
    [
      ['Number of sets', 'عدد المجموعات', 4],
      ['Repetitions per set', 'التكرارات لكل مجموعة', 12],
    ],
    ([sets, reps]) => `${format(sets * reps)} repetitions`,
    '48 repetitions',
    both(pos(0, 1), ints(0, 1)),
  ),
  fitness(
    'Weekly Workout Minutes Calculator',
    'حاسبة دقائق التمرين الأسبوعية',
    [
      ['Sessions per week', 'الجلسات في الأسبوع', 4],
      ['Minutes per session', 'الدقائق لكل جلسة', 45],
    ],
    ([sessions, minutes]) => `${format(sessions * minutes)} min`,
    '180 min',
    both(pos(0, 1), ints(0)),
  ),
  fitness(
    'Total Rest Time Between Sets Calculator',
    'حاسبة إجمالي زمن الراحة بين المجموعات',
    [
      ['Number of sets', 'عدد المجموعات', 5],
      ['Rest after each set (seconds)', 'الراحة بعد كل مجموعة (ثانية)', 90],
    ],
    ([sets, rest]) => `${format(((sets - 1) * rest) / 60)} min`,
    '6 min',
    both(pos(0), nonneg(1), ints(0)),
  ),
  fitness(
    'Loaded Barbell Total Weight Calculator',
    'حاسبة الوزن الكلي للبار المحمّل',
    [
      ['Bar weight (kg)', 'وزن البار (كغ)', 20],
      ['Plates on one side (kg)', 'الأقراص على جانب واحد (كغ)', 40],
    ],
    ([bar, plates]) => `${format(bar + 2 * plates)} kg`,
    '100 kg',
    both(pos(0), nonneg(1)),
  ),
  fitness(
    'Weekly Running Distance Total Calculator',
    'حاسبة إجمالي مسافة الجري الأسبوعية',
    [
      ['First run distance (km)', 'مسافة الجري الأولى (كم)', 5],
      ['Second run distance (km)', 'مسافة الجري الثانية (كم)', 8],
      ['Third run distance (km)', 'مسافة الجري الثالثة (كم)', 12],
    ],
    ([first, second, third]) => `${format(first + second + third)} km`,
    '25 km',
    nonneg(0, 1, 2),
  ),
  fitness(
    'Average Lap Time Calculator',
    'حاسبة متوسط زمن اللفة',
    [
      ['Total time (seconds)', 'الزمن الكلي (ثانية)', 600],
      ['Lap count', 'عدد اللفات', 10],
    ],
    ([total, laps]) => `${format(total / laps)} s per lap`,
    '60 s per lap',
    both(pos(0, 1), ints(1)),
  ),
  fitness(
    'Swimming Pace per 100 Meters Calculator',
    'حاسبة إيقاع السباحة لكل ١٠٠ متر',
    [
      ['Total swim time (seconds)', 'زمن السباحة الكلي (ثانية)', 1800],
      ['Swim distance (m)', 'مسافة السباحة (م)', 1500],
    ],
    ([total, distance]) => `${format(total / (distance / 100))} s per 100 m`,
    '120 s per 100 m',
  ),
  fitness(
    'Elevation Gain per Kilometer Calculator',
    'حاسبة اكتساب الارتفاع لكل كيلومتر',
    [
      ['Total elevation gain (m)', 'إجمالي اكتساب الارتفاع (م)', 600],
      ['Distance (km)', 'المسافة (كم)', 12],
    ],
    ([gain, distance]) => `${format(gain / distance)} m per km`,
    '50 m per km',
    both(nonneg(0), pos(1)),
  ),
  // Travel and trips (1961-1975)
  travel(
    'Hotel Stay Total Cost Calculator',
    'حاسبة التكلفة الكلية للإقامة الفندقية',
    [
      ['Nights', 'الليالي', 5],
      ['Nightly rate (currency units)', 'سعر الليلة (وحدة نقدية)', 120],
      ['Additional fees (currency units)', 'رسوم إضافية (وحدة نقدية)', 50],
    ],
    ([nights, rate, fees]) => format(nights * rate + fees),
    '650',
    both(pos(0), nonneg(1, 2), ints(0)),
  ),
  travel(
    'Hotel Cost per Person Calculator',
    'حاسبة تكلفة الفندق لكل شخص',
    [
      ['Total hotel cost (currency units)', 'إجمالي تكلفة الفندق (وحدة نقدية)', 900],
      ['Number of people', 'عدد الأشخاص', 3],
    ],
    ([total, people]) => format(total / people),
    '300',
    both(nonneg(0), pos(1), ints(1)),
  ),
  travel(
    'Rental Car Trip Cost Calculator',
    'حاسبة تكلفة رحلة السيارة المستأجرة',
    [
      ['Rental days', 'أيام الاستئجار', 4],
      ['Daily rate (currency units)', 'السعر اليومي (وحدة نقدية)', 60],
      ['Distance driven (km)', 'المسافة المقطوعة (كم)', 500],
      ['Charge per kilometer (currency units)', 'الرسوم لكل كيلومتر (وحدة نقدية)', 0.2],
    ],
    ([days, rate, distance, perKm]) => format(days * rate + distance * perKm),
    '340',
    both(pos(0), nonneg(1, 2, 3), ints(0)),
  ),
  travel(
    'Total Journey Time with Layover Calculator',
    'حاسبة زمن الرحلة الكلي مع التوقف',
    [
      ['First flight (minutes)', 'الرحلة الأولى (دقيقة)', 180],
      ['Layover (minutes)', 'التوقف (دقيقة)', 90],
      ['Second flight (minutes)', 'الرحلة الثانية (دقيقة)', 240],
    ],
    ([first, layover, second]) => {
      const total = first + layover + second
      return `${format(Math.floor(total / 60))} h ${format(total % 60)} min`
    },
    '8 h 30 min',
    both(pos(0, 2), nonneg(1), ints(0, 1, 2)),
  ),
  travel(
    'Baggage Fees Total Calculator',
    'حاسبة إجمالي رسوم الأمتعة',
    [
      ['Checked bags', 'الحقائب المسجلة', 3],
      ['Fee per bag (currency units)', 'الرسوم لكل حقيبة (وحدة نقدية)', 35],
    ],
    ([bags, fee]) => format(bags * fee),
    '105',
    both(nonneg(0, 1), ints(0)),
  ),
  travel(
    'Trip Budget per Person per Day Calculator',
    'حاسبة ميزانية الرحلة لكل شخص في اليوم',
    [
      ['Total trip budget (currency units)', 'إجمالي ميزانية الرحلة (وحدة نقدية)', 3600],
      ['Number of people', 'عدد الأشخاص', 2],
      ['Trip days', 'أيام الرحلة', 6],
    ],
    ([total, people, days]) => format(total / people / days),
    '300',
    both(nonneg(0), pos(1, 2), ints(1, 2)),
  ),
  travel(
    'Road Trip Distance Remaining Calculator',
    'حاسبة المسافة المتبقية في رحلة الطريق',
    [
      ['Total distance (km)', 'المسافة الكلية (كم)', 1200],
      ['Distance already driven (km)', 'المسافة المقطوعة بالفعل (كم)', 450],
    ],
    ([total, driven]) => `${format(total - driven)} km`,
    '750 km',
    both(
      pos(0),
      nonneg(1),
      ordered(1, 0, 'The driven distance cannot exceed the total distance.', 'لا يمكن أن تتجاوز المسافة المقطوعة المسافة الكلية.'),
    ),
  ),
  travel(
    'Average Speed Needed to Arrive Calculator',
    'حاسبة متوسط السرعة اللازمة للوصول',
    [
      ['Remaining distance (km)', 'المسافة المتبقية (كم)', 300],
      ['Hours available', 'الساعات المتاحة', 4],
    ],
    ([distance, hours]) => `${format(distance / hours)} km/h`,
    '75 km/h',
  ),
  travel(
    'Fuel Stops on a Road Trip Calculator',
    'حاسبة عدد وقفات الوقود في رحلة الطريق',
    [
      ['Trip distance (km)', 'مسافة الرحلة (كم)', 1500],
      ['Distance per full tank (km)', 'المسافة لكل خزان ممتلئ (كم)', 500],
    ],
    ([distance, range]) => `${format(Math.max(0, Math.ceil(distance / range) - 1))} stops`,
    '2 stops',
  ),
  travel(
    'Time Zone Offset Difference Calculator',
    'حاسبة الفرق بين إزاحتي منطقتين زمنيتين',
    [
      ['Starting UTC offset (hours)', 'إزاحة UTC عند البداية (ساعة)', 3],
      ['Destination UTC offset (hours)', 'إزاحة UTC عند الوجهة (ساعة)', -5],
    ],
    ([start, destination]) => `${format(destination - start)} h`,
    '-8 h',
    (values) => values.forEach((value) => between(value, -12, 14)),
  ),
  custom(
    'general',
    'Travel and trip math',
    'Airport Check-in Deadline Calculator',
    'حاسبة موعد إغلاق تسجيل الوصول في المطار',
    [
      text(pair('Departure time (HH:MM)', 'وقت المغادرة (HH:MM)'), '14:30'),
      decimal(pair('Minutes before departure', 'الدقائق قبل المغادرة'), 120),
    ],
    ([departure, minutes]) => {
      const before = number(minutes)
      if (!Number.isInteger(before) || before < 0 || before >= 1440)
        invalid('Enter whole minutes from 0 to 1439.', 'أدخل دقائق صحيحة من ٠ إلى ١٤٣٩.')
      return formatClock(parseClock(departure) - before)
    },
    '12:30',
  ),
  custom(
    'general',
    'Travel and trip math',
    'Passport Validity Days at Travel Calculator',
    'حاسبة أيام صلاحية جواز السفر عند السفر',
    [
      date(pair('Travel date', 'تاريخ السفر'), '2026-06-01'),
      date(pair('Passport expiry date', 'تاريخ انتهاء جواز السفر'), '2027-06-01'),
    ],
    ([travelDate, expiry]) => {
      const days = (parseDate(expiry) - parseDate(travelDate)) / DAY
      if (days < 0)
        invalid('The expiry date is before the travel date.', 'تاريخ الانتهاء قبل تاريخ السفر.')
      return `${format(days)} days`
    },
    '365 days',
  ),
  travel(
    'Visa Stay Days Remaining Calculator',
    'حاسبة أيام الإقامة المتبقية في التأشيرة',
    [
      ['Allowed stay (days)', 'الإقامة المسموحة (يوم)', 90],
      ['Days already used', 'الأيام المستخدمة بالفعل', 35],
    ],
    ([allowed, used]) => `${format(allowed - used)} days`,
    '55 days',
    both(
      pos(0),
      nonneg(1),
      ints(0, 1),
      ordered(1, 0, 'Used days cannot exceed the allowed stay.', 'لا يمكن أن تتجاوز الأيام المستخدمة الإقامة المسموحة.'),
    ),
  ),
  travel(
    'Taxi Fare Estimate Calculator',
    'حاسبة تقدير أجرة سيارة الأجرة',
    [
      ['Base fare (currency units)', 'الأجرة الأساسية (وحدة نقدية)', 5],
      ['Distance (km)', 'المسافة (كم)', 12],
      ['Fare per kilometer (currency units)', 'الأجرة لكل كيلومتر (وحدة نقدية)', 2],
      ['Trip minutes', 'دقائق الرحلة', 20],
      ['Fare per minute (currency units)', 'الأجرة لكل دقيقة (وحدة نقدية)', 0.5],
    ],
    ([base, distance, perKm, minutes, perMinute]) =>
      format(base + distance * perKm + minutes * perMinute),
    '39',
    nonneg(0, 1, 2, 3, 4),
  ),
  travel(
    'Parking Cost with Daily Cap Calculator',
    'حاسبة تكلفة المواقف مع حد يومي أقصى',
    [
      ['Parked hours', 'ساعات الوقوف', 10],
      ['Hourly rate (currency units)', 'السعر بالساعة (وحدة نقدية)', 4],
      ['Daily maximum (currency units)', 'الحد الأقصى اليومي (وحدة نقدية)', 25],
    ],
    ([hours, rate, cap]) => format(Math.min(hours * rate, cap)),
    '25',
    both(pos(0), nonneg(1, 2)),
  ),

  // Dates and time (1976-1990)
  custom(
    'general',
    'Dates and time math',
    'Weekend Days Between Dates Calculator',
    'حاسبة أيام عطلة نهاية الأسبوع بين تاريخين',
    [
      date(pair('Start date (inclusive)', 'تاريخ البداية (شامل)'), '2026-01-01'),
      date(pair('End date (inclusive)', 'تاريخ النهاية (شامل)'), '2026-01-31'),
    ],
    ([start, end]) => {
      const first = parseDate(start)
      const last = parseDate(end)
      if (last < first) invalid('The end date is before the start date.', 'تاريخ النهاية قبل تاريخ البداية.')
      if ((last - first) / DAY > 36600)
        invalid('Enter a range of at most 100 years.', 'أدخل نطاقًا لا يتجاوز ١٠٠ سنة.')
      let count = 0
      for (let day = first; day <= last; day += DAY) {
        const weekday = new Date(day).getUTCDay()
        if (weekday === 0 || weekday === 6) count += 1
      }
      return `${format(count)} days`
    },
    '9 days',
  ),
  custom(
    'general',
    'Dates and time math',
    'Full Weeks Between Dates Calculator',
    'حاسبة الأسابيع الكاملة بين تاريخين',
    [
      date(pair('Start date', 'تاريخ البداية'), '2026-01-01'),
      date(pair('End date', 'تاريخ النهاية'), '2026-02-15'),
    ],
    ([start, end]) => {
      const days = (parseDate(end) - parseDate(start)) / DAY
      if (days < 0) invalid('The end date is before the start date.', 'تاريخ النهاية قبل تاريخ البداية.')
      return `${format(Math.floor(days / 7))} full weeks, ${format(days % 7)} days`
    },
    '6 full weeks, 3 days',
  ),
  dates(
    'Calendar Months Between Year-Months Calculator',
    'حاسبة الأشهر التقويمية بين سنتين وشهرين',
    [
      ['Start year', 'سنة البداية', 2025],
      ['Start month (1-12)', 'شهر البداية (١-١٢)', 3],
      ['End year', 'سنة النهاية', 2026],
      ['End month (1-12)', 'شهر النهاية (١-١٢)', 1],
    ],
    ([startYear, startMonth, endYear, endMonth]) =>
      `${format((endYear - startYear) * 12 + (endMonth - startMonth))} months`,
    '10 months',
    both(ints(0, 1, 2, 3), (v) => {
      between(v[0], 1, 9999)
      between(v[2], 1, 9999)
      between(v[1], 1, 12)
      between(v[3], 1, 12)
      if ((v[2] - v[0]) * 12 + (v[3] - v[1]) < 0)
        invalid('The end year-month is before the start.', 'سنة وشهر النهاية قبل البداية.')
    }),
  ),
  custom(
    'general',
    'Dates and time math',
    'Add Hours to a Clock Time Calculator',
    'حاسبة إضافة ساعات إلى وقت الساعة',
    [
      text(pair('Start time (HH:MM)', 'وقت البداية (HH:MM)'), '22:30'),
      decimal(pair('Hours to add', 'الساعات المراد إضافتها'), 3.5),
    ],
    ([start, hoursInput]) => {
      const hours = number(hoursInput)
      if (hours < 0 || hours > 24 * 31)
        invalid('Enter hours from 0 to 744.', 'أدخل ساعات من ٠ إلى ٧٤٤.')
      const total = parseClock(start) + hours * 60
      const extraDays = Math.floor(total / 1440)
      return formatClock(total) + (extraDays > 0 ? ` (+${extraDays} day${extraDays > 1 ? 's' : ''})` : '')
    },
    '02:00 (+1 day)',
  ),
  dates(
    'Minutes to Hours and Minutes Converter',
    'تحويل الدقائق إلى ساعات ودقائق',
    [['Total minutes', 'إجمالي الدقائق', 150]],
    ([minutes]) => `${format(Math.floor(minutes / 60))} h ${format(minutes % 60)} min`,
    '2 h 30 min',
    both(nonneg(0), ints(0)),
  ),
  dates(
    'Seconds to Days Hours Minutes Seconds Converter',
    'تحويل الثواني إلى أيام وساعات ودقائق وثوانٍ',
    [['Total seconds', 'إجمالي الثواني', 90061]],
    ([seconds]) =>
      `${format(Math.floor(seconds / 86400))} d ${format(Math.floor(seconds / 3600) % 24)} h ${format(Math.floor(seconds / 60) % 60)} min ${format(seconds % 60)} s`,
    '1 d 1 h 1 min 1 s',
    both(nonneg(0), ints(0)),
  ),
  dates(
    'Decimal Hours to Hours and Minutes Converter',
    'تحويل الساعات العشرية إلى ساعات ودقائق',
    [['Decimal hours', 'الساعات العشرية', 2.75]],
    ([hours]) => {
      const totalMinutes = Math.round(hours * 60)
      return `${format(Math.floor(totalMinutes / 60))} h ${format(totalMinutes % 60)} min`
    },
    '2 h 45 min',
    nonneg(0),
  ),
  custom(
    'general',
    'Dates and time math',
    'Clock Time Difference in Minutes Calculator',
    'حاسبة الفرق بين وقتين بالدقائق',
    [
      text(pair('Start time (HH:MM)', 'وقت البداية (HH:MM)'), '09:15'),
      text(pair('End time (HH:MM, same day)', 'وقت النهاية (HH:MM، اليوم نفسه)'), '17:45'),
    ],
    ([start, end]) => {
      const difference = parseClock(end) - parseClock(start)
      if (difference < 0)
        invalid('The end time is before the start time on the same day.', 'وقت النهاية قبل وقت البداية في اليوم نفسه.')
      return `${format(difference)} min`
    },
    '510 min',
  ),
  custom(
    'general',
    'Dates and time math',
    'Sleep Duration from Clock Times Calculator',
    'حاسبة مدة النوم من وقتي الساعة',
    [
      text(pair('Bedtime (HH:MM)', 'وقت النوم (HH:MM)'), '23:30'),
      text(pair('Wake time (HH:MM)', 'وقت الاستيقاظ (HH:MM)'), '06:30'),
    ],
    ([bedtime, wake]) => {
      let minutes = parseClock(wake) - parseClock(bedtime)
      if (minutes <= 0) minutes += 1440
      return `${format(Math.floor(minutes / 60))} h ${format(minutes % 60)} min`
    },
    '7 h 0 min',
  ),
  custom(
    'general',
    'Dates and time math',
    'Age in Days Calculator',
    'حاسبة العمر بالأيام',
    [
      date(pair('Birth date', 'تاريخ الولادة'), '2000-01-01'),
      date(pair('On date', 'في تاريخ'), '2026-01-01'),
    ],
    ([birth, on]) => {
      const days = (parseDate(on) - parseDate(birth)) / DAY
      if (days < 0) invalid('The chosen date is before the birth date.', 'التاريخ المختار قبل تاريخ الولادة.')
      return `${format(days)} days`
    },
    '9497 days',
  ),
  custom(
    'general',
    'Dates and time math',
    'Date After a Number of Weeks Calculator',
    'حاسبة التاريخ بعد عدد من الأسابيع',
    [
      date(pair('Start date', 'تاريخ البداية'), '2026-01-05'),
      decimal(pair('Weeks to add', 'الأسابيع المراد إضافتها'), 6),
    ],
    ([start, weeksInput]) => {
      const weeks = number(weeksInput)
      if (!Number.isInteger(weeks) || weeks < 0 || weeks > 5200)
        invalid('Enter whole weeks from 0 to 5200.', 'أدخل أسابيع صحيحة من ٠ إلى ٥٢٠٠.')
      return formatDate(parseDate(start) + weeks * 7 * DAY)
    },
    '2026-02-16',
  ),
  custom(
    'general',
    'Dates and time math',
    'Date Before a Number of Months Calculator',
    'حاسبة التاريخ قبل عدد من الأشهر',
    [
      date(pair('Start date', 'تاريخ البداية'), '2026-03-31'),
      decimal(pair('Months to subtract', 'الأشهر المراد طرحها'), 1),
    ],
    ([start, monthsInput]) => {
      const months = number(monthsInput)
      if (!Number.isInteger(months) || months < 0 || months > 1200)
        invalid('Enter whole months from 0 to 1200.', 'أدخل أشهرًا صحيحة من ٠ إلى ١٢٠٠.')
      const source = new Date(parseDate(start))
      const targetMonth = source.getUTCFullYear() * 12 + source.getUTCMonth() - months
      const year = Math.floor(targetMonth / 12)
      const month = targetMonth % 12
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
      return formatDate(Date.UTC(year, month, Math.min(source.getUTCDate(), lastDay)))
    },
    '2026-02-28',
  ),
  dates(
    'Quarter of the Year from Month Calculator',
    'حاسبة ربع السنة من الشهر',
    [['Month (1-12)', 'الشهر (١-١٢)', 11]],
    ([month]) => {
      const quarters = [
        'Q1 (January–March)',
        'Q2 (April–June)',
        'Q3 (July–September)',
        'Q4 (October–December)',
      ]
      return quarters[Math.floor((month - 1) / 3)]
    },
    'Q4 (October–December)',
    both(ints(0), (v) => between(v[0], 1, 12)),
  ),
  dates(
    'Days in a Month Calculator',
    'حاسبة عدد أيام الشهر',
    [
      ['Month (1-12)', 'الشهر (١-١٢)', 2],
      ['Year', 'السنة', 2024],
    ],
    ([month, year]) => `${format(new Date(Date.UTC(year, month, 0)).getUTCDate())} days`,
    '29 days',
    both(ints(0, 1), (v) => {
      between(v[0], 1, 12)
      between(v[1], 1, 9999)
    }),
  ),
  dates(
    'Ordinal Day of Year to Date Converter',
    'تحويل اليوم الترتيبي في السنة إلى تاريخ',
    [
      ['Year', 'السنة', 2026],
      ['Day number in the year', 'رقم اليوم في السنة', 60],
    ],
    ([year, day]) => formatDate(Date.UTC(year, 0, day)),
    '2026-03-01',
    both(ints(0, 1), (v) => {
      between(v[0], 1, 9999)
      const leap = v[0] % 4 === 0 && (v[0] % 100 !== 0 || v[0] % 400 === 0)
      between(v[1], 1, leap ? 366 : 365)
    }),
  ),

  // Everyday unit conversions (1991-2000)
  units(
    'Inches to Centimeters Converter',
    'تحويل البوصات إلى سنتيمترات',
    [['Length (inches)', 'الطول (بوصة)', 10]],
    ([inches]) => `${format(inches * 2.54)} cm`,
    '25.4 cm',
    nonneg(0),
  ),
  units(
    'Feet and Inches to Centimeters Converter',
    'تحويل الأقدام والبوصات إلى سنتيمترات',
    [
      ['Feet', 'الأقدام', 5],
      ['Inches', 'البوصات', 9],
    ],
    ([feet, inches]) => `${format((feet * 12 + inches) * 2.54)} cm`,
    '175.26 cm',
    both(nonneg(0, 1), ints(0), (v) => {
      if (v[1] >= 12) invalid('Enter inches below 12.', 'أدخل بوصات أقل من ١٢.')
    }),
  ),
  units(
    'Miles to Kilometers Converter',
    'تحويل الأميال إلى كيلومترات',
    [['Distance (miles)', 'المسافة (ميل)', 10]],
    ([miles]) => `${format(miles * 1.609344)} km`,
    '16.09344 km',
    nonneg(0),
  ),
  units(
    'US Gallons to Liters Converter',
    'تحويل الغالونات الأمريكية إلى لترات',
    [['Volume (US gallons)', 'الحجم (غالون أمريكي)', 5]],
    ([gallons]) => `${format(gallons * 3.785411784)} L`,
    '18.92705892 L',
    nonneg(0),
  ),
  units(
    'Fahrenheit to Celsius Converter',
    'تحويل فهرنهايت إلى مئوية',
    [['Temperature (°F)', 'درجة الحرارة (°F)', 98.6]],
    ([fahrenheit]) => `${format(((fahrenheit - 32) * 5) / 9)} °C`,
    '37 °C',
    (v) => between(v[0], -459.67, 100000),
  ),
  units(
    'Celsius to Fahrenheit Converter',
    'تحويل مئوية إلى فهرنهايت',
    [['Temperature (°C)', 'درجة الحرارة (°C)', 37]],
    ([celsius]) => `${format((celsius * 9) / 5 + 32)} °F`,
    '98.6 °F',
    (v) => between(v[0], -273.15, 100000),
  ),
  units(
    'Knots to Kilometers per Hour Converter',
    'تحويل العقد إلى كيلومترات في الساعة',
    [['Speed (knots)', 'السرعة (عقدة)', 20]],
    ([knots]) => `${format(knots * 1.852)} km/h`,
    '37.04 km/h',
    nonneg(0),
  ),
  units(
    'Acres to Square Meters Converter',
    'تحويل الأفدنة الإنجليزية إلى أمتار مربعة',
    [['Area (acres)', 'المساحة (أكر)', 2]],
    ([acres]) => `${format(acres * 4046.8564224)} m²`,
    '8093.7128448 m²',
    nonneg(0),
  ),
  units(
    'Hectares to Acres Converter',
    'تحويل الهكتارات إلى أكر',
    [['Area (hectares)', 'المساحة (هكتار)', 10]],
    ([hectares]) => `${format(hectares / 0.40468564224)} acres`,
    '24.7105381467 acres',
    nonneg(0),
  ),
  units(
    'Stone to Kilograms Converter',
    'تحويل الستون إلى كيلوغرامات',
    [['Weight (stone)', 'الوزن (ستون)', 10]],
    ([stone]) => `${format(stone * 6.35029318)} kg`,
    '63.5029318 kg',
    nonneg(0),
  ),
]

export const catalog = specs.map((spec, index) => ({
  id: 1901 + index,
  title: spec.title,
  kind: spec.kind,
}))

export const operations = specs.map((spec, index) =>
  operation(
    catalog[index].id,
    spec.arabic,
    spec.category,
    spec.fields,
    spec.run,
    spec.expected,
    pair(
      `Calculate ${spec.title.replace(/ (Calculator|Converter)$/, '').toLowerCase()} from the entered values.`,
      spec.arabic.startsWith('تحويل')
        ? 'نفّذ التحويل من القيمة المدخلة باستخدام معامل ثابت.'
        : `احسب ${spec.arabic.replace(/^حاسبة /, '')} من القيم المدخلة.`,
    ),
  ),
)
