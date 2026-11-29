import { type Element, XMLSerializer } from '@xmldom/xmldom'
import { optimize } from 'svgo/browser'
import { svgPathProperties } from 'svg-path-properties'
import { safeXml } from './publishing'
import {
  between,
  block,
  choice,
  decimal,
  escapeMarkup,
  format,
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
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const n = (en: string, ar: string, sample: number, whole = false) => decimal(p(en, ar), sample, whole)
const design = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  run: Parameters<typeof operation>[4],
  expected: Operation['expected'],
  desc?: Operation['description'],
) => operation(id, ar, 'design', fields, run, expected, desc)
const color = (en: string, ar: string, sample: string): FieldSpec => ({ label: p(en, ar), kind: 'color', sample })
const first = color('First color', 'اللون الأول', '#a13865'),
  second = color('Second color', 'اللون الثاني', '#5c8eac')
type RGB = [number, number, number]
function rgb(value: string) {
  if (!/^#[\da-f]{6}$/i.test(value)) invalid('Use a six-digit hexadecimal color.', 'استخدم لونًا سداسيًا من ٦ خانات.')
  return value
    .slice(1)
    .match(/../g)!
    .map((byte) => parseInt(byte, 16) / 255) as RGB
}
function hex(value: number[]) {
  return (
    '#' +
    value
      .map((n) =>
        Math.round(255 * Math.min(1, Math.max(0, n)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
const linear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const gamma = (x: number) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)
function lab([r, g, b]: number[]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
function unLab(L: number, a: number, b: number) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}
function hsl([r, g, b]: RGB) {
  const min = Math.min(r, g, b),
    max = Math.max(r, g, b),
    d = max - min,
    light = (min + max) / 2
  if (d === 0) return [0, 0, light]
  const hue = r === max ? (g - b) / d : g === max ? 2 + (b - r) / d : 4 + (r - g) / d
  return [(hue * 60 + 360) % 360, d / (1 - Math.abs(2 * light - 1)), light]
}
function fromHsl(h: number, s: number, l: number) {
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [channel(0), channel(8), channel(4)]
}
function showColors(values: [string, string][], name: string) {
  const width = 180 * values.length
  const drawing = values
    .map(
      ([name, value], i) =>
        '<rect x="' +
        i * 180 +
        '" y="0" width="180" height="145" fill="' +
        value +
        '"/>' +
        '<rect x="' +
        i * 180 +
        '" y="145" width="180" height="54" fill="#17171c"/><text x="' +
        (i * 180 + 12) +
        '" y="178" font-size="15" fill="#fff">' +
        escapeMarkup(name) +
        '</text>',
    )
    .join('')
  return { ...svg(drawing, width, 199, name), text: values.map(([, val]) => val).join('\n') }
}
function approximateTemperature(t: number) {
  const x = t / 100
  const r = x <= 66 ? 255 : 329.698727446 * (x - 60) ** -0.1332047592
  const g = x <= 66 ? 99.4708025861 * Math.log(x) - 161.1195681661 : 288.1221695283 * (x - 60) ** -0.0755148492
  const b = x >= 66 ? 255 : x <= 19 ? 0 : 138.5177312231 * Math.log(x - 10) - 305.0447927307
  return hex([r, g, b].map((n) => n / 255))
}
const matrix = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
}
const baseSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30" viewBox="0 0 40 30"><rect id="box" x="5" y="5" width="20" height="15" fill="#a13865"/></svg>'
const svgField = (sample = baseSvg) => b('SVG source', 'شيفرة SVG', sample)
const namespace = 'http://www.w3.org/2000/svg'
const tags = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'defs',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
  'mask',
  'symbol',
  'use',
  'title',
  'desc',
  'text',
  'tspan',
])
const attributes = new Set([
  'id',
  'viewBox',
  'preserveAspectRatio',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'x2',
  'y1',
  'y2',
  'rx',
  'ry',
  'cx',
  'cy',
  'r',
  'fx',
  'fy',
  'd',
  'points',
  'fill',
  'fill-rule',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'transform',
  'gradientTransform',
  'gradientUnits',
  'clipPathUnits',
  'maskUnits',
  'clip-path',
  'mask',
  'offset',
  'stop-color',
  'stop-opacity',
  'text-anchor',
  'font-family',
  'font-size',
  'font-weight',
  'direction',
  'href',
])
function safeAttribute(name: string, value: string) {
  if (name === 'href') return /^#[a-zA-Z_][\w:.-]*$/.test(value)
  return (
    attributes.has(name) &&
    !/[<>\u0000-\u001f]/.test(value) &&
    (!/url\s*\(/i.test(value) || /^url\(#[a-zA-Z_][\w:.-]*\)$/.test(value))
  )
}
export function sanitizedSvg(value: string, animation = false) {
  if (value.length > 180000) invalid('Use at most 180,000 characters of SVG.', 'استخدم حتى ١٨٠ ألف محرف SVG.')
  const root = safeXml(value).documentElement!
  if (root.localName !== 'svg' || (root.namespaceURI && root.namespaceURI !== namespace))
    invalid('Enter valid SVG markup.', 'أدخل شيفرة SVG صالحة.')
  const stack = [root]
  let count = 0
  while (stack.length) {
    const node = stack.pop()!
    if (++count > 5000) invalid('The SVG has too many elements.', 'يحتوي SVG على عناصر كثيرة جدًا.')
    for (const attr of Array.from(node.attributes)) {
      if (node === root && attr.name === 'xmlns' && attr.value === namespace) continue
      const motion =
        animation &&
        ['animate', 'animateTransform'].includes(node.localName ?? '') &&
        (attr.name === 'attributeName'
          ? /^(opacity|x|y|cx|cy|r|width|height|fill|stroke|transform)$/.test(attr.value)
          : ['from', 'to', 'values', 'keyTimes', 'dur', 'repeatCount', 'type', 'fill', 'calcMode'].includes(
              attr.name,
            ) && /^[\w.,;%# +\-]+$/.test(attr.value))
      if (!motion && !safeAttribute(attr.name, attr.value)) node.removeAttributeNode(attr)
    }
    for (const child of Array.from(node.childNodes)) {
      if (
        child.nodeType === 1 &&
        (tags.has((child as Element).localName ?? '') ||
          (animation && ['animate', 'animateTransform'].includes((child as Element).localName ?? ''))) &&
        (!(child as Element).namespaceURI || (child as Element).namespaceURI === namespace) &&
        !(child as Element).prefix
      )
        stack.push(child as Element)
      else if (child.nodeType !== 3 && child.nodeType !== 4) node.removeChild(child)
    }
  }
  if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', namespace)
  return root
}
const serialize = (node: Element) => new XMLSerializer().serializeToString(node)
function svgOutput(root: Element | string, filename = 'design.svg', preview = true) {
  return outputFile(typeof root === 'string' ? root : serialize(root), filename, 'image/svg+xml', preview)
}
const idField = (id: string) => f('Target element ID', 'معرّف العنصر المطلوب', id)
function find(root: Element, id: string) {
  const target = [root, ...Array.from(root.getElementsByTagName('*'))].filter((node) => node.getAttribute('id') === id)
  if (target.length !== 1)
    invalid('The SVG must contain exactly one element with that ID.', 'يجب أن يحتوي SVG على عنصر واحد فقط بهذا المعرّف.')
  return target[0]
}
function pathModel(path: string) {
  if (path.length > 12000 || !/^[mlhvcsqtaz][\s0-9.,+\-eEmlhvcsqtaz]*$/i.test(path.trim()))
    invalid('Enter valid SVG path data.', 'أدخل بيانات مسار SVG صالحة.')
  try {
    return new svgPathProperties(path)
  } catch {
    return invalid('The path cannot be parsed.', 'تعذر تحليل المسار.')
  }
}
const pathField = f('SVG path data (d attribute)', 'بيانات المسار SVG (السمة d)', 'M0 0 L3 4 L6 4')
const view = (sample = '0 0 64 64') => f('viewBox (x y width height)', 'مجال العرض (س ص العرض الارتفاع)', sample)
const paletteField = f(
  '6-digit HEX colors separated by spaces',
  'ألوان HEX من ٦ خانات مفصولة بمسافات',
  '#a13865 #5c8eac #fffafa',
)
function palette(value: string) {
  const colors = value.trim().split(/[,;\s]+/)
  if (!colors.length || colors.length > 10) invalid()
  return colors.map((value) => hex(rgb(value)))
}
function layout(panels: string[], width: number, height: number, gap: number) {
  const root =
    '<svg xmlns="' +
    namespace +
    '" width="' +
    (width * panels.length + gap * (panels.length - 1)) +
    '" height="' +
    height +
    '">'
  return (
    root +
    panels.map((panel, i) => '<g transform="translate(' + i * (width + gap) + ' 0)">' + panel + '</g>').join('') +
    '</svg>'
  )
}
const sampleIcons = 'square | M4 4H20V20H4Z\ntriangle | M12 4L21 20H3Z'
const iconRows = b(
  'One icon per line: ID | path d, with 24 × 24 coordinates',
  'أيقونة لكل سطر: المعرّف | بيانات المسار، بإحداثيات ٢٤ × ٢٤',
  sampleIcons,
)
function iconList(source: string) {
  const rows = itemList(source).map((line) => {
    const [id, path, extra] = line.split('|').map((part) => part.trim())
    if (!id || !path || extra || !/^[a-zA-Z][a-zA-Z0-9_-]{0,36}$/.test(id)) invalid()
    pathModel(path)
    return { id, path }
  })
  if (rows.length > 40 || !rows.length || new Set(rows.map((r) => r.id)).size !== rows.length) invalid()
  return rows
}
const gradient =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30"><defs><linearGradient id="gradient"><stop offset="0%" stop-color="#000"/><stop offset="100%" stop-color="#fff"/></linearGradient></defs><rect width="40" height="30" fill="url(#gradient)"/></svg>'
const colorsGrid = b(
  'Palette rows: single key | #RRGGBB',
  'صفوف اللوحة: مفتاح واحد | #RRGGBB',
  'x | #a13865\no | #5c8eac',
)
export const operations: Operation[] = [
  design(
    477,
    'محاكاة اختلافات رؤية الألوان',
    [
      paletteField,
      choice(p('Simulation', 'نوع المحاكاة'), [
        ['protan', 'Protanopia', 'عمى الأحمر'],
        ['deutan', 'Deuteranopia', 'عمى الأخضر'],
        ['tritan', 'Tritanopia', 'عمى الأزرق'],
      ]),
    ],
    ([value, mode]) => {
      const list = palette(value).slice(0, 5)
      const model = matrix[mode as keyof typeof matrix]
      const mapped = list.map((source) => {
        const channels = rgb(source).map(linear)
        return hex(model.map((row) => gamma(row.reduce((sum, k, i) => sum + channels[i] * k, 0))))
      })
      return showColors(
        list.flatMap((source, i) => [
          ['Original', source],
          ['Simulated', mapped[i]],
        ]),
        'color-vision.svg',
      )
    },
    /^#a13865\n#[a-f0-9]{6}\n#5c8eac/,
  ),
  design(
    505,
    'تحويل الألوان بين OKLCH وHEX',
    [f('HEX or three OKLCH values (L 0–1, C, H°)', 'لون HEX أو ثلاث قيم OKLCH، الإضاءة من ٠ إلى ١', '#ff0000')],
    ([input]) => {
      if (input.startsWith('#')) {
        const [L, a, b] = lab(rgb(input).map(linear)),
          chroma = Math.hypot(a, b)
        return (
          'oklch(' +
          format(L * 100, 6) +
          '% ' +
          format(chroma, 6) +
          ' ' +
          format(chroma < 1e-6 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360, 6) +
          ')'
        )
      }
      const values = numbers(input)
      if (values.length !== 3) invalid()
      const [L, c, h] = values
      between(L, 0, 1)
      between(c, 0, 0.5)
      const radians = (h * Math.PI) / 180,
        space = unLab(L, c * Math.cos(radians), c * Math.sin(radians))
      return (
        hex(space.map(gamma)) +
        (space.some((channel) => channel < -1e-5 || channel > 1 + 1e-5) ? '\nClipped to sRGB gamut.' : '')
      )
    },
    /^oklch\(62\.7955% 0\.257683 29\.2339\)$/,
  ),
  design(
    507,
    'معاينة درجة حرارة اللون بالكلفن',
    [n('Temperature (K)', 'الحرارة بالكلفن', 6500, true)],
    ([value]) => {
      const temp = between(integer(value), 1000, 40000)
      return showColors(
        [[temp + ' K · ' + approximateTemperature(temp), approximateTemperature(temp)]],
        'color-temperature.svg',
      )
    },
    '#fffefa',
    p(
      'Estimate an sRGB swatch for a color temperature of 1,000–40,000 K.',
      'قرّب لون sRGB لدرجة حرارة من ١٠٠٠ إلى ٤٠٠٠٠ كلفن.',
    ),
  ),
  design(
    508,
    'اقتراح تناغم ألوان من لون أساس',
    [
      first,
      choice(p('Harmony', 'نوع التناغم'), [
        ['complement', 'Complementary', 'متكامل'],
        ['triad', 'Triadic', 'ثلاثي'],
        ['analogous', 'Analogous', 'متجاور'],
        ['split', 'Split complementary', 'تكامل منقسم'],
      ]),
    ],
    ([value, mode]) => {
      const [h, s, l] = hsl(rgb(value))
      const shifts =
        mode === 'triad' ? [120, 240] : mode === 'analogous' ? [30, 330] : mode === 'split' ? [150, 210] : [180]
      return showColors(
        [0, ...shifts].map((shift) => {
          const hue = (h + shift) % 360,
            hexValue = hex(fromHsl(hue, s, l))
          return [hexValue, hexValue]
        }),
        'color-harmony.svg',
      )
    },
    /^#a13865\n#[a-f0-9]{6}$/,
  ),
  design(
    510,
    'تحرير لوحة ألوان وتصديرها',
    [
      paletteField,
      n('Position to replace (starting at 1)', 'الموضع المستبدل بدءًا من ١', 2, true),
      color('Replacement', 'اللون البديل', '#141219'),
    ],
    ([value, index, replacement]) => {
      const colors = palette(value)
      colors[between(integer(index), 1, colors.length) - 1] = hex(rgb(replacement))
      return showColors(
        colors.map((hex) => [hex, hex]),
        'edited-palette.svg',
      )
    },
    '#a13865\n#141219\n#fffafa',
  ),
  design(
    515,
    'حساب فرق الألوان في OKLab',
    [first, { ...second, sample: first.sample }],
    ([x, y]) => {
      const a = lab(rgb(x).map(linear)),
        b = lab(rgb(y).map(linear))
      return 'ΔE OKLab = ' + format(Math.hypot(...a.map((v, i) => v - b[i])), 6)
    },
    'ΔE OKLab = 0',
  ),
  design(
    516,
    'معاينة مزج لونين',
    [
      first,
      second,
      choice(p('Blend mode', 'وضع المزج'), [
        ['multiply', 'Multiply', 'ضرب'],
        ['screen', 'Screen', 'شاشة'],
        ['overlay', 'Overlay', 'تراكب'],
        ['difference', 'Difference', 'فرق'],
        ['darken', 'Darken', 'أغمق'],
        ['lighten', 'Lighten', 'أفتح'],
      ]),
    ],
    ([base, overlay, mode]) => {
      const mix = (a: number, b: number) =>
        mode === 'multiply'
          ? a * b
          : mode === 'screen'
            ? 1 - (1 - a) * (1 - b)
            : mode === 'overlay'
              ? a < 0.5
                ? 2 * a * b
                : 1 - 2 * (1 - a) * (1 - b)
              : mode === 'difference'
                ? Math.abs(a - b)
                : mode === 'darken'
                  ? Math.min(a, b)
                  : Math.max(a, b)
      return showColors(
        [
          ['Base', base],
          ['Blend source', overlay],
          ['Result', hex(rgb(base).map((v, i) => mix(v, rgb(overlay)[i])))],
        ],
        'color-blend.svg',
      )
    },
    '#a13865\n#5c8eac\n#3a1f44',
  ),
  design(
    520,
    'معاينة ألوان حالات الواجهة',
    [
      color('Success', 'نجاح', '#226a42'),
      color('Warning', 'تحذير', '#94620d'),
      color('Error', 'خطأ', '#a63850'),
      color('Info', 'معلومة', '#305d92'),
    ],
    ([...values]) => {
      const labels = ['Success', 'Warning', 'Error', 'Info']
      const drawing = values
        .map((value, i) => {
          const linearColor = rgb(value).map(linear),
            luminance = linearColor[0] * 0.2126 + linearColor[1] * 0.7152 + linearColor[2] * 0.0722
          const ink = luminance > 0.179 ? '#000' : '#fff'
          return (
            '<rect x="' +
            (i * 150 + 5) +
            '" y="10" width="140" height="60" rx="8" fill="' +
            value +
            '"/><text x="' +
            (i * 150 + 75) +
            '" y="46" text-anchor="middle" fill="' +
            ink +
            '">' +
            labels[i] +
            '</text>'
          )
        })
        .join('')
      return { ...svg(drawing, 600, 80, 'semantic-states.svg'), text: values.join('\n') }
    },
    '#226a42\n#94620d\n#a63850\n#305d92',
  ),
  design(
    526,
    'تحرير عنصر SVG بحسب المعرّف',
    [
      svgField(),
      idField('box'),
      f('Attribute to set', 'السمة المراد تعديلها', 'fill'),
      f('New value', 'القيمة الجديدة', '#000000'),
    ],
    ([source, id, attribute, value]) => {
      const root = sanitizedSvg(source),
        target = find(root, id)
      if (!safeAttribute(attribute, value) || ['id', 'href'].includes(attribute))
        invalid('This attribute or value is not supported.', 'السمة أو القيمة غير مدعومة.')
      target.setAttribute(attribute, value)
      return svgOutput(root)
    },
    /id="box".*fill="#000000"/,
  ),
  design(
    527,
    'تحسين وتقليل حجم SVG',
    [svgField()],
    ([value]) => {
      const safe = serialize(sanitizedSvg(value))
      const result = optimize(safe, { multipass: true, floatPrecision: 3 })
      return svgOutput(sanitizedSvg(result.data), 'optimized.svg')
    },
    /^<svg/,
  ),
  design(
    528,
    'تحرير مجال العرض viewBox في SVG',
    [svgField(), view()],
    ([source, value]) => {
      const root = sanitizedSvg(source),
        box = numbers(value)
      if (box.length !== 4 || box[2] <= 0 || box[3] <= 0) invalid()
      root.setAttribute('viewBox', box.map((v) => format(v)).join(' '))
      return svgOutput(root, 'new-viewbox.svg')
    },
    /viewBox="0 0 64 64"/,
  ),
  design(
    529,
    'فحص أوامر وإحداثيات مسار SVG',
    [pathField],
    ([value]) => {
      const model = pathModel(value)
      return model
        .getParts()
        .map(
          (part, i) =>
            i +
            1 +
            ': ' +
            part.start.x +
            ',' +
            part.start.y +
            ' → ' +
            part.end.x +
            ',' +
            part.end.y +
            ' · ' +
            format(part.length) +
            ' units',
        )
        .join('\n')
    },
    '1: 0,0 → 3,4 · 5 units\n2: 3,4 → 6,4 · 3 units',
  ),
  design(
    530,
    'تبسيط بيانات مسار SVG',
    [pathField, n('Decimal places', 'عدد المنازل العشرية', 2, true)],
    ([value, precision]) => {
      pathModel(value)
      const generated = optimize('<svg xmlns="' + namespace + '"><path d="' + escapeMarkup(value) + '"/></svg>', {
        floatPrecision: between(integer(precision), 0, 8),
        plugins: ['convertPathData'],
      }).data
      const result = /<path\b[^>]*\bd="([^"]+)"/.exec(generated)?.[1]
      if (!result) invalid()
      return result
    },
    /^m0 0 3 4h3$/,
  ),
  design(
    532,
    'حساب طول مسار SVG',
    [pathField],
    ([value]) => format(pathModel(value).getTotalLength()) + ' units',
    '8 units',
  ),
  design(
    533,
    'إنشاء أطلس رموز SVG',
    [iconRows],
    ([value]) => {
      const bank = iconList(value)
        .map(
          ({ id, path }) =>
            '<symbol id="' + id + '" viewBox="0 0 24 24"><path d="' + escapeMarkup(path) + '"/></symbol>',
        )
        .join('')
      return svgOutput('<svg xmlns="' + namespace + '">' + bank + '</svg>', 'icons.svg', false)
    },
    /<symbol id="square" viewBox="0 0 24 24">/,
  ),
  design(
    534,
    'تحرير نقاط التدرج في SVG',
    [svgField(gradient), idField('gradient'), first, second],
    ([value, id, start, end]) => {
      const root = sanitizedSvg(value),
        node = find(root, id)
      if (!['linearGradient', 'radialGradient'].includes(node.localName ?? '')) invalid()
      while (node.firstChild) node.removeChild(node.firstChild)
      for (const [offset, fill] of [
        ['0%', start],
        ['100%', end],
      ]) {
        const stop = root.ownerDocument!.createElementNS(namespace, 'stop')
        stop.setAttribute('offset', offset)
        stop.setAttribute('stop-color', hex(rgb(fill)))
        node.appendChild(stop)
      }
      return svgOutput(root, 'gradient.svg')
    },
    /offset="0%" stop-color="#a13865"/,
  ),
  design(
    535,
    'محاذاة أشكال SVG المستطيلة والدائرية',
    [
      svgField(),
      idField('box'),
      choice(p('Alignment within viewBox', 'المحاذاة داخل مجال العرض'), [
        ['center', 'Center both axes', 'توسيط المحورين'],
        ['left', 'Left edge', 'الحافة اليسرى'],
        ['top', 'Top edge', 'الحافة العليا'],
        ['right', 'Right edge', 'الحافة اليمنى'],
        ['bottom', 'Bottom edge', 'الحافة السفلى'],
      ]),
    ],
    ([value, id, align]) => {
      const root = sanitizedSvg(value),
        target = find(root, id)
      if (
        target.parentNode !== root ||
        target.hasAttribute('transform') ||
        !['rect', 'circle', 'ellipse'].includes(target.localName ?? '')
      )
        invalid(
          'Choose an untransformed rectangle, circle or ellipse directly inside the root SVG.',
          'اختر مستطيلاً أو دائرة أو شكلاً بيضاويًا بلا تحويل مباشرة داخل عنصر SVG.',
        )
      const box = numbers(root.getAttribute('viewBox') || '')
      if (box.length !== 4 || box[2] <= 0 || box[3] <= 0) invalid()
      const [x, y, w, h] = box
      const circle = target.localName === 'circle',
        rect = target.localName === 'rect'
      const get = (name: string) => number(target.getAttribute(name) || '0')
      const rw = rect ? get('width') / 2 : get(circle ? 'r' : 'rx'),
        rh = rect ? get('height') / 2 : get(circle ? 'r' : 'ry')
      const normalize = (v: number, r: number) => format(rect ? v - r : v)
      if (align === 'center' || align === 'left' || align === 'right')
        target.setAttribute(
          rect ? 'x' : 'cx',
          normalize(x + (align === 'left' ? rw : align === 'right' ? w - rw : w / 2), rw),
        )
      if (align === 'center' || align === 'top' || align === 'bottom')
        target.setAttribute(
          rect ? 'y' : 'cy',
          normalize(y + (align === 'top' ? rh : align === 'bottom' ? h - rh : h / 2), rh),
        )
      return svgOutput(root, 'aligned.svg')
    },
    /x="10" y="7\.5"/,
  ),
  design(
    536,
    'معاينة شبكة لأيقونات SVG',
    [iconRows],
    ([value]) => {
      const icons = iconList(value)
      const panels = icons.map(
        ({ id, path }) =>
          '<rect width="88" height="94" fill="#fff"/><path transform="translate(20 10) scale(2)" d="' +
          escapeMarkup(path) +
          '"/><text x="44" y="81" text-anchor="middle" font-size="11">' +
          escapeMarkup(id.slice(0, 13)) +
          '</text>',
      )
      if (icons.length > 12) invalid('Use up to 12 icons for this grid.', 'استخدم حتى ١٢ أيقونة في الشبكة.')
      return svgOutput(layout(panels, 88, 94, 2), 'icon-grid.svg')
    },
    /text-anchor="middle" font-size="11">square/,
  ),
  design(
    538,
    'محرر رسم بكسل رمزي',
    [
      b(
        'Grid using palette keys; . is transparent',
        'شبكة تستخدم مفاتيح الألوان، والنقطة شفافة',
        '.xx.\nxoxo\n xxxx'.trim().replace(/\n /g, '\n'),
      ),
      colorsGrid,
      n('Size of each pixel (px)', 'حجم كل بكسل', 12, true),
    ],
    ([grid, source, size]) => {
      const rows = grid.trim().split(/\r?\n/),
        scale = between(integer(size), 1, 50)
      const colors = new Map(
        itemList(source).map((line) => {
          const [key, color] = line.split('|').map((v) => v.trim())
          if (!key || !/^[a-z0-9]$/i.test(key) || !color) invalid()
          return [key, hex(rgb(color))]
        }),
      )
      if (!rows[0] || rows.length > 64 || rows[0].length > 64 || rows.some((row) => row.length !== rows[0].length))
        invalid()
      const drawing = rows
        .flatMap((row, y) =>
          [...row].map((key, x) => {
            if (key === '.') return ''
            const fill = colors.get(key)
            if (!fill) invalid('Every grid key needs a palette color.', 'يحتاج كل مفتاح في الشبكة إلى لون.')
            return (
              '<rect x="' +
              x * scale +
              '" y="' +
              y * scale +
              '" width="' +
              scale +
              '" height="' +
              scale +
              '" fill="' +
              fill +
              '"/>'
            )
          }),
        )
        .join('')
      return svg(drawing, rows[0].length * scale, rows.length * scale, 'pixel-art.svg')
    },
    /width="48" height="36"/,
  ),
  design(
    540,
    'مولد شبكة رسم إيزومترية',
    [
      n('Width (px)', 'العرض بالبكسل', 400, true),
      n('Height (px)', 'الارتفاع بالبكسل', 240, true),
      n('Line spacing (px)', 'تباعد الخطوط بالبكسل', 24, true),
    ],
    ([a, b, c]) => {
      const width = between(integer(a), 100, 2000),
        height = between(integer(b), 100, 2000),
        gap = between(integer(c), 7, 100)
      const paths: string[] = []
      const slope = Math.tan(Math.PI / 6),
        rise = width * slope
      for (let y = -rise; y < height + rise; y += gap)
        paths.push('M0 ' + y + 'L' + width + ' ' + (y + rise), 'M0 ' + y + 'L' + width + ' ' + (y - rise))
      for (let x = 0; x < width; x += gap / (2 * slope)) paths.push('M' + x + ' 0V' + height)
      return svg(
        '<rect width="100%" height="100%" fill="#fff"/><path d="' +
          paths.join(' ') +
          '" stroke="#aaa4ae" stroke-width=".6" fill="none"/>',
        width,
        height,
        'isometric-grid.svg',
      )
    },
    /width="400" height="240"/,
  ),
]
