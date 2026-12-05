import { rectangular, csvString } from './csv'
import { block, decimal, format, invalid, number, operation, outputFile, pair, text } from './model'

type Metric = {
  name: ReturnType<typeof pair>
  description: ReturnType<typeof pair>
  calculate: (values: number[]) => number | null
  sample: number
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const mean = (values: number[]) => sum(values) / values.length
const sorted = (values: number[]) => values.toSorted((a, b) => a - b)
function quantile(ordered: number[], p: number) {
  const position = (ordered.length - 1) * p
  const index = Math.floor(position)
  return ordered[index] + (position - index) * (ordered[Math.ceil(position)] - ordered[index])
}
const median = (values: number[]) => quantile(sorted(values), 0.5)
const centered = (values: number[]) => {
  const center = mean(values)
  return values.map(value => value - center)
}
const variance = (deviations: number[]) => mean(deviations.map(value => value ** 2))
const ratio = (a: number, b: number) => b === 0 ? null : a / b
const frequencies = (values: number[]) => {
  const counts = new Map<number, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return Array.from(counts.values(), count => count / values.length)
}
const positiveTotal = (values: number[]) => values.every(value => value >= 0) ? sum(values) : 0
const concentration = (values: number[]) => {
  const total = positiveTotal(values)
  return total > 0 ? sum(values.map(value => (value / total) ** 2)) : null
}
const midQuartiles = (values: number[]) => {
  const order = sorted(values)
  return [quantile(order, 0.25), quantile(order, 0.5), quantile(order, 0.75)]
}
const metric = (english: string, arabic: string, description: string, arabicDescription: string,
  calculate: Metric['calculate'], sample: number): Metric => ({
  name: pair(english, arabic), description: pair(description, arabicDescription), calculate, sample,
})

const metrics: Metric[] = [
  metric('Range', 'المدى', 'Subtract the minimum from the maximum.', 'اطرح أصغر قيمة من أكبر قيمة.',
    values => Math.max(...values) - Math.min(...values), 9),
  metric('Midrange', 'منتصف المدى', 'Find the midpoint between the smallest and largest values.', 'احسب منتصف المسافة بين أصغر وأكبر قيمة.',
    values => Math.min(...values) / 2 + Math.max(...values) / 2, 5.5),
  metric('Mean Absolute Deviation', 'متوسط الانحراف المطلق', 'Average the absolute distances from the mean.', 'احسب متوسط المسافات المطلقة عن المتوسط.',
    values => mean(centered(values).map(Math.abs)), 2.4),
  metric('Median Absolute Deviation', 'وسيط الانحراف المطلق', 'Find the median of absolute distances from the median.', 'احسب وسيط المسافات المطلقة عن الوسيط.',
    values => { const center = median(values); return median(values.map(value => Math.abs(value - center))) }, 1),
  metric('20 Percent Trimmed Mean', 'المتوسط المشذّب بنسبة ٢٠٪', 'Drop up to 20% of the sorted values from each tail, then take the mean.', 'احذف ما يصل إلى ٢٠٪ من كل طرف للقيم المرتّبة ثم احسب المتوسط.',
    values => { const cut = Math.floor(values.length / 5); return mean(sorted(values).slice(cut, values.length - cut)) }, 3),
  metric('20 Percent Winsorized Mean', 'المتوسط المحدود بنسبة ٢٠٪', 'Replace up to 20% of values at each tail with the nearest retained value before averaging.', 'استبدل ما يصل إلى ٢٠٪ من قيم كل طرف بأقرب قيمة باقية ثم احسب المتوسط.',
    values => {
      const order = sorted(values)
      const cut = Math.floor(order.length / 5)
      return mean(order.map(value => Math.max(order[cut], Math.min(value, order[order.length - cut - 1]))))
    }, 3),
  metric('Root Mean Square', 'الجذر التربيعي لمتوسط المربعات', 'Calculate the quadratic mean of the values.', 'احسب المتوسط التربيعي للقيم.',
    values => Math.hypot(...values) / Math.sqrt(values.length), Math.sqrt(26)),
  metric('Harmonic Mean', 'المتوسط التوافقي', 'Compute the reciprocal of the mean of reciprocals for positive values.', 'احسب مقلوب متوسط مقلوبات القيم الموجبة.',
    values => values.every(value => value > 0) ? values.length / sum(values.map(value => 1 / value)) : null, 300 / 131),
  metric('Midhinge', 'متوسط الربيعين', 'Average the first and third quartiles using linear interpolation.', 'احسب متوسط الربيعين الأول والثالث بالاستيفاء الخطي.',
    values => { const [q1, , q3] = midQuartiles(values); return (q1 + q3) / 2 }, 3),
  metric('Tukey Trimean', 'متوسط توكي الثلاثي', 'Average the quartiles with double weight on the median.', 'احسب متوسط الربيعين والوسيط مع وزن مضاعف للوسيط.',
    values => { const [q1, q2, q3] = midQuartiles(values); return (q1 + 2 * q2 + q3) / 4 }, 3),
  metric('Quartile Dispersion Coefficient', 'معامل التشتت الربيعي', 'Divide the interquartile range by the sum of quartiles for nonnegative data.', 'اقسم المدى الربيعي على مجموع الربيعين للبيانات غير السالبة.',
    values => {
      if (values.some(value => value < 0)) return null
      const [q1, , q3] = midQuartiles(values)
      return ratio(q3 - q1, q3 + q1)
    }, 1 / 3),
  metric('Bowley Skewness', 'معامل الالتواء لبولي', 'Measure asymmetry using the median and the outer quartiles.', 'قس عدم التماثل باستخدام الوسيط والربيعين الطرفيين.',
    values => { const [q1, q2, q3] = midQuartiles(values); return ratio(q3 - 2 * q2 + q1, q3 - q1) }, 0),
  metric('Population Coefficient of Variation', 'معامل الاختلاف للمجتمع', 'Divide the population standard deviation by the absolute mean.', 'اقسم الانحراف المعياري للمجتمع على القيمة المطلقة للمتوسط.',
    values => ratio(Math.sqrt(variance(centered(values))), Math.abs(mean(values))), Math.sqrt(10) / 4),
  metric('Population Moment Skewness', 'التواء المجتمع بالعزوم', 'Calculate the standardized third central moment.', 'احسب العزم المركزي الثالث المعياري.',
    values => { const diffs = centered(values); return ratio(mean(diffs.map(d => d ** 3)), variance(diffs) ** 1.5) }, 36 / 10 ** 1.5),
  metric('Population Excess Kurtosis', 'التفرطح الزائد للمجتمع', 'Subtract three from the standardized fourth central moment.', 'اطرح ثلاثة من العزم المركزي الرابع المعياري.',
    values => { const diffs = centered(values); const standardized = ratio(mean(diffs.map(d => d ** 4)), variance(diffs) ** 2); return standardized === null ? null : standardized - 3 }, -0.212),
  metric('Lower Semivariance', 'شبه التباين السفلي', 'Average squared deviations below the mean, counting other rows as zero.', 'احسب متوسط مربعات الانحرافات تحت المتوسط مع احتساب بقية الصفوف بصفر.',
    values => mean(centered(values).map(d => Math.min(0, d) ** 2)), 2.8),
  metric('Gini Coefficient', 'معامل جيني', 'Measure inequality of nonnegative amounts on a 0 to 1 scale.', 'قس تفاوت القيم غير السالبة على مقياس من صفر إلى واحد.',
    values => {
      const total = positiveTotal(values)
      if (total <= 0) return null
      const count = values.length
      return sum(sorted(values).map((value, index) => ((2 * index + 1) / count - 1) * (value / total)))
    }, 0.4),
  metric('Shannon Entropy', 'إنتروبيا شانون', 'Calculate empirical entropy in bits from the frequency of each distinct value.', 'احسب الإنتروبيا التجريبية بالبت حسب تكرار كل قيمة مميزة.',
    values => -sum(frequencies(values).map(p => p * Math.log2(p))), Math.log2(5)),
  metric('Herfindahl Concentration', 'تركيز هيرفندال', 'Sum squared nonnegative shares on a 0 to 1 scale.', 'اجمع مربعات الحصص غير السالبة على مقياس من صفر إلى واحد.',
    concentration, 0.325),
  metric('Effective Number from Shares', 'العدد الفعلي من الحصص', 'Compute the reciprocal of the sum of squared nonnegative shares.', 'احسب مقلوب مجموع مربعات الحصص غير السالبة.',
    values => ratio(1, concentration(values) ?? 0), 1 / 0.325),
  metric('Mean Absolute Successive Difference', 'متوسط الفرق المطلق المتتالي', 'Average absolute differences between adjacent rows.', 'احسب متوسط الفروق المطلقة بين الصفوف المتجاورة.',
    values => values.length > 1 ? mean(values.slice(1).map((value, index) => Math.abs(value - values[index]))) : null, 2.25),
  metric('Sign Change Count', 'عدّ تغيرات الإشارة', 'Count sign reversals in row order, ignoring zero values.', 'عدّ انعكاسات الإشارة بحسب ترتيب الصفوف مع تجاهل الأصفار.',
    values => {
      const signs = values.filter(value => value !== 0).map(Math.sign)
      return signs.slice(1).filter((sign, index) => sign !== signs[index]).length
    }, 0),
  metric('Longest Increasing Run', 'أطول سلسلة متزايدة', 'Count the rows in the longest strictly increasing contiguous run.', 'عدّ صفوف أطول سلسلة متجاورة متزايدة بصرامة.',
    values => {
      let best = 1
      let current = 1
      for (let i = 1; i < values.length; i++) {
        current = values[i] > values[i - 1] ? current + 1 : 1
        best = Math.max(current, best)
      }
      return best
    }, 5),
  metric('Mean Standard Error', 'الخطأ المعياري للمتوسط', 'Estimate the standard error using sample variance divided by sample size.', 'قدّر الخطأ المعياري باستعمال تباين العينة مقسومًا على حجمها.',
    values => values.length > 1 ? Math.sqrt(variance(centered(values)) / (values.length - 1)) : null, Math.sqrt(2.5)),
  metric('Peak to Trough Drawdown', 'التراجع من القمة إلى القاع', 'Find the largest absolute drop from a previous row to a subsequent row.', 'أوجد أكبر انخفاض مطلق من صف سابق إلى صف لاحق.',
    values => {
      let peak = values[0]
      let drawdown = 0
      for (const value of values) {
        peak = Math.max(peak, value)
        drawdown = Math.max(drawdown, peak - value)
      }
      return drawdown
    }, 0),
]

const variants = [
  pair('CSV Column', 'عمود CSV'),
  pair('CSV Running', 'تراكمي في CSV'),
  pair('CSV Rolling', 'بنافذة متحركة في CSV'),
  pair('CSV Grouped', 'حسب المجموعة في CSV'),
]
const explanations = [
  pair('Return a single result for the whole column.', 'أعد نتيجة واحدة للعمود بالكامل.'),
  pair('Export the result at each row using all rows up to that point.', 'صدّر النتيجة عند كل صف اعتمادًا على جميع الصفوف السابقة والحالية.'),
  pair('Export the result over a fixed number of consecutive rows.', 'صدّر النتيجة على عدد ثابت من الصفوف المتتالية.'),
  pair('Export one result for each distinct group, preserving row order within groups.', 'صدّر نتيجة لكل مجموعة مميزة مع الحفاظ على ترتيب الصفوف داخل المجموعة.'),
]
const example = 'group,value\nA,1\nA,2\nA,3\nA,4\nA,10'
const csvField = (sample: string) => block(pair('CSV with a header row', 'بيانات CSV مع صف للرؤوس'), sample)
const valueField = text(pair('Value column name', 'اسم عمود القيم'), 'value')
const maxRows = 2000
function data(input: string, key: string) {
  const [header, ...rows] = rectangular(input)
  if (rows.length < 1 || rows.length > maxRows) invalid('Enter 1 to 2,000 data rows.', 'أدخل من صف واحد إلى ٢٠٠٠ صف بيانات.')
  const column = header.indexOf(key)
  if (column < 0) invalid('The value column was not found.', 'لم يُعثر على عمود القيم.')
  return { header, rows, values: rows.map(row => number(row[column])) }
}
const csvOutput = (rows: string[][]) => outputFile(csvString(rows) + '\n', 'column-metric.csv', 'text/csv')
const display = (value: number | null) => value === null ? '' : format(value, 8)
const safeLabel = (value: string) => /^[\s\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/u.test(value) ? "'" + value : value

function build(item: Metric, index: number) {
  const base = 1301 + index * variants.length
  const create = (variant: number, fields: Parameters<typeof operation>[3], run: Parameters<typeof operation>[4], expected: string | RegExp) =>
    operation(base + variant, item.name[1] + ' · ' + variants[variant][1], 'developer', fields, run, expected,
      pair(item.description[0] + ' ' + explanations[variant][0], item.description[1] + ' ' + explanations[variant][1]))
  const expected = format(item.sample, 8)
  const expectedNumber = expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return [
    create(0, [csvField(example), valueField], ([input, key]) => {
      const result = item.calculate(data(input, key).values)
      if (result === null) invalid('The metric is undefined for these values.', 'المقياس غير معرّف لهذه القيم.')
      return display(result)
    }, expected),
    create(1, [csvField(example), valueField], ([input, key]) => {
      const { values } = data(input, key)
      return csvOutput([['data_row', 'result'], ...values.map((_, position) =>
        [String(position + 1), display(item.calculate(values.slice(0, position + 1)))])])
    }, new RegExp('^data_row,result\\n(?:[1-4],[^\\n]*\\n){4}5,' + expectedNumber + '\\n$')),
    create(2, [csvField(example), valueField, decimal(pair('Window size in rows (1–500)', 'حجم النافذة بالصفوف (١–٥٠٠)'), 5, true)],
      ([input, key, size]) => {
        const { values } = data(input, key)
        const length = number(size)
        if (length < 1 || length > 500 || length > values.length)
          invalid('The window needs 1 to 500 rows and must fit the data.', 'يجب أن تكون النافذة من صف واحد إلى ٥٠٠ صف وألا تتجاوز حجم البيانات.')
        return csvOutput([['end_data_row', 'result'], ...values.slice(length - 1).map((_, position) =>
          [String(position + length), display(item.calculate(values.slice(position, position + length)))])])
      }, 'end_data_row,result\n5,' + expected + '\n'),
    create(3, [csvField(example + '\nB,1\nB,2\nB,3\nB,4\nB,10'), valueField, text(pair('Group column name', 'اسم عمود المجموعة'), 'group')],
      ([input, key, groupKey]) => {
        const { header, rows, values } = data(input, key)
        const column = header.indexOf(groupKey)
        if (column < 0) invalid('The group column was not found.', 'لم يُعثر على عمود المجموعة.')
        const groups = new Map<string, number[]>()
        rows.forEach((row, index) => {
          const group = groups.get(row[column])
          if (group) group.push(values[index])
          else groups.set(row[column], [values[index]])
        })
        return csvOutput([['group', 'result'], ...Array.from(groups, ([name, points]) => [safeLabel(name), display(item.calculate(points))])])
      }, 'group,result\nA,' + expected + '\nB,' + expected + '\n'),
  ]
}

export const catalog = metrics.flatMap((item, index) => variants.map(([variant], kind) => ({
  id: 1301 + index * variants.length + kind,
  title: variant + ' ' + item.name[0],
  kind: 'Spreadsheets CSV calculation analytics ' + variant,
})))
export const operations = metrics.flatMap(build)
