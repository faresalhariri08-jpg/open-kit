import { encode as jpeg } from 'jpeg-js'
import exifr from 'exifr'
import piexif from 'piexifjs'
import { Unzlib } from 'fflate'
import { at, decode, edit, fixture, fromSource, image, images, output, zip, type PixelImage, type RGBA } from './image'
import { sanitizedSvg } from './vector'
import { XMLSerializer } from '@xmldom/xmldom'
import { createCanvas, isNode, ocrLanguages, pngBlob, readOcr } from './pdf-engine'
import {
  asJson,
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
  type Input,
  type Operation,
  type Output,
} from './model'

const p = pair
const n = (en: string, ar: string, sample: number, whole = false) => decimal(p(en, ar), sample, whole)
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const pngJpeg = files(p('PNG or JPEG image', 'صورة PNG أو JPEG'), '.png,.jpg,.jpeg')
const jpegOnly = files(p('JPEG photo', 'صورة JPEG'), '.jpg,.jpeg')
const white: RGBA = [255, 255, 255, 255]
const black: RGBA = [0, 0, 0, 255]
const gray = ([r, g, b]: RGBA) => 0.299 * r + 0.587 * g + 0.114 * b
function filtered(img: PixelImage, fn: (pixel: RGBA, x: number, y: number) => RGBA) {
  return fromSource(img.width, img.height, (x, y) => fn(at(img, x, y), x, y))
}
function makeJpeg(img: PixelImage, quality: number) {
  const solid = filtered(img, ([r, g, b, a]) => {
    const alpha = a / 255
    return [
      Math.round(r * alpha + 255 * (1 - alpha)),
      Math.round(g * alpha + 255 * (1 - alpha)),
      Math.round(b * alpha + 255 * (1 - alpha)),
      255,
    ]
  })
  return Uint8Array.from(jpeg({ ...solid, data: new Uint8Array(solid.data) }, quality).data)
}
const resultJpeg = (bytes: Uint8Array<ArrayBuffer>, name: string, text: string) => ({
  text,
  file: { blob: new Blob([bytes], { type: 'image/jpeg' }), name },
  preview: true,
})
function nearest(img: PixelImage, x: number, y: number) {
  return at(
    img,
    Math.max(0, Math.min(img.width - 1, Math.round(x))),
    Math.max(0, Math.min(img.height - 1, Math.round(y))),
  )
}
function imageName(file: File) {
  return file.name.slice(0, 120)
}
function useImage(
  id: number,
  ar: string,
  fields: FieldSpec[],
  fn: (input: File, values: string[]) => Promise<Output | string>,
  expected: Operation['expected'],
  sample: () => Promise<File> | File = fixture,
  desc?: Operation['description'],
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'image',
    fields,
    expected,
    description: desc,
    prepare: async () => [[await sample()], ...fields.slice(1).map((x) => x.sample)],
    run: async ([photo, ...values]) => {
      if (!Array.isArray(photo)) invalid()
      return fn(photo[0], values as string[])
    },
  }
}
function dataUrl(data: Uint8Array) {
  let output = ''
  for (let i = 0; i < data.length; i += 8192) output += String.fromCharCode(...data.subarray(i, i + 8192))
  return 'data:image/jpeg;base64,' + btoa(output)
}
const fromData = (url: string) => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (ch) => ch.charCodeAt(0))
const fixtureJpeg = (extra: Record<number, unknown> = {}) => {
  const img = fromSource(6, 4, (x, y) => (x < 3 ? (y < 2 ? [255, 0, 0, 255] : [0, 255, 0, 255]) : [0, 0, 255, 255]))
  const zero = { [piexif.ImageIFD.ImageDescription]: 'Open Kit', [piexif.ImageIFD.Make]: 'Example', ...extra }
  const encoded = piexif.insert(
    piexif.dump({
      '0th': zero,
      Exif: { [piexif.ExifIFD.DateTimeOriginal]: '2026:01:01 12:34:56' },
      GPS: {
        [piexif.GPSIFD.GPSLatitudeRef]: 'N',
        [piexif.GPSIFD.GPSLongitudeRef]: 'E',
        [piexif.GPSIFD.GPSLatitude]: [
          [24, 1],
          [42, 1],
          [0, 1],
        ],
        [piexif.GPSIFD.GPSLongitude]: [
          [46, 1],
          [42, 1],
          [0, 1],
        ],
      },
    }),
    dataUrl(makeJpeg(img, 90)),
  )
  return new File([fromData(encoded)], 'exif.jpg', { type: 'image/jpeg' })
}
function rectify(img: PixelImage, value: string, width: number, height: number) {
  const points = value.split(';').map(numbers)
  if (
    points.length !== 4 ||
    points.some((pt) => pt.length !== 2 || pt[0] < 0 || pt[1] < 0 || pt[0] > img.width - 1 || pt[1] > img.height - 1)
  )
    invalid()
  const direction = points.map(([x, y], i) => {
    const [a, b] = points[(i + 1) % 4],
      [c, d] = points[(i + 2) % 4]
    return (a - x) * (d - b) - (b - y) * (c - a)
  })
  if (!direction.every((v) => v > 0))
    invalid(
      'Use corners clockwise from top left, with no crossing.',
      'استخدم الزوايا مع عقارب الساعة بدءًا من أعلى اليسار دون تقاطع.',
    )
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = points
  const dx1 = x1 - x2,
    dx2 = x3 - x2,
    dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2,
    dy2 = y3 - y2,
    dy3 = y0 - y1 + y2 - y3
  const denominator = dx1 * dy2 - dx2 * dy1
  if (Math.abs(denominator) < 1e-10) invalid()
  const g = (dx3 * dy2 - dx2 * dy3) / denominator,
    h = (dx1 * dy3 - dx3 * dy1) / denominator
  return fromSource(width, height, (x, y) => {
    const u = x / (width - 1),
      v = y / (height - 1)
    const w = 1 + g * u + h * v
    return nearest(
      img,
      ((x1 - x0 + g * x1) * u + (x3 - x0 + h * x3) * v + x0) / w,
      ((y1 - y0 + g * y1) * u + (y3 - y0 + h * y3) * v + y0) / w,
    )
  })
}
async function pngBytes(image: PixelImage) {
  return new Uint8Array(await output(image, 'photo').file!.blob.arrayBuffer())
}
const photoFile = (w: number, h: number, fn: (x: number, y: number) => RGBA) => fixture(fromSource(w, h, fn))
function qualityScore(a: PixelImage, b: PixelImage) {
  const squared = a.data.reduce((sum, value, i) => (i % 4 === 3 ? sum : sum + (value - b.data[i]) ** 2), 0)
  return squared ? format(10 * Math.log10(255 ** 2 / (squared / (a.width * a.height * 3))), 6) + ' dB' : '∞ dB'
}
let resvgReady: Promise<void> | undefined
async function renderSvg(source: string, width: number) {
  const lib = await import('@resvg/resvg-wasm')
  resvgReady ??= (async () => {
    const url = new URL('../../node_modules/@resvg/resvg-wasm/index_bg.wasm', import.meta.url)
    if (!isNode) return lib.initWasm(fetch(url))
    const name = 'node:fs/promises'
    const fs = (await import(/* @vite-ignore */ name)) as typeof import('node:fs/promises')
    return lib.initWasm(await fs.readFile(url))
  })()
  await resvgReady
  const raw = sanitizedSvg(source)
  const size =
    raw
      .getAttribute('viewBox')
      ?.trim()
      .split(/[,\s]+/)
      .map(Number) || []
  const h = size.length === 4 ? size[3] : Number(raw.getAttribute('height'))
  const w = size.length === 4 ? size[2] : Number(raw.getAttribute('width'))
  if (!Number.isFinite(h / w) || h <= 0 || w <= 0 || (width * h) / w > 4000)
    invalid(
      'Use a positive numeric SVG width and height or viewBox.',
      'استخدم عرضًا وارتفاعًا رقميين موجبين أو مجال عرض SVG.',
    )
  const engine = new lib.Resvg(new XMLSerializer().serializeToString(raw), {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: false },
  })
  try {
    const image = engine.render()
    try {
      return { width: image.width, height: image.height, data: new Uint8ClampedArray(image.pixels) }
    } finally {
      image.free()
    }
  } finally {
    engine.free()
  }
}
function photoHash(img: PixelImage) {
  const hashes: number[] = []
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const yPos = (y * (img.height - 1)) / 7
      hashes.push(
        Number(
          gray(nearest(img, (x * (img.width - 1)) / 8, yPos)) >
            gray(nearest(img, ((x + 1) * (img.width - 1)) / 8, yPos)),
        ),
      )
    }
  return hashes
}
function rotateDeskew(img: PixelImage, angle: number) {
  const r = (angle * Math.PI) / 180,
    c = Math.cos(r),
    s = Math.sin(r)
  const cx = (img.width - 1) / 2,
    cy = (img.height - 1) / 2
  return fromSource(img.width, img.height, (x, y) => {
    const a = Math.round((x - cx) * c + (y - cy) * s + cx),
      b = Math.round((y - cy) * c - (x - cx) * s + cy)
    return at(img, a, b, white)
  })
}
function boundedInflater(data: Uint8Array) {
  const chunks: Uint8Array[] = []
  let total = 0
  const inflater = new Unzlib((chunk) => {
    total += chunk.length
    if (total > 8 * 1024 * 1024) invalid('The ICC profile is too large.', 'ملف ICC كبير جدًا.')
    chunks.push(chunk)
  })
  for (let i = 0; i < data.length; i += 1024) inflater.push(data.subarray(i, i + 1024), i + 1024 >= data.length)
  const result = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.length
  }
  return result
}
function colorProfile(bytes: Uint8Array) {
  const ascii = new TextDecoder('ascii')
  if (bytes[0] === 137 && bytes[1] === 80) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    for (let i = 8; i + 12 <= bytes.length;) {
      const length = view.getUint32(i)
      if (length > bytes.length - i - 12) invalid()
      const label = ascii.decode(bytes.subarray(i + 4, i + 8))
      if (label === 'iCCP') {
        const payload = bytes.subarray(i + 8, i + 8 + length),
          end = payload.indexOf(0)
        if (end < 1 || payload[end + 1] !== 0) invalid()
        return boundedInflater(payload.subarray(end + 2))
      }
      i += length + 12
    }
  } else if (bytes[0] === 255 && bytes[1] === 216) {
    const parts: Uint8Array[] = []
    let partCount = 0
    for (let pos = 2; pos + 4 < bytes.length && bytes[pos] === 255 && bytes[pos + 1] !== 218;) {
      const length = bytes[pos + 2] * 256 + bytes[pos + 3]
      if (length < 2 || pos + 2 + length > bytes.length) break
      if (
        bytes[pos + 1] === 226 &&
        ascii.decode(bytes.subarray(pos + 4, pos + 16)) === 'ICC_PROFILE\0' &&
        length >= 16
      ) {
        const index = bytes[pos + 16],
          count = bytes[pos + 17]
        if (!index || index > count || (partCount && count !== partCount) || parts[index - 1]) invalid()
        parts[index - 1] = bytes.subarray(pos + 18, pos + 2 + length)
        partCount = count
      }
      pos += 2 + length
    }
    if (partCount) {
      if (parts.filter(Boolean).length !== partCount) invalid()
      const profile = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
      let from = 0
      for (const part of parts) {
        profile.set(part, from)
        from += part.length
      }
      return profile
    }
  }
}
async function ocrFixture() {
  const canvas = await createCanvas(700, 165),
    con = canvas.getContext('2d')
  con.fillStyle = '#fff'
  con.fillRect(0, 0, 700, 165)
  con.font = 'bold 62px sans-serif'
  con.fillStyle = '#000'
  con.fillText('OPEN KIT', 38, 117)
  return new File([await pngBlob(canvas)], 'ocr-example.png', { type: 'image/png' })
}

export const operations: Operation[] = [
  edit(
    55,
    'تصحيح منظور الصورة من أربع زوايا',
    [
      f(
        'Corners from top left clockwise: x,y; x,y; x,y; x,y',
        'الزوايا مع عقارب الساعة بدءًا من أعلى اليسار: س،ص؛ س،ص؛ س،ص؛ س،ص',
        '0,0;1,0;1,1;0,1',
      ),
      n('Output width (px)', 'عرض الناتج بالبكسل', 2, true),
      n('Output height (px)', 'ارتفاع الناتج بالبكسل', 2, true),
    ],
    (image, [corners, w, h]) =>
      output(rectify(image, corners, between(integer(w), 2, 3500), between(integer(h), 2, 3500)), 'straightened'),
    '2 × 2 px',
  ),
  images(
    63,
    'دمج صور بانوراما أفقية مع مزج التداخل',
    [n('Overlap between neighboring photos (px)', 'التداخل بين الصور المجاورة بالبكسل', 1, true)],
    (photos, [value]) => {
      const overlap = between(integer(value), 1, Math.min(...photos.map((p) => p.width)) - 1)
      if (photos.length < 2 || photos.some((p) => p.height !== photos[0].height))
        invalid(
          'Choose at least two level images of the same height, ordered left to right.',
          'اختر صورتين مستويتين على الأقل بالارتفاع نفسه ومرتبتين من اليسار لليمين.',
        )
      const offsets = photos.reduce<number[]>(
        (items, image) => [...items, items[items.length - 1] + image.width - overlap],
        [0],
      )
      return output(
        fromSource(offsets[photos.length] + overlap, photos[0].height, (x, y) => {
          const index = Math.min(
              photos.length - 1,
              offsets.findLastIndex((start) => start <= x),
            ),
            left = x - offsets[index]
          const p = at(photos[index], left, y)
          if (!index || left >= overlap) return p
          const a = at(photos[index - 1], x - offsets[index - 1], y),
            weight = (left + 1) / (overlap + 1)
          return p.map((value, i) => a[i] * (1 - weight) + value * weight) as RGBA
        }),
        'panorama',
      )
    },
    '3 × 2 px',
  ),
  useImage(
    64,
    'تقسيم الصورة إلى شبكة أجزاء',
    [pngJpeg, n('Columns', 'الأعمدة', 2, true), n('Rows', 'الصفوف', 2, true)],
    async (input, [c, r]) => {
      const main = await image(input),
        cols = between(integer(c), 1, Math.min(12, main.width)),
        rows = between(integer(r), 1, Math.min(12, main.height))
      const parts: Record<string, Uint8Array> = Object.create(null)
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const l = Math.floor((x * main.width) / cols),
            t = Math.floor((y * main.height) / rows)
          const w = Math.floor(((x + 1) * main.width) / cols) - l,
            h = Math.floor(((y + 1) * main.height) / rows) - t
          parts['row-' + (y + 1) + '-column-' + (x + 1) + '.png'] = await pngBytes(
            fromSource(w, h, (a, b) => at(main, l + a, t + b)),
          )
        }
      return zip(parts, 'photo-grid')
    },
    /^row-1-column-1\.png\nrow-1-column-2\.png\nrow-2-column-1\.png\nrow-2-column-2\.png$/,
  ),
  useImage(
    77,
    'ضغط الصورة إلى حجم JPEG مستهدف',
    [pngJpeg, n('Maximum file size (KiB)', 'أقصى حجم للملف بالكيلوبايت الثنائي', 2, true)],
    async (input, [size]) => {
      const cap = between(integer(size), 1, 20000) * 1024,
        img = await image(input)
      if (img.width * img.height > 2_200_000)
        invalid(
          'Resize to 2.2 megapixels before targeting a file size.',
          'غيّر الحجم إلى ٢٫٢ ميغابكسل قبل استهداف حجم ملف.',
        )
      let best: ReturnType<typeof makeJpeg> | null = null,
        max = 100,
        min = 1,
        selected = 0
      while (min <= max) {
        const quality = (max + min) >> 1,
          data = makeJpeg(img, quality)
        if (data.length <= cap) {
          best = data
          selected = quality
          min = quality + 1
        } else max = quality - 1
      }
      if (!best)
        invalid(
          'The target is below the smallest JPEG at these dimensions.',
          'الحجم المستهدف أقل من أصغر JPEG بهذه الأبعاد.',
        )
      return resultJpeg(best, 'compressed.jpg', best.length + ' bytes · JPEG quality ' + selected)
    },
    /^\d+ bytes · JPEG quality 100$/,
  ),
  useImage(
    78,
    'مقارنة مقاسي وجودة ترميز JPEG',
    [pngJpeg, n('First quality', 'الجودة الأولى', 45, true), n('Second quality', 'الجودة الثانية', 88, true)],
    async (input, [a, b]) => {
      const img = await image(input)
      const [first, second] = [a, b].map((quality) => makeJpeg(img, between(integer(quality), 1, 100)))
      const x = decode(first),
        y = decode(second)
      const base = filtered(img, ([r, g, b, a]) => [
        (r * a) / 255 + 255 - a,
        (g * a) / 255 + 255 - a,
        (b * a) / 255 + 255 - a,
        255,
      ])
      const canvas = output(
        fromSource(img.width * 2, img.height, (a, b) => (a < img.width ? at(x, a, b) : at(y, a - img.width, b))),
        'encoding-comparison',
      )
      return {
        ...canvas,
        text:
          'Quality ' +
          a +
          ': ' +
          first.length +
          ' bytes · ' +
          qualityScore(base, x) +
          '\nQuality ' +
          b +
          ': ' +
          second.length +
          ' bytes · ' +
          qualityScore(base, y),
        downloads: [
          { name: 'quality-a.jpg', blob: new Blob([first], { type: 'image/jpeg' }) },
          { name: 'quality-b.jpg', blob: new Blob([second], { type: 'image/jpeg' }) },
        ],
      }
    },
    /^Quality 45: \d+ bytes/,
  ),
  operation(
    87,
    'تصيير SVG إلى صورة PNG',
    'image',
    [
      b(
        'SVG source',
        'شيفرة SVG',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 6"><rect width="12" height="6" fill="#92274e"/></svg>',
      ),
      n('Raster width (px)', 'عرض الصورة بالبكسل', 64, true),
    ],
    async ([source, value]) => output(await renderSvg(source, between(integer(value), 1, 4000)), 'rasterized-svg'),
    '64 × 32 px',
    p(
      'Render safe vector shapes to PNG. External references, scripts and system fonts are excluded.',
      'صيّر الأشكال المتجهية الآمنة إلى PNG. تُستبعد المراجع الخارجية والنصوص البرمجية وخطوط النظام.',
    ),
  ),
  useImage(
    88,
    'تتبع صورة نقطية إلى مسارات SVG',
    [pngJpeg, n('Sampling width (pixels)', 'عرض العينة بالبكسل', 16, true)],
    async (input, [value]) => {
      const source = await image(input)
      const width = between(integer(value), 2, 128),
        height = Math.max(1, Math.min(128, Math.round((width * source.height) / source.width)))
      const paths = new Map<string, string[]>()
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width;) {
          const tone = (x: number) =>
            nearest(source, (x * (source.width - 1)) / (width - 1), (y * (source.height - 1)) / Math.max(1, height - 1))
          const first = tone(x),
            start = x++
          while (x < width && tone(x).every((v, i) => v === first[i])) x++
          if (!first[3]) continue
          const color = first.join(',')
          if (!paths.has(color)) paths.set(color, [])
          paths.get(color)!.push('M' + start + ' ' + y + 'h' + (x - start) + 'v1h-' + (x - start) + 'z')
        }
      return svg(
        [...paths]
          .map(([name, path]) => {
            const [r, g, b, alpha] = name.split(',')
            return (
              '<path d="' +
              path.join(' ') +
              '" fill="rgb(' +
              [r, g, b].join(',') +
              ')" opacity="' +
              Number(alpha) / 255 +
              '"/>'
            )
          })
          .join(''),
        width,
        height,
        'traced-image.svg',
      )
    },
    /^<svg.*width="16" height="16"/,
    fixture,
    p(
      'Generate editable SVG paths by tracing color runs of a reduced-resolution image.',
      'أنشئ مسارات SVG قابلة للتحرير بتتبع مقاطع الألوان لصورة منخفضة الدقة.',
    ),
  ),
  edit(
    92,
    'معاينة تقليل عينات اللون 4:2:0 في JPEG',
    [],
    (source) => {
      const down = (a: number, b: number) => {
        const ch = (x: number, y: number) => {
          const [r, g, b] = nearest(source, x, y)
          return [-0.168736 * r - 0.331264 * g + 0.5 * b, 0.5 * r - 0.418688 * g - 0.081312 * b]
        }
        const startX = a - (a % 2),
          startY = b - (b % 2)
        const values = [
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ].map(([x, y]) => ch(startX + x, startY + y))
        const cb = values.reduce((sum, row) => sum + row[0], 0) / 4,
          cr = values.reduce((sum, row) => sum + row[1], 0) / 4
        const px = at(source, a, b),
          luma = gray(px)
        return [luma + 1.402 * cr, luma - 0.344136 * cb - 0.714136 * cr, luma + 1.772 * cb, px[3]] as RGBA
      }
      return output(
        fromSource(source.width * 2, source.height, (x, y) =>
          x < source.width ? at(source, x, y) : down(x - source.width, y),
        ),
        'chroma-comparison',
      )
    },
    '4 × 2 px',
  ),
  {
    number: 99,
    arabic: 'إنشاء لوحة صور مع عناوين الملفات',
    category: 'image',
    fields: [
      files(p('PNG and JPEG photos', 'صور PNG وJPEG'), '.png,.jpg,.jpeg', true),
      n('Columns', 'عدد الأعمدة', 2, true),
    ],
    expected: '2 photos',
    prepare: () => [[fixture(), fixture()], '2'],
    run: async ([files, cols]) => {
      if (!Array.isArray(files) || files.length > 36 || typeof cols !== 'string') invalid()
      const columns = between(integer(cols), 1, 6),
        w = 190,
        h = 160
      const canvas = await createCanvas(w * columns, h * Math.ceil(files.length / columns))
      const context = canvas.getContext('2d')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      for (const [i, file] of files.entries()) {
        const input = await image(file),
          ratio = Math.min(178 / input.width, 128 / input.height)
        const width = Math.max(1, Math.round(input.width * ratio)),
          height = Math.max(1, Math.round(input.height * ratio))
        const x = (i % columns) * w,
          y = Math.floor(i / columns) * h
        const pixels = context.createImageData(width, height)
        pixels.data.set(fromSource(width, height, (a, b) => nearest(input, a / ratio, b / ratio)).data)
        context.putImageData(pixels, x + Math.floor((w - width) / 2), y + 5)
        context.font = '12px sans-serif'
        context.fillStyle = '#232128'
        context.fillText(imageName(file), x + 6, y + 151, 177)
      }
      return {
        text: files.length + ' photos',
        file: { name: 'captioned-contact-sheet.png', blob: await pngBlob(canvas) },
        preview: true,
      }
    },
  },
  useImage(
    101,
    'عرض وسوم EXIF وIPTC للصور',
    [pngJpeg],
    async (input) => {
      const decoded = await exifr.parse(new Uint8Array(await input.arrayBuffer()), {
        tiff: true,
        exif: true,
        gps: true,
        iptc: true,
        mergeOutput: false,
        reviveValues: false,
        xmp: false,
      })
      return decoded ? asJson(decoded) : 'No EXIF or IPTC metadata found.'
    },
    /"Make": "Example"/,
    () => fixtureJpeg(),
  ),
  useImage(
    103,
    'تعديل تاريخ EXIF ووصف الصورة',
    [
      jpegOnly,
      f(
        'Capture date/time (YYYY:MM:DD HH:mm:ss)',
        'تاريخ التصوير بصيغة سنة:شهر:يوم ساعة:دقيقة:ثانية',
        '2026:12:01 01:02:03',
      ),
      f('ASCII caption', 'الوصف بمحارف ASCII', 'Updated caption'),
    ],
    async (input, [time, desc]) => {
      const match = /^(\d{4}):([01]\d):([0-3]\d) ([0-2]\d):([0-5]\d):([0-5]\d)$/.exec(time)
      const iso = match
        ? match[1] + '-' + match[2] + '-' + match[3] + 'T' + match[4] + ':' + match[5] + ':' + match[6] + 'Z'
        : ''
      if (
        !match ||
        !Number.isFinite(Date.parse(iso)) ||
        new Date(iso).toISOString().slice(0, 19) !== iso.slice(0, 19) ||
        !/^[\x20-\x7e]{1,250}$/.test(desc)
      )
        invalid()
      const raw = new Uint8Array(await input.arrayBuffer())
      if (raw.length > 12 * 1024 ** 2 || raw[0] !== 255 || raw[1] !== 216) invalid()
      const source = dataUrl(raw),
        meta = piexif.load(source)
      meta['0th'] ??= {}
      meta.Exif ??= {}
      meta['0th'][piexif.ImageIFD.ImageDescription] = desc
      meta['0th'][piexif.ImageIFD.DateTime] = time
      meta.Exif[piexif.ExifIFD.DateTimeOriginal] = time
      return resultJpeg(
        fromData(piexif.insert(piexif.dump(meta), source)),
        'updated-exif.jpg',
        'Updated: ' + time + '\n' + desc,
      )
    },
    'Updated: 2026:12:01 01:02:03\nUpdated caption',
    () => fixtureJpeg(),
  ),
  useImage(
    104,
    'استخراج إحداثيات GPS من بيانات الصورة',
    [jpegOnly],
    async (input) => {
      const found = await exifr.gps(new Uint8Array(await input.arrayBuffer()))
      return found && Number.isFinite(found.latitude) && Number.isFinite(found.longitude)
        ? format(found.latitude) + ', ' + format(found.longitude)
        : 'No GPS coordinates found.'
    },
    '24.7, 46.7',
    () => fixtureJpeg(),
  ),
  useImage(
    105,
    'تصحيح اتجاه الصورة وفق EXIF',
    [jpegOnly],
    async (input) => {
      const raw = new Uint8Array(await input.arrayBuffer()),
        mode = await exifr.orientation(raw),
        img = decode(raw)
      const w = img.width - 1,
        h = img.height - 1
      const transforms = [
        (x: number, y: number) => [x, y],
        (x: number, y: number) => [w - x, y],
        (x: number, y: number) => [w - x, h - y],
        (x: number, y: number) => [x, h - y],
        (x: number, y: number) => [y, x],
        (x: number, y: number) => [y, h - x],
        (x: number, y: number) => [w - y, h - x],
        (x: number, y: number) => [w - y, x],
      ]
      const turn = mode && mode >= 1 && mode <= 8 ? mode : 1
      const transpose = turn >= 5
      const fixed = fromSource(transpose ? img.height : img.width, transpose ? img.width : img.height, (x, y) => {
        const [a, b] = transforms[turn - 1](x, y)
        return at(img, a, b)
      })
      return output(fixed, 'orientation-fixed')
    },
    '4 × 6 px',
    () => fixtureJpeg({ [piexif.ImageIFD.Orientation]: 6 }),
  ),
  {
    number: 110,
    arabic: 'البحث عن الصور المتشابهة',
    category: 'image',
    fields: [
      files(p('PNG or JPEG photos', 'صور PNG أو JPEG'), '.png,.jpg,.jpeg', true),
      n('Maximum perceptual hash distance', 'أقصى فرق في البصمة الإدراكية', 5, true),
    ],
    expected: 'first.png ↔ second.png · distance 0',
    prepare: async () => [[new File([fixture()], 'first.png'), new File([fixture()], 'second.png')], '5'],
    run: async ([files, threshold]) => {
      if (!Array.isArray(files) || files.length < 2 || files.length > 40 || typeof threshold !== 'string') invalid()
      const limit = between(integer(threshold), 0, 16)
      const hashes: number[][] = []
      for (const file of files) hashes.push(photoHash(await image(file)))
      const result: string[] = []
      for (let a = 0; a < hashes.length; a++)
        for (let b = a + 1; b < hashes.length; b++) {
          const distance = hashes[a].reduce((sum, bit, i) => sum + Number(bit !== hashes[b][i]), 0)
          if (distance <= limit)
            result.push(imageName(files[a]) + ' ↔ ' + imageName(files[b]) + ' · distance ' + distance)
        }
      return result.join('\n') || 'No likely duplicate pairs.'
    },
  },
  edit(
    113,
    'تقليل احمرار العين في منطقة محددة',
    [
      f('Eye area center (x, y, pixels)', 'مركز منطقة العين (س، ص بالبكسل)', '0,0'),
      n('Radius (px)', 'نصف القطر بالبكسل', 1),
    ],
    (img, [value, r]) => {
      const points = numbers(value)
      if (points.length !== 2) invalid()
      const [cx, cy] = points,
        radius = between(number(r), 0.5, Math.max(img.width, img.height))
      return output(
        filtered(img, (px, x, y) =>
          x >= 0 && Math.hypot(x - cx, y - cy) <= radius && px[0] > Math.max(px[1], px[2]) * 1.4
            ? [Math.round((px[1] + px[2]) / 2), px[1], px[2], px[3]]
            : px,
        ),
        'red-eye-corrected',
      )
    },
    '2 × 2 px',
    (img) => at(img, 0, 0)[0] < 100,
  ),
  edit(
    114,
    'تقليل ظلال المستندات الممسوحة',
    [n('Background radius (px)', 'نصف قطر تقدير الخلفية بالبكسل', 1, true)],
    (img, [value]) => {
      const r = between(integer(value), 1, 100)
      const width = img.width + 1,
        height = img.height + 1
      const sums = new Float64Array(width * height)
      for (let y = 1; y < height; y++)
        for (let x = 1; x < width; x++) {
          const i = y * width + x
          sums[i] = sums[i - 1] + sums[i - width] - sums[i - width - 1] + gray(at(img, x - 1, y - 1))
        }
      return output(
        filtered(img, (pixel, x, y) => {
          const a = Math.max(0, x - r),
            b = Math.max(0, y - r),
            c = Math.min(img.width, x + r + 1),
            d = Math.min(img.height, y + r + 1)
          const avg =
            (sums[d * width + c] - sums[b * width + c] - sums[d * width + a] + sums[b * width + a]) /
            ((c - a) * (d - b))
          const value = Math.round(255 * Math.min(1, gray(pixel) / Math.max(30, avg)))
          return [value, value, value, pixel[3]]
        }),
        'document-shadow-cleaned',
      )
    },
    '2 × 2 px',
  ),
  edit(
    116,
    'تسوية ميل صورة المستند بزاوية محددة',
    [n('Clockwise correction angle (degrees)', 'زاوية التصحيح مع عقارب الساعة بالدرجات', 3)],
    (img, [value]) => output(rotateDeskew(img, between(number(value), -45, 45)), 'deskewed-document'),
    '2 × 2 px',
  ),
  useImage(
    117,
    'التعرف على نص الصورة وتحويله إلى نص قابل للتحرير',
    [pngJpeg, choice(p('Recognition language', 'لغة التعرف'), ocrLanguages)],
    async (input, [value]) => {
      const img = await image(input)
      const [text] = await readOcr([output(img, 'ocr-input').file!.blob], value)
      return { text, file: { name: 'image-text.txt', blob: new Blob([text], { type: 'text/plain' }) } }
    },
    /OPEN KIT/i,
    ocrFixture,
  ),
  useImage(
    119,
    'عرض ملف ألوان ICC المضمن في الصورة',
    [pngJpeg],
    async (input) => {
      const profile = colorProfile(new Uint8Array(await input.arrayBuffer()))
      if (!profile) return 'No embedded ICC profile.'
      const text = new TextDecoder('ascii'),
        read = (a: number, b: number) => text.decode(profile.subarray(a, b)).trim()
      if (profile.length < 128 || read(36, 40) !== 'acsp') invalid('Invalid ICC header.', 'رأس ICC غير صالح.')
      const data = new DataView(profile.buffer, profile.byteOffset, profile.byteLength)
      return asJson({
        bytes: data.getUint32(0),
        actualBytes: profile.length,
        version: profile[8] + '.' + (profile[9] >> 4),
        deviceClass: read(12, 16),
        colorSpace: read(16, 20),
        connectionSpace: read(20, 24),
      })
    },
    'No embedded ICC profile.',
  ),
]
