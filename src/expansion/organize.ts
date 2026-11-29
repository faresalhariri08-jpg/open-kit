import { day, dayMs, iso, compactDate, eventText } from './calendar'
import { csv, csvString, rectangular } from './data'
import {
  between,
  block,
  choice,
  date,
  decimal,
  escapeMarkup,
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
  svg,
  text,
  type FieldSpec,
  type Operation,
} from './model'

const p = pair
const b = (en: string, ar: string, sample: string, empty = false) => block(p(en, ar), sample, empty)
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const n = (en: string, ar: string, sample: number, whole = false) => decimal(p(en, ar), sample, whole)
const d = (en: string, ar: string, sample: string) => date(p(en, ar), sample)
const now = d('Reference date', 'التاريخ المرجعي', '2026-11-28')
function structured(value: string, columns: string[], min = 1) {
  const [head, ...rows] = rectangular(value)
  if (
    head.length !== columns.length ||
    head.some((title, i) => title !== columns[i]) ||
    rows.length < min ||
    rows.length > 400
  ) {
    invalid('Use the exact example headers and up to 400 records.', 'استخدم عناوين المثال نفسها وحتى ٤٠٠ سجل.')
  }
  if (rows.some((row) => row.some((cell) => cell.length > 500 || /[\x00-\x08\x0b-\x1f]/.test(cell)))) invalid()
  return rows
}
function csvExport(rows: string[][], name: string) {
  return outputFile(
    csvString(
      rows.map((row) => row.map((v) => (/^[=+\-@\t\r\n]/.test(v) && !/^-?\d+(?:\.\d+)?$/.test(v) ? "'" + v : v))),
    ),
    name + '.csv',
    'text/csv',
  )
}
const record = (headers: string, lines: string) =>
  b('CSV with headers: ' + headers, 'CSV بالعناوين: ' + headers, headers + '\n' + lines)
const plan = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  run: Parameters<typeof operation>[4],
  expected: Operation['expected'],
  draft = false,
  category: Operation['category'] = 'general',
) => ({ ...operation(id, ar, category, fields, run, expected), draft })
function unique(values: string[]) {
  if (values.some((value) => !value.trim()) || new Set(values).size !== values.length)
    invalid('Names must be nonempty and unique.', 'يجب أن تكون الأسماء غير فارغة وفريدة.')
  return values
}
const textSvg = (x: number, y: number, value: string, fill = '#fff', size = 13) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" fill="' +
  fill +
  '" font-size="' +
  size +
  '">' +
  escapeMarkup([...value].slice(0, 48).join('')) +
  '</text>'
const inset = '#211c24',
  lineColor = '#b17a97',
  accent = '#7c3156'
function panel(draw: string, width: number, height: number, name: string, text: string) {
  return {
    ...svg('<rect width="100%" height="100%" fill="' + inset + '"/>' + draw, width, height, name + '.svg'),
    text,
  }
}
function shuffle<T>(values: T[]) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
    const next = result[i]
    result[i] = result[j]
    result[j] = next
  }
  return result
}
type Task = {
  task: string
  duration: number
  prior: string[]
  start: number
  end: number
  latest: number
  level: number
}
const tasks = record('task,duration,depends', 'Design,2,\nBuild,3,Design\nReview,1,Build\nDocs,1,Design')
function schedule(value: string) {
  const rows = structured(value, ['task', 'duration', 'depends'])
  if (rows.length > 80) invalid()
  unique(rows.map((row) => row[0]))
  const table = new Map(
    rows.map(([task, time, predecessors]) => [
      task,
      {
        task,
        duration: between(number(time), 0.01, 3650),
        prior: predecessors
          .split('|')
          .map((x) => x.trim())
          .filter(Boolean),
        start: 0,
        end: 0,
        latest: 0,
        level: 0,
      },
    ]),
  )
  const sorted: Task[] = [],
    visiting = new Set<string>(),
    complete = new Set<string>()
  function visit(task: Task) {
    if (visiting.has(task.task)) invalid('A task depends on itself through a cycle.', 'هناك اعتماد دائري بين المهام.')
    if (complete.has(task.task)) return
    visiting.add(task.task)
    for (const name of new Set(task.prior)) {
      const link = table.get(name)
      if (!link) invalid('Unknown predecessor: ' + name, 'مهمة سابقة غير معروفة: ' + name)
      visit(link)
      task.start = Math.max(task.start, link.end)
      task.level = Math.max(task.level, link.level + 1)
    }
    task.end = task.start + task.duration
    sorted.push(task)
    visiting.delete(task.task)
    complete.add(task.task)
  }
  table.forEach(visit)
  const length = Math.max(...sorted.map((task) => task.end))
  for (const task of sorted) task.latest = length - task.duration
  for (const task of [...sorted].reverse())
    for (const predecessor of task.prior) {
      const prior = table.get(predecessor)!
      prior.latest = Math.min(prior.latest, task.latest - prior.duration)
    }
  return { sorted, length }
}
const critical = (task: Task) => task.latest - task.start < 1e-8
function scheduleSummary(values: Task[], time: number) {
  return (
    'Project duration: ' +
    format(time) +
    ' days\nCritical tasks: ' +
    values
      .filter(critical)
      .map((t) => t.task)
      .join(' → ')
  )
}
function gantt(values: Task[], time: number) {
  const px = 600 / time,
    width = 810,
    height = 52 + values.length * 28
  const chart = [textSvg(15, 22, 'Schedule · days', '#f0ddea', 14)]
  for (let i = 0; i <= 10; i++) {
    const x = 175 + i * 60
    chart.push(
      '<path d="M' + x + ' 34V' + height + '" stroke="#4f4354"/>',
      textSvg(x + 2, 44, format((time * i) / 10, 4), '#e2d3db', 11),
    )
  }
  for (const [i, task] of values.entries()) {
    const y = 65 + i * 28
    chart.push(
      textSvg(15, y, task.task.slice(0, 21)),
      '<rect x="' +
        (175 + task.start * px) +
        '" y="' +
        (y - 16) +
        '" width="' +
        task.duration * px +
        '" height="20" fill="' +
        (critical(task) ? '#b35480' : '#74678e') +
        '" rx="3"/>',
    )
  }
  return panel(chart.join(''), width, height, 'gantt-chart', scheduleSummary(values, time))
}
function nodeGraph(
  rows: { id: string; parent: string[]; label: string; level: number }[],
  filename: string,
  status: string,
) {
  const nodes = new Map<string, { x: number; y: number; label: string }>()
  const depths = new Map<number, number>()
  for (const row of rows) {
    const height = depths.get(row.level) ?? 0
    nodes.set(row.id, { x: 18 + row.level * 192, y: 18 + height * 57, label: row.label })
    depths.set(row.level, height + 1)
  }
  const width = Math.max(...[...nodes.values()].map((r) => r.x)) + 185
  const height = Math.max(...[...nodes.values()].map((r) => r.y)) + 60
  if (width > 8000 || height > 8000) invalid('The diagram is too large.', 'المخطط كبير جدًا.')
  const arrows =
    '<defs><marker id="head" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="' +
    lineColor +
    '"/></marker></defs>' +
    rows
      .flatMap((row) => {
        const b = nodes.get(row.id)!
        return row.parent.map((parent) => {
          const a = nodes.get(parent)!
          return (
            '<path d="M' +
            (a.x + 152) +
            ' ' +
            (a.y + 18) +
            'C' +
            (a.x + 173) +
            ' ' +
            (a.y + 18) +
            ' ' +
            (b.x - 10) +
            ' ' +
            (b.y + 18) +
            ' ' +
            b.x +
            ' ' +
            (b.y + 18) +
            '" marker-end="url(#head)" fill="none" stroke="' +
            lineColor +
            '"/>'
          )
        })
      })
      .join('')
  const labels = [...nodes.values()]
    .map(
      ({ x, y, label }) =>
        '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="152" height="36" rx="6" fill="' +
        accent +
        '"/>' +
        textSvg(x + 8, y + 23, label.slice(0, 21)),
    )
    .join('')
  return panel(arrows + labels, width, height, filename, status)
}
const rate = (value: string) => between(number(value), 0, 10 ** 8)
const dates = (value: string) => [...new Set(itemList(value).map(day))].sort((a, b) => a - b)
const money = (value: number) => format(value, 10)
function typedScore(value: string, field: string) {
  return between(number(value), 0, 100000)
}
const memo = record('item,category', 'Draft homepage,Launch\nPrepare icons,Design\nWrite release notes,Launch')
const sport = record('date,movement,weight,reps', '2026-10-03,Squat,40,8\n2026-11-28,Squat,50,8')
export const operations: Operation[] = [
  plan(
    756,
    'جدولة مراجعة البطاقات بالتكرار المتباعد',
    [
      now,
      record('card,quality,prior_repetitions,interval_days,ease', 'Verb forms,5,1,1,2.5\nArabic letters,2,3,12,2.5'),
    ],
    ([date, raw]) => {
      const start = day(date)
      const cards = structured(raw, ['card', 'quality', 'prior_repetitions', 'interval_days', 'ease'])
      unique(cards.map(([name]) => name))
      const rows = cards.map(([name, rank, keeps, interval, base]) => {
        const q = between(integer(rank), 0, 5),
          repetitions = between(integer(keeps), 0, 200),
          elapsed = between(integer(interval), 0, 36500),
          factor = between(number(base), 1.3, 5)
        const revise = Math.max(1.3, factor + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
        const streak = q < 3 ? 0 : repetitions + 1
        const length = between(streak <= 1 ? 1 : streak === 2 ? 6 : Math.max(1, Math.round(revise * elapsed)), 1, 36500)
        return [name, iso(start + length * dayMs), String(streak), String(length), format(revise, 5)]
      })
      return csvExport([['card', 'due', 'repetitions', 'interval_days', 'ease'], ...rows], 'review-schedule')
    },
    /Verb forms,2026-12-04,2,6,2\.6/,
    true,
    'education',
  ),
  plan(
    851,
    'متعقب الوصفات ومخزون المؤن',
    [
      record('ingredient,amount,unit', 'Rice,450,g\nBeans,1,can'),
      record('ingredient,amount,unit', 'Rice,250,g\nBeans,2,can\nSalt,5,g'),
      n('Number of recipe batches', 'عدد دفعات الوصفة', 1),
    ],
    ([stock, recipe, batch]) => {
      const fields = ['ingredient', 'amount', 'unit']
      const ingredients = new Map<string, number>()
      const key = (item: string, unit: string) => JSON.stringify([item.trim().toLowerCase(), unit.trim().toLowerCase()])
      for (const [item, amt, units] of structured(stock, fields, 0)) {
        if (!item.trim() || !units.trim()) invalid()
        const k = key(item, units)
        ingredients.set(k, (ingredients.get(k) ?? 0) + rate(amt))
      }
      const needed = new Map<string, { item: string; unit: string; used: number }>()
      const qty = between(number(batch), 0.01, 1000)
      for (const [item, amt, unit] of structured(recipe, fields)) {
        if (!item.trim() || !unit.trim()) invalid()
        const k = key(item, unit)
        needed.set(k, { item, unit, used: (needed.get(k)?.used ?? 0) + qty * rate(amt) })
      }
      return csvExport(
        [
          ['ingredient', 'unit', 'in_stock', 'required', 'remaining', 'to_buy'],
          ...[...needed].map(([k, { item, unit, used }]) => {
            const current = ingredients.get(k) ?? 0
            return [
              item,
              unit,
              money(current),
              money(used),
              money(Math.max(0, current - used)),
              money(Math.max(0, used - current)),
            ]
          }),
        ],
        'pantry-recipe',
      )
    },
    /Rice,g,450,250,200,0\nBeans,can,1,2,0,1/,
    true,
  ),
  plan(
    868,
    'تصميم توزيع نباتات الحديقة وتباعدها',
    [
      n('Bed width (cm)', 'عرض الحوض بالسنتيمتر', 200),
      n('Bed length (cm)', 'طول الحوض بالسنتيمتر', 120),
      n('Plant spacing (cm)', 'تباعد النباتات بالسنتيمتر', 30),
      n('Row spacing (cm)', 'تباعد الصفوف بالسنتيمتر', 40),
    ],
    ([a, b, c, d]) => {
      const width = between(number(a), 5, 5000),
        height = between(number(b), 5, 5000),
        gap = between(number(c), 1, width),
        spacing = between(number(d), 1, height)
      const cols = Math.floor(width / gap),
        rows = Math.floor(height / spacing)
      if (cols * rows > 2500) invalid()
      const scale = Math.min(1, 900 / Math.max(width, height))
      const circles: string[] = []
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++)
          circles.push(
            '<circle cx="' +
              (16 + (width / 2 + (x - (cols - 1) / 2) * gap) * scale) +
              '" cy="' +
              (16 + (height / 2 + (y - (rows - 1) / 2) * spacing) * scale) +
              '" r="' +
              Math.min(7, (gap * scale) / 5, (spacing * scale) / 5) +
              '" fill="#85d1a9"/>',
          )
      return panel(
        '<rect x="16" y="16" width="' +
          width * scale +
          '" height="' +
          height * scale +
          '" rx="4" fill="#353142"/>' +
          circles.join(''),
        width * scale + 32,
        height * scale + 32,
        'garden-layout',
        cols * rows + ' plants · ' + cols + ' × ' + rows,
      )
    },
    '18 plants · 6 × 3',
  ),
  plan(
    870,
    'إنشاء تقويم تذكيرات صيانة المنزل',
    [
      record('task,start_date,interval_days', 'Change filter,2026-12-01,90\nTest smoke alarm,2026-12-03,30'),
      n('Number of occurrences per task', 'عدد مرات التكرار لكل مهمة', 4, true),
    ],
    ([source, value]) => {
      const items = structured(source, ['task', 'start_date', 'interval_days'])
      if (items.length > 100) invalid()
      const repeats = between(integer(value), 1, 40)
      const event = (title: string, start: string, period: string, i: number) => {
        const date = day(start),
          dateText = iso(date).replaceAll('-', ''),
          interval = between(integer(period), 1, 3650)
        return (
          'BEGIN:VEVENT\r\nUID:' +
          (i + 1) +
          '-' +
          crypto.randomUUID() +
          '@open-kit\r\nDTSTAMP:' +
          compactDate(Date.now()) +
          '\r\nDTSTART;VALUE=DATE:' +
          dateText +
          '\r\nRRULE:FREQ=DAILY;INTERVAL=' +
          interval +
          ';COUNT=' +
          repeats +
          '\r\nSUMMARY:' +
          eventText(title.slice(0, 35)) +
          '\r\nEND:VEVENT'
        )
      }
      return outputFile(
        'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Open Kit//Maintenance//EN\r\n' +
          items.map(([title, date, period], i) => event(title, date, period, i)).join('\r\n') +
          '\r\nEND:VCALENDAR\r\n',
        'maintenance.ics',
        'text/calendar',
      )
    },
    /RRULE:FREQ=DAILY;INTERVAL=90;COUNT=4\r\nSUMMARY:Change filter/,
    true,
  ),
  plan(
    899,
    'متعقب وزن وتكلفة هدر الطعام',
    [record('date,food,weight_kg,cost_per_kg', '2026-11-25,Bread,0.5,4\n2026-11-28,Rice,0.2,10')],
    ([value]) => {
      let volume = 0,
        cost = 0
      const records = structured(value, ['date', 'food', 'weight_kg', 'cost_per_kg']).map(
        ([date, name, weight, price]) => {
          day(date)
          const kg = rate(weight),
            amount = kg * rate(price)
          volume += kg
          cost += amount
          return [date, name, money(kg), money(amount)]
        },
      )
      return csvExport(
        [['date', 'food', 'kg', 'cost'], ...records, ['', 'Total', money(volume), money(cost)]],
        'food-waste',
      )
    },
    /,Total,0\.7,4$/,
    true,
  ),
  plan(
    917,
    'سجل تطور أداء التمارين',
    [sport],
    ([value]) => {
      const records = structured(value, ['date', 'movement', 'weight', 'reps'])
        .map(([date, name, weight, count]) => {
          day(date)
          const reps = between(integer(count), 1, 1000),
            mass = rate(weight)
          return [date, name, money(mass), String(reps), money(mass * reps)]
        })
        .sort((a, b) => a[0].localeCompare(b[0]))
      const previous = new Map<string, number>()
      return csvExport(
        [
          ['date', 'movement', 'weight', 'reps', 'volume', 'change_in_volume'],
          ...records.map((row) => {
            const change = previous.has(row[1]) ? money(Number(row[4]) - previous.get(row[1])!) : ''
            previous.set(row[1], Number(row[4]))
            return [...row, change]
          }),
        ],
        'workout-progression',
      )
    },
    /2026-11-28,Squat,50,8,400,80$/,
    true,
  ),
  plan(
    918,
    'متعقب مجموعات التمرين وفترات الراحة',
    [record('exercise,set,reps,rest_seconds', 'Squat,1,8,90\nSquat,2,7,90')],
    ([value]) => {
      let reps = 0,
        rest = 0
      const rows = structured(value, ['exercise', 'set', 'reps', 'rest_seconds']).map(
        ([exercise, set, count, time]) => {
          reps += between(integer(count), 0, 1000)
          rest += between(integer(time), 0, 3600)
          return [exercise, String(between(integer(set), 1, 1000)), count, time]
        },
      )
      return csvExport(
        [
          ['exercise', 'set', 'reps', 'rest_seconds'],
          ...rows,
          ['Total', String(rows.length), String(reps), String(rest)],
        ],
        'set-log',
      )
    },
    /Total,2,15,180$/,
    true,
  ),
  plan(
    919,
    'توزيع عشوائي متوازن على الفرق',
    [record('participant,rating', 'Ava,99\nDia,85\nRui,47\nIan,20'), n('Number of teams', 'عدد الفرق', 2, true)],
    ([input, size]) => {
      const rows = structured(input, ['participant', 'rating'])
      unique(rows.map(([name]) => name))
      const quantity = between(integer(size), 2, Math.min(rows.length, 30))
      const teams = Array.from({ length: quantity }, () => ({ total: 0, members: [] as string[] }))
      const ordered = shuffle(rows.map(([name, rating]) => ({ name, rating: rate(rating) }))).sort(
        (a, b) => b.rating - a.rating,
      )
      for (const item of ordered) {
        const [team] = [...teams].sort((a, b) => a.members.length - b.members.length || a.total - b.total)
        team.members.push(item.name)
        team.total += item.rating
      }
      return teams.map((t, i) => 'Team ' + (i + 1) + ' · ' + money(t.total) + ': ' + t.members.join(', ')).join('\n')
    },
    /^Team 1 · \d+: \w+, \w+\nTeam 2 · \d+: \w+, \w+$/,
  ),
  plan(
    922,
    'حساب جدول بطولة وكسر التعادل',
    [record('home,away,home_score,away_score', 'A,B,2,0\nB,C,4,1\nA,C,1,1')],
    ([value]) => {
      type Score = { played: number; points: number; goals: number; against: number }
      const teams = new Map<string, Score>()
      const team = (name: string) => {
        if (!name.trim()) invalid()
        if (!teams.has(name)) teams.set(name, { played: 0, points: 0, goals: 0, against: 0 })
        return teams.get(name)!
      }
      for (const [home, away, a, b] of structured(value, ['home', 'away', 'home_score', 'away_score'])) {
        if (home === away) invalid()
        const x = between(integer(a), 0, 500),
          y = between(integer(b), 0, 500),
          h = team(home),
          v = team(away)
        h.played++
        v.played++
        h.goals += x
        v.goals += y
        h.against += y
        v.against += x
        h.points += x > y ? 3 : x === y ? 1 : 0
        v.points += y > x ? 3 : x === y ? 1 : 0
      }
      const ranked = [...teams].sort(
        ([a, x], [b, y]) =>
          y.points - x.points || y.goals - y.against - (x.goals - x.against) || y.goals - x.goals || a.localeCompare(b),
      )
      return csvExport(
        [
          ['team', 'played', 'points', 'for', 'against', 'difference'],
          ...ranked.map(([name, r]) => [
            name,
            ...[r.played, r.points, r.goals, r.against, r.goals - r.against].map(String),
          ]),
        ],
        'tournament-table',
      )
    },
    /A,2,4,3,1,2\nB,2,3,4,3,1/,
  ),
  plan(
    923,
    'لوحة نقاط رياضية تراكمية',
    [record('team,points', 'Home,2\nAway,3\nHome,2')],
    ([value]) => {
      const ranking = new Map<string, number>()
      for (const [team, points] of structured(value, ['team', 'points'])) {
        if (!team.trim()) invalid()
        ranking.set(team, (ranking.get(team) ?? 0) + between(integer(points), -1000, 1000))
      }
      return [...ranking]
        .sort((a, b) => b[1] - a[1])
        .map(([team, total]) => team + ' · ' + total)
        .join('\n')
    },
    'Home · 4\nAway · 3',
    true,
  ),
  plan(
    928,
    'لوحة Kanban للمهام',
    [
      record('task,status', 'Draft,To do\nBuild,In progress\nPublish,Done'),
      f('Task to move (optional)', 'المهمة المطلوب نقلها، اختياري', 'Build', true),
      choice(
        p('Move to', 'انقل إلى'),
        [
          ['To do', 'To do', 'للعمل'],
          ['In progress', 'In progress', 'قيد العمل'],
          ['Done', 'Done', 'منجز'],
        ],
        'Done',
      ),
    ],
    ([value, name, move]) => {
      const rows = structured(value, ['task', 'status']),
        names = unique(rows.map(([t]) => t)),
        stages = ['To do', 'In progress', 'Done']
      if (rows.length > 60 || (name && !names.includes(name)) || rows.some(([, state]) => !stages.includes(state)))
        invalid()
      const updated = rows.map(([task, state]) => [task, task === name ? move : state])
      const longest = Math.max(...stages.map((s) => updated.filter(([, state]) => state === s).length))
      const draw = stages
        .map((stage, i) => {
          const x = i * 246 + 12
          return (
            '<rect x="' +
            x +
            '" y="10" width="232" height="' +
            (60 + longest * 24) +
            '" rx="8" fill="#362b3a"/>' +
            textSvg(x + 12, 35, stage, '#fbe8f5', 15) +
            updated
              .filter(([, state]) => state === stage)
              .map(([task], j) => textSvg(x + 12, 65 + j * 24, task.slice(0, 29)))
              .join('')
          )
        })
        .join('')
      const result = panel(draw, 748, 82 + longest * 24, 'kanban', updated.length + ' cards')
      return { ...result, downloads: [csvExport([['task', 'status'], ...updated], 'updated-kanban').file!] }
    },
    '3 cards',
    true,
  ),
  plan(
    930,
    'مولد مخطط جانت من المهام',
    [tasks],
    ([source]) => {
      const result = schedule(source)
      return gantt(result.sorted, result.length)
    },
    /^Project duration: 6 days/,
    true,
  ),
  plan(
    931,
    'عرض رسم اعتماد المهام',
    [tasks],
    ([source]) => {
      const result = schedule(source)
      return nodeGraph(
        result.sorted.map((t) => ({ id: t.task, parent: t.prior, label: t.task, level: t.level })),
        'task-dependencies',
        result.sorted.length + ' tasks',
      )
    },
    '4 tasks',
  ),
  plan(
    932,
    'حاسبة المسار الحرج للمهام',
    [tasks],
    ([source]) => {
      const result = schedule(source)
      return (
        scheduleSummary(result.sorted, result.length) +
        '\n\n' +
        result.sorted
          .map(
            (t) =>
              t.task +
              ' · start ' +
              format(t.start) +
              ' · finish ' +
              format(t.end) +
              ' · float ' +
              format(Math.max(0, t.latest - t.start)),
          )
          .join('\n')
      )
    },
    /^Project duration: 6 days\nCritical tasks: Design → Build → Review/,
  ),
  plan(
    937,
    'متعقب سلاسل الالتزام بالعادات',
    [now, b('Completed dates, one per line', 'تواريخ الإكمال، تاريخ لكل سطر', '2026-11-26\n2026-11-27\n2026-11-28')],
    ([reference, value]) => {
      const time = day(reference),
        rows = dates(value)
      if (rows.length > 1500 || rows.some((d) => d > time)) invalid()
      let best = 0,
        current = 0,
        last = -Infinity
      for (const d of rows) {
        current = d === last + dayMs ? current + 1 : 1
        best = Math.max(best, current)
        last = d
      }
      return (
        'Current streak: ' +
        (last >= time - dayMs ? current : 0) +
        ' days\nLongest streak: ' +
        best +
        ' days\nCompleted: ' +
        rows.length
      )
    },
    'Current streak: 3 days\nLongest streak: 3 days\nCompleted: 3',
    true,
  ),
  plan(
    940,
    'متعقب بنود العمل ومواعيدها',
    [now, record('action,owner,due,status', 'Review,Ada,2026-11-24,open\nShip,Lee,2026-11-29,done')],
    ([reference, value]) => {
      const today = day(reference)
      const rows = structured(value, ['action', 'owner', 'due', 'status']).map(([task, owner, date, state]) => {
        if (!['open', 'done'].includes(state.toLowerCase())) invalid()
        const time = day(date)
        return [
          task,
          owner,
          date,
          state,
          state.toLowerCase() === 'done' ? 'complete' : time < today ? 'overdue' : 'upcoming',
        ]
      })
      return csvExport([['action', 'owner', 'due', 'status', 'condition'], ...rows], 'action-items')
    },
    /Review,Ada,2026-11-24,open,overdue/,
    true,
  ),
  plan(
    941,
    'مخطط توزيع موظفي الفعاليات',
    [
      record('shift,role,start,end,needed', 'Opening,Host,09:00,10:00,2\nClosing,Host,10:00,11:00,1'),
      record('volunteer,roles,start,end', 'Ana,Host,08:00,10:30\nLee,Host,08:00,12:00'),
    ],
    ([shifts, staff]) => {
      const minutes = (value: string) => {
        const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
        if (!match) invalid('Use HH:MM times within one day.', 'استخدم أوقات ساعة:دقيقة ضمن يوم واحد.')
        return Number(match[1]) * 60 + Number(match[2])
      }
      const available = structured(staff, ['volunteer', 'roles', 'start', 'end']).map(([name, roles, a, b]) => {
        const start = minutes(a),
          end = minutes(b)
        if (end <= start) invalid()
        return { name, roles: roles.split('|').map((x) => x.trim()), start, end, busy: [] as [number, number][] }
      })
      unique(available.map((p) => p.name))
      const plan = structured(shifts, ['shift', 'role', 'start', 'end', 'needed'])
        .map(([label, role, a, b, needed]) => {
          const start = minutes(a),
            end = minutes(b),
            count = between(integer(needed), 1, 100)
          if (end <= start) invalid()
          return { label, role, start, end, count }
        })
        .sort((a, b) => a.start - b.start)
      const rows = plan.map(({ label, role, start, end, count }) => {
        const members = available
          .filter(
            (p) =>
              p.roles.includes(role) &&
              p.start <= start &&
              p.end >= end &&
              p.busy.every(([a, b]) => a >= end || b <= start),
          )
          .sort((a, b) => a.busy.length - b.busy.length)
          .slice(0, count)
        members.forEach((p) => p.busy.push([start, end]))
        return [label, role, members.map((p) => p.name).join(' | '), String(count - members.length)]
      })
      return csvExport([['shift', 'role', 'assigned', 'unfilled'], ...rows], 'staffing-schedule')
    },
    /Opening,Host,Ana \| Lee,0\nClosing,Host,Lee,0/,
    true,
  ),
  plan(
    946,
    'متعقب الأهداف الشخصية ومراحلها',
    [record('goal,milestone,completed', 'Launch,Design,1\nLaunch,Publish,0\nTraining,Routine,1')],
    ([value]) => {
      const summary = new Map<string, [number, number]>()
      for (const [goal, milestone, done] of structured(value, ['goal', 'milestone', 'completed'])) {
        if (!goal || !milestone || !['0', '1'].includes(done)) invalid()
        const [total, selected] = summary.get(goal) ?? [0, 0]
        summary.set(goal, [total + 1, selected + Number(done)])
      }
      return [...summary]
        .map(
          ([goal, [total, done]]) => goal + ': ' + done + '/' + total + ' (' + format((done * 100) / total, 5) + '%)',
        )
        .join('\n')
    },
    'Launch: 1/2 (50%)\nTraining: 1/1 (100%)',
    true,
  ),
  plan(
    947,
    'توزيع المهام بحسب السعة المتاحة',
    [
      record('task,hours,skill,priority', 'Launch,5,Web,1\nPatch,3,Web,2\nNotes,2,Writing,3'),
      record('assignee,hours,skills', 'Ava,6,Web|Writing\nLee,2,Web'),
    ],
    ([value, staff]) => {
      const pool = structured(staff, ['assignee', 'hours', 'skills']).map(([name, hours, skills]) => ({
        name,
        free: rate(hours),
        skills: skills.split('|').map((x) => x.trim()),
      }))
      unique(pool.map((a) => a.name))
      const rows = structured(value, ['task', 'hours', 'skill', 'priority'])
        .map(([task, time, skill, priority]) => ({ task, time: rate(time), skill, priority: rate(priority) }))
        .sort((a, b) => a.priority - b.priority)
      return csvExport(
        [
          ['task', 'hours', 'assignment'],
          ...rows.map(({ task, time, skill }) => {
            const owner = pool
              .filter((p) => p.free >= time && p.skills.includes(skill))
              .sort((a, b) => a.free - b.free)[0]
            if (owner) owner.free -= time
            return [task, String(time), owner?.name ?? 'Unassigned']
          }),
        ],
        'capacity-plan',
      )
    },
    /Launch,5,Ava\nPatch,3,Unassigned\nNotes,2,Unassigned/,
    true,
  ),
  plan(
    948,
    'لوحة تصنيف أفكار العصف الذهني',
    [memo],
    ([value]) => {
      const rows = structured(value, ['item', 'category'])
      const categories = [...new Set(rows.map(([, key]) => key))]
      if (categories.length > 10) invalid()
      const panels = categories.map(
        (category) =>
          '<section><h2>' +
          escapeMarkup(category) +
          '</h2><ul>' +
          rows
            .filter(([, v]) => v === category)
            .map(([item]) => '<li>' + escapeMarkup(item) + '</li>')
            .join('') +
          '</ul></section>',
      )
      return htmlFile(panels.join(''), 'Affinity map', 'affinity-map.html')
    },
    /<h2>Launch<\/h2><ul><li>Draft homepage<\/li><li>Write release notes<\/li>/,
    true,
  ),
  plan(
    949,
    'إنشاء خريطة ذهنية من مخطط هرمي',
    [
      b(
        'One topic per line, indent by two spaces for each level',
        'موضوع لكل سطر، مسافتان لكل مستوى',
        'Open Kit\n  Design\n    Colors\n  Launch',
      ),
    ],
    ([value]) => {
      const lines = value.split(/\r?\n/).filter((line) => line.trim()),
        parent: string[] = []
      if (lines.length > 60) invalid()
      const nodes = lines.map((line, i) => {
        const padding = /^ */.exec(line)![0].length,
          depth = padding / 2
        if (!Number.isInteger(depth) || depth > 6 || depth > parent.length || (!i && depth) || (i > 0 && depth === 0))
          invalid('Use one root and exactly two spaces per sublevel.', 'استخدم جذرًا واحدًا ومسافتين لكل مستوى فرعي.')
        parent.splice(depth)
        const previous = parent.at(-1)
        parent.push(String(i))
        return { id: String(i), parent: previous ? [previous] : [], label: line.trim(), level: depth }
      })
      return nodeGraph(nodes, 'mind-map', lines.length + ' topics')
    },
    '4 topics',
    true,
  ),
  plan(
    950,
    'إنشاء مخطط تدفق للعمليات',
    [
      b(
        'One transition per line: From -> To',
        'انتقال لكل سطر: من -> إلى',
        'Start -> Check\nCheck -> Publish\nCheck -> Revise',
      ),
    ],
    ([source]) => {
      const links = itemList(source).map((row) => row.split('->').map((x) => x.trim()))
      if (links.length > 120 || links.some((l) => l.length !== 2 || l.some((x) => !x))) invalid()
      const labels = [...new Set(links.flat())]
      const text = labels.map((t) => [
        t,
        '1',
        links
          .filter((pair) => pair[1] === t)
          .map((pair) => pair[0])
          .join('|'),
      ])
      const plan = schedule(csvString([['task', 'duration', 'depends'], ...text]))
      return nodeGraph(
        plan.sorted.map((t) => ({ id: t.task, parent: t.prior, label: t.task, level: t.level })),
        'process-flowchart',
        labels.length + ' steps',
      )
    },
    '4 steps',
    true,
  ),
]
