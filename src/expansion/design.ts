import QR from 'qrcode'
import {
  aboveZero,
  asJson,
  between,
  block,
  calculation,
  choice,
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
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const b = (en: string, ar: string, sample: string, empty = false) => block(p(en, ar), sample, empty)
const n = (en: string, ar: string, sample: number, int = false) => decimal(p(en, ar), sample, int)
const color = (en: string, ar: string, hex: string) => ({ label: p(en, ar), kind: 'color' as const, sample: hex })
const fg = (sample: string) => color('Foreground color', 'لون النص', sample)
const bg = (sample: string) => color('Background color', 'لون الخلفية', sample)
const design = (id: number, ar: string, fields: FieldSpec[], run: Parameters<typeof operation>[4], expected: string) =>
  operation(id, ar, 'design', fields, run, expected)
const dev = (id: number, ar: string, fields: FieldSpec[], run: Parameters<typeof operation>[4], expected: string) =>
  operation(id, ar, 'developer', fields, run, expected)
const general = (id: number, ar: string, fields: FieldSpec[], run: Parameters<typeof operation>[4], expected: string) =>
  operation(id, ar, 'general', fields, run, expected)

type RGB = [number, number, number]
function hexColor(value: string): RGB {
  const normalized = value.trim().toLowerCase().replace(/^#/, '')
  if (!/^(?:[a-f\d]{3}|[a-f\d]{6})$/.test(normalized)) invalid('Enter a valid HEX color.', 'أدخل لون HEX صالحًا.')
  return (
    normalized.length === 3
      ? [...normalized].map((char) => parseInt(char + char, 16))
      : normalized.match(/../g)!.map((value) => parseInt(value, 16))
  ) as RGB
}
function toHex(rgb: RGB) {
  return (
    '#' +
    rgb
      .map((x) =>
        Math.round(Math.max(0, Math.min(255, x)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
function linear(x: number) {
  const channel = x / 255
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}
function luminance(c: RGB) {
  const [r, g, b] = c.map(linear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: RGB, b: RGB) {
  const x = luminance(a),
    y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
function hsl(c: RGB) {
  const [r, g, b] = c.map((x) => x / 255)
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    diff = max - min
  const light = (max + min) / 2
  if (!diff) return [0, 0, light * 100]
  const hue = diff === 0 ? 0 : max === r ? (g - b) / diff : max === g ? 2 + (b - r) / diff : 4 + (r - g) / diff
  return [(60 * hue + 360) % 360, (diff / (1 - Math.abs(2 * light - 1))) * 100, light * 100]
}
function cssColor(value: string): RGB {
  if (/^#?[a-f\d]{3}(?:[a-f\d]{3})?$/i.test(value.trim())) return hexColor(value)
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(value)
  if (rgb) return rgb.slice(1).map((x) => between(integer(x), 0, 255)) as RGB
  const css = /^hsl\(\s*([+-]?\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%\s*\)$/i.exec(value)
  if (!css) invalid('Use #HEX, rgb(r,g,b), or hsl(h,s%,l%).', 'استخدم HEX أو rgb أو hsl.')
  const hue = (((number(css[1]) % 360) + 360) % 360) / 60
  const sat = between(number(css[2]), 0, 100) / 100,
    light = between(number(css[3]), 0, 100) / 100
  const a = (1 - Math.abs(2 * light - 1)) * sat
  const middle = a * (1 - Math.abs((hue % 2) - 1))
  const rgbOptions = [
    [a, middle, 0],
    [middle, a, 0],
    [0, a, middle],
    [0, middle, a],
    [middle, 0, a],
    [a, 0, middle],
  ]
  return rgbOptions[Math.floor(hue)].map((value) => Math.round((value + light - a / 2) * 255)) as RGB
}
function colors(value: string) {
  return itemList(value).map(hexColor)
}
function swatches(colors: RGB[]) {
  if (!colors.length || colors.length > 50) invalid('Use 1–50 color values.', 'استخدم من قيمة لون واحدة إلى ٥٠ قيمة.')
  const width = 540
  const bands = colors
    .map((color, i) => {
      const sym = toHex(color),
        y = 36 * i
      const ink = contrast(color, [0, 0, 0]) >= contrast(color, [255, 255, 255]) ? '#000' : '#fff'
      return `<rect x="0" y="${y}" width="${width}" height="36" fill="${sym}"/><text x="12" y="${y + 23}" font-family="monospace" font-size="16" fill="${ink}">${sym}</text>`
    })
    .join('')
  return { ...svg(bands, width, 36 * colors.length, 'swatches.svg'), text: colors.map(toHex).join('\n') }
}
function tokenName(input: string) {
  return input
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z\d]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
function safeWebUrl(input: string) {
  const url = new URL(input)
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password)
    invalid('Use an HTTP(S) URL without credentials.', 'استخدم عنوان HTTP أو HTTPS دون بيانات اعتماد.')
  return url.href
}
function attr(name: string, value: string, prop = 'property') {
  return '<meta ' + prop + '="' + name + '" content="' + escapeMarkup(value) + '">'
}
function qrEscape(value: string) {
  return value.replace(/[\\;,":]/g, (char) => '\\' + char)
}
export async function qr(payload: string) {
  if (new TextEncoder().encode(payload).length > 1200)
    invalid('Use QR content under 1,200 bytes.', 'استخدم محتوى QR بأقل من ١٢٠٠ بايت.')
  const uri = await QR.toDataURL(payload, { errorCorrectionLevel: 'M', width: 420, margin: 4 })
  const data = Uint8Array.from(atob(uri.split(',')[1]), (char) => char.charCodeAt(0))
  return { text: payload, file: { name: 'qr-code.png', blob: new Blob([data], { type: 'image/png' }) }, preview: true }
}
const qrTool = (id: number, ar: string, fields: FieldSpec[], payload: (items: string[]) => string, expected: string) =>
  general(id, ar, fields, (values) => qr(payload(values)), expected)
const barcodeTool = (id: number, ar: string, encoder: string, sample: string) =>
  general(
    id,
    ar,
    [f('Barcode payload', 'محتوى الرمز الشريطي', sample)],
    async ([value]) => {
      if (value.length > 1024) invalid('Use up to 1,024 characters.', 'استخدم حتى ١٠٢٤ محرفًا.')
      const { toSVG } = await import('bwip-js/generic')
      const result = toSVG({ bcid: encoder, text: value, scale: 3, includetext: true })
      return { ...outputFile(result, encoder + '.svg', 'image/svg+xml', true), text: encoder + ' · ' + value }
    },
    encoder + ' · ' + sample,
  )
function vEscape(value: string) {
  return value.replace(/[\\;,]/g, (char) => '\\' + char).replace(/\r?\n/g, '\\n')
}
function table(header: string[], rows: string[][]) {
  const columns = (cells: string[], tag: string) =>
    '<tr>' + cells.map((cell) => '<' + tag + '>' + escapeMarkup(cell) + '</' + tag + '>').join('') + '</tr>'
  return (
    '<table border="1" cellpadding="8"><thead>' +
    columns(header, 'th') +
    '</thead><tbody>' +
    rows.map((row) => columns(row, 'td')).join('') +
    '</tbody></table>'
  )
}
function emptyGrid(header: string[], count: string) {
  return table(
    header,
    Array.from({ length: between(integer(count), 1, 100) }, () => header.map(() => ' ')),
  )
}
function printable(
  id: number,
  ar: string,
  title: string,
  fields: FieldSpec[],
  body: (values: string[]) => string,
  name: string,
) {
  return operation(
    id,
    ar,
    'business',
    fields,
    (values) => ({ ...htmlFile(body(values), title, name + '.html'), text: title + ' · HTML ready to print' }),
    title + ' · HTML ready to print',
    p(
      title + '. Download the completed document and print it or save it as PDF.',
      ar + '. نزّل المستند المكتمل واطبعه أو احفظه بصيغة PDF.',
    ),
  )
}
const count = n('Blank rows', 'الصفوف الفارغة', 3, true)
const name = (value: string) => f('Name', 'الاسم', value)
const title = (value: string) => f('Title', 'العنوان', value)
const link = (value: string) => f('Full HTTP(S) URL', 'عنوان HTTP أو HTTPS كاملاً', value)
function codePointCount(value: string) {
  return [...value].length
}
const paletteField = (value: string) => b('One HEX color per line', 'لون HEX واحد لكل سطر', value)

export const operations: Operation[] = [
  design(
    184,
    'إنشاء إطارات حركة CSS',
    [
      f('Animation name', 'اسم الحركة', 'fade'),
      n('Starting opacity (0–1)', 'العتامة الابتدائية (٠–١)', 0),
      n('Ending opacity (0–1)', 'العتامة النهائية (٠–١)', 1),
    ],
    ([name, a, b]) => {
      if (!/^[a-z_][\w-]{0,63}$/i.test(name)) invalid()
      return (
        '@keyframes ' +
        name +
        ' {\n  from { opacity: ' +
        format(between(number(a), 0, 1)) +
        '; }\n  to { opacity: ' +
        format(between(number(b), 0, 1)) +
        '; }\n}'
      )
    },
    '@keyframes fade {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}',
  ),
  design(
    185,
    'تحرير منحنى التسهيل في CSS',
    [
      n('First control x (0–1)', 'س التحكم الأول (٠–١)', 0.25),
      n('First control y', 'ص التحكم الأول', 0.1),
      n('Second control x (0–1)', 'س التحكم الثاني (٠–١)', 0.25),
      n('Second control y', 'ص التحكم الثاني', 1),
    ],
    ([a, b, c, d]) => {
      const values = [
        between(number(a), 0, 1),
        between(number(b), -4, 4),
        between(number(c), 0, 1),
        between(number(d), -4, 4),
      ]
      return 'cubic-bezier(' + values.map((x) => format(x)).join(', ') + ')'
    },
    'cubic-bezier(0.25, 0.1, 0.25, 1)',
  ),
  design(
    476,
    'التحقق من تباين لون النص',
    [fg('#000000'), bg('#ffffff')],
    ([f, b]) => {
      const ratio = contrast(hexColor(f), hexColor(b))
      return (
        ratio.toFixed(2) +
        ':1\nAA normal text: ' +
        (ratio >= 4.5 ? 'Pass' : 'Fail') +
        '\nAAA normal text: ' +
        (ratio >= 7 ? 'Pass' : 'Fail')
      )
    },
    '21.00:1\nAA normal text: Pass\nAAA normal text: Pass',
  ),
  design(
    478,
    'معاينة الوضوح بالتدرّج الرمادي',
    [fg('#ff0000'), bg('#ffffff')],
    ([a, b]) => {
      function neutral(value: string): RGB {
        const l = luminance(hexColor(value))
        const gray = (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) * 255
        return [gray, gray, gray]
      }
      return swatches([neutral(a), neutral(b)])
    },
    '#7f7f7f\n#ffffff',
  ),
  design(
    479,
    'التحقق من حجم هدف اللمس',
    [n('Width (CSS pixels)', 'العرض (بكسلات CSS)', 44), n('Height (CSS pixels)', 'الارتفاع (بكسلات CSS)', 34)],
    ([w, h]) => {
      const minimum = Math.min(between(number(w), 0, 50000), between(number(h), 0, 50000))
      return (
        '24 px minimum: ' + (minimum >= 24 ? 'Met' : 'Below') + '\n44 px target: ' + (minimum >= 44 ? 'Met' : 'Below')
      )
    },
    '24 px minimum: Met\n44 px target: Below',
  ),
  design(
    493,
    'فحص الحد الأدنى لتباعد الأسطر',
    [n('Font size (px)', 'حجم الخط (بكسل)', 16), n('Line height (px)', 'ارتفاع السطر (بكسل)', 24)],
    ([font, line]) => {
      const ratio = aboveZero(number(line)) / aboveZero(number(font))
      return format(ratio) + '× font size\n1.5× target: ' + (ratio >= 1.5 ? 'Met' : 'Below')
    },
    '1.5× font size\n1.5× target: Met',
  ),
  design(
    501,
    'منتقي الألوان',
    [color('Pick a color', 'اختر لونًا', '#8b2348')],
    ([value]) => {
      const rgb = hexColor(value)
      return { ...swatches([rgb]), text: toHex(rgb) + '\nrgb(' + rgb.join(', ') + ')' }
    },
    '#8b2348\nrgb(139, 35, 72)',
  ),
  design(
    503,
    'إنشاء تدرّج CSS',
    [
      color('Start color', 'لون البداية', '#881337'),
      color('End color', 'لون النهاية', '#ffffff'),
      n('Angle (degrees)', 'الزاوية بالدرجات', 90),
    ],
    ([a, b, rotation]) => {
      return (
        'background: linear-gradient(' +
        format(number(rotation)) +
        'deg, ' +
        toHex(hexColor(a)) +
        ', ' +
        toHex(hexColor(b)) +
        ');'
      )
    },
    'background: linear-gradient(90deg, #881337, #ffffff);',
  ),
  design(
    504,
    'تحويل الألوان بين HEX وRGB وHSL',
    [f('CSS color', 'لون CSS', 'rgb(255, 0, 0)')],
    ([value]) => {
      const rgb = cssColor(value)
      const [h, s, l] = hsl(rgb)
      return (
        toHex(rgb) + '\nrgb(' + rgb.join(', ') + ')\nhsl(' + format(h) + ', ' + format(s) + '%, ' + format(l) + '%)'
      )
    },
    '#ff0000\nrgb(255, 0, 0)\nhsl(0, 100%, 50%)',
  ),
  design(
    506,
    'إنشاء تفتيح وتظليل للون',
    [color('Base color', 'اللون الأساسي', '#808080'), n('Amount (%)', 'النسبة (٪)', 50)],
    ([value, amount]) => {
      const rgb = hexColor(value),
        mix = between(number(amount), 0, 100) / 100
      return swatches([rgb.map((c) => (1 - mix) * c) as RGB, rgb, rgb.map((c) => c + (255 - c) * mix) as RGB])
    },
    '#404040\n#808080\n#c0c0c0',
  ),
  design(
    509,
    'استخراج لوحة ألوان HEX من CSS',
    [b('CSS source', 'شيفرة CSS', ':root { --nav: #808080; --text: #111; }')],
    ([value]) => {
      const all = [...value.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/#([a-f\d]{6}|[a-f\d]{3})(?![a-f\d])/gi)].map(
        (match) => toHex(hexColor(match[0])),
      )
      const unique = [...new Set(all)]
      if (!unique.length) invalid('No HEX colors found.', 'لم يُعثر على ألوان HEX.')
      return swatches(unique.map(hexColor))
    },
    '#808080\n#111111',
  ),
  design(
    511,
    'اقتراح أسماء رموز الألوان',
    [f('Component or system name', 'اسم المكوّن أو النظام', 'Header'), f('Color role', 'دور اللون', 'Primary Text')],
    ([group, role]) => {
      const key = [tokenName(group), tokenName(role)].filter(Boolean).join('-')
      if (!key || key.length > 100) invalid()
      return '--color-' + key
    },
    '--color-header-primary-text',
  ),
  design(
    512,
    'تصدير رموز التصميم إلى متغيرات CSS',
    [b('JSON object of string or number tokens', 'كائن JSON لقيم نصية أو رقمية', '{"text":"#111","spacing":8}')],
    ([input]) => {
      const raw: unknown = JSON.parse(input)
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) invalid()
      const tokens = Object.entries(raw)
      if (!tokens.length || tokens.length > 500) invalid()
      const names = new Set<string>()
      const declarations = tokens.map(([name, value]) => {
        const key = tokenName(name)
        if (
          !key ||
          names.has(key) ||
          !['number', 'string'].includes(typeof value) ||
          /[{};<>\r\n\\]/.test(String(value))
        )
          invalid('Use distinct names and simple CSS values.', 'استخدم أسماء فريدة وقيم CSS بسيطة.')
        names.add(key)
        return '  --' + key + ': ' + value + ';'
      })
      return outputFile(':root {\n' + declarations.join('\n') + '\n}', 'tokens.css', 'text/css')
    },
    ':root {\n  --text: #111;\n  --spacing: 8;\n}',
  ),
  design(
    513,
    'معاينة الألوان في الوضعين الفاتح والداكن',
    [
      color('Light surface', 'سطح الوضع الفاتح', '#ffffff'),
      color('Light text', 'نص الوضع الفاتح', '#111111'),
      color('Dark surface', 'سطح الوضع الداكن', '#111111'),
      color('Dark text', 'نص الوضع الداكن', '#ffffff'),
    ],
    ([a, b, c, d]) => {
      const all = [a, b, c, d].map(hexColor)
      const names = all.map(toHex)
      const output = svg(
        `<rect width="270" height="140" fill="${names[0]}"/><rect x="270" width="270" height="140" fill="${names[2]}"/><text x="24" y="80" font-family="sans-serif" font-size="24" fill="${names[1]}">Light theme</text><text x="294" y="80" font-family="sans-serif" font-size="24" fill="${names[3]}">Dark theme</text>`,
        540,
        140,
        'themes.svg',
      )
      return {
        ...output,
        text:
          'Light: ' + contrast(all[0], all[1]).toFixed(2) + ':1\nDark: ' + contrast(all[2], all[3]).toFixed(2) + ':1',
      }
    },
    'Light: 18.88:1\nDark: 18.88:1',
  ),
  design(
    514,
    'إنشاء ورقة عينات ألوان',
    [paletteField('#883355\n#dfbc7b\n#121314')],
    ([value]) => swatches(colors(value)),
    '#883355\n#dfbc7b\n#121314',
  ),
  design(
    517,
    'حساب نتيجة شفافية لون فوق خلفية',
    [fg('#000000'), bg('#ffffff'), n('Foreground opacity (0–1)', 'عتامة اللون الأمامي (٠–١)', 0.5)],
    ([a, b, o]) => {
      const [front, back] = [a, b].map(hexColor),
        alpha = between(number(o), 0, 1)
      return swatches([front.map((value, i) => alpha * value + (1 - alpha) * back[i]) as RGB])
    },
    '#808080',
  ),
  design(
    518,
    'اختيار لون نص أسود أو أبيض بأفضل تباين',
    [bg('#121212')],
    ([value]) => {
      const color = hexColor(value),
        black: RGB = [0, 0, 0],
        white: RGB = [255, 255, 255]
      const chosen = contrast(color, black) > contrast(color, white) ? black : white
      return { ...swatches([color, chosen]), text: toHex(chosen) + ' · ' + contrast(color, chosen).toFixed(2) + ':1' }
    },
    '#ffffff · 18.73:1',
  ),
  design(
    519,
    'إنشاء تدرّج رمادي محايد',
    [n('Number of levels', 'عدد المستويات', 3, true)],
    ([value]) => {
      const steps = between(integer(value), 2, 25)
      return swatches(
        Array.from({ length: steps }, (_, i) => {
          const l = (255 * i) / (steps - 1)
          return [l, l, l]
        }),
      )
    },
    '#000000\n#808080\n#ffffff',
  ),
  design(
    521,
    'إنشاء ظل صندوق CSS',
    [
      n('Horizontal offset (px)', 'الإزاحة الأفقية (بكسل)', 0),
      n('Vertical offset (px)', 'الإزاحة الرأسية (بكسل)', 8),
      n('Blur radius (px)', 'التمويه (بكسل)', 14),
      n('Spread (px)', 'الانتشار (بكسل)', 0),
      color('Color', 'اللون', '#111111'),
    ],
    ([x, y, blur, spread, color]) =>
      'box-shadow: ' +
      [number(x), number(y), between(number(blur), 0, 1000), number(spread)].map((n) => format(n) + 'px').join(' ') +
      ' ' +
      toHex(hexColor(color)) +
      ';',
    'box-shadow: 0px 8px 14px 0px #111111;',
  ),
  design(
    522,
    'معاينة استدارة زوايا CSS',
    [
      n('Top left (px)', 'أعلى اليسار (بكسل)', 16),
      n('Top right (px)', 'أعلى اليمين (بكسل)', 0),
      n('Bottom right (px)', 'أسفل اليمين (بكسل)', 16),
      n('Bottom left (px)', 'أسفل اليسار (بكسل)', 0),
    ],
    (values) => {
      const [tl, tr, br, bl] = values.map((v) => between(number(v), 0, 60))
      const preview = svg(
        `<path d="M${tl + 10} 10H${290 - tr}Q290 10 290 ${10 + tr}V${150 - br}Q290 150 ${290 - br} 150H${10 + bl}Q10 150 10 ${150 - bl}V${10 + tl}Q10 10 ${10 + tl} 10Z" fill="#881337"/>`,
        300,
        160,
        'corners.svg',
      )
      return { ...preview, text: 'border-radius: ' + [tl, tr, br, bl].map((v) => format(v) + 'px').join(' ') + ';' }
    },
    'border-radius: 16px 0px 16px 0px;',
  ),
  design(
    523,
    'تحرير نقاط قص CSS',
    [b('x,y percent pairs, one per line', 'أزواج النسب س وص في كل سطر', '50,0\n100,100\n0,100')],
    ([input]) => {
      const points = itemList(input).map((line) => numbers(line))
      if (points.length < 3 || points.length > 100 || points.some((point) => point.length !== 2)) invalid()
      return (
        'clip-path: polygon(' +
        points.map((point) => point.map((v) => format(between(v, 0, 100)) + '%').join(' ')).join(', ') +
        ');'
      )
    },
    'clip-path: polygon(50% 0%, 100% 100%, 0% 100%);',
  ),
  design(
    524,
    'معاينة تحويلات CSS',
    [
      n('Rotate (deg)', 'الدوران بالدرجات', 30),
      n('Scale', 'عامل المقياس', 1.2),
      n('Horizontal translation (px)', 'الإزاحة الأفقية بالبكسل', 10),
    ],
    ([a, b, c]) => {
      const angle = number(a),
        scale = between(number(b), 0.1, 3),
        x = between(number(c), -50, 50)
      return {
        ...svg(
          `<rect width="300" height="160" fill="#fff"/><g transform="translate(${150 + x} 80) rotate(${angle}) scale(${scale})"><rect x="-36" y="-22" width="72" height="44" fill="#881337"/></g>`,
          300,
          160,
          'transform.svg',
        ),
        text:
          'transform: translateX(' + format(x) + 'px) rotate(' + format(angle) + 'deg) scale(' + format(scale) + ');',
      }
    },
    'transform: translateX(10px) rotate(30deg) scale(1.2);',
  ),
  design(
    525,
    'إنشاء خلفية CSS منقّطة',
    [
      fg('#881337'),
      bg('#ffffff'),
      n('Repeat step (px)', 'مسافة التكرار (بكسل)', 16, true),
      n('Dot radius (px)', 'نصف قطر النقطة (بكسل)', 2),
    ],
    ([a, b, gap, size]) => {
      const step = between(integer(gap), 2, 300),
        radius = between(number(size), 0.1, step / 2)
      return (
        'background-color: ' +
        toHex(hexColor(b)) +
        ';\nbackground-image: radial-gradient(' +
        toHex(hexColor(a)) +
        ' ' +
        format(radius) +
        'px, transparent ' +
        format(radius) +
        'px);\nbackground-size: ' +
        step +
        'px ' +
        step +
        'px;'
      )
    },
    'background-color: #ffffff;\nbackground-image: radial-gradient(#881337 2px, transparent 2px);\nbackground-size: 16px 16px;',
  ),
  design(
    531,
    'إنشاء نمط شرطات لحدود SVG',
    [n('Dash length', 'طول الشرطة', 8), n('Gap length', 'طول الفاصل', 4), fg('#881337')],
    ([a, b, c]) => {
      const dash = format(between(number(a), 0.1, 1000)),
        gap = format(between(number(b), 0.1, 1000))
      return {
        ...svg(
          `<path d="M10 35H430" stroke="${toHex(hexColor(c))}" stroke-width="4" stroke-dasharray="${dash} ${gap}"/>`,
          440,
          70,
          'dash.svg',
        ),
        text: 'stroke-dasharray="' + dash + ' ' + gap + '"',
      }
    },
    'stroke-dasharray="8 4"',
  ),
  design(
    537,
    'رسم منحنى بيزيه التكعيبي',
    [
      f('Start x,y', 'نقطة البداية س وص', '20,150'),
      f('Control point 1 x,y', 'نقطة التحكم ١', '80,20'),
      f('Control point 2 x,y', 'نقطة التحكم ٢', '220,20'),
      f('End point x,y', 'نقطة النهاية', '280,150'),
    ],
    (values) => {
      const points = values.map(numbers)
      if (points.some((point) => point.length !== 2 || point.some((v) => v < 0 || v > 300))) invalid()
      const path =
        'M' +
        points[0].join(',') +
        ' C' +
        points
          .slice(1)
          .map((point) => point.join(','))
          .join(' ')
      return {
        ...svg(`<path d="${path}" stroke="#881337" stroke-width="3" fill="none"/>`, 300, 300, 'bezier.svg'),
        text: path,
      }
    },
    'M20,150 C80,20 220,20 280,150',
  ),
  design(
    539,
    'إنشاء شبكة نقاط SVG',
    [
      n('Width (px)', 'العرض بالبكسل', 500, true),
      n('Height (px)', 'الارتفاع بالبكسل', 300, true),
      n('Spacing (px)', 'التباعد بالبكسل', 20, true),
      fg('#881337'),
    ],
    ([x, y, z, color]) => {
      const w = between(integer(x), 10, 2000),
        h = between(integer(y), 10, 2000),
        step = between(integer(z), 4, 200)
      const mark = toHex(hexColor(color))
      return {
        ...svg(
          `<defs><pattern id="dots" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><circle cx="${step / 2}" cy="${step / 2}" r="1.5" fill="${mark}"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#dots)"/>`,
          w,
          h,
          'dot-grid.svg',
        ),
        text: w + ' × ' + h + ' px · spacing ' + step,
      }
    },
    '500 × 300 px · spacing 20',
  ),
  design(
    541,
    'إنشاء مضلع منتظم',
    [n('Sides', 'الأضلاع', 6, true), n('Radius (px)', 'نصف القطر (بكسل)', 100), fg('#881337')],
    ([count, r, color]) => {
      const sides = between(integer(count), 3, 100),
        radius = between(number(r), 1, 500),
        center = radius + 4
      const points = Array.from({ length: sides }, (_, i) => {
        const angle = (i * 2 * Math.PI) / sides - Math.PI / 2
        return format(center + radius * Math.cos(angle)) + ',' + format(center + radius * Math.sin(angle))
      }).join(' ')
      return {
        ...svg(
          `<polygon points="${points}" fill="${toHex(hexColor(color))}"/>`,
          Math.ceil(2 * center),
          Math.ceil(2 * center),
          'polygon.svg',
        ),
        text: sides + ' sides',
      }
    },
    '6 sides',
  ),
  design(
    542,
    'إنشاء سُلّم تباعد للتصميم',
    [
      n('Base spacing (px)', 'التباعد الأساسي بالبكسل', 4),
      f('Multipliers, comma-separated', 'المضاعفات مفصولة بفواصل', '1,2,3,4,6,8'),
    ],
    ([a, b]) =>
      numbers(b)
        .slice(0, 100)
        .map((value, i) => '--space-' + (i + 1) + ': ' + format(aboveZero(number(a)) * aboveZero(value)) + 'px;')
        .join('\n'),
    '--space-1: 4px;\n--space-2: 8px;\n--space-3: 12px;\n--space-4: 16px;\n--space-5: 24px;\n--space-6: 32px;',
  ),
  design(
    543,
    'إنشاء مقياس أحجام الخطوط',
    [
      n('Base size (px)', 'الحجم الأساسي (بكسل)', 16),
      n('Scale ratio', 'النسبة بين المستويات', 1.25),
      n('Number of steps', 'عدد المستويات', 3, true),
    ],
    ([a, b, c]) =>
      Array.from(
        { length: between(integer(c), 1, 20) },
        (_, i) =>
          '--font-size-' +
          (i + 1) +
          ': ' +
          format(between(number(a), 1, 500) * between(number(b), 1, 3) ** i, 6) +
          'px;',
      ).join('\n'),
    '--font-size-1: 16px;\n--font-size-2: 20px;\n--font-size-3: 25px;',
  ),
  qrTool(
    553,
    'إنشاء رمز QR لشبكة Wi-Fi',
    [
      f('Network name (SSID)', 'اسم الشبكة (SSID)', 'Guest'),
      f('Network password', 'كلمة مرور الشبكة', 'open-kit'),
      choice(p('Security', 'الأمان'), [
        ['WPA', 'WPA/WPA2/WPA3 password', 'كلمة مرور WPA/WPA2/WPA3'],
        ['WEP', 'WEP', 'WEP'],
        ['nopass', 'Open network', 'شبكة مفتوحة'],
      ]),
    ],
    ([ssid, password, type]) =>
      'WIFI:T:' +
      type +
      ';S:' +
      qrEscape(ssid) +
      ';' +
      (type === 'nopass' ? '' : 'P:' + qrEscape(password) + ';') +
      ';',
    'WIFI:T:WPA;S:Guest;P:open-kit;;',
  ),
  qrTool(
    554,
    'إنشاء رمز QR لبطاقة اتصال',
    [
      name('Ada Lovelace'),
      f('Telephone', 'الهاتف', '+15551234567'),
      f('Email', 'البريد الإلكتروني', 'ada@example.com'),
    ],
    ([name, phone, email]) =>
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:;' + vEscape(name) + ';;;',
        'FN:' + vEscape(name),
        'TEL:' + vEscape(phone),
        'EMAIL:' + vEscape(email),
        'END:VCARD',
      ].join('\r\n'),
    'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Ada Lovelace;;;\r\nFN:Ada Lovelace\r\nTEL:+15551234567\r\nEMAIL:ada@example.com\r\nEND:VCARD',
  ),
  qrTool(
    556,
    'إنشاء رمز QR لإرسال بريد إلكتروني',
    [f('Email address', 'عنوان البريد الإلكتروني', 'hello@example.com'), f('Subject', 'الموضوع', 'Hello World')],
    ([mail, subject]) => {
      if (!/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(mail)) invalid()
      return 'mailto:' + mail + '?subject=' + encodeURIComponent(subject)
    },
    'mailto:hello@example.com?subject=Hello%20World',
  ),
  qrTool(
    557,
    'إنشاء رمز QR لرسالة SMS',
    [f('Phone number', 'رقم الهاتف', '+15551234567'), f('Message', 'الرسالة', 'Hello')],
    ([phone, message]) => {
      if (!/^\+?\d{3,18}$/.test(phone)) invalid()
      return 'sms:' + phone + '?body=' + encodeURIComponent(message)
    },
    'sms:+15551234567?body=Hello',
  ),
  qrTool(
    558,
    'إنشاء رمز QR لإحداثيات على الخريطة',
    [n('Latitude', 'خط العرض', 24.7), n('Longitude', 'خط الطول', 46.7)],
    ([lat, lon]) => 'geo:' + format(between(number(lat), -90, 90)) + ',' + format(between(number(lon), -180, 180)),
    'geo:24.7,46.7',
  ),
  general(
    560,
    'حساب مقاس طباعة رمز QR',
    [f('Payload', 'المحتوى', 'Hello'), n('Printed module pitch (mm)', 'طول وحدة الرمز في الطباعة (ملم)', 0.5)],
    ([value, pitch]) => {
      if (value.length > 1200) invalid()
      const { size } = QR.create(value, { errorCorrectionLevel: 'M' }).modules
      return (
        size +
        ' × ' +
        size +
        ' modules\nWidth with four-module margins: ' +
        format((size + 8) * between(number(pitch), 0.05, 30)) +
        ' mm'
      )
    },
    '21 × 21 modules\nWidth with four-module margins: 14.5 mm',
  ),
  barcodeTool(562, 'إنشاء رمز Data Matrix', 'datamatrix', 'OPENKIT'),
  barcodeTool(563, 'إنشاء رمز PDF417', 'pdf417', 'OPENKIT'),
  barcodeTool(564, 'إنشاء رمز Aztec', 'azteccode', 'OPENKIT'),
  barcodeTool(565, 'إنشاء رمز Code 128', 'code128', 'OPENKIT'),
  barcodeTool(566, 'إنشاء رمز Code 39', 'code39', 'OPENKIT'),
  barcodeTool(567, 'إنشاء رمز EAN-13', 'ean13', '590123412345'),
  barcodeTool(568, 'إنشاء رمز EAN-8', 'ean8', '1234567'),
  barcodeTool(569, 'إنشاء رمز UPC-A', 'upca', '12345678901'),
  general(
    572,
    'حساب رقم تحقق GS1 للباركود',
    [
      f(
        'GTIN digits without check digit (7, 11, 12 or 13 digits)',
        'أرقام GTIN دون رقم التحقق (٧ أو ١١ أو ١٢ أو ١٣ رقمًا)',
        '590123412345',
      ),
    ],
    ([value]) => {
      if (!/^\d+$/.test(value) || ![7, 11, 12, 13].includes(value.length)) invalid()
      const sum = [...value].reverse().reduce((acc, c, i) => acc + Number(c) * (i % 2 ? 1 : 3), 0)
      const check = (10 - (sum % 10)) % 10
      return 'Check digit: ' + check + '\nComplete code: ' + value + check
    },
    'Check digit: 7\nComplete code: 5901234123457',
  ),
  general(
    574,
    'إنشاء وسوم متسلسلة للأصول',
    [
      f('Prefix', 'البادئة', 'KIT-'),
      n('Starting index', 'رقم البداية', 1, true),
      n('Count', 'العدد', 3, true),
      n('Minimum digits', 'الحد الأدنى للأرقام', 3, true),
    ],
    ([prefix, a, b, c]) => {
      if (prefix.length > 60 || /[\r\n]/.test(prefix)) invalid()
      const start = between(integer(a), 0, 1_000_000),
        count = between(integer(b), 1, 2000),
        width = between(integer(c), 1, 12)
      return outputFile(
        Array.from({ length: count }, (_, i) => prefix + String(start + i).padStart(width, '0')).join('\n'),
        'asset-tags.txt',
        'text/plain',
      )
    },
    'KIT-001\nKIT-002\nKIT-003',
  ),
  printable(
    575,
    'إنشاء ملصق طرد شحن',
    'Shipping box label',
    [
      f('Sender', 'المرسل', 'Open Kit'),
      f('Recipient', 'المستلم', 'Ada'),
      b('Address', 'العنوان', '10 Example Street\nRiyadh'),
      f('Parcel reference', 'مرجع الطرد', 'OK-10'),
    ],
    ([a, b, c, d]) => table(['From', 'To', 'Address', 'Reference'], [[a, b, c, d]]),
    'shipping-label',
  ),
  printable(
    951,
    'إنشاء سيرة ذاتية',
    'Résumé',
    [
      name('Ada Lovelace'),
      f('Professional title', 'المسمى المهني', 'Developer'),
      f('Contact details', 'بيانات التواصل', 'ada@example.com'),
      b('Profile summary', 'ملخص مهني', 'Builds accessible browser utilities.'),
      b('Experience, one entry per line', 'الخبرة، بند في كل سطر', 'Front-end engineer · Example Company'),
      b('Education and skills', 'التعليم والمهارات', 'Computer science; TypeScript'),
    ],
    ([name, role, contact, summary, exp, education]) =>
      '<h2>' +
      escapeMarkup(name) +
      '</h2><p>' +
      escapeMarkup(role) +
      ' · ' +
      escapeMarkup(contact) +
      '</p><h3>Profile</h3><p>' +
      escapeMarkup(summary) +
      '</p><h3>Experience</h3><ul>' +
      itemList(exp)
        .map((x) => '<li>' + escapeMarkup(x) + '</li>')
        .join('') +
      '</ul><h3>Education and skills</h3><p>' +
      escapeMarkup(education) +
      '</p>',
    'resume',
  ),
  printable(
    952,
    'إنشاء تنسيق خطاب تقديم',
    'Cover letter',
    [
      name('Ada Lovelace'),
      f('Addressee', 'المرسل إليه', 'Hiring team'),
      b(
        'Letter paragraphs',
        'فقرات الخطاب',
        'I am applying for the developer position.\nThank you for your consideration.',
      ),
    ],
    ([a, b, c]) =>
      '<p>Dear ' +
      escapeMarkup(b) +
      ',</p>' +
      itemList(c)
        .map((x) => '<p>' + escapeMarkup(x) + '</p>')
        .join('') +
      '<p>Sincerely,<br>' +
      escapeMarkup(a) +
      '</p>',
    'cover-letter',
  ),
  printable(
    953,
    'إنشاء ورقة مراجع مهنية',
    'Professional references',
    [
      name('Ada Lovelace'),
      b(
        'References, one per line: name | role | contact',
        'المراجع، مرجع في كل سطر: الاسم | الدور | التواصل',
        'Lin | Engineer | lin@example.com',
      ),
    ],
    ([a, b]) =>
      '<p>Prepared for ' +
      escapeMarkup(a) +
      '</p>' +
      table(
        ['Name', 'Role', 'Contact'],
        itemList(b).map((row) => {
          const cells = row.split('|').map((x) => x.trim())
          if (cells.length !== 3) invalid()
          return cells
        }),
      ),
    'references',
  ),
  printable(
    954,
    'إنشاء توقيع بريد إلكتروني',
    'Email signature',
    [
      name('Ada Lovelace'),
      f('Role', 'الدور', 'Developer'),
      f('Organization', 'المؤسسة', 'Open Kit'),
      f('Contact email', 'بريد التواصل', 'ada@example.com'),
    ],
    ([name, role, company, email]) =>
      '<p><strong>' +
      escapeMarkup(name) +
      '</strong><br>' +
      escapeMarkup(role) +
      ' · ' +
      escapeMarkup(company) +
      '<br>' +
      escapeMarkup(email) +
      '</p>',
    'email-signature',
  ),
  printable(
    958,
    'إنشاء ورقة تسجيل حضور',
    'Attendance sign-in sheet',
    [title('Workshop'), count],
    ([value, count]) =>
      '<h2>' + escapeMarkup(value) + '</h2>' + emptyGrid(['Name', 'Email', 'Time', 'Signature'], count),
    'attendance',
  ),
  printable(
    959,
    'إنشاء سجل الزوار',
    'Visitor log',
    [title('Office visitors'), count],
    ([value, count]) =>
      '<h2>' +
      escapeMarkup(value) +
      '</h2>' +
      emptyGrid(['Visitor', 'Host', 'Arrival', 'Departure', 'Signature'], count),
    'visitor-log',
  ),
  printable(
    962,
    'إنشاء شهادة تكريم',
    'Award certificate',
    [name('Ada Lovelace'), title('Outstanding service'), f('Issuer', 'الجهة المانحة', 'Open Kit')],
    ([name, award, issuer]) =>
      '<h2>' +
      escapeMarkup(award) +
      '</h2><p>Awarded to <strong>' +
      escapeMarkup(name) +
      '</strong> by ' +
      escapeMarkup(issuer) +
      '.</p>',
    'award',
  ),
  printable(
    968,
    'إنشاء سجل مراجعات مستند',
    'Document revision log',
    [title('Project specification'), count],
    ([value, count]) =>
      '<h2>' + escapeMarkup(value) + '</h2>' + emptyGrid(['Version', 'Date', 'Author', 'Changes'], count),
    'revisions',
  ),
  printable(
    969,
    'إنشاء بطاقة قائمة مراجعة قابلة للطباعة',
    'Checklist card',
    [title('Before launch'), b('Tasks', 'المهام', 'Check links\nVerify exports')],
    ([value, list]) =>
      '<h2>' +
      escapeMarkup(value) +
      '</h2><ul>' +
      itemList(list)
        .map((item) => '<li>☐ ' + escapeMarkup(item) + '</li>')
        .join('') +
      '</ul>',
    'checklist',
  ),
  printable(
    973,
    'إنشاء نموذج سلّم تقييم فارغ',
    'Rubric template',
    [title('Project rubric'), count],
    ([value, count]) =>
      '<h2>' + escapeMarkup(value) + '</h2>' + emptyGrid(['Criterion', 'Description', 'Score', 'Maximum'], count),
    'rubric',
  ),
  dev(
    976,
    'معاينة عنوان الصفحة ووصفها',
    [title('Open Kit'), f('Description', 'الوصف', 'Browser tools.')],
    ([title, description]) =>
      title +
      '\n' +
      description +
      '\nTitle: ' +
      codePointCount(title) +
      ' characters · Description: ' +
      codePointCount(description) +
      ' characters',
    'Open Kit\nBrowser tools.\nTitle: 8 characters · Description: 14 characters',
  ),
  dev(
    978,
    'إنشاء وسوم Open Graph',
    [
      title('Open Kit'),
      f('Description', 'الوصف', 'Browser tools.'),
      link('https://example.com/'),
      f('Image URL (optional)', 'رابط الصورة (اختياري)', '', true),
    ],
    ([title, description, url, image]) =>
      [
        attr('og:type', 'website'),
        attr('og:title', title),
        attr('og:description', description),
        attr('og:url', safeWebUrl(url)),
        ...(image ? [attr('og:image', safeWebUrl(image))] : []),
      ].join('\n'),
    '<meta property="og:type" content="website">\n<meta property="og:title" content="Open Kit">\n<meta property="og:description" content="Browser tools.">\n<meta property="og:url" content="https://example.com/">',
  ),
  dev(
    979,
    'إنشاء وسم الرابط الأساسي',
    [link('https://example.com/tools/')],
    ([value]) => '<link rel="canonical" href="' + escapeMarkup(safeWebUrl(value)) + '">',
    '<link rel="canonical" href="https://example.com/tools/">',
  ),
  dev(
    980,
    'إنشاء وسوم hreflang',
    [
      b(
        'Language tag | absolute URL, one row per language',
        'رمز اللغة | العنوان الكامل، سطر لكل لغة',
        'en | https://example.com/\nar | https://example.com/ar/',
      ),
    ],
    ([input]) =>
      itemList(input)
        .map((row) => {
          const [locale, url, ...extra] = row.split('|').map((x) => x.trim())
          if (!/^(?:x-default|[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3})$/i.test(locale) || !url || extra.length) invalid()
          return (
            '<link rel="alternate" hreflang="' +
            escapeMarkup(locale) +
            '" href="' +
            escapeMarkup(safeWebUrl(url)) +
            '">'
          )
        })
        .join('\n'),
    '<link rel="alternate" hreflang="en" href="https://example.com/">\n<link rel="alternate" hreflang="ar" href="https://example.com/ar/">',
  ),
  dev(
    983,
    'التحقق من صيغة JSON-LD',
    [b('JSON-LD', 'بيانات JSON-LD', '{"@context":"https://schema.org","@type":"WebSite"}')],
    ([value]) => {
      const json = JSON.parse(value)
      if (!json || typeof json !== 'object' || !Object.hasOwn(json, '@context'))
        invalid('Provide a JSON-LD object with @context.', 'أدخل كائن JSON-LD يضم @context.')
      return 'Valid JSON syntax · @context present'
    },
    'Valid JSON syntax · @context present',
  ),
  dev(
    984,
    'إنشاء ملف robots.txt',
    [
      f('User agent', 'وكيل المستخدم', '*'),
      b('Disallowed paths (optional)', 'المسارات المحظورة (اختياري)', '/internal/', true),
      f('Sitemap URL (optional)', 'عنوان خريطة الموقع (اختياري)', 'https://example.com/sitemap.xml', true),
    ],
    ([agent, paths, sitemap]) => {
      if (!/^(?:\*|[\w-]{1,80})$/.test(agent)) invalid()
      const items = itemList(paths)
      if (items.some((item) => !/^\/[^\s#]*$/.test(item))) invalid()
      return outputFile(
        [
          'User-agent: ' + agent,
          ...(items.length ? items.map((path) => 'Disallow: ' + path) : ['Disallow:']),
          ...(sitemap ? ['Sitemap: ' + safeWebUrl(sitemap)] : []),
        ].join('\n') + '\n',
        'robots.txt',
        'text/plain',
      )
    },
    'User-agent: *\nDisallow: /internal/\nSitemap: https://example.com/sitemap.xml\n',
  ),
  dev(
    986,
    'إنشاء وسم robots للصفحة',
    [
      choice(p('Indexing', 'الفهرسة'), [
        ['index', 'Allow indexing', 'اسمح بالفهرسة'],
        ['noindex', 'Prevent indexing', 'امنع الفهرسة'],
      ]),
      choice(p('Follow links', 'اتّباع الروابط'), [
        ['follow', 'Follow', 'اتّبع'],
        ['nofollow', 'No follow', 'لا تتّبع'],
      ]),
    ],
    ([a, b]) => attr('robots', a + ',' + b, 'name'),
    '<meta name="robots" content="index,follow">',
  ),
  dev(
    987,
    'إنشاء خريطة XML من روابط مدخلة',
    [b('Page URLs, one per line', 'عناوين الصفحات، عنوان لكل سطر', 'https://example.com/\nhttps://example.com/tools/')],
    ([input]) => {
      const urls = [...new Set(itemList(input).map(safeWebUrl))]
      if (!urls.length || urls.length > 15000 || new Set(urls.map((url) => new URL(url).origin)).size !== 1)
        invalid('Use 1–15,000 URLs from a single origin.', 'استخدم من رابط واحد إلى ١٥ ألف رابط من أصل واحد.')
      return outputFile(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          urls.map((url) => '  <url><loc>' + escapeMarkup(url) + '</loc></url>').join('\n') +
          '\n</urlset>\n',
        'sitemap.xml',
        'application/xml',
      )
    },
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://example.com/</loc></url>\n  <url><loc>https://example.com/tools/</loc></url>\n</urlset>\n',
  ),
  dev(
    994,
    'إنشاء ملف تعريف تطبيق ويب',
    [
      title('Open Kit'),
      f('Short name', 'الاسم المختصر', 'Open Kit'),
      f('Start path', 'مسار البدء', '/'),
      color('Theme color', 'لون السمة', '#111111'),
    ],
    ([name, short, start, color]) => {
      if (!/^\/(?!\/)[^\s\\]*$/.test(start)) invalid()
      return outputFile(
        asJson({
          name,
          short_name: short,
          start_url: start,
          display: 'standalone',
          theme_color: toHex(hexColor(color)),
        }),
        'manifest.webmanifest',
        'application/manifest+json',
      )
    },
    '{\n  "name": "Open Kit",\n  "short_name": "Open Kit",\n  "start_url": "/",\n  "display": "standalone",\n  "theme_color": "#111111"\n}',
  ),
  dev(
    998,
    'إنشاء مقطع رابط واضح للبحث',
    [f('Page name', 'اسم الصفحة', 'Café Tools & More')],
    ([value]) => {
      const result = value
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '')
      if (!result || result.length > 250) invalid()
      return result
    },
    'cafe-tools-more',
  ),
  design(
    999,
    'فحص نسبة أبعاد صورة الشبكات الاجتماعية',
    [
      n('Width (px)', 'العرض بالبكسل', 1200, true),
      n('Height (px)', 'الارتفاع بالبكسل', 630, true),
      f('Target ratio (e.g. 1200:630)', 'النسبة المطلوبة (مثال 1200:630)', '1200:630'),
    ],
    ([width, height, ratio]) => {
      const [a, b, ...rest] = ratio.split(':').map(number)
      const w = aboveZero(integer(width)),
        h = aboveZero(integer(height))
      if (rest.length || !a || !b || a < 0 || b < 0) invalid()
      return format(w / h, 6) + ':1 · ' + (Math.abs(w / h - a / b) < 0.001 ? 'Matches target' : 'Differs from target')
    },
    '1.90476:1 · Matches target',
  ),
]

function businessDocument(id: number, ar: string, heading: string, filename: string, price: boolean) {
  const fields = [
    f('Document reference', 'مرجع المستند', 'OK-001'),
    f('Prepared by', 'الجهة المعدّة', 'Open Kit'),
    f('Prepared for', 'الجهة المستفيدة', 'Ada'),
    b(
      price ? 'Line items, one per line: item | quantity | price' : 'Line items, one per line: item | quantity',
      price ? 'البنود: الاسم | الكمية | السعر' : 'البنود: الاسم | الكمية',
      price ? 'Consulting | 2 | 40' : 'Reference cards | 2',
    ),
    ...(price ? [f('Three-letter currency code', 'رمز عملة من ثلاثة أحرف', 'SAR')] : []),
  ]
  return printable(
    id,
    ar,
    heading,
    fields,
    ([reference, sender, customer, lines, currency]) => {
      if (!reference.trim() || lines.length > 50_000 || (price && !/^[A-Z]{3}$/.test(currency))) invalid()
      const rows = itemList(lines)
      if (!rows.length || rows.length > 500) invalid()
      let total = 0
      const rendered = rows.map((line) => {
        const [name, quantity, unit, ...extra] = line.split('|').map((cell) => cell.trim())
        if (!name || !quantity || extra.length || (!price && unit !== undefined)) invalid()
        const count = between(number(quantity), 0, 1e9)
        if (!price) return [name, format(count)]
        const fee = between(number(unit ?? ''), 0, 1e9)
        const amount = Math.round((count * fee + Number.EPSILON) * 100) / 100
        total += amount
        return [name, format(count), fee.toFixed(2), amount.toFixed(2)]
      })
      return (
        '<dl><dt>Reference</dt><dd>' +
        escapeMarkup(reference) +
        '</dd><dt>Prepared by</dt><dd>' +
        escapeMarkup(sender) +
        '</dd><dt>Prepared for</dt><dd>' +
        escapeMarkup(customer) +
        '</dd></dl>' +
        table(price ? ['Item', 'Quantity', 'Unit price', 'Amount'] : ['Item', 'Quantity'], rendered) +
        (price ? '<p><strong>Total ' + currency + ' ' + total.toFixed(2) + '</strong></p>' : '')
      )
    },
    filename,
  )
}

operations.push(
  businessDocument(677, 'إنشاء عرض سعر', 'Quotation', 'quotation', true),
  businessDocument(678, 'إنشاء إشعار دائن', 'Credit note', 'credit-note', true),
  businessDocument(679, 'إنشاء إيصال', 'Payment receipt', 'receipt', true),
  businessDocument(680, 'إنشاء أمر شراء', 'Purchase order', 'purchase-order', true),
  businessDocument(681, 'إنشاء إذن تسليم', 'Delivery note', 'delivery-note', false),
  businessDocument(682, 'إنشاء كشف تعبئة', 'Packing slip', 'packing-slip', false),
  businessDocument(683, 'إنشاء فاتورة مبدئية', 'Pro forma invoice', 'pro-forma-invoice', true),
  printable(
    963,
    'إنشاء إقرار استلام تبرّع',
    'Donation acknowledgment',
    [
      f('Organization', 'المؤسسة', 'Example Organization'),
      name('Ada'),
      f('Amount and currency', 'المبلغ والعملة', 'SAR 100'),
      f('Received date', 'تاريخ الاستلام', '2026-11-28'),
    ],
    ([org, person, amount, date]) =>
      '<p>' +
      escapeMarkup(org) +
      ' acknowledges receipt of ' +
      escapeMarkup(amount) +
      ' from ' +
      escapeMarkup(person) +
      ' on ' +
      escapeMarkup(date) +
      '.</p>',
    'donation-acknowledgment',
  ),
)
