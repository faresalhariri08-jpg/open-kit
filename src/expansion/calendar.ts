import {
  aboveZero,
  asJson,
  between,
  block,
  calculation,
  choice,
  date,
  decimal,
  format,
  htmlFile,
  integer,
  invalid,
  itemList,
  number,
  numbers,
  operation,
  outputFile,
  pair,
  text,
  type FieldSpec,
  type Operation,
} from './model'

const p = pair
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const b = (en: string, ar: string, sample: string, empty = false) => block(p(en, ar), sample, empty)
const d = (en: string, ar: string, sample: string) => date(p(en, ar), sample)
const n = (en: string, ar: string, sample: number, int = false) => decimal(p(en, ar), sample, int)
function tool(id: number, ar: string, fields: FieldSpec[], run: Parameters<typeof operation>[4], expected: string) {
  return operation(id, ar, 'general', fields, run, expected)
}
export const dayMs = 86_400_000
export function day(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1000)
    invalid('Use a Gregorian date in YYYY-MM-DD.', 'استخدم تاريخًا ميلاديًا بصيغة سنة-شهر-يوم.')
  const result = new Date(value + 'T00:00:00.000Z')
  if (!Number.isFinite(+result) || result.toISOString().slice(0, 10) !== value)
    invalid('Enter a real calendar date.', 'أدخل تاريخًا حقيقيًا.')
  return +result
}
export function iso(ms: number) {
  const value = new Date(ms)
  if (!Number.isFinite(ms) || value.getUTCFullYear() > 9999 || value.getUTCFullYear() < 1000)
    invalid('The date is outside the supported calendar range.', 'التاريخ خارج نطاق التقويم المدعوم.')
  return value.toISOString().slice(0, 10)
}
export function absolute(value: string) {
  const matched =
    /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
      value,
    )
  if (!matched)
    invalid('Use an ISO date and time with Z or a UTC offset.', 'استخدم تاريخًا ووقتًا بصيغة ISO مع Z أو إزاحة UTC.')
  day(matched[1])
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? timestamp : invalid()
}
const offsetTime = (sample: string) =>
  f('Date and time with UTC offset (ISO)', 'التاريخ والوقت مع إزاحة UTC (ISO)', sample)
function zoneDisplay(value: number, zone: string) {
  let formatter: Intl.DateTimeFormat
  try {
    formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone,
      dateStyle: 'short',
      timeStyle: 'medium',
      hourCycle: 'h23',
    })
  } catch {
    return invalid('Enter a valid IANA time zone such as Asia/Riyadh.', 'أدخل منطقة IANA صالحة مثل Asia/Riyadh.')
  }
  return formatter.format(value) + ' · ' + formatter.resolvedOptions().timeZone
}
function holidays(value: string) {
  const dates = itemList(value)
  if (dates.length > 1000) invalid('Use at most 1,000 custom holidays.', 'استخدم حتى ألف عطلة مخصصة.')
  return new Set(dates.map(day))
}
const weekend = choice(p('Weekend', 'عطلة نهاية الأسبوع'), [
  ['ss', 'Saturday and Sunday', 'السبت والأحد'],
  ['fs', 'Friday and Saturday', 'الجمعة والسبت'],
])
function workday(ms: number, off: string, skip: Set<number>) {
  const weekday = new Date(ms).getUTCDay()
  return weekday !== 6 && weekday !== (off === 'ss' ? 0 : 5) && !skip.has(ms)
}
export function minutes(value: string, allow24 = false) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim())
  if (!match)
    return allow24 && value.trim() === '24:00'
      ? 1440
      : invalid('Use 24-hour HH:MM time.', 'استخدم الوقت بصيغة ٢٤ ساعة HH:MM.')
  return Number(match[1]) * 60 + Number(match[2])
}
export function localTime(value: number) {
  return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0')
}
const from = d('Start date', 'تاريخ البداية', '2026-11-28')
const end = d('End date', 'تاريخ النهاية', '2026-12-01')
const holidayField = b('Holidays (optional dates, one per line)', 'العطلات (اختياري، تاريخ لكل سطر)', '', true)
const zones = (sample: string) => f('Time zone (IANA name)', 'المنطقة الزمنية (اسم IANA)', sample)
export function eventText(value: string) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\n|\r/g, '\\n')
    .replace(/[;,]/g, (value) => '\\' + value)
}
export function compactDate(ms: number) {
  return new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
}
function icalLines(value: string) {
  const source = value
    .replace(/\r?\n[ \t]/g, '')
    .trim()
    .split(/\r?\n/)
  if (source[0] !== 'BEGIN:VCALENDAR' || source.at(-1) !== 'END:VCALENDAR')
    invalid('Provide a complete ICS calendar.', 'أدخل تقويم ICS كاملًا.')
  return source
}
function icalEvents(value: string) {
  const rows = icalLines(value)
  return [...rows.join('\n').matchAll(/^BEGIN:VEVENT\n([\s\S]*?)^END:VEVENT$/gm)].map((match) => match[0])
}
function property(event: string, name: string) {
  const value = new RegExp('^' + name + '(?:;[^:]+)?:(.*)$', 'mi').exec(event)?.[1] ?? ''
  return value.replace(/\\([nN,;\\])/g, (_, char: string) => (char.toLowerCase() === 'n' ? '\n' : char))
}
const sampleIcs =
  'BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:demo@example.com\nDTSTART:20261128T120000Z\nSUMMARY:Demo\nEND:VEVENT\nEND:VCALENDAR'
function icsOutput(components: string[], header = ['VERSION:2.0', 'PRODID:-//Open Kit//Calendar tools//EN']) {
  return outputFile(
    ['BEGIN:VCALENDAR', ...header, ...components, 'END:VCALENDAR', ''].join('\n').replace(/\r?\n/g, '\r\n'),
    'calendar.ics',
    'text/calendar',
  )
}
function names(input: string) {
  const values = itemList(input)
  if (!values.length || values.length > 1000 || new Set(values).size !== values.length)
    invalid('Use up to 1,000 distinct entries.', 'استخدم حتى ألف بند مميز.')
  return values
}

const radians = (degrees: number) => (degrees * Math.PI) / 180
export function longitudes(values: number[]) {
  if (values.length !== 2) invalid('Use a latitude, longitude pair.', 'استخدم زوجًا من خط العرض وخط الطول.')
  return [between(values[0], -90, 90), between(values[1], -180, 180)] as const
}
export function distance(a: readonly number[], b: readonly number[]) {
  const [lat1, lon1] = a.map(radians),
    [lat2, lon2] = b.map(radians)
  const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))))
}
const point = (sample: string) => f('Latitude, longitude in degrees', 'خط العرض، خط الطول بالدرجات', sample)
function vCardEscape(value: string) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[;,]/g, (char) => '\\' + char)
}
function gpx(value: string) {
  if (/<(?:!DOCTYPE|!ENTITY)/i.test(value))
    invalid('Document type declarations are disabled.', 'تصريحات نوع المستند غير مسموحة.')
  // Read only the explicitly supported coordinate attributes, treating all markup as inert text.
  const points = [...value.matchAll(/<(trkpt|wpt|rtept)\s+([^<>]{1,2000})(?:\/?>)/g)].map(([, name, attributes]) => {
    const a = /(?:^|\s)lat="(-?\d+(?:\.\d+)?)"/.exec(attributes)
    const b = /(?:^|\s)lon="(-?\d+(?:\.\d+)?)"/.exec(attributes)
    if (!a || !b)
      invalid('Use lat and lon attributes with double quotes.', 'استخدم سمتي lat وlon بين علامتَي اقتباس مزدوجتين.')
    return { name, point: longitudes([number(a[1]), number(b[1])]) }
  })
  if (!points.length || points.length > 20_000)
    invalid('No supported GPX points, or too many points.', 'لا توجد نقاط GPX مدعومة أو أن عددها كبير جدًا.')
  return points
}

export const operations: Operation[] = [
  tool(
    651,
    'تحويل طابع يونكس الزمني',
    [
      f('Unix seconds, milliseconds, or ISO date-time', 'ثواني أو مللي ثانية يونكس أو تاريخ ISO', '0'),
      choice(p('Numeric input unit', 'وحدة الإدخال الرقمي'), [
        ['s', 'Seconds', 'ثوانٍ'],
        ['ms', 'Milliseconds', 'مللي ثانية'],
      ]),
    ],
    ([value, unit]) => {
      const stamp = /^[+-]?\d+(?:\.\d+)?$/.test(value.trim())
        ? number(value) * (unit === 's' ? 1000 : 1)
        : absolute(value)
      if (Math.abs(stamp) > 8.64e15) invalid()
      const date = new Date(stamp)
      return date.toISOString() + '\n' + format(date.getTime() / 1000, 16) + ' s\n' + date.getTime() + ' ms'
    },
    '1970-01-01T00:00:00.000Z\n0 s\n0 ms',
  ),
  tool(
    652,
    'تحويل المناطق الزمنية',
    [offsetTime('2026-11-28T11:00:00Z'), zones('Asia/Riyadh')],
    ([time, zone]) => zoneDisplay(absolute(time), zone),
    '2026-11-28 14:00:00 · Asia/Riyadh',
  ),
  tool(654, 'حساب الفرق بين تاريخين', [from, end], ([a, b]) => String((day(b) - day(a)) / dayMs) + ' days', '3 days'),
  tool(
    655,
    'حساب العمر حسب تاريخ الميلاد',
    [d('Date of birth', 'تاريخ الميلاد', '2000-03-01'), d('Age on', 'العمر في تاريخ', '2026-11-28')],
    ([before, after]) => {
      const first = new Date(day(before)),
        last = new Date(day(after))
      if (+last < +first)
        invalid('The age date must follow the birth date.', 'يجب أن يكون تاريخ حساب العمر بعد تاريخ الميلاد.')
      let yrs = last.getUTCFullYear() - first.getUTCFullYear()
      if (after.slice(5) < before.slice(5)) yrs--
      return yrs + ' full years\n' + (+last - +first) / dayMs + ' total days'
    },
    '26 full years\n9768 total days',
  ),
  tool(
    656,
    'إضافة أيام إلى تاريخ أو طرحها',
    [from, n('Days to add (negative to subtract)', 'عدد الأيام (سالب للطرح)', 3, true)],
    ([input, count]) => iso(day(input) + between(integer(count), -1e6, 1e6) * dayMs),
    '2026-12-01',
  ),
  tool(
    657,
    'عدّ أيام العمل مع عطلات مخصصة',
    [
      d('First date (included)', 'أول تاريخ (مشمول)', '2026-11-23'),
      d('Last date (included)', 'آخر تاريخ (مشمول)', '2026-11-29'),
      weekend,
      b('Holiday dates, one per line', 'تواريخ العطل، تاريخ لكل سطر', '2026-11-25', true),
    ],
    ([a, z, off, list]) => {
      const first = day(a),
        last = day(z),
        dates = holidays(list)
      if (last < first || (last - first) / dayMs > 36_600) invalid()
      let count = 0
      for (let ms = first; ms <= last; ms += dayMs) if (workday(ms, off, dates)) count++
      return count + ' workdays'
    },
    '4 workdays',
  ),
  tool(
    658,
    'حساب الموعد النهائي بأيام العمل',
    [
      d('Start date (not counted)', 'تاريخ البدء (غير محسوب)', '2026-11-27'),
      n('Workdays to add', 'أيام العمل المراد إضافتها', 2, true),
      weekend,
      holidayField,
    ],
    ([a, count, off, list]) => {
      let ms = day(a),
        remaining = between(integer(count), -10_000, 10_000)
      const skip = holidays(list),
        direction = Math.sign(remaining)
      while (remaining !== 0) {
        ms += direction * dayMs
        if (workday(ms, off, skip)) remaining -= direction
      }
      return iso(ms)
    },
    '2026-12-01',
  ),
  tool(
    659,
    'حساب رقم أسبوع ISO',
    [from],
    ([value]) => {
      const ms = day(value)
      const thursday = new Date(ms + (4 - (new Date(ms).getUTCDay() || 7)) * dayMs)
      const year = thursday.getUTCFullYear()
      return year + '-W' + String(Math.ceil(((+thursday - Date.UTC(year, 0, 1)) / dayMs + 1) / 7)).padStart(2, '0')
    },
    '2026-W48',
  ),
  tool(
    660,
    'معرفة يوم الأسبوع من التاريخ',
    [from],
    ([value]) => new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' }).format(day(value)),
    'Saturday',
  ),
  tool(
    661,
    'التحقق من السنة الكبيسة',
    [n('Gregorian year', 'السنة الميلادية', 2000, true)],
    ([value]) => {
      const y = between(integer(value), 1000, 9999)
      return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 'Leap year' : 'Common year'
    },
    'Leap year',
  ),
  tool(
    662,
    'التحويل بين التاريخ ورقم اليوم في السنة',
    [f('Date YYYY-MM-DD or ordinal YYYY-DDD', 'تاريخ سنة-شهر-يوم أو سنة-رقم اليوم', '2024-03-01')],
    ([value]) => {
      const other = /^(\d{4})-(\d{3})$/.exec(value)
      if (other) {
        const year = between(integer(other[1]), 1000, 9999),
          day = between(integer(other[2]), 1, 366)
        const output = iso(Date.UTC(year, 0, day))
        return output.startsWith(other[1] + '-') ? output : invalid()
      }
      const ms = day(value),
        year = new Date(ms).getUTCFullYear()
      return year + '-' + String(1 + (ms - Date.UTC(year, 0, 1)) / dayMs).padStart(3, '0')
    },
    '2024-061',
  ),
  tool(
    663,
    'تحويل تاريخ ميلادي إلى هجري حسب نظام التقويم',
    [
      d('Gregorian date', 'التاريخ الميلادي', '2024-03-11'),
      choice(p('Hijri calendar convention', 'نظام التقويم الهجري'), [
        ['islamic-umalqura', 'Umm al-Qura', 'أم القرى'],
        ['islamic-civil', 'Tabular civil', 'الهجري الحسابي المدني'],
      ]),
    ],
    ([value, calendar]) => {
      const formatter = new Intl.DateTimeFormat('en-u-nu-latn', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        calendar,
        timeZone: 'UTC',
      })
      if (formatter.resolvedOptions().calendar !== calendar)
        invalid('This calendar convention is unavailable in your browser.', 'هذا النظام التقويمي غير مدعوم في متصفحك.')
      const parts = Object.fromEntries(formatter.formatToParts(day(value)).map((part) => [part.type, part.value]))
      return parts.year + '-' + parts.month + '-' + parts.day + ' AH'
    },
    '1445-09-01 AH',
  ),
  tool(
    664,
    'إنشاء تقويم شهري',
    [f('Month (YYYY-MM)', 'الشهر (سنة-شهر)', '2026-02')],
    ([value]) => {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) invalid()
      const first = new Date(day(value + '-01'))
      const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
      const start = (first.getUTCDay() + 6) % 7
      const lines = ['Mon Tue Wed Thu Fri Sat Sun']
      for (let offset = 0; offset < count + start; offset += 7)
        lines.push(
          Array.from({ length: 7 }, (_, i) => {
            const day = offset + i + 1 - start
            return (day > 0 && day <= count ? String(day) : '').padStart(3, ' ')
          })
            .join(' ')
            .trimEnd(),
        )
      return value + '\n' + lines.join('\n')
    },
    '2026-02\nMon Tue Wed Thu Fri Sat Sun\n                          1\n  2   3   4   5   6   7   8\n  9  10  11  12  13  14  15\n 16  17  18  19  20  21  22\n 23  24  25  26  27  28',
  ),
  tool(
    667,
    'معاينة المواعيد المتكررة بفاصل أيام',
    [
      from,
      n('Days between events', 'الأيام بين المواعيد', 7, true),
      n('Number of occurrences', 'عدد التكرارات', 3, true),
    ],
    ([a, gap, count]) => {
      const start = day(a),
        each = between(integer(gap), 1, 366)
      return Array.from({ length: between(integer(count), 1, 500) }, (_, i) => iso(start + dayMs * each * i)).join('\n')
    },
    '2026-11-28\n2026-12-05\n2026-12-12',
  ),
  tool(
    668,
    'إنشاء حدث تقويم بصيغة ICS',
    [
      f('Event title', 'عنوان الحدث', 'Planning'),
      offsetTime('2026-11-28T12:00:00Z'),
      f('End date and time with UTC offset (ISO)', 'نهاية الحدث بصيغة ISO مع الإزاحة', '2026-11-28T13:00:00Z'),
      f('Stable event ID', 'معرّف الحدث الثابت', 'planning@example.com'),
    ],
    ([subject, start, end, key]) => {
      const a = absolute(start),
        b = absolute(end)
      if (a >= b || subject.length > 500 || !/^[\w.@-]{1,160}$/.test(key)) invalid()
      const output = icsOutput([
        [
          'BEGIN:VEVENT',
          'UID:' + key,
          'DTSTAMP:' + compactDate(Date.now()),
          'DTSTART:' + compactDate(a),
          'DTEND:' + compactDate(b),
          'SUMMARY:' + eventText(subject),
          'END:VEVENT',
        ].join('\n'),
      ])
      return { ...output, text: subject + ' · ' + compactDate(a) }
    },
    'Planning · 20261128T120000Z',
  ),
  tool(
    669,
    'استعراض أحداث ملف ICS',
    [b('ICS calendar text', 'نص تقويم ICS', sampleIcs)],
    ([input]) =>
      icalEvents(input)
        .map((event) => property(event, 'DTSTART') + '\t' + property(event, 'SUMMARY'))
        .join('\n') || 'No events',
    '20261128T120000Z\tDemo',
  ),
  tool(
    671,
    'اكتشاف أحداث التقويم المكرّرة',
    [
      b(
        'ICS with calendar events',
        'نص ICS مع أحداث تقويم',
        sampleIcs.replace(
          'END:VCALENDAR',
          'BEGIN:VEVENT\nUID:demo@example.com\nDTSTART:20261128T120000Z\nSUMMARY:Copy\nEND:VEVENT\nEND:VCALENDAR',
        ),
      ),
    ],
    ([input]) => {
      const counts = new Map<string, number>()
      for (const event of icalEvents(input)) {
        const id =
          property(event, 'UID') + (property(event, 'RECURRENCE-ID') ? '#' + property(event, 'RECURRENCE-ID') : '')
        if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
      }
      return (
        [...counts]
          .filter(([, count]) => count > 1)
          .map(([id, count]) => count + '\t' + id)
          .join('\n') || 'No duplicate event IDs'
      )
    },
    '2\tdemo@example.com',
  ),
  tool(
    672,
    'العثور على وقت مشترك للاجتماع',
    [
      b(
        'One UTC availability range (HH:MM–HH:MM) per attendee',
        'نطاق توقيت UTC لكل مشارك (HH:MM–HH:MM)',
        '09:00-12:00\n11:30-15:00',
      ),
    ],
    ([input]) => {
      const ranges = itemList(input).map((line) => {
        const parts = line.split(/[-–]/).map((value) => minutes(value, true))
        if (parts.length !== 2 || parts[0] >= parts[1]) invalid()
        return parts
      })
      if (ranges.length > 1000) invalid()
      const start = Math.max(...ranges.map((x) => x[0])),
        end = Math.min(...ranges.map((x) => x[1]))
      return start < end
        ? localTime(start) + '–' + localTime(end) + ' UTC · ' + (end - start) + ' min'
        : 'No common time'
    },
    '11:30–12:00 UTC · 30 min',
  ),
  tool(
    673,
    'حساب ساعات الوردية بخصم الاستراحة',
    [
      f('Start time (HH:MM)', 'وقت البدء (HH:MM)', '22:00'),
      f('End time (HH:MM)', 'وقت الانتهاء (HH:MM)', '06:00'),
      n('Break minutes', 'دقائق الاستراحة', 30, true),
    ],
    ([a, b, rest]) => {
      const length = (minutes(b) - minutes(a) + 1440) % 1440
      return localTime(length - between(integer(rest), 0, length))
    },
    '07:30',
  ),
  tool(
    674,
    'جمع مدد سجل الدوام',
    [b('Hours:minutes, one entry per line', 'ساعات:دقائق، إدخال لكل سطر', '07:30\n06:45')],
    ([input]) => {
      const sum = itemList(input).reduce((total, row) => {
        const parsed = /^(\d{1,5}):([0-5]\d)$/.exec(row)
        if (!parsed) invalid('Use hours:minutes per line.', 'استخدم ساعات:دقائق لكل سطر.')
        return total + 60 * Number(parsed[1]) + Number(parsed[2])
      }, 0)
      return localTime(sum) + '\n' + format(sum / 60) + ' decimal hours'
    },
    '14:15\n14.25 decimal hours',
  ),
  tool(
    675,
    'معاينة إزاحة التوقيت الصيفي حسب تاريخين',
    [from, end, zones('America/New_York')],
    ([a, b, zone]) => {
      let dp: Intl.DateTimeFormat
      try {
        dp = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset', hour: '2-digit' })
      } catch {
        return invalid('Enter an IANA time zone.', 'أدخل منطقة زمنية من IANA.')
      }
      return [a, b]
        .map(
          (value) =>
            value + '\t' + dp.formatToParts(day(value) + dayMs / 2).find((part) => part.type === 'timeZoneName')?.value,
        )
        .join('\n')
    },
    '2026-11-28\tGMT-05:00\n2026-12-01\tGMT-05:00',
  ),
  tool(
    826,
    'حساب المسافة على الدائرة العظمى',
    [point('0,0'), point('0,1')],
    ([a, b]) => distance(longitudes(numbers(a)), longitudes(numbers(b))).toFixed(3) + ' km',
    '111.195 km',
  ),
  tool(
    827,
    'حساب اتجاه البوصلة الأولي',
    [point('0,0'), point('0,1')],
    ([a, b]) => {
      const [lat1, lon1] = longitudes(numbers(a)).map(radians)
      const [lat2, lon2] = longitudes(numbers(b)).map(radians)
      const delta = lon2 - lon1
      if (lat1 === lat2 && lon1 === lon2) invalid()
      return (
        format(
          ((Math.atan2(
            Math.sin(delta) * Math.cos(lat2),
            Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(delta),
          ) *
            180) /
            Math.PI +
            360) %
            360,
        ) + '°'
      )
    },
    '90°',
  ),
  tool(
    828,
    'تحويل الإحداثيات العشرية إلى درجات ودقائق وثوانٍ',
    [point('-24.5,46.25')],
    ([input]) => {
      const [a, b] = longitudes(numbers(input))
      return [a, b]
        .map((value, i) => {
          const seconds = Math.round(Math.abs(value) * 3600 * 100) / 100
          const degree = Math.floor(seconds / 3600),
            minute = Math.floor(seconds / 60) % 60
          return (
            degree +
            '° ' +
            minute +
            '′ ' +
            format(seconds - degree * 3600 - minute * 60) +
            '″ ' +
            (i === 0 ? (value < 0 ? 'S' : 'N') : value < 0 ? 'W' : 'E')
          )
        })
        .join(', ')
    },
    '24° 30′ 0″ S, 46° 15′ 0″ E',
  ),
  tool(
    829,
    'تحويل إحداثيات إلى GeoJSON',
    [point('24,46')],
    ([input]) => {
      const [lat, lon] = longitudes(numbers(input))
      return outputFile(
        JSON.stringify({ type: 'Point', coordinates: [lon, lat] }),
        'point.geojson',
        'application/geo+json',
      )
    },
    '{"type":"Point","coordinates":[46,24]}',
  ),
  tool(
    834,
    'تصدير نقاط GPX إلى CSV',
    [b('GPX content with waypoint elements', 'محتوى GPX مع عناصر نقاط الطريق', '<gpx><wpt lat="24" lon="46"/></gpx>')],
    ([input]) => {
      const rows = gpx(input)
      if (rows.every((row) => row.name !== 'wpt'))
        invalid('No waypoint elements found.', 'لم يُعثر على عناصر نقاط الطريق.')
      return outputFile(
        'latitude,longitude\n' +
          rows
            .filter((row) => row.name === 'wpt')
            .map((row) => row.point.join(','))
            .join('\n'),
        'waypoints.csv',
        'text/csv',
      )
    },
    'latitude,longitude\n24,46',
  ),
  tool(
    836,
    'حساب حدود نطاق جغرافي من إحداثيات',
    [b('Latitude, longitude pair per line', 'زوج عرض وطول جغرافي في كل سطر', '24,46\n25,43\n22,47')],
    ([input]) => {
      const rows = itemList(input).map((row) => longitudes(numbers(row)))
      if (!rows.length || rows.length > 10_000) invalid()
      const ys = rows.map(([y]) => y),
        xs = rows.map(([, x]) => x)
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].join(', ') + ' [W, S, E, N]'
    },
    '43, 22, 47, 25 [W, S, E, N]',
  ),
  tool(
    837,
    'حساب إحداثيات بلاطة الخريطة',
    [point('0,0'), n('Zoom level', 'مستوى التقريب', 2, true)],
    ([input, zoom]) => {
      const [lat, lon] = longitudes(numbers(input)),
        z = between(integer(zoom), 0, 30),
        grid = 2 ** z
      const angle = radians(between(lat, -85.05112878, 85.05112878))
      const tile = (value: number) => Math.min(grid - 1, Math.max(0, Math.floor(value * grid)))
      return (
        z + '/' + tile((lon + 180) / 360) + '/' + tile((1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2) + ' (z/x/y)'
      )
    },
    '2/2/2 (z/x/y)',
  ),
  tool(
    838,
    'حساب مسافة طريق من نقاط مرتبة',
    [b('Latitude, longitude per line in travel order', 'خط العرض والطول بكل سطر حسب ترتيب الرحلة', '0,0\n0,1\n0,2')],
    ([input]) => {
      const points = itemList(input).map((row) => longitudes(numbers(row)))
      if (points.length < 2 || points.length > 10_000) invalid()
      const values = points.slice(1).map((point, i) => distance(points[i], point))
      return (
        'Legs: ' +
        values.map((value) => value.toFixed(3)).join(', ') +
        ' km\nTotal: ' +
        values.reduce((a, b) => a + b, 0).toFixed(3) +
        ' km'
      )
    },
    'Legs: 111.195, 111.195 km\nTotal: 222.390 km',
  ),
  tool(
    842,
    'إنشاء قائمة حقائب للسفر',
    [b('Items, one per line', 'عنصر في كل سطر', 'Passport\nCharger\nShoes')],
    ([input]) =>
      outputFile(
        names(input)
          .map((value) => '- [ ] ' + value)
          .join('\n'),
        'packing-checklist.md',
        'text/markdown',
      ),
    '- [ ] Passport\n- [ ] Charger\n- [ ] Shoes',
  ),
  tool(
    867,
    'تخطيط مواعيد الزراعة والحصاد',
    [
      d('Sowing date', 'تاريخ البذر', '2026-11-28'),
      n('Earliest days to harvest', 'أقصر مدة للحصاد بالأيام', 15, true),
      n('Latest days to harvest', 'أطول مدة للحصاد بالأيام', 30, true),
    ],
    ([input, low, high]) => {
      const a = between(integer(low), 0, 3650),
        b = between(integer(high), a, 3650),
        origin = day(input)
      return iso(origin + dayMs * a) + ' to ' + iso(origin + dayMs * b)
    },
    '2026-12-13 to 2026-12-28',
  ),
  tool(
    898,
    'إنشاء ملصق تاريخ تجميد حسب المدة المدخلة',
    [
      f('Food label', 'اسم الطعام', 'Soup'),
      d('Frozen on', 'تاريخ التجميد', '2026-11-28'),
      n('User-specified days to use by', 'أيام الاستخدام التي يحددها المستخدم', 30, true),
    ],
    ([label, input, count]) =>
      label +
      '\nFrozen: ' +
      input +
      '\nUse by (your duration): ' +
      iso(day(input) + dayMs * between(integer(count), 0, 3650)),
    'Soup\nFrozen: 2026-11-28\nUse by (your duration): 2026-12-28',
  ),
  tool(
    974,
    'إنشاء بطاقة اتصال vCard',
    [
      f('Display name', 'اسم العرض', 'Ada Lovelace'),
      f('Email', 'البريد الإلكتروني', 'ada@example.com', true),
      f('Phone', 'الهاتف', '+15551234567', true),
    ],
    ([name, email, phone]) => {
      if (name.length > 500 || email.length > 254 || phone.length > 50) invalid()
      const rows = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:;' + vCardEscape(name) + ';;;',
        'FN:' + vCardEscape(name),
        ...(email ? ['EMAIL:' + vCardEscape(email)] : []),
        ...(phone ? ['TEL:' + vCardEscape(phone)] : []),
        'END:VCARD',
        '',
      ]
      return outputFile(rows.join('\r\n'), 'contact.vcf', 'text/vcard')
    },
    'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Ada Lovelace;;;\r\nFN:Ada Lovelace\r\nEMAIL:ada@example.com\r\nTEL:+15551234567\r\nEND:VCARD\r\n',
  ),
  tool(
    975,
    'دمج ملفات vCard كنص',
    [
      b('First contact file content', 'محتوى ملف الاتصال الأول', 'BEGIN:VCARD\nFN:Ada\nEND:VCARD'),
      b('Second contact file content', 'محتوى ملف الاتصال الثاني', 'BEGIN:VCARD\nFN:Lin\nEND:VCARD'),
    ],
    ([a, b]) => {
      const cards = (value: string) =>
        [...value.replace(/\r\n/g, '\n').matchAll(/^BEGIN:VCARD\n[\s\S]+?^END:VCARD$/gm)].map((match) => match[0])
      const first = cards(a),
        second = cards(b)
      if (!first.length || !second.length)
        invalid('Both inputs must contain at least one vCard.', 'يجب أن يحتوي كل مدخل على بطاقة vCard واحدة على الأقل.')
      const unique = [...new Set([...first, ...second])]
      return {
        ...outputFile(unique.join('\r\n').replace(/(?<!\r)\n/g, '\r\n') + '\r\n', 'contacts.vcf', 'text/vcard'),
        text: unique.length + ' contact cards',
      }
    },
    '2 contact cards',
  ),
]
