import { create, type Font } from 'fontkit'
import { zlibSync, unzlibSync } from 'fflate'
import { compress, decompress } from 'wawoff2'
import {
  asJson,
  between,
  block,
  choice,
  escapeMarkup,
  files,
  format,
  invalid,
  number,
  operation,
  pair,
  svg,
  text,
  type FieldSpec,
  type Operation,
  type Output,
} from './model'

const p = pair
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const fonts = files(p('TTF, OTF, WOFF or WOFF2 font', 'خط TTF أو OTF أو WOFF أو WOFF2'), '.ttf,.otf,.woff,.woff2')
function parser(data: Uint8Array) {
  if (data.byteLength > 8 * 1024 * 1024) invalid('Use a font file under 8 MiB.', 'استخدم ملف خط أصغر من ٨ ميبيبايت.')
  const font = create(data as Buffer)
  if (!('glyphForCodePoint' in font)) invalid('Choose an individual font file.', 'اختر ملف خط منفردًا.')
  return font as Font
}
async function example() {
  const url = new URL('./media-assets/DejaVuSans.ttf', import.meta.url),
    fsName = 'node:fs/promises'
  const { readFile } = (await import(/* @vite-ignore */ fsName)) as typeof import('node:fs/promises')
  return new File([await readFile(url)], 'sample.ttf')
}
function load(
  id: number,
  ar: string,
  extra: FieldSpec[],
  run: (font: Font, values: string[], raw: Uint8Array) => Output | string,
  expected: Operation['expected'],
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'design',
    fields: [fonts, ...extra],
    expected,
    prepare: async () => [[await example()], ...extra.map((field) => field.sample)],
    run: async ([file, ...values]) => {
      if (!Array.isArray(file)) invalid()
      const raw = new Uint8Array(await file[0].arrayBuffer())
      return run(parser(raw), values as string[], raw)
    },
  }
}
function makeFontFile(bytes: Uint8Array, format: string, message: string) {
  const name = 'open-kit-font.' + format
  return {
    text: message,
    file: {
      name,
      blob: new Blob([Uint8Array.from(bytes)], {
        type:
          format === 'otf'
            ? 'font/otf'
            : format === 'woff2'
              ? 'font/woff2'
              : format === 'woff'
                ? 'font/woff'
                : 'font/ttf',
      }),
    },
  }
}
const metrics = (font: Font) => ({
  font: font.fullName,
  unitsPerEm: font.unitsPerEm,
  ascent: font.ascent,
  descent: font.descent,
})
function glyphDisplay(font: Font, value: string, name: string) {
  if (![...value].length || [...value].length > 100) invalid()
  const run = font.layout(value),
    em = font.unitsPerEm,
    scale = 58 / em
  const width = Math.max(130, Math.min(6000, Math.ceil(run.advanceWidth * scale + 40)))
  let cursor = 20
  const paths = run.glyphs
    .map((glyph, i) => {
      const pos = run.positions[i]
      const code =
        '<path d="' +
        escapeMarkup(glyph.path.toSVG()) +
        '" transform="translate(' +
        (cursor + pos.xOffset * scale) +
        ' ' +
        (80 - pos.yOffset * scale) +
        ') scale(' +
        scale +
        ' ' +
        -scale +
        ')"/>'
      cursor += pos.xAdvance * scale
      return code
    })
    .join('')
  return {
    ...svg(
      '<rect width="100%" height="100%" fill="#fff"/><path d="M10 80H' +
        (width - 10) +
        '" stroke="#bbb"/><g fill="#20212a">' +
        paths +
        '</g>',
      width,
      108,
      name,
    ),
    text: asJson(metrics(font)),
  }
}
function getView(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}
const pad = (size: number) => (size + 3) & ~3
const trustedFlavor = (flavor: number) => flavor === 0x00010000 || flavor === 0x4f54544f
function woffToSfnt(input: Uint8Array) {
  const view = getView(input),
    flavor = view.getUint32(4),
    count = view.getUint16(12),
    size = view.getUint32(16)
  if (
    !trustedFlavor(flavor) ||
    !count ||
    count > 200 ||
    44 + count * 20 > input.length ||
    size < 12 + count * 16 ||
    size > 16 * 1024 ** 2
  )
    invalid()
  const out = new Uint8Array(size),
    head = getView(out)
  const exponent = Math.floor(Math.log2(count)),
    search = 16 * 2 ** exponent
  head.setUint32(0, flavor)
  head.setUint16(4, count)
  head.setUint16(6, search)
  head.setUint16(8, exponent)
  head.setUint16(10, 16 * count - search)
  let byte = 12 + count * 16,
    adjustment = -1
  for (let i = 0; i < count; i++) {
    const row = 44 + i * 20,
      tag = view.getUint32(row),
      from = view.getUint32(row + 4),
      packed = view.getUint32(row + 8),
      length = view.getUint32(row + 12),
      checksum = view.getUint32(row + 16)
    if (from + packed > input.length || packed > length || byte + pad(length) > size) invalid()
    const raw = input.subarray(from, from + packed)
    const table = packed === length ? raw : unzlibSync(raw, { out: new Uint8Array(length) })
    if (table.length !== length) invalid()
    const index = 12 + i * 16
    head.setUint32(index, tag)
    head.setUint32(index + 4, checksum)
    head.setUint32(index + 8, byte)
    head.setUint32(index + 12, length)
    out.set(table, byte)
    if (tag === 0x68656164 && length >= 12) adjustment = byte + 8
    byte += pad(length)
  }
  if (byte !== size || adjustment < 0) invalid()
  head.setUint32(adjustment, 0)
  let sum = 0
  for (let i = 0; i < size; i += 4) sum = (sum + head.getUint32(i)) >>> 0
  head.setUint32(adjustment, (0xb1b0afba - sum) >>> 0)
  return out
}
function sfntToWoff(input: Uint8Array) {
  const view = getView(input),
    flavor = view.getUint32(0),
    count = view.getUint16(4)
  if (!trustedFlavor(flavor) || !count || count > 200 || 12 + count * 16 > input.length) invalid()
  const tables = Array.from({ length: count }, (_, i) => {
    const index = 12 + i * 16,
      tag = view.getUint32(index),
      checksum = view.getUint32(index + 4),
      offset = view.getUint32(index + 8),
      size = view.getUint32(index + 12)
    if (offset + size > input.length) invalid()
    const data = input.subarray(offset, offset + size),
      compressed = zlibSync(data)
    return { tag, checksum, size, data: compressed.length < size ? compressed : data }
  })
  const out = new Uint8Array(44 + 20 * count + tables.reduce((size, item) => size + pad(item.data.length), 0))
  const header = getView(out)
  header.setUint32(0, 0x774f4646)
  header.setUint32(4, flavor)
  header.setUint32(8, out.length)
  header.setUint16(12, count)
  header.setUint32(16, 12 + 16 * count + tables.reduce((size, item) => size + pad(item.size), 0))
  header.setUint16(20, 1)
  let offset = 44 + 20 * count
  for (const [i, item] of tables.entries()) {
    const row = 44 + 20 * i
    header.setUint32(row, item.tag)
    header.setUint32(row + 4, offset)
    header.setUint32(row + 8, item.data.length)
    header.setUint32(row + 12, item.size)
    header.setUint32(row + 16, item.checksum)
    out.set(item.data, offset)
    offset += pad(item.data.length)
  }
  return out
}
function sfntTables(raw: Uint8Array) {
  const header = getView(raw)
  const count = header.getUint16(4)
  if (count < 1 || count > 200 || 12 + count * 16 > raw.length) invalid()
  const result = new Map<string, Uint8Array>()
  for (let i = 0; i < count; i++) {
    const address = 12 + i * 16
    const label = String.fromCharCode(...raw.subarray(address, address + 4))
    const offset = header.getUint32(address + 8),
      size = header.getUint32(address + 12)
    if (result.has(label) || offset + size > raw.length) invalid()
    result.set(label, raw.slice(offset, offset + size))
  }
  return result
}
function encodingTable(points: [number, number][]) {
  const bytes = new Uint8Array(28 + points.length * 12),
    view = getView(bytes)
  view.setUint16(2, 1)
  view.setUint16(4, 3)
  view.setUint16(6, 10)
  view.setUint32(8, 12)
  view.setUint16(12, 12)
  view.setUint32(16, bytes.length - 12)
  view.setUint32(24, points.length)
  for (const [i, [point, index]] of points.entries()) {
    const offset = 28 + i * 12
    view.setUint32(offset, point)
    view.setUint32(offset + 4, point)
    view.setUint32(offset + 8, index)
  }
  return bytes
}
function checksum(bytes: Uint8Array) {
  const padded = new Uint8Array(pad(bytes.length))
  padded.set(bytes)
  const view = getView(padded)
  let sum = 0
  for (let i = 0; i < padded.length; i += 4) sum = (sum + view.getUint32(i)) >>> 0
  return sum
}
function sfntPackage(tables: Map<string, Uint8Array>) {
  const count = tables.size
  const out = new Uint8Array(12 + count * 16 + [...tables.values()].reduce((sum, t) => sum + pad(t.length), 0))
  const view = getView(out),
    exponent = Math.floor(Math.log2(count)),
    search = 16 * 2 ** exponent
  view.setUint32(0, 0x00010000)
  view.setUint16(4, count)
  view.setUint16(6, search)
  view.setUint16(8, exponent)
  view.setUint16(10, 16 * count - search)
  let current = 12 + count * 16,
    adjustment = -1
  const sorted = [...tables.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  for (const [i, [key, data]] of sorted.entries()) {
    if (key === 'head') {
      getView(data).setUint32(8, 0)
      adjustment = current + 8
    }
    const slot = 12 + i * 16
    out.set(new TextEncoder().encode(key), slot)
    view.setUint32(slot + 4, checksum(data))
    view.setUint32(slot + 8, current)
    view.setUint32(slot + 12, data.length)
    out.set(data, current)
    current += pad(data.length)
  }
  if (adjustment < 0) invalid()
  view.setUint32(adjustment, (0xb1b0afba - checksum(out)) >>> 0)
  return out
}
const fontChoices = [
  ['serif', 'System serif', 'خط نظام مذيّل'],
  ['sans-serif', 'System sans serif', 'خط نظام غير مذيّل'],
  ['monospace', 'System monospace', 'خط نظام ثابت العرض'],
] as const
const choices = choice(p('Output format', 'صيغة الإخراج'), [
  ['woff2', 'WOFF2', 'WOFF2'],
  ['woff', 'WOFF', 'WOFF'],
  ['sfnt', 'Original TrueType/OpenType', 'TrueType أو OpenType'],
])
const phrase = f('Preview text', 'نص المعاينة', 'Open Kit')
export const operations: Operation[] = [
  operation(
    544,
    'معاينة زوج خطوط للنص',
    'design',
    [
      phrase,
      { ...choice(p('Heading font', 'خط العنوان'), fontChoices), sample: 'serif' },
      { ...choice(p('Body font', 'خط المتن'), fontChoices), sample: 'sans-serif' },
    ],
    ([value, a, b]) => {
      if ([...value].length > 100) invalid()
      const sample = escapeMarkup(value)
      return {
        ...svg(
          '<rect width="100%" height="100%" fill="#17171c"/><text fill="#fff" x="24" y="70" font-family="' +
            a +
            '" font-size="38">' +
            sample +
            '</text><text fill="#ddd" x="24" y="126" font-family="' +
            b +
            '" font-size="21">' +
            sample +
            '</text>',
          970,
          155,
          'font-pair.svg',
        ),
        text: a + '\n' + b,
      }
    },
    'serif\nsans-serif',
  ),
  load(
    545,
    'عرض أشكال الحروف من ملف الخط',
    [phrase],
    (font, [value]) => glyphDisplay(font, value, 'font-glyphs.svg'),
    /"font": "DejaVu Sans"/,
  ),
  load(
    546,
    'معاينة محاور الخط المتغير',
    [
      phrase,
      block(
        p(
          'Axes adjustments, one per line e.g. wght=700 (empty inspects defaults)',
          'تعديلات المحاور كلٌ في سطر مثل wght=700، اتركها فارغة للافتراضيات',
        ),
        '',
        true,
      ),
    ],
    (font, [value, input]) => {
      const axes = font.variationAxes ?? {}
      const settings: Record<string, number> = Object.create(null)
      for (const line of input.trim().split(/\n/).filter(Boolean)) {
        const match = /^([A-Za-z]{4})\s*=\s*(-?[\d.]+)$/.exec(line.trim())
        const axis = match && axes[match[1]]
        if (!match || !axis)
          invalid('Use a supported four-letter variation axis.', 'استخدم محور تغيير مدعومًا من أربعة أحرف.')
        settings[match[1]] = between(number(match[2]), axis.min, axis.max)
      }
      const view = glyphDisplay(
        Object.keys(settings).length ? font.getVariation(settings) : font,
        value,
        'variable-font.svg',
      )
      return { ...view, text: asJson({ ...metrics(font), axes, settings }) }
    },
    /"axes": \{\}/,
  ),
  load(
    547,
    'فحص تغطية الخط للمحارف المدخلة',
    [f('Text to check', 'النص المطلوب فحصه', 'Ab')],
    (font, [value]) => {
      const points = [...new Set(value)]
      if (points.length > 4000) invalid()
      return asJson({
        checked: points.length,
        missing: points.filter((char) => !font.hasGlyphForCodePoint(char.codePointAt(0)!)),
      })
    },
    '{\n  "checked": 2,\n  "missing": []\n}',
  ),
  {
    number: 548,
    arabic: 'تحويل الخطوط بين WOFF وWOFF2',
    category: 'design',
    fields: [fonts, choices],
    expected: 'Converted to WOFF2',
    prepare: async () => [[await example()], 'woff2'],
    run: async ([selected, target]) => {
      if (!Array.isArray(selected) || typeof target !== 'string' || selected[0].size > 6 * 1024 ** 2) invalid()
      let bytes = new Uint8Array(await selected[0].arrayBuffer()) as Uint8Array
      if (bytes.length < 48) invalid()
      let key = getView(bytes).getUint32(0)
      if (key === 0x774f4632) {
        if (getView(bytes).getUint32(16) > 16 * 1024 ** 2) invalid()
        bytes = await decompress(bytes)
      } else if (key === 0x774f4646) bytes = woffToSfnt(bytes)
      key = getView(bytes).getUint32(0)
      if (!trustedFlavor(key)) invalid()
      const converted = target === 'woff2' ? await compress(bytes) : target === 'woff' ? sfntToWoff(bytes) : bytes
      const ext = target === 'sfnt' ? (key === 0x4f54544f ? 'otf' : 'ttf') : target
      return makeFontFile(converted, ext, 'Converted to ' + ext.toUpperCase())
    },
    verify: async ({ file }) => {
      const value = parser(new Uint8Array(await file!.blob.arrayBuffer()))
      if (!value.hasGlyphForCodePoint(65)) throw new Error('Font conversion lost glyphs')
    },
  },
  {
    ...load(
      549,
      'استخراج مجموعة فرعية من محارف خط TrueType',
      [f('Characters to keep', 'المحارف المراد الاحتفاظ بها', 'OPEN KIT')],
      (font, [value], raw) => {
        if ([...value].length > 3000 || ![0x00010000, 0x74727565].includes(getView(raw).getUint32(0)))
          invalid('Use a TTF file and up to 3,000 characters.', 'استخدم ملف TTF وحتى ٣٠٠٠ محرف.')
        const original = sfntTables(raw)
        const os2 = original.get('OS/2')
        if (os2 && os2.byteLength >= 10 && getView(os2).getUint16(8) & 0x0100)
          invalid('The font embeds a no-subsetting flag.', 'يتضمن الخط علامة تمنع إنشاء مجموعة فرعية.')
        const subset = font.createSubset()
        const include = subset.includeGlyph.bind(subset) as unknown as (
          glyph: ReturnType<Font['glyphForCodePoint']>,
        ) => number
        const points = [...new Set([...value].map((ch) => ch.codePointAt(0)!))]
          .sort((a, b) => a - b)
          .filter((point) => font.hasGlyphForCodePoint(point))
          .map((point): [number, number] => [point, include(font.glyphForCodePoint(point))])
        if (!points.length)
          invalid('No requested character is available in this font.', 'لا يوجد أي محرف مطلوب في هذا الخط.')
        const tables = sfntTables(subset.encode())
        tables.set('cmap', encodingTable(points))
        if (original.has('name')) tables.set('name', original.get('name')!)
        if (os2) tables.set('OS/2', os2)
        const post = new Uint8Array(32)
        getView(post).setUint32(0, 0x00030000)
        tables.set('post', post)
        return makeFontFile(sfntPackage(tables), 'ttf', 'Subset TrueType font')
      },
      'Subset TrueType font',
    ),
    description: p(
      'Keep the requested Unicode characters from a TrueType font. Basic outlines and metrics are preserved. OpenType layout tables are omitted.',
      'احتفظ بمحارف Unicode المطلوبة من خط TrueType مع المخططات والمقاييس الأساسية دون جداول تخطيط OpenType.',
    ),
    verify: async ({ file }) => {
      const font = parser(new Uint8Array(await file!.blob.arrayBuffer()))
      if (!font.hasGlyphForCodePoint(79) || font.hasGlyphForCodePoint(90))
        throw new Error('The subset cmap does not match the requested text')
    },
  },
]
