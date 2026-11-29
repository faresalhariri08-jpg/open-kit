import { Unzlib, zipSync } from 'fflate'
import { convertIndexedToRgb, decode as decodePng, encode as encodePng } from 'fast-png'
import { decode as decodeJpeg } from 'jpeg-js'
import {
  aboveZero,
  between,
  block,
  choice,
  decimal,
  files,
  format,
  integer,
  invalid,
  itemList,
  number,
  numbers,
  operation,
  pair,
  svg,
  text,
  type FieldSpec,
  type Operation,
  type Output,
} from './model'

const p = pair
const n = (en: string, ar: string, value: number, whole = false) => decimal(p(en, ar), value, whole)
const f = (en: string, ar: string, value: string) => text(p(en, ar), value)
const color = (name: string, ar: string, value: string) => ({
  label: p(name, ar),
  kind: 'color' as const,
  sample: value,
})
const imageInput = files(p('PNG or JPEG image', 'صورة PNG أو JPEG'), '.png,.jpg,.jpeg,image/png,image/jpeg')
const pngFormats = imageInput.accept ?? ''
const inputMultiple = files(p('PNG or JPEG images', 'صور PNG أو JPEG'), pngFormats, true)
const maxPixels = 6_000_000
export type PixelImage = { width: number; height: number; data: Uint8ClampedArray }
export type RGBA = [number, number, number, number]
const pixel = (bytes: ArrayLike<number>, offset: number): RGBA => [
  bytes[offset],
  bytes[offset + 1],
  bytes[offset + 2],
  bytes[offset + 3],
]
const clear: RGBA = [0, 0, 0, 0]
const white: RGBA = [255, 255, 255, 255]
const gray = (r: number, g: number, b: number) => (r * 54 + g * 183 + b * 19) / 256

function checkedArea(width: number, height: number) {
  if (width < 1 || height < 1 || width > 8192 || height > 8192 || width * height > maxPixels) {
    invalid(
      'Use images up to 6 megapixels and 8,192 pixels per side.',
      'استخدم صورًا حتى ٦ ميغابكسل و٨١٩٢ بكسل لكل ضلع.',
    )
  }
  return width * height
}
export function fromSource(width: number, height: number, source: (x: number, y: number) => RGBA) {
  const size = checkedArea(width, height)
  const data = new Uint8ClampedArray(size * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(source(x, y), (y * width + x) * 4)
  return { width, height, data }
}
export function at(img: PixelImage, x: number, y: number, background: RGBA = clear): RGBA {
  return x < 0 || y < 0 || x >= img.width || y >= img.height ? background : pixel(img.data, (y * img.width + x) * 4)
}
function clampedAt(img: PixelImage, x: number, y: number) {
  return at(img, Math.min(img.width - 1, Math.max(0, x)), Math.min(img.height - 1, Math.max(0, y)))
}
function transform(img: PixelImage, effect: (sample: RGBA, x: number, y: number) => RGBA) {
  return fromSource(img.width, img.height, (x, y) => effect(at(img, x, y), x, y))
}
function rgb(value: string): RGBA {
  if (!/^#[a-f0-9]{6}$/i.test(value)) invalid()
  return [
    ...value
      .slice(1)
      .match(/../g)!
      .map((piece) => parseInt(piece, 16)),
    255,
  ] as RGBA
}
function mix(a: RGBA, b: RGBA): RGBA {
  const ra = a[3] / 255,
    rb = b[3] / 255
  const opacity = ra + rb * (1 - ra)
  return opacity
    ? ([0, 1, 2].map((i) => (a[i] * ra + b[i] * rb * (1 - ra)) / opacity).concat(opacity * 255) as RGBA)
    : clear
}
function sanitizePng(input: Uint8Array) {
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength)
  if (
    input.length < 33 ||
    view.getUint32(0) !== 0x89504e47 ||
    view.getUint32(4) !== 0x0d0a1a0a ||
    view.getUint32(8) !== 13 ||
    view.getUint32(12) !== 0x49484452
  )
    invalid('Invalid PNG header.', 'رأس PNG غير صالح.')
  const width = view.getUint32(16),
    height = view.getUint32(20)
  checkedArea(width, height)
  const depth = input[24],
    kind = input[25]
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[kind]
  if (!channels || ![1, 2, 4, 8, 16].includes(depth) || input[26] || input[27] || input[28] > 1) invalid()
  const cap = Math.ceil((width * depth * channels) / 8) * height + 8 * (width + height) + 128
  const kept = [input.subarray(0, 8)]
  const compressed: Uint8Array[] = []
  let done = false
  let expanded = 0
  for (let pos = 8, count = 0; pos + 12 <= input.length && count < 10_000; count++) {
    const length = view.getUint32(pos)
    const end = pos + length + 12
    if (end > input.length) invalid('Invalid PNG chunk.', 'جزء PNG غير صالح.')
    const name = String.fromCharCode(...input.subarray(pos + 4, pos + 8))
    if (['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'].includes(name)) kept.push(input.subarray(pos, end))
    if (name === 'IHDR' && pos !== 8) invalid()
    if (name === 'IDAT') compressed.push(input.subarray(pos + 8, end - 4))
    if (name === 'IEND') {
      done = true
      break
    }
    pos = end
  }
  if (!done || !compressed.length) invalid('The PNG is incomplete.', 'صورة PNG غير مكتملة.')
  const verify = new Unzlib((chunk) => {
    expanded += chunk.length
    if (expanded > cap)
      invalid('PNG expands beyond its reported dimensions.', 'يتجاوز حجم PNG بعد فك الضغط الأبعاد المذكورة.')
  })
  for (const item of compressed)
    for (let pos = 0; pos < item.length; pos += 2048) verify.push(item.subarray(pos, pos + 2048), false)
  verify.push(new Uint8Array(), true)
  const clean = new Uint8Array(kept.reduce((sum, chunk) => sum + chunk.length, 0))
  let start = 0
  for (const chunk of kept) {
    clean.set(chunk, start)
    start += chunk.length
  }
  return clean
}
export function decode(image: Uint8Array): PixelImage {
  if (image[0] === 0xff && image[1] === 0xd8) {
    const raw = decodeJpeg(image, {
      useTArray: true,
      formatAsRGBA: true,
      maxResolutionInMP: 6,
      maxMemoryUsageInMB: 96,
      tolerantDecoding: false,
    })
    checkedArea(raw.width, raw.height)
    return { width: raw.width, height: raw.height, data: new Uint8ClampedArray(raw.data) }
  }
  const decoded = decodePng(sanitizePng(image), { checkCrc: true })
  const { width, height, depth, palette, transparency } = decoded
  const data = palette ? convertIndexedToRgb(decoded) : decoded.data
  const channels = palette ? palette[0].length : decoded.channels
  const scale = palette ? 255 : 2 ** depth - 1
  return fromSource(width, height, (x, y) => {
    const index = (y * width + x) * channels
    if (!palette && depth < 8) {
      const stride = Math.ceil((width * depth) / 8)
      const segment = data[y * stride + Math.floor((x * depth) / 8)]
      const value = (segment >> (8 - depth - ((x * depth) % 8))) & scale
      const converted = (value * 255) / scale
      return [converted, converted, converted, transparency?.[0] === value ? 0 : 255]
    }
    const read = (sub: number) => (data[index + sub] * 255) / scale
    if (channels === 1 || channels === 2) {
      const value = read(0)
      return [value, value, value, channels === 2 ? read(1) : transparency?.[0] === data[index] ? 0 : 255]
    }
    const transparent =
      !palette && transparency?.length === 3 && transparency.every((value, i) => value === data[index + i])
    return [read(0), read(1), read(2), channels === 4 ? read(3) : transparent ? 0 : 255]
  })
}
export async function image(file: File) {
  return decode(new Uint8Array(await file.arrayBuffer()))
}
const png = (image: PixelImage, level: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 5) =>
  encodePng({ width: image.width, height: image.height, data: image.data, channels: 4, depth: 8 }, { zlib: { level } })
const basis = fromSource(2, 2, (x, y) =>
  x === 0 && y === 0 ? [255, 0, 0, 255] : x === 1 && y === 0 ? [0, 255, 0, 255] : x === 0 ? [0, 0, 255, 255] : clear,
)
export function fixture(img = basis) {
  return new File([new Uint8Array(png(img))], 'example.png', { type: 'image/png' })
}
function dimensions(img: PixelImage) {
  return img.width + ' × ' + img.height + ' px'
}
export function output(img: PixelImage, title: string): Output {
  return {
    text: dimensions(img),
    file: { name: title + '.png', blob: new Blob([new Uint8Array(png(img))], { type: 'image/png' }) },
    preview: true,
  }
}
export function zip(data: Record<string, Uint8Array>, title: string) {
  const total = Object.values(data).reduce((sum, item) => sum + item.byteLength, 0)
  if (total > 48 * 1024 ** 2) invalid('Try smaller images.', 'جرّب صورًا أصغر.')
  return {
    text: Object.keys(data).join('\n'),
    file: {
      name: title + '.zip',
      blob: new Blob([new Uint8Array(zipSync(data, { level: 0 }))], { type: 'application/zip' }),
    },
  }
}
export function edit(
  id: number,
  ar: string,
  fields: FieldSpec[],
  fn: (img: PixelImage, args: string[]) => string | Output,
  expected: string,
  verify?: (img: PixelImage) => boolean,
  sample = basis,
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'image',
    fields: [imageInput, ...fields],
    expected,
    prepare: () => [[fixture(sample)], ...fields.map((field) => field.sample)],
    run: async ([input, ...args]) => {
      if (!Array.isArray(input)) invalid()
      return fn(await image(input[0]), args as string[])
    },
    verify: async (result) => {
      if (result.file?.blob.type === 'image/png') {
        const saved = decode(new Uint8Array(await result.file.blob.arrayBuffer()))
        if (dimensions(saved) !== result.text || (verify && !verify(saved)))
          throw new Error('Saved PNG did not match the expected image.')
      }
    },
  }
}
export function images(
  id: number,
  ar: string,
  fields: FieldSpec[],
  fn: (imgs: PixelImage[], args: string[]) => string | Output,
  expected: string,
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'image',
    fields: [inputMultiple, ...fields],
    expected,
    prepare: () => [[fixture(), fixture()], ...fields.map((field) => field.sample)],
    run: async ([files, ...args]) => {
      if (!Array.isArray(files) || files.length > 12) invalid('Choose up to 12 images.', 'اختر حتى ١٢ صورة.')
      const decoded: PixelImage[] = []
      let total = 0
      for (const file of files) {
        const out = await image(file)
        total += out.width * out.height
        if (total > 12_000_000)
          invalid('Use at most 12 megapixels across all images.', 'استخدم حتى ١٢ ميغابكسل لجميع الصور.')
        decoded.push(out)
      }
      return fn(decoded, args as string[])
    },
  }
}
function colorFilter(
  id: number,
  ar: string,
  fields: FieldSpec[],
  fn: (args: string[]) => (rgba: RGBA, x: number, y: number) => RGBA,
  verify?: (img: PixelImage) => boolean,
) {
  return edit(id, ar, fields, (img, args) => output(transform(img, fn(args)), 'adjusted-image'), '2 × 2 px', verify)
}
const intField = (en: string, ar: string, value: number) => n(en, ar, value, true)
const dimensionFields = [intField('Width (px)', 'العرض (بكسل)', 4), intField('Height (px)', 'الارتفاع (بكسل)', 4)]
function scale(img: PixelImage, width: number, height: number, smooth = true) {
  const dx = img.width / width,
    dy = img.height / height
  return fromSource(width, height, (x, y) => {
    if (!smooth)
      return at(
        img,
        Math.min(img.width - 1, Math.floor((x + 0.5) * dx)),
        Math.min(img.height - 1, Math.floor((y + 0.5) * dy)),
      )
    const sx = (x + 0.5) * dx - 0.5,
      sy = (y + 0.5) * dy - 0.5
    const a = Math.floor(sx),
      b = Math.floor(sy),
      tx = sx - a,
      ty = sy - b
    const pixels = [
      clampedAt(img, a, b),
      clampedAt(img, a + 1, b),
      clampedAt(img, a, b + 1),
      clampedAt(img, a + 1, b + 1),
    ]
    const weights = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty]
    const alpha = pixels.reduce((sum, p, i) => sum + p[3] * weights[i], 0)
    if (!alpha) return clear
    return [
      ...[0, 1, 2].map((channel) => pixels.reduce((sum, p, i) => sum + p[channel] * p[3] * weights[i], 0) / alpha),
      alpha,
    ] as RGBA
  })
}
function fit(img: PixelImage, width: number, height: number, cover: boolean, background: RGBA = clear) {
  checkedArea(width, height)
  const fact = (cover ? Math.max : Math.min)(width / img.width, height / img.height)
  const scaled = scale(img, Math.max(1, Math.round(img.width * fact)), Math.max(1, Math.round(img.height * fact)))
  const left = Math.floor((width - scaled.width) / 2),
    top = Math.floor((height - scaled.height) / 2)
  return fromSource(width, height, (x, y) => mix(at(scaled, x - left, y - top), background))
}
const cutter = [
  intField('Left (px)', 'من اليسار (بكسل)', 0),
  intField('Top (px)', 'من الأعلى (بكسل)', 0),
  intField('Width (px)', 'العرض (بكسل)', 1),
  intField('Height (px)', 'الارتفاع (بكسل)', 2),
]
function rect(img: PixelImage, values: string[]) {
  const [x, y, w, h] = values.map(integer)
  between(x, 0, img.width - 1)
  between(y, 0, img.height - 1)
  between(w, 1, img.width - x)
  between(h, 1, img.height - y)
  return [x, y, w, h] as const
}
function blur(img: PixelImage, radius: number) {
  function pass(source: PixelImage, vertical: boolean) {
    const length = vertical ? source.height : source.width
    const lines = vertical ? source.width : source.height
    const target = new Uint8ClampedArray(source.data.length)
    for (let line = 0; line < lines; line++) {
      const sum = [0, 0, 0, 0]
      const idx = (at: number) => {
        const index = Math.max(0, Math.min(length - 1, at))
        return vertical ? (index * source.width + line) * 4 : (line * source.width + index) * 4
      }
      for (let i = -radius; i <= radius; i++) for (let k = 0; k < 4; k++) sum[k] += source.data[idx(i) + k]
      for (let i = 0; i < length; i++) {
        const position = idx(i),
          dropped = idx(i - radius),
          added = idx(i + radius + 1)
        for (let k = 0; k < 4; k++) {
          target[position + k] = sum[k] / (2 * radius + 1)
          sum[k] += source.data[added + k] - source.data[dropped + k]
        }
      }
    }
    return { ...source, data: target }
  }
  return pass(pass(img, false), true)
}
const firstIs = (value: RGBA) => (image: PixelImage) =>
  at(image, 0, 0).every((channel, index) => channel === value[index])

export const operations: Operation[] = [
  edit(
    52,
    'اقتصاص صورة بدقة البكسل',
    cutter,
    (img, values) => {
      const [left, top, width, height] = rect(img, values)
      return output(
        fromSource(width, height, (x, y) => at(img, x + left, y + top)),
        'cropped',
      )
    },
    '1 × 2 px',
    firstIs([255, 0, 0, 255]),
  ),
  edit(
    53,
    'تدوير صورة بمضاعفات ٩٠ درجة',
    [
      choice(p('Clockwise rotation', 'الدوران مع عقارب الساعة'), [
        ['90', '90°', '٩٠°'],
        ['180', '180°', '١٨٠°'],
        ['270', '270°', '٢٧٠°'],
      ]),
    ],
    (img, [angle]) => {
      const w = img.width,
        h = img.height
      const result =
        angle === '180'
          ? fromSource(w, h, (x, y) => at(img, w - 1 - x, h - 1 - y))
          : fromSource(h, w, (x, y) => (angle === '90' ? at(img, y, h - 1 - x) : at(img, w - 1 - y, x)))
      return output(result, 'rotated')
    },
    '2 × 2 px',
    firstIs([0, 0, 255, 255]),
  ),
  edit(
    54,
    'قلب صورة أفقيًا أو عموديًا',
    [
      choice(p('Direction', 'الاتجاه'), [
        ['x', 'Horizontal', 'أفقي'],
        ['y', 'Vertical', 'عمودي'],
      ]),
    ],
    (img, [mode]) =>
      output(
        fromSource(img.width, img.height, (x, y) =>
          at(img, mode === 'x' ? img.width - 1 - x : x, mode === 'y' ? img.height - 1 - y : y),
        ),
        'flipped',
      ),
    '2 × 2 px',
    firstIs([0, 255, 0, 255]),
  ),
  edit(
    56,
    'تسوية أفق الصورة بزاوية يحددها المستخدم',
    [n('Correction in degrees (clockwise)', 'التصحيح بالدرجات (مع عقارب الساعة)', 15)],
    (img, [value]) => {
      const angle = (between(number(value), -45, 45) * Math.PI) / 180
      const w = img.width,
        h = img.height,
        cx = (w - 1) / 2,
        cy = (h - 1) / 2
      return output(
        fromSource(w, h, (x, y) =>
          at(
            img,
            Math.round(cx + (x - cx) * Math.cos(angle) + (y - cy) * Math.sin(angle)),
            Math.round(cy - (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle)),
          ),
        ),
        'horizon',
      )
    },
    '2 × 2 px',
  ),
  edit(
    57,
    'إضافة حدّ وحشوة للصورة',
    [intField('Padding per side (px)', 'الحشوة من كل جانب (بكسل)', 1), color('Padding color', 'لون الحشوة', '#ffffff')],
    (img, [size, bg]) => {
      const margin = between(integer(size), 1, 2000)
      return output(
        fromSource(img.width + 2 * margin, img.height + 2 * margin, (x, y) =>
          mix(at(img, x - margin, y - margin), rgb(bg)),
        ),
        'padded',
      )
    },
    '4 × 4 px',
    firstIs(white),
  ),
  edit(
    58,
    'ملاءمة الصورة لنسبة أبعاد جديدة',
    [
      ...dimensionFields,
      choice(p('Fit mode', 'نوع الملاءمة'), [
        ['contain', 'Contain with padding', 'احتواء بحشوة'],
        ['cover', 'Cover and crop', 'ملء مع قص'],
      ]),
    ],
    (img, [w, h, mode]) => output(fit(img, integer(w), integer(h), mode === 'cover'), 'fitted'),
    '4 × 4 px',
  ),
  edit(
    60,
    'استبدال خلفية المناطق الشفافة بلون',
    [color('New background', 'الخلفية الجديدة', '#112233')],
    (img, [bg]) =>
      output(
        transform(img, (sample) => mix(sample, rgb(bg))),
        'new-background',
      ),
    '2 × 2 px',
    (img) => at(img, 1, 1).join(',') === '17,34,51,255',
  ),
  images(
    61,
    'دمج طبقتَي صور',
    [
      intField('Overlay horizontal offset', 'إزاحة الطبقة أفقيًا', 0),
      intField('Overlay vertical offset', 'إزاحة الطبقة عموديًا', 0),
      n('Overlay opacity (%)', 'عتامة الطبقة (٪)', 50),
    ],
    (items, [left, top, opacity]) => {
      const [base, overlay] = items
      if (items.length !== 2) invalid('Choose a base and overlay image.', 'اختر صورة أساسية وصورة تغطية.')
      const dx = integer(left),
        dy = integer(top),
        alpha = between(number(opacity), 0, 100) / 100
      return output(
        transform(base, (background, x, y) => {
          const sample = at(overlay, x - dx, y - dy)
          return mix([sample[0], sample[1], sample[2], sample[3] * alpha], background)
        }),
        'composited',
      )
    },
    '2 × 2 px',
  ),
  images(
    62,
    'إنشاء لوحة صور شبكية',
    [intField('Columns', 'الأعمدة', 2), intField('Cell size (px)', 'حجم الخلية بالبكسل', 2)],
    (items, [cols, side]) => {
      const columns = between(integer(cols), 1, 12),
        size = between(integer(side), 1, 1000),
        rows = Math.ceil(items.length / columns)
      checkedArea(columns * size, rows * size)
      const tiled = items.map((img) => fit(img, size, size, false, white))
      return output(
        fromSource(columns * size, rows * size, (x, y) => {
          const img = tiled[Math.floor(y / size) * columns + Math.floor(x / size)]
          return img ? at(img, x % size, y % size) : white
        }),
        'collage',
      )
    },
    '4 × 2 px',
  ),
  edit(
    65,
    'تحويل الصورة إلى كتل بكسل',
    [intField('Block size (px)', 'حجم الكتلة بالبكسل', 2)],
    (img, [value]) => {
      const size = between(integer(value), 2, 256)
      return output(
        fromSource(img.width, img.height, (x, y) =>
          at(
            img,
            Math.min(img.width - 1, Math.floor(x / size) * size + Math.floor(size / 2)),
            Math.min(img.height - 1, Math.floor(y / size) * size + Math.floor(size / 2)),
          ),
        ),
        'pixelated',
      )
    },
    '2 × 2 px',
    firstIs(clear),
  ),
  edit(
    66,
    'تمويه الصورة مع الحفاظ على منطقة تركيز',
    [intField('Blur radius (px)', 'نصف قطر التمويه (بكسل)', 1), ...cutter],
    (img, [radius, ...values]) => {
      const [x, y, w, h] = rect(img, values)
      const blurred = blur(img, between(integer(radius), 1, 40))
      return output(
        fromSource(img.width, img.height, (i, j) =>
          i >= x && j >= y && i < x + w && j < y + h ? at(img, i, j) : at(blurred, i, j),
        ),
        'selective-blur',
      )
    },
    '2 × 2 px',
    firstIs([255, 0, 0, 255]),
  ),
  edit(
    67,
    'زيادة الحدة بقناع التمويه',
    [intField('Blur radius (px)', 'نصف قطر التمويه (بكسل)', 1), n('Strength', 'القوة', 1)],
    (img, [radius, strength]) => {
      const blurred = blur(img, between(integer(radius), 1, 24)),
        level = between(number(strength), 0, 5)
      return output(
        transform(img, (original, x, y) => {
          const low = at(blurred, x, y)
          return [0, 1, 2].map((i) => original[i] + (original[i] - low[i]) * level).concat(original[3]) as RGBA
        }),
        'sharpened',
      )
    },
    '2 × 2 px',
  ),
  colorFilter(
    68,
    'تعديل تعريض وتباين الصورة',
    [n('Exposure stops', 'درجات التعريض', 0.3), n('Contrast multiplier', 'معامل التباين', 1.2)],
    ([exp, contrast]) => {
      const e = 2 ** between(number(exp), -5, 5),
        c = between(number(contrast), 0, 5)
      return (a) => [0, 1, 2].map((i) => (a[i] * e - 127.5) * c + 127.5).concat(a[3]) as RGBA
    },
  ),
  colorFilter(
    69,
    'موازنة بياض الصورة بقنوات لونية',
    [n('Red gain', 'معامل الأحمر', 1.1), n('Green gain', 'معامل الأخضر', 1), n('Blue gain', 'معامل الأزرق', 0.9)],
    (values) => {
      const gains = values.map((v) => between(number(v), 0.25, 3))
      return (a) => [0, 1, 2].map((i) => a[i] * gains[i]).concat(a[3]) as RGBA
    },
  ),
  colorFilter(
    71,
    'تحرير منحنى درجات الصورة',
    [
      block(
        p('Tone anchors x,y from 0 to 255, in ascending x', 'نقاط درجات س وص من ٠ إلى ٢٥٥ حسب ترتيب س'),
        '0,0\n128,180\n255,255',
      ),
    ],
    ([value]) => {
      const points = itemList(value).map(numbers)
      if (
        points.length < 2 ||
        points.length > 30 ||
        points.some(
          (p, i) => p.length !== 2 || p.some((x) => x < 0 || x > 255) || (i > 0 && p[0] <= points[i - 1][0]),
        ) ||
        points[0][0] !== 0 ||
        points.at(-1)?.[0] !== 255
      )
        invalid('Use anchors in strictly increasing x order from 0 to 255.', 'استخدم نقاطًا تزداد فيها س من ٠ إلى ٢٥٥.')
      const table = Array.from({ length: 256 }, (_, x) => {
        const index = Math.max(
          1,
          points.findIndex((point) => point[0] >= x),
        )
        const [a, b] = [points[index - 1], points[index]]
        return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
      })
      return (a) => [table[a[0]], table[a[1]], table[a[2]], a[3]]
    },
  ),
  edit(
    72,
    'إضافة تظليل لأطراف الصورة',
    [n('Strength (%)', 'القوة (٪)', 50)],
    (img, [strength]) => {
      const ratio = between(number(strength), 0, 100) / 100
      return output(
        transform(img, (p, x, y) => {
          const fx = ((x + 0.5) / img.width) * 2 - 1,
            fy = ((y + 0.5) / img.height) * 2 - 1,
            f = 1 - (ratio * (fx * fx + fy * fy)) / 2
          return [p[0] * f, p[1] * f, p[2] * f, p[3]]
        }),
        'vignette',
      )
    },
    '2 × 2 px',
  ),
  colorFilter(
    73,
    'عكس ألوان الصورة',
    [],
    () => (p) => [255 - p[0], 255 - p[1], 255 - p[2], p[3]],
    firstIs([0, 255, 255, 255]),
  ),
  colorFilter(
    74,
    'معالجة الصورة بلونين',
    [color('Shadow color', 'لون الظل', '#000000'), color('Highlight color', 'لون الضوء', '#ffffff')],
    ([dark, light]) => {
      const a = rgb(dark),
        b = rgb(light)
      return (p) => {
        const f = gray(p[0], p[1], p[2]) / 255
        return [0, 1, 2].map((i) => a[i] * (1 - f) + b[i] * f).concat(p[3]) as RGBA
      }
    },
  ),
  edit(
    76,
    'تحويل صور JPEG وPNG إلى PNG',
    [],
    (img) => output(img, 'converted-image'),
    '2 × 2 px',
    firstIs([255, 0, 0, 255]),
  ),
  images(
    79,
    'إعادة ترميز الصور دفعة واحدة إلى PNG محسّن',
    [],
    (items) => {
      const entries: Record<string, Uint8Array> = Object.create(null)
      items.forEach((img, i) => {
        entries['optimized-' + (i + 1) + '.png'] = png(img, 9)
      })
      return zip(entries, 'optimized-images')
    },
    'optimized-1.png\noptimized-2.png',
  ),
  edit(
    80,
    'إنشاء نُسخ صور بعروض متجاوبة',
    [f('Target widths (px), comma-separated', 'العروض بالبكسل مفصولة بفواصل', '1,2,4')],
    (img, [value]) => {
      const widths = [...new Set(numbers(value))]
      if (widths.length > 12 || widths.some((w) => !Number.isInteger(w) || w < 1 || w > 4096)) invalid()
      const entries: Record<string, Uint8Array> = Object.create(null)
      for (const w of widths)
        entries['image-' + w + 'w.png'] = png(scale(img, w, Math.max(1, Math.round((w * img.height) / img.width))))
      return zip(entries, 'responsive-images')
    },
    'image-1w.png\nimage-2w.png\nimage-4w.png',
  ),
  edit(
    81,
    'إنشاء صورة مصغّرة مربعة',
    [intField('Thumbnail side (px)', 'ضلع الصورة المصغرة (بكسل)', 1)],
    (img, [side]) => {
      const d = between(integer(side), 1, 1024)
      return output(fit(img, d, d, true), 'thumbnail')
    },
    '1 × 1 px',
  ),
  images(
    82,
    'إنشاء شريط صور Sprite وملف CSS',
    [],
    (items) => {
      const width = items.reduce((sum, img) => sum + img.width, 0),
        height = Math.max(...items.map((img) => img.height))
      let start = 0
      const widthLookup = items.map((img, i) => {
        const x = start
        start += img.width
        return { x, i }
      })
      const sheet = fromSource(width, height, (x, y) => {
        const item = widthLookup.findLast((img) => img.x <= x)!
        return at(items[item.i], x - item.x, y)
      })
      const styles = widthLookup
        .map(
          ({ x, i }) =>
            '.sprite-' +
            (i + 1) +
            ' { width: ' +
            items[i].width +
            'px; height: ' +
            items[i].height +
            'px; background: url("sprite.png") -' +
            x +
            'px 0; }',
        )
        .join('\n')
      return zip({ 'sprite.png': png(sheet), 'sprites.css': new TextEncoder().encode(styles) }, 'sprite-sheet')
    },
    'sprite.png\nsprites.css',
  ),
  edit(
    83,
    'استخراج إطارات شبكة الصور',
    [intField('Columns', 'الأعمدة', 2), intField('Rows', 'الصفوف', 1)],
    (img, [cols, rows]) => {
      const a = between(integer(cols), 1, 20),
        b = between(integer(rows), 1, 20)
      if (a * b > 60 || img.width % a || img.height % b)
        invalid(
          'The image must divide evenly into at most 60 cells.',
          'يجب أن تنقسم الصورة بالتساوي إلى ٦٠ خلية كحد أقصى.',
        )
      const width = img.width / a,
        height = img.height / b,
        parts: Record<string, Uint8Array> = Object.create(null)
      for (let row = 0; row < b; row++)
        for (let col = 0; col < a; col++)
          parts['frame-' + (row * a + col + 1) + '.png'] = png(
            fromSource(width, height, (x, y) => at(img, x + col * width, y + row * height)),
          )
      return zip(parts, 'sprite-frames')
    },
    'frame-1.png\nframe-2.png',
  ),
  edit(
    85,
    'تسطيح شفافية الصورة إلى خلفية بيضاء',
    [],
    (img) =>
      output(
        transform(img, (pixel) => mix(pixel, white)),
        'flattened',
      ),
    '2 × 2 px',
    (img) => at(img, 1, 1).every((v) => v === 255),
  ),
  edit(
    86,
    'فحص وجود بكسلات شفافة',
    [],
    (img) => {
      let transparent = 0,
        partial = 0
      for (let i = 3; i < img.data.length; i += 4) {
        if (!img.data[i]) transparent++
        else if (img.data[i] < 255) partial++
      }
      return 'Transparent: ' + transparent + '\nPartially transparent: ' + partial
    },
    'Transparent: 1\nPartially transparent: 0',
  ),
  edit(
    89,
    'تكبير صورة بالاستيفاء الثنائي',
    [intField('Scale factor', 'معامل التكبير', 2)],
    (img, [raw]) => {
      const factor = between(integer(raw), 2, 8)
      return output(scale(img, img.width * factor, img.height * factor), 'upscaled')
    },
    '4 × 4 px',
  ),
  edit(
    90,
    'تكبير فن البكسل بطريقة أقرب جار',
    [intField('Integer zoom factor', 'عامل التكبير الصحيح', 2)],
    (img, [value]) => {
      const factor = between(integer(value), 2, 16)
      return output(scale(img, img.width * factor, img.height * factor, false), 'pixel-art')
    },
    '4 × 4 px',
    (img) => at(img, 1, 1).join(',') === '255,0,0,255',
  ),
  colorFilter(
    91,
    'تقليل درجات الألوان في الصورة',
    [intField('Levels per color channel', 'الدرجات لكل قناة لونية', 4)],
    ([value]) => {
      const steps = between(integer(value), 2, 16) - 1
      return (p) => [0, 1, 2].map((i) => (Math.round((p[i] * steps) / 255) * 255) / steps).concat(p[3]) as RGBA
    },
  ),
  edit(
    93,
    'حساب أبعاد طباعة صورة',
    [n('Print pixels per inch', 'البكسلات لكل بوصة في الطباعة', 200)],
    (img, [value]) => {
      const ppi = aboveZero(number(value))
      return (
        format(img.width / ppi) +
        ' × ' +
        format(img.height / ppi) +
        ' in\n' +
        format((img.width * 25.4) / ppi) +
        ' × ' +
        format((img.height * 25.4) / ppi) +
        ' mm'
      )
    },
    '0.01 × 0.01 in\n0.254 × 0.254 mm',
  ),
  edit(
    106,
    'عرض مدرج سطوع الصورة',
    [intField('Bins', 'الفئات', 4)],
    (img, [value]) => {
      const count = between(integer(value), 2, 64),
        bins = Array.from({ length: count }, () => 0)
      for (let i = 0; i < img.data.length; i += 4)
        if (img.data[i + 3]) bins[Math.floor((gray(img.data[i], img.data[i + 1], img.data[i + 2]) * count) / 256)]++
      const peak = Math.max(...bins, 1),
        w = 500 / count
      const bars = bins
        .map((v, i) => {
          const h = (180 * v) / peak
          return `<rect x="${i * w}" y="${195 - h}" width="${w - 1}" height="${h}" fill="#881337"/>`
        })
        .join('')
      return {
        ...svg('<rect width="500" height="200" fill="#fff"/>' + bars, 500, 200, 'histogram.svg'),
        text: bins.join(', '),
      }
    },
    '2, 0, 1, 0',
  ),
  edit(
    107,
    'فصل قنوات الصورة اللونية',
    [],
    (img) => {
      const result: Record<string, Uint8Array> = Object.create(null)
      for (const [i, name] of ['red', 'green', 'blue'].entries())
        result[name + '.png'] = png(transform(img, (p) => [p[i], p[i], p[i], p[3]]))
      return zip(result, 'image-channels')
    },
    'red.png\ngreen.png\nblue.png',
  ),
  colorFilter(
    108,
    'استخراج قناع ألفا من صورة',
    [],
    () => (p) => [p[3], p[3], p[3], 255],
    (img) => at(img, 1, 1).join(',') === '0,0,0,255',
  ),
  edit(
    109,
    'استخراج الألوان الغالبة',
    [intField('Maximum colors', 'أقصى عدد للألوان', 3)],
    (img, [value]) => {
      const count = between(integer(value), 1, 20),
        map = new Map<string, number>()
      for (let i = 0; i < img.data.length; i += 4)
        if (img.data[i + 3] >= 128) {
          const key =
            '#' + [0, 1, 2].map((c) => (Math.round(img.data[i + c] / 17) * 17).toString(16).padStart(2, '0')).join('')
          map.set(key, (map.get(key) ?? 0) + 1)
        }
      return (
        [...map]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
          .slice(0, count)
          .map(([color, count]) => color + '\t' + count)
          .join('\n') || 'No opaque pixels'
      )
    },
    '#0000ff\t1\n#00ff00\t1\n#ff0000\t1',
  ),
  edit(
    111,
    'كشف حواف الصورة بمرشح Sobel',
    [],
    (img) => {
      const l = (x: number, y: number) => {
        const [r, g, b] = clampedAt(img, x, y)
        return gray(r, g, b)
      }
      return output(
        transform(img, (p, x, y) => {
          const gx =
            l(x + 1, y - 1) + 2 * l(x + 1, y) + l(x + 1, y + 1) - l(x - 1, y - 1) - 2 * l(x - 1, y) - l(x - 1, y + 1)
          const gy =
            l(x - 1, y + 1) + 2 * l(x, y + 1) + l(x + 1, y + 1) - l(x - 1, y - 1) - 2 * l(x, y - 1) - l(x + 1, y - 1)
          const magnitude = Math.hypot(gx, gy) / 2
          return [magnitude, magnitude, magnitude, p[3]]
        }),
        'edges',
      )
    },
    '2 × 2 px',
  ),
  edit(
    112,
    'تقليل ضوضاء الصورة بمرشح وسيط',
    [],
    (img) => {
      if (img.width * img.height > 2_000_000)
        invalid('Use an image below two megapixels for this filter.', 'استخدم صورة أقل من مليوني بكسل لهذا المرشح.')
      return output(
        transform(img, (p, x, y) => {
          const list: RGBA[] = []
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) list.push(clampedAt(img, x + dx, y + dy))
          return [0, 1, 2].map((c) => list.map((p) => p[c]).sort((a, b) => a - b)[4]).concat(p[3]) as RGBA
        }),
        'denoised',
      )
    },
    '2 × 2 px',
  ),
  colorFilter(
    115,
    'تحويل الصورة إلى أبيض وأسود بعتبة',
    [intField('Threshold (0–255)', 'العتبة (٠–٢٥٥)', 120)],
    ([value]) => {
      const threshold = between(integer(value), 0, 255)
      return (p) => {
        const v = gray(p[0], p[1], p[2]) >= threshold ? 255 : 0
        return [v, v, v, p[3]]
      }
    },
    firstIs([0, 0, 0, 255]),
  ),
  edit(
    118,
    'فحص لون بكسل عند إحداثياته',
    [intField('x from the left', 'س من اليسار', 0), intField('y from the top', 'ص من الأعلى', 0)],
    (img, [x, y]) =>
      'RGBA: ' + at(img, between(integer(x), 0, img.width - 1), between(integer(y), 0, img.height - 1)).join(', '),
    'RGBA: 255, 0, 0, 255',
  ),
  edit(
    120,
    'قياس حدة الصورة بتباين لابلاسيان',
    [],
    (img) => {
      let sum = 0,
        squares = 0
      const atGray = (x: number, y: number) => {
        const p = clampedAt(img, x, y)
        return gray(p[0], p[1], p[2])
      }
      for (let y = 0; y < img.height; y++)
        for (let x = 0; x < img.width; x++) {
          const v = 4 * atGray(x, y) - atGray(x - 1, y) - atGray(x + 1, y) - atGray(x, y - 1) - atGray(x, y + 1)
          sum += v
          squares += v * v
        }
      const total = img.width * img.height
      return 'Laplacian variance: ' + (squares / total - (sum / total) ** 2).toFixed(2)
    },
    'Laplacian variance: 36522.98',
  ),
  images(
    121,
    'إنشاء خريطة فروق بكسلات صورتين',
    [],
    (items) => {
      const [a, b] = items
      if (items.length !== 2 || a.width !== b.width || a.height !== b.height)
        invalid('Choose exactly two images of matching dimensions.', 'اختر صورتين لهما الأبعاد نفسها.')
      return output(
        transform(a, (left, x, y) => {
          const right = at(b, x, y)
          const v = Math.max(...left.map((c, i) => Math.abs(c - right[i])))
          return [v, v * 0.2, 0, 255]
        }),
        'difference',
      )
    },
    '2 × 2 px',
  ),
  edit(
    122,
    'طمس مساحة من الصورة بمستطيل معتم',
    [...cutter, color('Cover color', 'لون الغطاء', '#000000')],
    (img, values) => {
      const [x, y, w, h] = rect(img, values.slice(0, 4)),
        c = rgb(values[4])
      return output(
        transform(img, (p, i, j) => (i >= x && j >= y && i < x + w && j < y + h ? c : p)),
        'covered-image',
      )
    },
    '2 × 2 px',
    firstIs([0, 0, 0, 255]),
  ),
  edit(
    123,
    'اقتصاص الحواف الشفافة تمامًا',
    [],
    (img) => {
      let l = img.width,
        t = img.height,
        r = -1,
        b = -1
      for (let y = 0; y < img.height; y++)
        for (let x = 0; x < img.width; x++)
          if (img.data[(y * img.width + x) * 4 + 3]) {
            l = Math.min(l, x)
            t = Math.min(t, y)
            r = Math.max(r, x)
            b = Math.max(b, y)
          }
      if (l > r) invalid('The image is fully transparent.', 'الصورة شفافة بالكامل.')
      return output(
        fromSource(r - l + 1, b - t + 1, (x, y) => at(img, x + l, y + t)),
        'trimmed',
      )
    },
    '2 × 2 px',
  ),
  edit(
    125,
    'فحص أبعاد الصورة وعدد بكسلاتها',
    [],
    (img) => dimensions(img) + '\nPixels: ' + img.width * img.height,
    '2 × 2 px\nPixels: 4',
  ),
]

function imageForeground(img: PixelImage, background: RGBA, tolerance: number) {
  const marked = new Uint8Array(img.width * img.height)
  const queue = new Uint32Array(marked.length)
  let first = 0
  let last = 0
  function visit(x: number, y: number) {
    const i = img.width * y + x
    if (marked[i]) return
    const p = at(img, x, y)
    if (p[3] && Math.hypot(p[0] - background[0], p[1] - background[1], p[2] - background[2]) > tolerance) return
    marked[i] = 1
    queue[last++] = i
  }
  for (let x = 0; x < img.width; x++) {
    visit(x, 0)
    visit(x, img.height - 1)
  }
  for (let y = 0; y < img.height; y++) {
    visit(0, y)
    visit(img.width - 1, y)
  }
  while (first < last) {
    const i = queue[first++]
    const x = i % img.width,
      y = Math.floor(i / img.width)
    if (x > 0) visit(x - 1, y)
    if (x + 1 < img.width) visit(x + 1, y)
    if (y > 0) visit(x, y - 1)
    if (y + 1 < img.height) visit(x, y + 1)
  }
  return transform(img, (p, x, y) => (marked[y * img.width + x] ? clear : p))
}
function packageSizes(img: PixelImage, sizes: number[]) {
  return sizes.map((size) => {
    const padded = fit(img, size, size, false)
    return { size, png: png(padded) }
  })
}
function ico(entries: ReturnType<typeof packageSizes>) {
  const headBytes = 6 + 16 * entries.length
  const data = new Uint8Array(headBytes + entries.reduce((sum, entry) => sum + entry.png.length, 0))
  const view = new DataView(data.buffer)
  view.setUint16(2, 1, true)
  view.setUint16(4, entries.length, true)
  let offset = headBytes
  entries.forEach((entry, i) => {
    const slot = 6 + 16 * i
    data[slot] = data[slot + 1] = entry.size === 256 ? 0 : entry.size
    view.setUint16(slot + 4, 1, true)
    view.setUint16(slot + 6, 32, true)
    view.setUint32(slot + 8, entry.png.length, true)
    view.setUint32(slot + 12, offset, true)
    data.set(entry.png, offset)
    offset += entry.png.length
  })
  return data
}

operations.push(
  {
    ...edit(
      59,
      'إزالة خلفية الصورة أحادية اللون',
      [
        color('Background color to remove', 'لون الخلفية المراد إزالتها', '#ff0000'),
        n('Color tolerance (0–200)', 'تفاوت اللون (٠–٢٠٠)', 15),
      ],
      (img, [background, limit]) =>
        output(imageForeground(img, rgb(background), between(number(limit), 0, 200)), 'background-removed'),
      '2 × 2 px',
      (img) => at(img, 0, 0)[3] === 0 && at(img, 1, 0)[1] === 255,
    ),
    description: p(
      'Remove solid-color backgrounds connected to the image edges. Choose the color and adjust the tolerance.',
      'أزل الخلفيات أحادية اللون المتصلة بحواف الصورة. اختر اللون واضبط التفاوت.',
    ),
  },
  colorFilter(
    70,
    'تعديل درجة اللون والتشبّع',
    [n('Hue shift (degrees)', 'تغيير درجة اللون (درجة)', 120), n('Saturation multiplier', 'معامل التشبّع', 1)],
    ([hue, sat]) => {
      const rotation = number(hue) / 60,
        saturation = between(number(sat), 0, 4)
      return ([r, g, b, alpha]) => {
        const high = Math.max(r, g, b) / 255,
          low = Math.min(r, g, b) / 255
        const diff = high - low,
          light = (high + low) / 2
        if (!diff || !saturation) return [255 * light, 255 * light, 255 * light, alpha]
        const hi = Math.max(r, g, b)
        const channel =
          hi === r ? (g - b) / (255 * diff) : hi === g ? (b - r) / (255 * diff) + 2 : (r - g) / (255 * diff) + 4
        const h = (((channel + rotation) % 6) + 6) % 6
        const chroma = Math.min(1, (diff / (1 - Math.abs(2 * light - 1))) * saturation) * (1 - Math.abs(2 * light - 1))
        const x = chroma * (1 - Math.abs((h % 2) - 1)),
          m = light - chroma / 2
        const options = [
          [chroma, x, 0],
          [x, chroma, 0],
          [0, chroma, x],
          [0, x, chroma],
          [x, 0, chroma],
          [chroma, 0, x],
        ]
        return options[Math.floor(h)].map((v) => (v + m) * 255).concat(alpha) as RGBA
      }
    },
    firstIs([0, 255, 0, 255]),
  ),
  colorFilter(
    75,
    'استعادة ألوان صورة سالبة بقناع لوني',
    [color('Negative film base color', 'لون أساس الفيلم السالب', '#ffffff')],
    ([base]) => {
      const max = rgb(base)
      return (p) => [0, 1, 2].map((i) => 255 * (1 - p[i] / Math.max(max[i], 1))).concat(p[3]) as RGBA
    },
    firstIs([0, 255, 255, 255]),
  ),
  edit(
    94,
    'إنشاء حزمة أيقونات PNG بأحجام مختلفة',
    [f('Icon sizes in pixels', 'مقاسات الأيقونات بالبكسل', '32,64,128')],
    (img, [input]) => {
      const sizes = [...new Set(numbers(input))]
      if (sizes.length > 12 || sizes.some((size) => !Number.isInteger(size) || size < 8 || size > 1024)) invalid()
      return zip(
        Object.fromEntries(packageSizes(img, sizes).map(({ size, png }) => ['icon-' + size + '.png', png])),
        'icons',
      )
    },
    'icon-32.png\nicon-64.png\nicon-128.png',
  ),
  edit(
    95,
    'إنشاء حزمة favicon بصيغتي ICO وPNG',
    [],
    (img) => {
      const icons = packageSizes(img, [16, 32, 48, 180, 192, 512])
      return zip(
        {
          'favicon.ico': ico(icons.slice(0, 3)),
          ...Object.fromEntries(icons.map(({ size, png }) => ['icon-' + size + '.png', png])),
        },
        'favicon-package',
      )
    },
    'favicon.ico\nicon-16.png\nicon-32.png\nicon-48.png\nicon-180.png\nicon-192.png\nicon-512.png',
  ),
  edit(
    96,
    'معاينة المنطقة الآمنة لصورة اجتماعية',
    [
      n('Horizontal edge margin (%)', 'هامش الأطراف الأفقية (٪)', 10),
      n('Vertical edge margin (%)', 'هامش الأطراف الرأسية (٪)', 10),
    ],
    (img, [a, b]) => {
      const horizontal = between(number(a), 0, 49) / 100,
        vertical = between(number(b), 0, 49) / 100
      return output(
        transform(img, (p, x, y) =>
          x < img.width * horizontal ||
          y < img.height * vertical ||
          x >= img.width * (1 - horizontal) ||
          y >= img.height * (1 - vertical)
            ? mix([96, 0, 41, 130], p)
            : p,
        ),
        'safe-area',
      )
    },
    '2 × 2 px',
  ),
  edit(
    97,
    'إضافة منطقة نزف للطباعة بتكرار الحواف',
    [intField('Bleed pixels per side', 'بكسلات النزف لكل جانب', 1)],
    (img, [input]) => {
      const bleed = between(integer(input), 1, 1000)
      return output(
        fromSource(img.width + 2 * bleed, img.height + 2 * bleed, (x, y) => clampedAt(img, x - bleed, y - bleed)),
        'print-bleed',
      )
    },
    '4 × 4 px',
    firstIs([255, 0, 0, 255]),
  ),
  edit(
    98,
    'معاينة تكرار بلاطة الصورة ٣×٣',
    [],
    (img) =>
      output(
        fromSource(img.width * 3, img.height * 3, (x, y) => at(img, x % img.width, y % img.height)),
        'tile-preview',
      ),
    '6 × 6 px',
  ),
  {
    number: 100,
    arabic: 'تحديد تنسيق ملف الصورة حسب توقيعه',
    category: 'image',
    fields: [files(p('Image file', 'ملف الصورة'), 'image/*')],
    expected: 'PNG',
    prepare: () => [[fixture()]],
    run: async ([files]) => {
      if (!Array.isArray(files)) invalid()
      const bytes = new Uint8Array(await files[0].slice(0, 16).arrayBuffer())
      const prefix = String.fromCharCode(...bytes)
      if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'JPEG'
      if (prefix.startsWith('\u0089PNG\r\n\u001a\n')) return 'PNG'
      if (/^GIF8[79]a/.test(prefix)) return 'GIF'
      if (prefix.startsWith('RIFF') && prefix.slice(8, 12) === 'WEBP') return 'WebP'
      if (prefix.startsWith('BM')) return 'BMP'
      if (prefix.startsWith('II*\0') || prefix.startsWith('MM\0*')) return 'TIFF'
      if (prefix.slice(4, 8) === 'ftyp' && ['avif', 'avis'].includes(prefix.slice(8, 12))) return 'AVIF'
      return 'Unrecognized image signature'
    },
  },
  edit(
    124,
    'تحرير معلومات DPI في صورة PNG',
    [intField('Dots per inch', 'النقاط لكل بوصة', 300)],
    (img, [value]) => {
      const dpi = between(integer(value), 1, 24000)
      const before = png(img)
      const added = new Uint8Array(21)
      const dw = new DataView(added.buffer)
      dw.setUint32(0, 9)
      added.set(new TextEncoder().encode('pHYs'), 4)
      const ppm = Math.round(dpi / 0.0254)
      dw.setUint32(8, ppm)
      dw.setUint32(12, ppm)
      added[16] = 1
      let crc = -1
      for (const byte of added.subarray(4, 17)) {
        crc ^= byte
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
      }
      dw.setUint32(17, crc ^ -1)
      const data = new Uint8Array(before.length + added.length)
      data.set(before.subarray(0, 33), 0)
      data.set(added, 33)
      data.set(before.subarray(33), 54)
      return {
        text: dimensions(img),
        file: { blob: new Blob([data], { type: 'image/png' }), name: 'dpi.png' },
        preview: true,
      }
    },
    '2 × 2 px',
  ),
)
