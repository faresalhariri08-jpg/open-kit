import type { Category } from '../registry'
import { aboveZero, between, decimal, format, invalid, number, operation, pair } from './model'

type Quantity = readonly [title: string, arabic: string, unit: string, sample: number, maximum?: number]
type Quantities = readonly [Quantity, Quantity, Quantity, Quantity]
type Formula = (values: readonly number[]) => number
type Model = {
  category: Category
  quantities: Quantities
  formulas: readonly [Formula, Formula, Formula, Formula]
  notes: ReturnType<typeof pair>
}
const product = (category: Category, quantities: Quantities, notes: Model['notes'], factor = 1): Model => ({
  category, quantities, notes,
  formulas: [
    ([, b, c, d]) => b * c * d * factor,
    ([a, , c, d]) => a / (c * d * factor),
    ([a, b, , d]) => a / (b * d * factor),
    ([a, b, c]) => a / (b * c * factor),
  ],
})
const quotient = (category: Category, quantities: Quantities, notes: Model['notes'], factor = 1): Model => ({
  category, quantities, notes,
  formulas: [
    ([, b, c, d]) => b * c / d * factor,
    ([a, , c, d]) => a / c * d / factor,
    ([a, b, , d]) => a / b * d / factor,
    ([a, b, c]) => b * c / a * factor,
  ],
})
const stacked = (category: Category, quantities: Quantities, notes: Model['notes']): Model => ({
  category, quantities, notes,
  formulas: [
    ([, b, c, d]) => b + c * d,
    ([a, , c, d]) => a - c * d,
    ([a, b, , d]) => (a - b) / d,
    ([a, b, c]) => (a - b) / c,
  ],
})
const normalize = (amount: number, quantity: Quantity) => quantity[4] === undefined
  ? aboveZero(amount) : between(aboveZero(amount), 0, quantity[4])

const models: Model[] = [
  product('business', [
    ['Overall Equipment Effectiveness', 'الفعالية الإجمالية للمعدات', '%', 57.6, 100],
    ['OEE Availability Target', 'هدف التوافر للفعالية الإجمالية', '%', 80, 100],
    ['OEE Performance Target', 'هدف الأداء للفعالية الإجمالية', '%', 80, 100],
    ['OEE Quality Target', 'هدف الجودة للفعالية الإجمالية', '%', 90, 100],
  ], pair('Availability, performance and quality are positive percentages up to 100.', 'التوافر والأداء والجودة نسب مئوية موجبة لا تتجاوز ١٠٠.'), 0.0001),
  product('business', [
    ['Factory Shift Output', 'إنتاج وردية المصنع', 'items', 432],
    ['Factory Qualified Production Rate', 'معدل الإنتاج المؤهل للمصنع', 'items/h', 60],
    ['Factory Shift Run Time', 'زمن التشغيل في وردية المصنع', 'h', 8],
    ['Factory Good Output Yield', 'مردود الإنتاج السليم في المصنع', '%', 90, 100],
  ], pair('Use steady production during actual run time and apply the good-unit yield.', 'استخدم معدل إنتاج ثابتًا خلال التشغيل الفعلي وطبّق نسبة الوحدات السليمة.'), 0.01),
  quotient('business', [
    ['Manufacturing Kanban Card Requirement', 'عدد بطاقات كانبان اللازمة للتصنيع', 'cards', 12],
    ['Kanban Supported Demand Rate', 'معدل الطلب الذي يدعمه كانبان', 'items/day', 60],
    ['Kanban Replenishment Time', 'زمن تجديد مخزون كانبان', 'days', 2],
    ['Kanban Container Capacity Target', 'السعة المستهدفة لحاوية كانبان', 'items', 10],
  ], pair('Model steady demand and no safety stock. Round a fractional card result up for planning.', 'يفترض النموذج طلبًا ثابتًا دون مخزون أمان. قرّب عدد البطاقات الكسري لأعلى لأغراض التخطيط.')),
  product('business', [
    ['Sell-Through Inventory Revenue', 'إيراد المخزون المباع', '', 1680],
    ['Inventory Assortment Quantity Target', 'كمية تشكيلة المخزون المستهدفة', 'items', 100],
    ['Sell-Through Unit Price Target', 'سعر الوحدة المستهدف للمخزون المباع', '', 24],
    ['Revenue Sell-Through Target', 'نسبة البيع المستهدفة لتحقيق الإيراد', '%', 70, 100],
  ], pair('Use one currency and a single average realized selling price.', 'استخدم عملة واحدة ومتوسطًا واحدًا لسعر البيع المحقق.'), 0.01),
  stacked('business', [
    ['Order Fulfillment Budget', 'ميزانية تنفيذ الطلبات', '', 450],
    ['Fixed Fulfillment Cost Allowance', 'مخصص التكلفة الثابتة لتنفيذ الطلبات', '', 150],
    ['Fulfillment Cost per Order Target', 'التكلفة المستهدفة لتنفيذ الطلب الواحد', '', 3],
    ['Order Volume within Budget', 'حجم الطلبات ضمن الميزانية', 'orders', 100],
  ], pair('Use a single currency. The total includes one fixed cost and equal variable cost per order.', 'استخدم عملة واحدة. يتضمن الإجمالي تكلفة ثابتة واحدة وتكلفة متغيرة متساوية لكل طلب.')),
  quotient('business', [
    ['Service Rate after Billable Utilization', 'سعر الخدمة بعد احتساب الاستغلال القابل للفوترة', '/h', 100],
    ['Annual Service Overhead Recovery', 'استرداد المصروفات السنوية للخدمة', '', 60000],
    ['Service Utilization Fee Multiplier', 'معامل رسوم استغلال الخدمة', '×', 2],
    ['Annual Billable Capacity Target', 'السعة السنوية المستهدفة القابلة للفوترة', 'h', 1200],
  ], pair('The rate covers annual overhead multiplied by a pricing factor over billable hours.', 'يوزّع السعر المصروفات السنوية مضروبة في معامل التسعير على الساعات القابلة للفوترة.')),
  product('business', [
    ['Event Ticket Net Proceeds', 'صافي إيراد تذاكر الفعالية', '', 7200],
    ['Event Tickets Sold Target', 'عدد التذاكر المباعة المستهدف', 'tickets', 200],
    ['Event Ticket Face Value Target', 'القيمة الاسمية المستهدفة للتذكرة', '', 40],
    ['Ticket Revenue Payout Share', 'نسبة صرف إيراد التذاكر', '%', 90, 100],
  ], pair('Apply the share retained after proportional fees. Use one currency for all money values.', 'طبّق حصة الإيراد المتبقية بعد الرسوم النسبية واستخدم عملة واحدة.'), 0.01),
  stacked('business', [
    ['Simple SaaS Monthly Invoice Total', 'إجمالي فاتورة الخدمة السحابية الشهرية', '', 149],
    ['SaaS Base Plan Fee Target', 'رسوم الخطة الأساسية المستهدفة', '', 49],
    ['SaaS Additional Seat Fee Target', 'رسوم المقعد الإضافي المستهدفة', '', 10],
    ['SaaS Additional Seat Budget Capacity', 'عدد المقاعد الإضافية ضمن الميزانية', 'seats', 10],
  ], pair('Model a flat subscription plus a single per-seat charge. Enter all prices in the same currency.', 'احسب اشتراكًا ثابتًا مع رسم موحّد لكل مقعد إضافي. أدخل الأسعار بالعملة نفسها.')),
  product('general', [
    ['Greenhouse Watering Volume', 'حجم مياه ري البيت المحمي', 'L', 240],
    ['Greenhouse Dripper Flow Requirement', 'التدفق المطلوب لكل منقّط في البيت المحمي', 'L/h', 2],
    ['Greenhouse Irrigation Run Time', 'مدة تشغيل ري البيت المحمي', 'h', 3],
    ['Greenhouse Required Dripper Count', 'عدد منقّطات البيت المحمي المطلوب', 'drippers', 40],
  ], pair('Assume all emitters run together at the same measured flow rate.', 'يفترض النموذج أن جميع المنقّطات تعمل معًا بمعدل التدفق المقاس نفسه.')),
  product('general', [
    ['Pressure Washer Water Use', 'استهلاك ماء غسالة الضغط', 'L', 180],
    ['Pressure Washer Average Flow', 'متوسط تدفق غسالة الضغط', 'L/min', 12],
    ['Pressure Washer Session Length', 'مدة جلسة الغسيل بالضغط', 'min', 30],
    ['Pressure Washer Trigger-On Share', 'نسبة وقت ضغط زناد غسالة الضغط', '%', 50, 100],
  ], pair('Use flow while spraying and the share of session time spent spraying.', 'استخدم معدل التدفق أثناء الرش وحصة الرش من زمن الجلسة.'), 0.01),
  product('general', [
    ['Theoretical Green Roof Substrate Mass', 'كتلة تربة السطح الأخضر النظرية', 'kg', 1250],
    ['Green Roof Substrate Area from Mass', 'مساحة تربة السطح الأخضر اعتمادًا على الكتلة', 'm²', 10],
    ['Green Roof Substrate Depth from Mass', 'عمق تربة السطح الأخضر اعتمادًا على الكتلة', 'm', 0.125],
    ['Green Roof Substrate Bulk Density', 'الكثافة الظاهرية لتربة السطح الأخضر', 'kg/m³', 1000],
  ], pair('Model only a uniform layer of substrate at the supplied bulk density.', 'يحسب النموذج طبقة متجانسة من التربة وفق الكثافة الظاهرية المدخلة فقط.')),
  quotient('general', [
    ['Estimated Bike Battery Range from Consumption', 'مدى بطارية الدراجة المقدّر من الاستهلاك', 'km', 40],
    ['Bike Battery Capacity for a Trip', 'سعة بطارية الدراجة لرحلة محددة', 'Wh', 500],
    ['Bike Battery Usable Capacity Share', 'النسبة القابلة للاستخدام من سعة بطارية الدراجة', '%', 80, 100],
    ['Bike Average Energy Use per Kilometer', 'متوسط استهلاك طاقة الدراجة لكل كيلومتر', 'Wh/km', 10],
  ], pair('Use a measured average energy-per-distance rate and enter usable capacity as a percent.', 'استخدم متوسطًا مقاسًا للطاقة لكل مسافة وأدخل السعة القابلة للاستخدام كنسبة مئوية.'), 0.01),
  quotient('general', [
    ['Drainage Volume per Catchment Area', 'حجم التصريف لكل وحدة مساحة تجميع', 'L/m²', 2],
    ['Catchment Collection Tank Inflow', 'تدفق المياه إلى خزان التجميع', 'L', 400],
    ['Catchment Retained Volume Fraction', 'نسبة الحجم المحتجز في منطقة التجميع', '%', 75, 100],
    ['Catchment Area from Retained Volume', 'مساحة التجميع من الحجم المحتجز', 'm²', 150],
  ], pair('Normalize the retained portion of a measured inflow by the catchment area.', 'اقسم الجزء المحتجز من التدفق المقاس على مساحة التجميع.'), 0.01),
  product('general', [
    ['Rectangular Stock Weight', 'كتلة القطعة المستطيلة من الخام', 'kg', 62.8],
    ['Rectangular Stock Length from Weight', 'طول القطعة المستطيلة من الكتلة', 'm', 2],
    ['Rectangular Stock Cross Section from Weight', 'مساحة مقطع القطعة المستطيلة من الكتلة', 'cm²', 40],
    ['Rectangular Stock Material Density from Weight', 'كثافة خام القطعة المستطيلة من الكتلة', 'kg/m³', 7850],
  ], pair('Treat the stock as a uniform prism of constant cross-sectional area.', 'اعتبر الخام منشورًا متجانسًا ثابت مساحة المقطع.'), 0.0001),
  product('education', [
    ['Faraday Constant Charge Estimate', 'تقدير الشحنة وفق ثابت فاراداي', 'C', 19297],
    ['Electrochemistry Reaction Amount', 'كمية التفاعل الكهروكيميائي', 'mol', 0.1],
    ['Electrochemistry Electrons per Reaction Unit', 'الإلكترونات لكل وحدة تفاعل كهروكيميائي', 'e⁻', 2],
    ['Charge per Mole of Electrons from Experiment', 'الشحنة لكل مول إلكترونات من التجربة', 'C/mol', 96485],
  ], pair('Compute the theoretical charge from reacted moles, transferred electrons and a supplied Faraday constant.', 'احسب الشحنة النظرية من مولات التفاعل وعدد الإلكترونات المنتقلة وثابت فاراداي المدخل.')),
  product('education', [
    ['Electric Field Plate Voltage Estimate', 'تقدير جهد لوحي المجال الكهربائي', 'V', 144],
    ['Plate Field Strength from Voltage', 'شدة مجال اللوحين من الجهد', 'V/m', 2400],
    ['Plate Gap from Electric Field', 'المسافة بين اللوحين من شدة المجال', 'm', 0.05],
    ['Plate Voltage Correction Multiplier', 'معامل تصحيح جهد اللوحين', '×', 1.2],
  ], pair('Use a uniform-field product. Set the multiplier to 1 for the idealized parallel-plate model.', 'استخدم حاصل ضرب المجال المنتظم في المسافة. اضبط المعامل على ١ لنموذج اللوحين المثالي.')),
  quotient('education', [
    ['DC Conductor Voltage Drop', 'هبوط الجهد في موصل تيار مستمر', 'V', 3.5],
    ['DC Conductor Round Trip Resistance', 'مقاومة مسار الذهاب والإياب لموصل تيار مستمر', 'Ω', 0.35],
    ['DC Conductor Load Current from Drop', 'تيار الحمل المستمر من هبوط الجهد', 'A', 10],
    ['DC Voltage Drop Parallel Path Count', 'عدد المسارات المتوازية لهبوط جهد التيار المستمر', 'paths', 1],
  ], pair('Model equal parallel wire paths, each with the same round-trip resistance.', 'يفترض النموذج مسارات أسلاك متوازية متساوية لها مقاومة الذهاب والإياب نفسها.')),
  product('education', [
    ['Hydrostatic Pressure from Depth', 'الضغط الهيدروستاتيكي من العمق', 'Pa', 19613.3],
    ['Hydrostatic Liquid Density from Pressure', 'كثافة السائل من الضغط الهيدروستاتيكي', 'kg/m³', 1000],
    ['Hydrostatic Depth from Gauge Pressure', 'العمق الهيدروستاتيكي من الضغط المقاس', 'm', 2],
    ['Gravitational Acceleration from Hydrostatics', 'تسارع الجاذبية من الضغط الهيدروستاتيكي', 'm/s²', 9.80665],
  ], pair('Use constant liquid density and gauge pressure relative to the surface.', 'استخدم كثافة سائل ثابتة وضغطًا مقاسًا نسبة إلى سطحه.')),
  product('education', [
    ['Sensible Heating Energy', 'طاقة التسخين المحسوس', 'J', 41840],
    ['Heated Mass from Sensible Energy', 'الكتلة المسخنة من الطاقة المحسوسة', 'kg', 2],
    ['Specific Heat from Sensible Energy', 'الحرارة النوعية من الطاقة المحسوسة', 'J/(kg·K)', 4184],
    ['Temperature Rise from Sensible Energy', 'ارتفاع الحرارة من الطاقة المحسوسة', 'K', 5],
  ], pair('Assume constant specific heat and no phase change or heat loss.', 'يفترض النموذج حرارة نوعية ثابتة دون تغير طور أو فقد حراري.')),
  quotient('education', [
    ['Steady Wall Heat Transfer Rate', 'معدل انتقال الحرارة المستقر عبر الجدار', 'W', 125],
    ['Wall Surface Area from Heat Transfer Rate', 'مساحة سطح الجدار من معدل انتقال الحرارة', 'm²', 10],
    ['Wall Temperature Difference from Heat Transfer', 'فرق حرارة الجدار من معدل الانتقال', 'K', 25],
    ['Effective Wall Thermal Resistance from Heat Transfer', 'المقاومة الحرارية الفعّالة للجدار من معدل الانتقال', 'm²·K/W', 2],
  ], pair('Use effective area-normalized resistance and steady temperatures across the wall.', 'استخدم مقاومة حرارية فعالة لكل وحدة مساحة ودرجات حرارة مستقرة عبر الجدار.')),
  product('education', [
    ['Optical Pulse Train Average Power', 'متوسط قدرة سلسلة النبضات الضوئية', 'W', 0.4],
    ['Optical Pulse Energy from Average Power', 'طاقة النبضة الضوئية من القدرة المتوسطة', 'mJ', 0.5],
    ['Optical Pulse Repetition Rate from Average Power', 'معدل تكرار النبضات الضوئية من القدرة المتوسطة', 'Hz', 1000],
    ['Optical Path Transmission from Average Power', 'نفاذية المسار الضوئي من القدرة المتوسطة', '%', 80, 100],
  ], pair('Assume equal pulses. Apply the fraction of pulse energy transmitted by the optical path.', 'يفترض النموذج نبضات متساوية ويطبّق نسبة الطاقة النافذة عبر المسار الضوئي.'), 0.00001),
  product('design', [
    ['Printed Usable Pixel Budget', 'ميزانية البكسل القابلة للطباعة', 'px', 2880],
    ['Printed Line Length from Usable Pixels', 'طول خط الطباعة من البكسلات المتاحة', 'in', 10],
    ['Printed Effective DPI from Usable Pixels', 'دقة الطباعة من البكسلات المتاحة', 'dpi', 320],
    ['Printed Safe Width Share', 'نسبة عرض الطباعة الآمن', '%', 90, 100],
  ], pair('Apply a printable fraction to the source line length at the supplied print resolution.', 'طبّق نسبة قابلة للطباعة على طول الخط الأصلي عند الدقة المدخلة.'), 0.01),
  product('developer', [
    ['Log Volume with Retention', 'حجم السجلات خلال مدة الاحتفاظ', 'MB', 6480],
    ['Log Rate within Storage Limit', 'معدل التسجيل ضمن حد التخزين', 'events/s', 50],
    ['Average Log Size Budget', 'ميزانية متوسط حجم السجل', 'B', 500],
    ['Log Retention Days within Storage Limit', 'أيام الاحتفاظ بالسجلات ضمن حد التخزين', 'days', 3],
  ], pair('Treat event rate and byte count as constant. One MB is one million bytes.', 'يفترض النموذج ثبات معدل الأحداث وحجمها. الميغابايت مليون بايت.'), 86400 / 1e6),
  product('developer', [
    ['Uncompressed Frame Buffer Pool Size', 'حجم مجموعة مخازن الإطارات غير المضغوطة', 'MB', 24],
    ['Frame Pixel Count from Buffer Budget', 'عدد بكسلات الإطار من ميزانية المخزن', 'MP', 2],
    ['Bytes per Pixel from Buffer Limit', 'عدد البايتات لكل بكسل من حد المخزن', 'B/px', 4],
    ['Frame Buffer Count from Memory Limit', 'عدد مخازن الإطارات من حد الذاكرة', 'buffers', 3],
  ], pair('Use uncompressed bytes per pixel. Megapixels and megabytes are decimal.', 'استخدم بايتات كل بكسل دون ضغط. الميغابكسل والميغابايت وحدتان عشريتان.')),
  quotient('developer', [
    ['Queue Drain Time with Parallel Workers', 'زمن إفراغ الطابور بالعاملات المتوازية', 's', 60],
    ['Queue Backlog within Drain Deadline', 'الأعمال المتراكمة ضمن مهلة تفريغ الطابور', 'jobs', 1200],
    ['Average Queue Job Duration Budget', 'ميزانية متوسط مدة مهمة الطابور', 's/job', 0.5],
    ['Parallel Workers Needed to Drain Queue', 'عدد العاملات المتوازية اللازمة لتفريغ الطابور', 'workers', 10],
  ], pair('Assume identical workers, no incoming jobs and negligible scheduling overhead.', 'يفترض النموذج عاملات متطابقة دون مهام واردة جديدة وبعبء جدولة مهمل.')),
]

const quantities = (model: Model, position: number) => model.quantities.filter((_, index) => index !== position)
const label = (quantity: Quantity) => pair(
  quantity[0] + (quantity[2] ? ' (' + quantity[2] + ')' : ' (currency units)'),
  quantity[1] + (quantity[2] ? ' (' + quantity[2] + ')' : ' (وحدة نقدية)'),
)

export const catalog = models.flatMap((model, index) => model.quantities.map((quantity, target) => ({
  id: 1401 + index * 4 + target,
  title: quantity[0] + ' Calculator',
  kind: model.category + ' estimation ' + quantity[0],
})))

export const operations = models.flatMap((model, index) => model.quantities.map((target, position) => {
  const unit = target[2] ? ' ' + target[2] : ''
  const inputs = quantities(model, position)
  return operation(
    catalog[index * 4 + position].id, 'حاسبة ' + target[1], model.category,
    inputs.map(item => decimal(label(item), item[3])),
    (input) => {
      let next = 0
      const values = model.quantities.map((item, idx) => idx === position ? 0 : normalize(number(input[next++]), item))
      const answer = model.formulas[position](values)
      if (answer <= 0 || (target[4] !== undefined && answer > target[4] + 1e-10)) {
        invalid('The inputs cannot produce a positive result in the supported range.', 'لا تنتج هذه المدخلات قيمة موجبة ضمن النطاق المدعوم.')
      }
      return format(target[4] === undefined ? answer : Math.min(answer, target[4])) + unit
    },
    format(target[3]) + unit,
    pair('Calculate ' + target[0].toLowerCase() + '. ' + model.notes[0], 'احسب ' + target[1] + '. ' + model.notes[1]),
  )
}))
