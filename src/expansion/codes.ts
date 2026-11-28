import QR from 'qrcode'
import { zipSync } from 'fflate'
import { absolute, compactDate, eventText } from './calendar'
import { csv } from './data'
import { qr } from './design'
import { decode } from './image'
import {
  between,
  block,
  choice,
  decimal,
  escapeMarkup,
  files,
  htmlFile,
  integer,
  invalid,
  operation,
  pair,
  svg,
  text,
  type Operation,
  type FieldSpec,
} from './model'

const p = pair
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const n = (en: string, ar: string, sample: number) => decimal(p(en, ar), sample, true)
const input = files(p('PNG or JPEG image', 'صورة PNG أو JPEG'), '.png,.jpg,.jpeg,image/png,image/jpeg')
const resource = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  work: Parameters<typeof operation>[4],
  expected: string,
) => operation(id, ar, 'general', fields, work, expected)
async function png(value: string) {
  return (await qr(value)).file.blob
}
async function fileImage(value: File) {
  return decode(new Uint8Array(await value.arrayBuffer()))
}
function onWhite(image: ReturnType<typeof decode>) {
  const result = image.data.slice()
  for (let i = 0; i < result.length; i += 4) {
    const factor = result[i + 3] / 255
    for (let c = 0; c < 3; c++) result[i + c] = result[i + c] * factor + 255 * (1 - factor)
    result[i + 3] = 255
  }
  return result
}
const correction = choice(p('QR error correction', 'تصحيح أخطاء QR'), [
  ['M', 'M (medium)', 'M (متوسط)'],
  ['L', 'L (low)', 'L (منخفض)'],
  ['Q', 'Q (quartile)', 'Q (ربع)'],
  ['H', 'H (high)', 'H (مرتفع)'],
])

export const operations: Operation[] = [
  {
    number: 552,
    arabic: 'قراءة رمز QR من صورة',
    category: 'general',
    fields: [input],
    expected: 'Open Kit QR fixture',
    description: p('Scan a QR code from a local JPEG or PNG image.', 'اقرأ رمز QR من صورة JPEG أو PNG محلية.'),
    prepare: async () => [[new File([await png('Open Kit QR fixture')], 'qr.png', { type: 'image/png' })]],
    run: async ([selected]) => {
      if (!Array.isArray(selected)) invalid()
      const image = await fileImage(selected[0]),
        { default: read } = await import('jsqr')
      const result = read(onWhite(image), image.width, image.height, { inversionAttempts: 'attemptBoth' })
      if (!result)
        invalid(
          'No readable QR code found. Try an uncropped, sharper image.',
          'لم يُعثر على رمز QR مقروء. جرّب صورة أوضح وغير مقتصة.',
        )
      return result.data
    },
  },
  resource(
    555,
    'إنشاء رمز QR لموعد تقويم',
    [
      f('Event name', 'اسم الموعد', 'Project review'),
      f('Start with ISO UTC offset', 'وقت البدء بإزاحة UTC', '2026-11-28T12:00:00Z'),
      f('End with ISO UTC offset', 'وقت الانتهاء بإزاحة UTC', '2026-11-28T13:00:00Z'),
      f('Event UID', 'معرّف الموعد', 'review@example.com'),
    ],
    ([title, start, end, id]) => {
      const a = absolute(start),
        b = absolute(end)
      if (a >= b || !/^[-.\w@]{1,160}$/.test(id) || !title.trim()) invalid()
      const result = [
        'BEGIN:VEVENT',
        'UID:' + id,
        'DTSTART:' + compactDate(a),
        'DTEND:' + compactDate(b),
        'SUMMARY:' + eventText(title),
        'END:VEVENT',
      ]
      return qr(result.join('\r\n'))
    },
    'BEGIN:VEVENT\r\nUID:review@example.com\r\nDTSTART:20261128T120000Z\r\nDTEND:20261128T130000Z\r\nSUMMARY:Project review\r\nEND:VEVENT',
  ),
  resource(
    559,
    'إنشاء حزمة رموز QR من جدول CSV',
    [
      b(
        'CSV with name,payload headers',
        'CSV يضم رأسَي name,payload',
        'name,payload\nAlpha,https://example.com/a\nBeta,Open Kit',
      ),
    ],
    async ([value]) => {
      const [head, ...rows] = csv(value)
      const nameIndex = head.indexOf('name'),
        valueIndex = head.indexOf('payload')
      if (nameIndex < 0 || valueIndex < 0 || !rows.length || rows.length > 50)
        invalid('Use name,payload headers and 1–50 records.', 'استخدم رأسي name,payload ومن سجل واحد إلى ٥٠ سجلًا.')
      const entries: Record<string, Uint8Array> = Object.create(null)
      for (const row of rows) {
        const name = row[nameIndex]?.trim(),
          payload = row[valueIndex]
        if (
          !name ||
          !payload ||
          row.length !== head.length ||
          !/^[-_A-Za-z0-9]{1,60}$/.test(name) ||
          Object.hasOwn(entries, name + '.png')
        )
          invalid(
            'Use unique alphanumeric names and a nonempty payload.',
            'استخدم أسماء فريدة من الحروف والأرقام ومحتوى غير فارغ.',
          )
        entries[name + '.png'] = new Uint8Array(await (await png(payload)).arrayBuffer())
      }
      return {
        text: Object.keys(entries).join('\n'),
        file: {
          name: 'qr-codes.zip',
          blob: new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], { type: 'application/zip' }),
        },
      }
    },
    'Alpha.png\nBeta.png',
  ),
  resource(
    561,
    'معاينة قابلية قراءة رمز QR بعد حجب الوسط',
    [
      f('QR payload', 'محتوى QR', 'Open Kit'),
      correction,
      n('Center patch width in modules (0 for none)', 'عرض حجب الوسط بالوحدات (٠ يعني عدم الحجب)', 0),
    ],
    async ([payload, level, raw]) => {
      if (new TextEncoder().encode(payload).length > 600) invalid()
      const { modules } = QR.create(payload, { errorCorrectionLevel: level as 'L' | 'M' | 'Q' | 'H' })
      const patch = between(integer(raw), 0, modules.size),
        low = Math.floor((modules.size - patch) / 2),
        high = low + patch
      const step = 6,
        box = (modules.size + 8) * step
      const pixels = new Uint8ClampedArray(box * box * 4).fill(255),
        paths: string[] = []
      for (let y = 0; y < modules.size; y++)
        for (let x = 0; x < modules.size; x++) {
          if (!modules.get(y, x) || (x >= low && x < high && y >= low && y < high)) continue
          const left = (x + 4) * step,
            top = (y + 4) * step
          paths.push('M' + left + ' ' + top + 'h' + step + 'v' + step + 'h-' + step + 'z')
          for (let dy = 0; dy < step; dy++)
            for (let dx = 0; dx < step; dx++) {
              const pos = ((top + dy) * box + left + dx) * 4
              pixels[pos] = pixels[pos + 1] = pixels[pos + 2] = 0
            }
        }
      const { default: decode } = await import('jsqr')
      const matches = decode(pixels, box, box)?.data === payload
      return {
        ...svg(
          '<rect width="' + box + '" height="' + box + '" fill="#fff"/><path d="' + paths.join('') + '" fill="#000"/>',
          box,
          box,
          'qr-with-patch.svg',
        ),
        text: matches ? 'Decoded original payload' : 'The local decoder could not recover the original payload',
      }
    },
    'Decoded original payload',
  ),
  {
    number: 570,
    arabic: 'قراءة الباركود من صورة',
    category: 'general',
    fields: [input],
    expected: 'CODE_128\nOK123',
    prepare: () => [
      [new File([Uint8Array.from(atob(code128Fixture), (c) => c.charCodeAt(0))], 'code128.png', { type: 'image/png' })],
    ],
    run: async ([selected]) => {
      if (!Array.isArray(selected)) invalid()
      const image = await fileImage(selected[0])
      const { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } =
        await import('@zxing/library')
      const pixels = onWhite(image),
        luminance = new Uint8ClampedArray(image.width * image.height)
      for (let i = 0; i < luminance.length; i++)
        luminance[i] = (pixels[i * 4] + 2 * pixels[i * 4 + 1] + pixels[i * 4 + 2]) / 4
      const reader = new MultiFormatReader()
      const options = new Map([[DecodeHintType.TRY_HARDER, true]])
      try {
        const result = reader.decode(
          new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(luminance, image.width, image.height))),
          options,
        )
        return BarcodeFormat[result.getBarcodeFormat()] + '\n' + result.getText()
      } catch {
        return invalid(
          'No readable barcode found. Include the quiet margins on each side.',
          'لم يُعثر على رمز شريطي مقروء. أدرج الهوامش البيضاء على الجانبين.',
        )
      }
    },
  },
  resource(
    571,
    'تحليل حقول GS1 من ترميز الأقواس',
    [f('GS1 using (AI) syntax', 'GS1 بصيغة (المعرّف)', '(01)09506000134352(17)261231(10)LOT10')],
    ([input]) => {
      const values = [...input.matchAll(/\((\d{2,4})\)([^()]*)/g)]
      if (!values.length || values.map((value) => value[0]).join('') !== input)
        invalid('Use (AI)value syntax, e.g. (01)09506000134352.', 'استخدم صيغة (المعرّف)القيمة، مثل (01)09506000134352.')
      const standards: Record<string, { name: string; pattern: RegExp }> = {
        '00': { name: 'SSCC', pattern: /^\d{18}$/ },
        '01': { name: 'GTIN', pattern: /^\d{14}$/ },
        '02': { name: 'Contents GTIN', pattern: /^\d{14}$/ },
        '10': { name: 'Batch or lot', pattern: /^[ -~]{1,20}$/ },
        '11': { name: 'Production date', pattern: /^\d{6}$/ },
        '15': { name: 'Best-before date', pattern: /^\d{6}$/ },
        '17': { name: 'Expiration date', pattern: /^\d{6}$/ },
        '21': { name: 'Serial number', pattern: /^[ -~]{1,20}$/ },
        '30': { name: 'Count', pattern: /^\d{1,8}$/ },
        '37': { name: 'Count of trade items', pattern: /^\d{1,8}$/ },
      }
      return values
        .map(([, id, value]) => {
          const field = Object.hasOwn(standards, id) ? standards[id] : undefined
          if (!field?.pattern.test(value))
            invalid('Unknown GS1 identifier or invalid length: ' + id, 'معرّف GS1 غير معروف أو طول غير صالح: ' + id)
          if (['00', '01', '02'].includes(id)) {
            const sum = [...value].reverse().reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0)
            if (sum % 10) invalid('GS1 checksum does not match.', 'رقم تحقق GS1 غير مطابق.')
          }
          if (
            ['11', '15', '17'].includes(id) &&
            !(Number(value.slice(2, 4)) >= 1 && Number(value.slice(2, 4)) <= 12 && Number(value.slice(4, 6)) <= 31)
          )
            invalid()
          return id + ' · ' + field.name + ': ' + value
        })
        .join('\n')
    },
    '01 · GTIN: 09506000134352\n17 · Expiration date: 261231\n10 · Batch or lot: LOT10',
  ),
  resource(
    573,
    'إنشاء ورقة ملصقات باركود Code 128',
    [b('Payloads, one per line', 'محتوى واحد لكل سطر', 'OPEN-01\nOPEN-02'), n('Columns', 'الأعمدة', 2)],
    async ([input, num]) => {
      const entries = input
          .split(/\r?\n/)
          .map((value) => value.trim())
          .filter(Boolean),
        columns = between(integer(num), 1, 5)
      if (!entries.length || entries.length > 120 || entries.some((value) => !/^[\x20-\x7e]{1,40}$/.test(value)))
        invalid()
      const { toSVG } = await import('bwip-js/generic')
      const labels = entries
        .map(
          (code) =>
            '<section style="break-inside:avoid;border:1px dotted #777;padding:3mm;text-align:center">' +
            toSVG({ bcid: 'code128', text: code, scale: 2, height: 9, includetext: false }).replace(
              '<svg ',
              '<svg style="width:100%;max-height:16mm" ',
            ) +
            '<div>' +
            escapeMarkup(code) +
            '</div></section>',
        )
        .join('')
      return {
        ...htmlFile(
          '<div style="display:grid;grid-template-columns:repeat(' +
            columns +
            ',minmax(0,1fr));gap:4mm">' +
            labels +
            '</div>',
          'Barcode labels',
          'barcode-labels.html',
        ),
        text: entries.length + ' labels',
      }
    },
    '2 labels',
  ),
]

// Code 128 fixture generated for OPEN KIT tests.
const code128Fixture =
  'iVBORw0KGgoAAAANSUhEUgAAAWIAAAD9AQAAAACuYED1AAAAd0lEQVR42u3asQ2DUBBEwfuIgJAGkNwGGTXRATRATVeKpV8BGQGCFrAjy5oXT7Txliuel018Ek3/v866R73Ke85YxrM5hj5fW1eXaeiPdo0ypwVpmqZpmqZpmqZpmqZpmqZpmqZpmqZpmqZpmqbp39HFc5Smv9I3Dl0U5KA5KAgAAAAASUVORK5CYII='
