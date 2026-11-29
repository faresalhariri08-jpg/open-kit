import {
  asJson,
  between,
  block,
  choice,
  decimal,
  format,
  integer,
  invalid,
  itemList,
  operation,
  outputFile,
  pair,
  text,
  type FieldSpec,
  type Operation,
  type Output,
} from './model'

const p = pair
const f = (a: string, b: string, s: string, empty = false) => text(p(a, b), s, { empty })
const b = (a: string, b: string, s: string, empty = false) => block(p(a, b), s, empty)
const n = (a: string, b: string, s: number) => decimal(p(a, b), s, true)
const tool = (
  id: number,
  ar: string,
  cat: Operation['category'],
  fields: FieldSpec[],
  run: Parameters<typeof operation>[4],
  expected: Operation['expected'],
  description?: Operation['description'],
) => operation(id, ar, cat, fields, run, expected, description)
const sample = 'Open Kit makes everyday online tasks easier.'
const symbols = [
  ...' ə ʃ ʒ θ ð ŋ ɹ ɾ ɫ ʔ ɡ ɣ χ ʁ ħ ʕ ɦ ɑ ɐ ɒ æ ɜ ɞ ɛ ɪ ʊ ʌ ɨ ʉ ø œ ɯ ɤ ʏ ɓ ɗ ʄ ɠ ʛ ʈ ɖ ɟ ɲ ɳ ɴ ʂ ʐ ç ʝ ɬ ɮ ʋ ɸ β ɱ ʍ ɥ ʎ ɰ ɽ ɭ ɻ ʙ ʀ ɢ ʡ ǀ ǃ ǂ ǁ ʘ ˈ ˌ ː ˑ ̃ ̩ ̥ ʰ ʷ ʲ ˠ ˤ '
    .trim()
    .split(/\s+/),
]
const localeTime = (zone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: zone, dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23' })
const count = (v: string, min: number, max: number) => between(integer(v), min, max)
function shuffle<T>(values: T[]) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
    const hold = result[i]
    result[i] = result[j]
    result[j] = hold
  }
  return result
}
const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
function word(raw: string) {
  const term = raw
    .normalize('NFC')
    .toLocaleUpperCase()
    .replace(/[\s\-'’]+/g, '')
  if (!/^[\p{L}]{2,24}$/u.test(term)) invalid('Use words of 2–24 letters.', 'استخدم كلمات من حرفين إلى ٢٤ حرفًا.')
  return term
}
const square = (w: number, h = w) => Array.from({ length: h }, () => Array<string>(w).fill(''))
type Coordinates = { x: number; y: number; dx: number; dy: number }
function wordSearch(value: string, size: number, reversed: boolean) {
  const words = [...new Set(itemList(value).map(word))].sort((a, b) => [...b].length - [...a].length)
  if (words.length < 2 || words.length > 32 || words.some((v) => [...v].length > size))
    invalid('Use 2–32 words that fit the selected grid.', 'استخدم من كلمتين إلى ٣٢ كلمة تتسع في الشبكة.')
  const headings = [
    [1, 0],
    [0, 1],
    [1, 1],
    [-1, 1],
    ...(reversed
      ? [
          [-1, 0],
          [0, -1],
          [-1, -1],
          [1, -1],
        ]
      : []),
  ]
  const baseAlphabet = [...new Set(words.flatMap((v) => [...v]))]
  const alphabet = baseAlphabet.every((ch) => /[A-Z]/.test(ch)) ? letters : baseAlphabet
  for (let pass = 0; pass < 8; pass++) {
    const grid = square(size),
      locations: { term: string; x: number; y: number; dx: number; dy: number }[] = []
    for (const label of words) {
      const term = [...label],
        options: Coordinates[] = []
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++)
          for (const [dx, dy] of headings) {
            if (
              term.every(
                (letter, i) =>
                  grid[y + i * dy]?.[x + i * dx] !== undefined && ['', letter].includes(grid[y + i * dy][x + i * dx]),
              )
            )
              options.push({ x, y, dx, dy })
          }
      if (!options.length) break
      const target = options[crypto.getRandomValues(new Uint32Array(1))[0] % options.length]
      term.forEach((letter, i) => (grid[target.y + i * target.dy][target.x + i * target.dx] = letter))
      locations.push({ term: label, ...target })
    }
    if (locations.length === words.length) {
      const body = grid
        .map((row) =>
          row
            .map((letter) => letter || alphabet[crypto.getRandomValues(new Uint32Array(1))[0] % alphabet.length])
            .join(' '),
        )
        .join('\n')
      return {
        body,
        key: locations
          .map(
            (r) =>
              r.term +
              ': row ' +
              (r.y + 1) +
              ', col ' +
              (r.x + 1) +
              ' → row ' +
              (r.y + 1 + r.dy * ([...r.term].length - 1)) +
              ', col ' +
              (r.x + 1 + r.dx * ([...r.term].length - 1)),
          )
          .join('\n'),
      }
    }
  }
  invalid('Try a larger grid or fewer words.', 'جرّب شبكة أكبر أو كلمات أقل.')
}
type Crossword = { letters: string[]; answer: string; clue: string; position: Coordinates }
function crossword(value: string) {
  const items = itemList(value)
    .map((line) => {
      const parts = line.split('|').map((x) => x.trim())
      if (parts.length !== 2 || !parts[1] || parts[1].length > 140) invalid()
      const answer = word(parts[0])
      return { letters: [...answer], answer, clue: parts[1] }
    })
    .sort((a, b) => b.letters.length - a.letters.length)
  if (items.length < 2 || items.length > 24 || new Set(items.map((x) => x.answer)).size !== items.length) invalid()
  const grid = square(65),
    placed: Crossword[] = [],
    unplaced: string[] = []
  const key = (x: number, y: number) => y * 65 + x
  const axis = new Map<number, Set<number>>()
  function stamp(item: (typeof items)[number], position: Coordinates) {
    for (const [i, ch] of item.letters.entries()) {
      const x = position.x + i * position.dx,
        y = position.y + i * position.dy
      grid[y][x] = ch
      const k = key(x, y)
      if (!axis.has(k)) axis.set(k, new Set())
      axis.get(k)!.add(position.dx)
    }
    placed.push({ ...item, position })
  }
  stamp(items[0], { x: 22, y: 31, dx: 1, dy: 0 })
  for (let pass = 0; pass < items.length; pass++) {
    let changed = false
    for (const item of items) {
      if (placed.some((p) => p.answer === item.answer)) continue
      let best: { place: Coordinates; cross: number } | undefined
      for (const other of placed) {
        const old = other.position,
          dx = old.dy,
          dy = old.dx
        for (const [i, letter] of item.letters.entries())
          for (const [j, similar] of other.letters.entries()) {
            if (letter !== similar) continue
            const x = old.x + j * old.dx - i * dx,
              y = old.y + j * old.dy - i * dy
            if (
              x < 1 ||
              y < 1 ||
              x + (item.letters.length - 1) * dx > 63 ||
              y + (item.letters.length - 1) * dy > 63 ||
              grid[y - dy][x - dx] ||
              grid[y + item.letters.length * dy][x + item.letters.length * dx]
            )
              continue
            let cross = 0,
              fits = true
            for (const [i, char] of item.letters.entries()) {
              const a = x + dx * i,
                b = y + dy * i
              if (grid[b][a]) {
                if (grid[b][a] !== char || axis.get(key(a, b))?.has(dx)) {
                  fits = false
                  break
                }
                cross++
              } else if (dy ? grid[b][a - 1] || grid[b][a + 1] : grid[b - 1][a] || grid[b + 1][a]) {
                fits = false
                break
              }
            }
            if (fits && cross && (!best || best.cross < cross)) best = { place: { x, y, dx, dy }, cross }
          }
      }
      if (best) {
        stamp(item, best.place)
        changed = true
      }
    }
    if (!changed) break
  }
  for (const item of items) if (!placed.find((p) => p.answer === item.answer)) unplaced.push(item.answer)
  if (placed.length < 2)
    invalid('Add answers that share at least one letter.', 'أضف إجابات تتشارك حرفًا واحدًا على الأقل.')
  const left = Math.min(...placed.map((x) => x.position.x)),
    top = Math.min(...placed.map((x) => x.position.y))
  const right = Math.max(...placed.map((x) => x.position.x + x.position.dx * (x.letters.length - 1))),
    bottom = Math.max(...placed.map((x) => x.position.y + x.position.dy * (x.letters.length - 1)))
  const rows = grid.slice(top, bottom + 1).map((r) => r.slice(left, right + 1))
  const clues = placed.map(
    ({ position, clue }) =>
      (position.dx ? 'Across' : 'Down') +
      ' · R' +
      (position.y - top + 1) +
      ' C' +
      (position.x - left + 1) +
      ' · ' +
      clue,
  )
  return {
    puzzle: rows.map((row) => row.map((ch) => (ch ? '□' : '■')).join(' ')).join('\n'),
    answer: rows.map((row) => row.map((ch) => ch || '■').join(' ')).join('\n'),
    status: 'Placed ' + placed.length + ' of ' + items.length + ' answers',
    clues,
    skipped: unplaced,
  }
}
const solved = '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const sudoku = '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
function potential(grid: number[], position: number) {
  const row = Math.floor(position / 9),
    col = position % 9,
    base = Math.floor(row / 3) * 27 + Math.floor(col / 3) * 3
  const unavailable = new Set<number>()
  for (let i = 0; i < 9; i++) {
    unavailable.add(grid[row * 9 + i])
    unavailable.add(grid[col + 9 * i])
    unavailable.add(grid[base + Math.floor(i / 3) * 9 + (i % 3)])
  }
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => !unavailable.has(v))
}
function solveGrid(values: number[], max = 2) {
  const grid = [...values],
    answers: number[][] = []
  let checked = 0
  for (let x = 0; x < 81; x++) {
    if (!grid[x]) continue
    const seen = grid[x]
    grid[x] = 0
    if (!potential(grid, x).includes(seen))
      invalid('The givens repeat a digit in a row, column or box.', 'توجد أرقام مكررة في صف أو عمود أو مربع.')
    grid[x] = seen
  }
  function evaluate() {
    if (answers.length >= max) return
    if (++checked > 130000) invalid('The search exceeded the complexity limit.', 'تجاوز البحث حد التعقيد.')
    let index = -1,
      picks: number[] = []
    for (let i = 0; i < 81; i++) {
      if (grid[i]) continue
      const choices = potential(grid, i)
      if (!choices.length) return
      if (index < 0 || choices.length < picks.length) {
        index = i
        picks = choices
      }
      if (choices.length === 1) break
    }
    if (index < 0) {
      answers.push([...grid])
      return
    }
    for (const value of picks) {
      grid[index] = value
      evaluate()
      grid[index] = 0
    }
  }
  evaluate()
  return answers
}
const render = (rows: number[]) =>
  Array.from({ length: 9 }, (_, i) =>
    rows
      .slice(i * 9, i * 9 + 9)
      .map((x) => x || '.')
      .join(' '),
  ).join('\n')
function generated(reveal: number) {
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])
  const start = [...solved].map((n) => digits[Number(n) - 1]),
    puzzle = [...start]
  for (const position of shuffle(start.map((_, i) => i))) {
    if (puzzle.filter(Boolean).length <= reveal) break
    puzzle[position] = 0
    if (solveGrid(puzzle).length !== 1) puzzle[position] = start[position]
  }
  return { puzzle, start }
}
function safeValue<T>(read: () => T): T | null {
  try {
    return read()
  } catch {
    return null
  }
}
function storeSummary(backend: Storage | undefined) {
  if (!backend) return null
  let bytes = 0
  const keys: string[] = []
  for (let i = 0; i < Math.min(backend.length, 5000); i++) {
    const name = backend.key(i)
    if (!name) continue
    keys.push(name)
    bytes += 2 * (name.length + (backend.getItem(name)?.length ?? 0))
  }
  return { count: backend.length, estimatedUtf16Bytes: bytes, keys: keys.sort(), truncated: backend.length > 5000 }
}
const clock = block(
  p('IANA time zones, one per line', 'مناطق IANA الزمنية، واحدة لكل سطر'),
  'Asia/Riyadh\nEurope/London\nUTC',
)
const icsExample =
  'BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:demo-one@example.com\nDTSTAMP:20261128T090000Z\nDTSTART:20261129T090000Z\nSUMMARY:First\nEND:VEVENT\nEND:VCALENDAR'
function calendars(value: string) {
  const items = value
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '')
    .trim()
    .split(/\n\s*(?=BEGIN:VCALENDAR\b)/i)
  if (items.length < 2 || items.length > 15)
    invalid('Paste two to fifteen complete iCalendar documents.', 'ألصق من مستندين إلى ١٥ مستند iCalendar كاملاً.')
  const collection: string[][] = [],
    found = new Set<string>()
  for (const item of items) {
    const rows = item.trim().split('\n')
    if (rows[0] !== 'BEGIN:VCALENDAR' || rows.at(-1) !== 'END:VCALENDAR') invalid()
    const stack: string[] = []
    let component: string[] = []
    for (const line of rows.slice(1, -1)) {
      if (line.startsWith('BEGIN:')) {
        if (stack.length > 15) invalid()
        stack.push(line.slice(6))
        component.push(line)
      } else if (line.startsWith('END:')) {
        if (stack.pop() !== line.slice(4)) invalid('Unmatched calendar component.', 'عنصر تقويم غير مطابق.')
        component.push(line)
        if (!stack.length) {
          const type = component[0].slice(6)
          const key = (name: string) =>
            component
              .find((l) => l.startsWith(name + ':') || l.startsWith(name + ';'))
              ?.split(':')
              .slice(1)
              .join(':') ?? ''
          const id = key(type === 'VTIMEZONE' ? 'TZID' : 'UID')
          const match = type + '\0' + id + '\0' + key('RECURRENCE-ID')
          if (!id || !found.has(match)) {
            collection.push(component)
            if (id) found.add(match)
          } else if (
            type === 'VTIMEZONE' &&
            collection.find((c) => c[0] === 'BEGIN:VTIMEZONE' && c.some((l) => l === 'TZID:' + id))?.join('\n') !==
              component.join('\n')
          )
            invalid(
              'The calendars define the same timezone differently.',
              'تعرف التقاويم المنطقة الزمنية نفسها بطرق مختلفة.',
            )
          component = []
        }
      } else if (stack.length) {
        if (line) component.push(line)
      }
    }
    if (stack.length) invalid()
  }
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Open Kit//Calendar Merge//EN',
    ...collection.flat(),
    'END:VCALENDAR',
    '',
  ]
  const encoder = new TextEncoder()
  const folded = lines
    .map((line) => {
      let output = '',
        current = '',
        bytes = 0
      for (const char of line) {
        const size = encoder.encode(char).length
        if (bytes + size > 75) {
          output += current + '\r\n'
          current = ' '
          bytes = 1
        }
        current += char
        bytes += size
      }
      return output + current
    })
    .join('\r\n')
  return outputFile(folded, 'merged-calendar.ics', 'text/calendar')
}
export const operations: Operation[] = [
  tool(
    245,
    'جرد التخزين المحلي لموقع Open Kit',
    'privacy',
    [],
    async () => {
      const browser = typeof window !== 'undefined' ? window : undefined
      const navigator = browser?.navigator
      const local = safeValue(() => storeSummary(browser?.localStorage)),
        session = safeValue(() => storeSummary(browser?.sessionStorage))
      const estimate = await navigator?.storage?.estimate().catch(() => null)
      const databases = await browser?.indexedDB?.databases?.().catch(() => null)
      const caches = await browser?.caches?.keys().catch(() => null)
      return asJson({
        origin: browser?.location.origin ?? null,
        localStorage: local,
        sessionStorage: session,
        indexedDatabases: databases ?? null,
        cacheNames: caches ?? null,
        bytesUsed: estimate?.usage ?? null,
        byteQuota: estimate?.quota ?? null,
      })
    },
    /^\{\n  "origin": /,
    p(
      'Inspect key names and byte estimates for this origin. Stored values are excluded.',
      'افحص أسماء المفاتيح وتقديرات البايت لهذا الموقع دون عرض القيم المخزنة.',
    ),
  ),
  tool(
    278,
    'اختبار سرعة الكتابة ودقتها',
    'text',
    [b('Passage to type', 'المقطع المطلوب كتابته', sample)],
    ([phrase]) => {
      if ([...phrase].length > 1500) invalid()
      return { text: 'Passage length: ' + [...phrase].length + ' characters', panel: { kind: 'typing', phrase } }
    },
    'Passage length: 44 characters',
  ),
  tool(
    311,
    'لوحة مفاتيح الأبجدية الصوتية الدولية IPA',
    'text',
    [f('Initial text (optional)', 'نص أولي، اختياري', '', true)],
    ([initial]) => {
      if (initial.length > 10000) invalid()
      return { text: 'IPA keyboard', panel: { kind: 'ipa', symbols, initial } }
    },
    'IPA keyboard',
  ),
  tool(
    653,
    'لوحة ساعات العالم المباشرة',
    'general',
    [clock],
    ([value]) => {
      const zones = [...new Set(itemList(value))]
      if (zones.length > 20 || !zones.length) invalid()
      try {
        zones.forEach(localeTime)
      } catch {
        invalid('Use valid IANA timezone names.', 'استخدم أسماء مناطق IANA صالحة.')
      }
      return { text: zones.join('\n'), panel: { kind: 'clock', zones } }
    },
    'Asia/Riyadh\nEurope/London\nUTC',
  ),
  tool(
    665,
    'مؤقت العد التنازلي',
    'general',
    [n('Minutes', 'الدقائق', 5), n('Seconds', 'الثواني', 0)],
    ([min, sec]) => {
      const total = count(min, 0, 1440) * 60 + count(sec, 0, 59)
      if (!total) invalid()
      return {
        text: String(total) + ' seconds',
        panel: { kind: 'timer', phases: [{ label: 'Countdown', seconds: total }] },
      }
    },
    '300 seconds',
  ),
  tool(
    666,
    'ساعة إيقاف مع تسجيل اللفات',
    'general',
    [],
    () => ({ text: 'Stopwatch ready', panel: { kind: 'timer', phases: [], stopwatch: true } }),
    'Stopwatch ready',
  ),
  tool(
    670,
    'دمج ملفات iCalendar ICS',
    'general',
    [
      b(
        'Paste two or more complete .ics calendars',
        'ألصق تقويمين ICS كاملين أو أكثر',
        icsExample + '\n\n' + icsExample.replaceAll('demo-one', 'demo-two').replace('SUMMARY:First', 'SUMMARY:Second'),
      ),
    ],
    ([value]) => calendars(value),
    /UID:demo-two@example\.com/,
  ),
  tool(
    767,
    'إنشاء ألغاز البحث عن الكلمات',
    'education',
    [
      b('One word per line', 'كلمة لكل سطر', 'TOOLS\nCLOUD\nPRIVACY'),
      n('Grid side length', 'طول ضلع الشبكة', 10),
      choice(p('Direction', 'الاتجاه'), [
        ['full', 'All eight directions', 'الاتجاهات الثمانية'],
        ['normal', 'Forward and diagonals down', 'للأمام والقطري لأسفل'],
      ]),
    ],
    ([list, width, mode]) => {
      const { body, key } = wordSearch(list, count(width, 5, 24), mode === 'full')
      return {
        ...outputFile(body + '\n\nWords\n' + itemList(list).join(', ') + '\n', 'word-search.txt', 'text/plain'),
        downloads: [{ name: 'word-search-solution.txt', blob: new Blob([key], { type: 'text/plain' }) }],
      }
    },
    /\n\nWords\nTOOLS, CLOUD, PRIVACY\n$/,
  ),
  tool(
    768,
    'إنشاء كلمات متقاطعة من الإجابات والتلميحات',
    'education',
    [
      b(
        'One answer and clue per line: Answer | Clue',
        'إجابة وتلميح لكل سطر: الإجابة | التلميح',
        'TOOLS | Useful programs\nCLOUD | Where a website can be hosted\nLOCAL | On this device',
      ),
    ],
    ([value]) => {
      const data = crossword(value),
        text =
          data.status +
          '\n' +
          data.puzzle +
          '\n\n' +
          data.clues.join('\n') +
          (data.skipped.length ? '\n\nUnplaced: ' + data.skipped.join(', ') : '')
      return {
        ...outputFile(text, 'crossword.txt', 'text/plain'),
        downloads: [{ name: 'crossword-solution.txt', blob: new Blob([data.answer], { type: 'text/plain' }) }],
      }
    },
    /^Placed [23] of 3 answers/,
  ),
  tool(
    769,
    'إنشاء وحل ألغاز سودوكو',
    'education',
    [
      choice(p('Action', 'الإجراء'), [
        ['solve', 'Solve grid', 'حل الشبكة'],
        ['generate', 'Generate a puzzle', 'إنشاء لغز'],
      ]),
      b(
        '81 cells (digits; 0 or . for blanks). Optional when generating',
        '٨١ خلية، أرقام و٠ أو نقطة للفراغ. اختياري عند الإنشاء',
        sudoku,
        true,
      ),
      n('Clue target when generating', 'عدد التلميحات المستهدف عند الإنشاء', 35),
    ],
    ([mode, value, minimum]) => {
      if (mode === 'generate') {
        const { puzzle, start } = generated(count(minimum, 27, 50))
        return {
          ...outputFile(render(puzzle), 'sudoku.txt', 'text/plain'),
          downloads: [{ name: 'sudoku-solution.txt', blob: new Blob([render(start)], { type: 'text/plain' }) }],
        }
      }
      const cells = value.replace(/\s/g, '')
      if (!/^[0-9.]{81}$/.test(cells)) invalid()
      const answers = solveGrid([...cells].map((ch) => (ch === '.' ? 0 : Number(ch))))
      if (!answers.length) invalid('This grid has no solution.', 'هذه الشبكة بلا حل.')
      return render(answers[0]) + (answers.length > 1 ? '\n\nMultiple solutions exist.' : '')
    },
    /^5 3 4 6 7 8 9 1 2\n6 7 2 1 9 5 3 4 8/,
  ),
  tool(
    770,
    'مولد نصوص للتدرّب على الكتابة',
    'education',
    [
      choice(p('Alphabet', 'مجموعة الحروف'), [
        ['en', 'English words', 'كلمات إنجليزية'],
        ['ar', 'Arabic words', 'كلمات عربية'],
        ['number', 'Numbers and punctuation', 'أرقام وعلامات ترقيم'],
      ]),
      n('Number of words or groups', 'عدد الكلمات أو المجموعات', 8),
    ],
    ([mode, size]) => {
      const countValue = count(size, 4, 250)
      const words = (
        mode === 'ar'
          ? 'كتاب وقت بيت طريق نور قلم ورد شمس بحر لغة رحلة لون عمل فكرة جديد تدريب خطوة كتابة مكان فكر'
          : mode === 'en'
            ? 'write local input paper typing focus practice summer keyboard music evening plan river flower morning place values mark red blue team green study fast quiet maple down forward right left'
            : '1.24 3,000 08:15 100% 2026 8-2 (15) 42.9 78; 11:06 54.1 4.25 2/3'
      ).split(' ')
      const parts: string[] = []
      while (parts.length < countValue) parts.push(...shuffle(words))
      return parts.slice(0, countValue).join(' ')
    },
    /^(?:[a-z]+ ){7}[a-z]+$/,
  ),
  tool(
    913,
    'مؤقت فترات التمرين والراحة',
    'education',
    [
      n('Active seconds per round', 'ثواني التمرين لكل جولة', 30),
      n('Rest seconds between rounds', 'ثواني الراحة بين الجولات', 15),
      n('Rounds', 'الجولات', 4),
    ],
    ([work, rest, rep]) => {
      const active = count(work, 1, 3600),
        resting = count(rest, 0, 3600),
        rounds = count(rep, 1, 30)
      const phases = Array.from({ length: rounds }, (_, i) => [
        { label: 'Work ' + (i + 1) + '/' + rounds, seconds: active },
        ...(resting && i < rounds - 1 ? [{ label: 'Rest', seconds: resting }] : []),
      ]).flat()
      return {
        text: rounds + ' rounds · ' + phases.reduce((sum, p) => sum + p.seconds, 0) + ' seconds',
        panel: { kind: 'timer', phases },
      }
    },
    '4 rounds · 165 seconds',
  ),
]
