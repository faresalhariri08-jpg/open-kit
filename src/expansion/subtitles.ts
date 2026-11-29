import {
  allLines,
  block,
  choice,
  decimal,
  escapeMarkup,
  format,
  invalid,
  operation,
  outputFile,
  pair,
  svg,
} from './model'

type Cue = { start: number; end: number; text: string }
const example = '1\n00:00:01,000 --> 00:00:03,000\nHello world!\n\n2\n00:00:04,000 --> 00:00:06,000\nGoodbye.'
const subtitles = block(pair('SRT or WebVTT captions', 'ترجمات SRT أو WebVTT'), example)
const digits = (value: number, width = 2) => String(value).padStart(width, '0')

function milliseconds(timestamp: string) {
  const match = /^(?:(\d{2,5}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(timestamp)
  if (!match) invalid('A caption has an invalid timestamp.', 'إحدى الترجمات تحتوي على توقيت غير صالح.')
  const [, hour, minute, second, ms] = match
  return ((Number(hour || 0) * 60 + Number(minute)) * 60 + Number(second)) * 1000 + Number(ms)
}
function parse(source: string) {
  const data = source
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim()
  const webvtt = /^WEBVTT(?:[ \t][^\n]*)?(?:\n|$)/.test(data)
  const chunks = data.split(/\n[ \t]*\n/)
  const cues: Cue[] = []
  for (const chunk of webvtt ? chunks.slice(1) : chunks) {
    if (webvtt && /^(NOTE(?:\s|$)|STYLE(?:\s|$)|REGION(?:\s|$))/.test(chunk)) continue
    const rows = allLines(chunk)
    const index = rows[0].includes('-->') ? 0 : 1
    const timing = /^(\S+)\s+-->\s+(\S+)(?:[ \t].*)?$/.exec(rows[index] ?? '')
    if (!timing || rows.length <= index + 1)
      invalid('One subtitle block is missing timing or text.', 'إحدى كتل الترجمة تفتقد التوقيت أو النص.')
    const start = milliseconds(timing[1]),
      end = milliseconds(timing[2])
    if (start >= end)
      invalid('Caption end times must follow start times.', 'يجب أن يكون وقت نهاية الترجمة بعد بدايتها.')
    cues.push({
      start,
      end,
      text: rows
        .slice(index + 1)
        .join('\n')
        .trim(),
    })
    if (!cues.at(-1)!.text || cues.length > 5000)
      invalid('Use up to 5,000 nonempty captions.', 'استخدم حتى ٥٠٠٠ ترجمة غير فارغة.')
  }
  if (!cues.length) invalid('Enter valid captions first.', 'أدخل ترجمات صالحة أولًا.')
  return { cues, webvtt }
}
function time(value: number, webvtt = true) {
  const seconds = Math.floor(value / 1000)
  return (
    digits(Math.floor(seconds / 3600)) +
    ':' +
    digits(Math.floor(seconds / 60) % 60) +
    ':' +
    digits(seconds % 60) +
    (webvtt ? '.' : ',') +
    digits(value % 1000, 3)
  )
}
function render(cues: Cue[], webvtt: boolean) {
  const text = cues
    .map(
      ({ start, end, text }, index) =>
        (webvtt ? '' : String(index + 1) + '\n') + time(start, webvtt) + ' --> ' + time(end, webvtt) + '\n' + text,
    )
    .join('\n\n')
  return outputFile(
    (webvtt ? 'WEBVTT\n\n' : '') + text + '\n',
    webvtt ? 'captions.vtt' : 'captions.srt',
    webvtt ? 'text/vtt' : 'text/plain',
  )
}
function plain(value: string) {
  return value.replace(/<\/?(?:[biu]|c|v|ruby|rt|lang)\b[^>\n]*>|<\d\d:[^>\n]+>|{\s*\\[^}\n]+}/gi, '')
}

export const operations = [
  operation(
    196,
    'معاينة المخطط الزمني للترجمة',
    'media',
    [subtitles, decimal(pair('Playhead (seconds)', 'الموضع الحالي بالثواني'), 2)],
    ([source, value]) => {
      const { cues } = parse(source)
      const cursor = Number(value) * 1000
      if (cursor < 0) invalid()
      const sorted = [...cues].sort((a, b) => a.start - b.start)
      const duration = Math.max(cursor, ...sorted.map((cue) => cue.end))
      const visible = sorted.slice(0, 100)
      const width = 850,
        height = 68 + visible.length * 21,
        left = 125,
        scale = (width - left - 16) / duration
      const active = cues.filter((cue) => cue.start <= cursor && cursor < cue.end)
      const chart =
        '<rect width="850" height="' +
        height +
        '" fill="#17171c"/>' +
        visible
          .map((cue, index) => {
            const y = 35 + 21 * index
            return (
              '<text x="12" y="' +
              (y + 12) +
              '" fill="#fff" font-size="12">' +
              time(cue.start) +
              '</text><rect x="' +
              (left + cue.start * scale) +
              '" y="' +
              y +
              '" width="' +
              Math.max(1, (cue.end - cue.start) * scale) +
              '" height="16" fill="#8f4262"><title>' +
              escapeMarkup(plain(cue.text)) +
              '</title></rect>'
            )
          })
          .join('') +
        '<path d="M' +
        (left + cursor * scale) +
        ' 25V' +
        (height - 18) +
        '" stroke="#fff"/>' +
        '<text x="12" y="20" fill="#fff">Timeline · ' +
        visible.length +
        '/' +
        cues.length +
        '</text>'
      return {
        ...svg(chart, width, height, 'subtitle-timeline.svg'),
        text: active.length ? active.map((cue) => plain(cue.text)).join('\n') : '—',
      }
    },
    'Hello world!',
  ),
  operation(
    197,
    'تحويل الترجمات بين SRT وWebVTT',
    'media',
    [
      subtitles,
      choice(pair('Output format', 'صيغة الإخراج'), [
        ['vtt', 'WebVTT', 'WebVTT'],
        ['srt', 'SRT', 'SRT'],
      ]),
    ],
    ([source, target]) => render(parse(source).cues, target === 'vtt'),
    'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nHello world!\n\n00:00:04.000 --> 00:00:06.000\nGoodbye.\n',
  ),
  operation(
    198,
    'تصحيح إزاحة الترجمة وانحراف التوقيت',
    'media',
    [
      subtitles,
      decimal(pair('Offset (seconds)', 'الإزاحة بالثواني'), 0.5),
      decimal(pair('Timeline multiplier', 'معامل الزمن'), 1.1),
    ],
    ([source, shift, rate]) => {
      const { cues, webvtt } = parse(source)
      const delta = Number(shift) * 1000,
        factor = Number(rate)
      if (factor <= 0 || factor > 100) invalid()
      const adjusted = cues
        .map((cue) => ({
          ...cue,
          start: Math.max(0, Math.round(cue.start * factor + delta)),
          end: Math.round(cue.end * factor + delta),
        }))
        .filter((cue) => cue.end > cue.start)
      if (!adjusted.length || adjusted.some((cue) => cue.end >= 360_000_000_000)) invalid()
      return render(adjusted, webvtt)
    },
    /^1\n00:00:01,600 --> 00:00:03,800\nHello world!/,
  ),
  operation(
    199,
    'فحص سرعة قراءة الترجمة',
    'media',
    [subtitles, decimal(pair('Maximum characters per second', 'أقصى عدد محارف في الثانية'), 5)],
    ([source, limit]) => {
      const max = Number(limit)
      if (max <= 0) invalid()
      const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
      return parse(source)
        .cues.map((cue, index) => {
          const chars = [...segmenter.segment(plain(cue.text).replace(/\s+/g, ' ').trim())].length
          const speed = (chars * 1000) / (cue.end - cue.start)
          return index + 1 + '\t' + time(cue.start) + '\t' + format(speed, 5) + ' chars/s' + (speed > max ? '\t↑' : '')
        })
        .join('\n')
    },
    /^1\t00:00:01\.000\t6 chars\/s\t↑/,
  ),
  operation(
    200,
    'تنظيف نص الترجمات',
    'media',
    [
      block(
        pair('SRT or WebVTT captions', 'ترجمات SRT أو WebVTT'),
        example.replace('Hello world!', '<i>Hello world!</i>'),
      ),
    ],
    ([source]) => {
      const { cues, webvtt } = parse(source)
      return render(
        cues
          .map((cue) => ({
            ...cue,
            text: plain(cue.text)
              .replace(/[ \t]+/g, ' ')
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean)
              .join('\n'),
          }))
          .filter((cue) => cue.text.length),
        webvtt,
      )
    },
    /^1\n00:00:01,000 --> 00:00:03,000\nHello world!/,
  ),
]
