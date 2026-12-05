import { decimal, format, number, operation, pair } from './model'

type Unit = readonly [english: string, arabic: string, symbol: string, scale: number]
type Measurement = { label: ReturnType<typeof pair>; units: readonly [Unit, Unit, Unit, Unit] }

const foot = 0.3048
const pound = 0.45359237
const inch = 0.0254
const btu = 1055.05585262
const measurements: Measurement[] = [
  { label: pair('acceleration', 'التسارع'), units: [
    ['Meters per Second Squared', 'متر لكل ثانية مربعة', 'm/s²', 1],
    ['Feet per Second Squared', 'قدم لكل ثانية مربعة', 'ft/s²', foot],
    ['Standard Gravity', 'تسارع الجاذبية القياسي', 'g₀', 9.80665],
    ['Galileo', 'غال', 'Gal', 0.01],
  ] },
  { label: pair('rotation rate', 'معدل الدوران'), units: [
    ['Revolutions per Minute', 'دورة في الدقيقة', 'rpm', 1 / 60],
    ['Revolutions per Second', 'دورة في الثانية', 'r/s', 1],
    ['Radians per Second', 'راديان في الثانية', 'rad/s', 1 / (2 * Math.PI)],
    ['Degrees per Second', 'درجة في الثانية', '°/s', 1 / 360],
  ] },
  { label: pair('angular acceleration', 'التسارع الزاوي'), units: [
    ['Radians per Second Squared', 'راديان لكل ثانية مربعة', 'rad/s²', 1],
    ['Degrees per Second Squared', 'درجة لكل ثانية مربعة', '°/s²', Math.PI / 180],
    ['Revolutions per Second Squared', 'دورة لكل ثانية مربعة', 'r/s²', 2 * Math.PI],
    ['Revolutions per Minute Squared', 'دورة لكل دقيقة مربعة', 'r/min²', 2 * Math.PI / 3600],
  ] },
  { label: pair('linear impulse', 'الدفع الخطي'), units: [
    ['Newton Seconds', 'نيوتن ثانية', 'N·s', 1],
    ['Kilogram Meters per Second', 'كيلوغرام متر لكل ثانية', 'kg·m/s', 1],
    ['Pound-Force Seconds', 'رطل قوة ثانية', 'lbf·s', pound * 9.80665],
    ['Dyne Seconds', 'داين ثانية', 'dyn·s', 1e-5],
  ] },
  { label: pair('mass flow', 'التدفق الكتلي'), units: [
    ['Kilograms per Second', 'كيلوغرام في الثانية', 'kg/s', 1],
    ['Kilograms per Hour', 'كيلوغرام في الساعة', 'kg/h', 1 / 3600],
    ['Pounds per Hour', 'رطل في الساعة', 'lb/h', pound / 3600],
    ['Metric Tons per Hour', 'طن متري في الساعة', 't/h', 1000 / 3600],
  ] },
  { label: pair('mass per unit area', 'الكتلة لكل وحدة مساحة'), units: [
    ['Grams per Square Meter', 'غرام لكل متر مربع', 'g/m²', 1],
    ['Kilograms per Square Meter', 'كيلوغرام لكل متر مربع', 'kg/m²', 1000],
    ['Ounces per Square Yard', 'أونصة لكل ياردة مربعة', 'oz/yd²', (1000 * pound / 16) / (3 * foot) ** 2],
    ['Pounds per Square Foot', 'رطل لكل قدم مربعة', 'lb/ft²', 1000 * pound / foot ** 2],
  ] },
  { label: pair('dynamic viscosity', 'اللزوجة الديناميكية'), units: [
    ['Pascal Seconds', 'باسكال ثانية', 'Pa·s', 1],
    ['Centipoise', 'سنتيبواز', 'cP', 0.001],
    ['Poise', 'بواز', 'P', 0.1],
    ['Pound-Force Seconds per Square Foot', 'رطل قوة ثانية لكل قدم مربعة', 'lbf·s/ft²', pound * 9.80665 / foot ** 2],
  ] },
  { label: pair('kinematic viscosity', 'اللزوجة الحركية'), units: [
    ['Square Meters per Second', 'متر مربع لكل ثانية', 'm²/s', 1],
    ['Centistokes', 'سنتي ستوكس', 'cSt', 1e-6],
    ['Stokes', 'ستوكس', 'St', 1e-4],
    ['Square Feet per Second', 'قدم مربع لكل ثانية', 'ft²/s', foot ** 2],
  ] },
  { label: pair('thermal conductivity', 'الموصلية الحرارية'), units: [
    ['Watts per Meter Kelvin', 'واط لكل متر كلفن', 'W/(m·K)', 1],
    ['Milliwatts per Meter Kelvin', 'ميلي واط لكل متر كلفن', 'mW/(m·K)', 0.001],
    ['BTU per Hour Foot Fahrenheit', 'وحدة حرارية بريطانية لكل ساعة قدم فهرنهايت', 'BTU/(h·ft·°F)', btu / 3600 / foot * 1.8],
    ['BTU Inches per Hour Square Foot Fahrenheit', 'وحدة حرارية بريطانية بوصة لكل ساعة قدم مربع فهرنهايت', 'BTU·in/(h·ft²·°F)', btu / 3600 * inch / foot ** 2 * 1.8],
  ] },
  { label: pair('heat-transfer coefficient', 'معامل انتقال الحرارة'), units: [
    ['Watts per Square Meter Kelvin', 'واط لكل متر مربع كلفن', 'W/(m²·K)', 1],
    ['Kilowatts per Square Meter Kelvin', 'كيلوواط لكل متر مربع كلفن', 'kW/(m²·K)', 1000],
    ['BTU per Hour Square Foot Fahrenheit', 'وحدة حرارية بريطانية لكل ساعة قدم مربع فهرنهايت', 'BTU/(h·ft²·°F)', btu / 3600 / foot ** 2 * 1.8],
    ['Watts per Square Foot Kelvin', 'واط لكل قدم مربع كلفن', 'W/(ft²·K)', 1 / foot ** 2],
  ] },
  { label: pair('specific heat capacity', 'السعة الحرارية النوعية'), units: [
    ['Joules per Kilogram Kelvin', 'جول لكل كيلوغرام كلفن', 'J/(kg·K)', 1],
    ['Kilojoules per Kilogram Kelvin', 'كيلوجول لكل كيلوغرام كلفن', 'kJ/(kg·K)', 1000],
    ['Thermochemical Calories per Gram Celsius', 'سعرة حرارية ترموكيميائية لكل غرام درجة مئوية', 'calₜₕ/(g·°C)', 4184],
    ['BTU per Pound Fahrenheit', 'وحدة حرارية بريطانية لكل رطل فهرنهايت', 'BTU/(lb·°F)', btu / pound * 1.8],
  ] },
  { label: pair('surface tension', 'التوتر السطحي'), units: [
    ['Newtons per Meter', 'نيوتن لكل متر', 'N/m', 1],
    ['Millinewtons per Meter', 'ميلي نيوتن لكل متر', 'mN/m', 0.001],
    ['Dynes per Centimeter', 'داين لكل سنتيمتر', 'dyn/cm', 0.001],
    ['Pound-Force per Inch', 'رطل قوة لكل بوصة', 'lbf/in', pound * 9.80665 / inch],
  ] },
  { label: pair('electric charge', 'الشحنة الكهربائية'), units: [
    ['Coulombs', 'كولوم', 'C', 1],
    ['Millicoulombs', 'ميلي كولوم', 'mC', 0.001],
    ['Microcoulombs', 'ميكرو كولوم', 'µC', 1e-6],
    ['Ampere Hours', 'أمبير ساعة', 'Ah', 3600],
  ] },
  { label: pair('capacitance', 'السعة الكهربائية'), units: [
    ['Microfarads', 'ميكروفاراد', 'µF', 1e-6],
    ['Nanofarads', 'نانوفاراد', 'nF', 1e-9],
    ['Picofarads', 'بيكوفاراد', 'pF', 1e-12],
    ['Millifarads', 'ميليفاراد', 'mF', 1e-3],
  ] },
  { label: pair('inductance', 'المحاثة'), units: [
    ['Henries', 'هنري', 'H', 1],
    ['Millihenries', 'ميلي هنري', 'mH', 1e-3],
    ['Microhenries', 'ميكرو هنري', 'µH', 1e-6],
    ['Nanohenries', 'نانو هنري', 'nH', 1e-9],
  ] },
  { label: pair('electrical resistance', 'المقاومة الكهربائية'), units: [
    ['Ohms', 'أوم', 'Ω', 1],
    ['Kilohms', 'كيلو أوم', 'kΩ', 1e3],
    ['Megohms', 'ميغا أوم', 'MΩ', 1e6],
    ['Milliohms', 'ميلي أوم', 'mΩ', 1e-3],
  ] },
  { label: pair('electrical conductance', 'المواصلة الكهربائية'), units: [
    ['Siemens', 'سيمنز', 'S', 1],
    ['Millisiemens', 'ميلي سيمنز', 'mS', 1e-3],
    ['Microsiemens', 'ميكرو سيمنز', 'µS', 1e-6],
    ['Nanosiemens', 'نانو سيمنز', 'nS', 1e-9],
  ] },
  { label: pair('illuminance', 'الاستضاءة'), units: [
    ['Lux', 'لوكس', 'lx', 1],
    ['Foot-Candles', 'قدم شمعة', 'fc', 1 / foot ** 2],
    ['Phot', 'فوت', 'ph', 1e4],
    ['Kilolux', 'كيلولوكس', 'klx', 1000],
  ] },
  { label: pair('luminance', 'النصوع'), units: [
    ['Candelas per Square Meter', 'كانديلا لكل متر مربع', 'cd/m²', 1],
    ['Foot-Lamberts', 'قدم لامبرت', 'fL', 1 / (Math.PI * foot ** 2)],
    ['Lamberts', 'لامبرت', 'L', 1e4 / Math.PI],
    ['Stilbs', 'ستيلب', 'sb', 1e4],
  ] },
  { label: pair('magnetic flux', 'التدفق المغناطيسي'), units: [
    ['Webers', 'ويبر', 'Wb', 1],
    ['Maxwells', 'ماكسويل', 'Mx', 1e-8],
    ['Milliwebers', 'ميلي ويبر', 'mWb', 1e-3],
    ['Microwebers', 'ميكرو ويبر', 'µWb', 1e-6],
  ] },
  { label: pair('magnetic flux density', 'كثافة التدفق المغناطيسي'), units: [
    ['Teslas', 'تسلا', 'T', 1],
    ['Gauss', 'غاوس', 'G', 1e-4],
    ['Milliteslas', 'ميلي تسلا', 'mT', 1e-3],
    ['Microteslas', 'ميكرو تسلا', 'µT', 1e-6],
  ] },
  { label: pair('electric field strength', 'شدة المجال الكهربائي'), units: [
    ['Volts per Meter', 'فولت لكل متر', 'V/m', 1],
    ['Volts per Centimeter', 'فولت لكل سنتيمتر', 'V/cm', 100],
    ['Kilovolts per Meter', 'كيلو فولت لكل متر', 'kV/m', 1000],
    ['Kilovolts per Centimeter', 'كيلو فولت لكل سنتيمتر', 'kV/cm', 100000],
  ] },
  { label: pair('linear mass density', 'الكثافة الكتلية الخطية'), units: [
    ['Tex', 'تكس', 'tex', 1e-6],
    ['Denier', 'دنيير', 'den', 1e-3 / 9000],
    ['Grams per Meter', 'غرام لكل متر', 'g/m', 1e-3],
    ['Pounds per Foot', 'رطل لكل قدم', 'lb/ft', pound / foot],
  ] },
  { label: pair('area moment of inertia', 'عزم المساحة الثاني'), units: [
    ['Millimeters to the Fourth Power', 'مليمتر مرفوع للأس الرابع', 'mm⁴', 1e-12],
    ['Centimeters to the Fourth Power', 'سنتيمتر مرفوع للأس الرابع', 'cm⁴', 1e-8],
    ['Inches to the Fourth Power', 'بوصة مرفوعة للأس الرابع', 'in⁴', inch ** 4],
    ['Meters to the Fourth Power', 'متر مرفوع للأس الرابع', 'm⁴', 1],
  ] },
  { label: pair('vapor permeance', 'نفاذية البخار'), units: [
    ['Nanograms per Square Meter Second Pascal', 'نانوغرام لكل متر مربع ثانية باسكال', 'ng/(m²·s·Pa)', 1],
    ['Micrograms per Square Meter Second Pascal', 'ميكروغرام لكل متر مربع ثانية باسكال', 'µg/(m²·s·Pa)', 1000],
    ['Grams per Square Meter Day Kilopascal', 'غرام لكل متر مربع يوم كيلوباسكال', 'g/(m²·d·kPa)', 1e6 / 86400],
    ['Nanograms per Square Meter Second Kilopascal', 'نانوغرام لكل متر مربع ثانية كيلوباسكال', 'ng/(m²·s·kPa)', 0.001],
  ] },
]

const pairs = [[0, 1], [0, 2], [0, 3], [1, 2]] as const
const directions = pairs.flatMap(([first, second]) => [[first, second], [second, first]])

const entries = measurements.flatMap(({ label, units }) => directions.map(([source, target]) => {
  const from = units[source]
  const to = units[target]
  return {
    title: from[0] + ' to ' + to[0],
    kind: 'Units and measurement ' + label[0] + ' ' + from[2] + ' ' + to[2],
    definition: (id: number) => operation(
      id, 'تحويل ' + from[1] + ' إلى ' + to[1], 'general',
      [decimal(pair('Value in ' + from[2], 'القيمة بوحدة ' + from[2]), 1)],
      ([input]) => format(number(input) * (from[3] / to[3])) + ' ' + to[2],
      format(from[3] / to[3]) + ' ' + to[2],
      pair(
        'Convert ' + label[0] + ' from ' + from[2] + ' to ' + to[2] + ' using a fixed unit ratio.',
        'حوّل ' + label[1] + ' من ' + from[2] + ' إلى ' + to[2] + ' باستخدام معامل تحويل ثابت.',
      ),
    ),
  }
}))

export const catalog = entries.map(({ title, kind }, index) => ({ id: 1001 + index, title, kind }))
export const operations = entries.map(({ definition }, index) => definition(catalog[index].id))
