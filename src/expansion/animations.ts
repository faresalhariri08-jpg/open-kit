import gifenc from 'gifenc'
import { parseGIF, decompressFrames } from 'gifuct-js'
import { XMLSerializer } from '@xmldom/xmldom'
import { at, fixture, fromSource, image, output, zip, type PixelImage, type RGBA } from './image'
import { sanitizedSvg } from './vector'
import {
  asJson,
  between,
  block,
  decimal,
  escapeMarkup,
  files,
  format,
  integer,
  invalid,
  itemList,
  numbers,
  operation,
  outputFile,
  pair,
  svg,
  text,
  type FieldSpec,
  type Operation,
  type Output,
} from './model'

const { GIFEncoder, quantize, applyPalette } = gifenc
const p = pair
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const n = (en: string, ar: string, sample: number) => decimal(p(en, ar), sample, true)
const gif = files(p('Animated GIF file', 'ملف GIF متحرك'), '.gif,image/gif')
const still = files(p('PNG or JPEG sprite sheet', 'لوحة رسوم PNG أو JPEG'), '.png,.jpg,.jpeg')
const transparent: RGBA = [0, 0, 0, 0]
type Frame = { image: PixelImage; delay: number }
function asGif(frames: Frame[], name: string, repeat = 0, colors = 256) {
  if (!frames.length) invalid('Choose at least one frame.', 'اختر إطارًا واحدًا على الأقل.')
  const stream = GIFEncoder()
  for (const [i, frame] of frames.entries()) {
    const { data, width, height } = frame.image
    const pixels = new Uint8Array(data)
    const alpha = pixels.some((v, index) => index % 4 === 3 && v < 128)
    const settings = alpha ? { format: 'rgba4444' as const, oneBitAlpha: true } : undefined
    const palette = quantize(pixels, colors, settings)
    const transparentIndex = alpha ? palette.findIndex((color) => color[3] === 0) : -1
    stream.writeFrame(applyPalette(pixels, palette, settings?.format), width, height, {
      palette,
      transparent: transparentIndex >= 0,
      transparentIndex: Math.max(0, transparentIndex),
      delay: frame.delay,
      ...(i === 0 ? { repeat } : {}),
      dispose: 2,
    })
  }
  stream.finish()
  const blob = new Blob([Uint8Array.from(stream.bytes())], { type: 'image/gif' })
  return { text: frames.length + ' frames', file: { name: name + '.gif', blob }, preview: true }
}
function actualFrames(buffer: ArrayBuffer) {
  const parsed = parseGIF(buffer)
  const { width, height, backgroundColorIndex } = parsed.lsd
  const raw = parsed.frames.filter((entry) => 'image' in entry)
  if (
    parsed.header.signature !== 'GIF' ||
    !raw.length ||
    raw.length > 160 ||
    width * height > 1_500_000 ||
    width * height * raw.length > 9_000_000 ||
    raw.some((entry) => entry.image.descriptor.width * entry.image.descriptor.height > width * height)
  )
    invalid(
      'Use a GIF with up to 160 frames and 9 million total pixels.',
      'استخدم GIF حتى ١٦٠ إطارًا و٩ ملايين بكسل إجمالاً.',
    )
  const rendered = decompressFrames(parsed, true)
  const canvas = new Uint8ClampedArray(width * height * 4)
  function layer(tx: number, ty: number, w: number, h: number, draw: (i: number, j: number) => void) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (tx + x < width && ty + y < height) draw(((ty + y) * width + tx + x) * 4, (y * w + x) * 4)
      }
  }
  const background = parsed.gct?.[backgroundColorIndex]
  if (background && !rendered.some((frame) => frame.transparentIndex !== undefined))
    for (let i = 0; i < canvas.length; i += 4) canvas.set([...background, 255], i)
  const frames = rendered.map((frame) => {
    const { left, top, width: w, height: h } = frame.dims
    const previous = frame.disposalType === 3 ? canvas.slice() : undefined
    layer(left, top, w, h, (i, j) => {
      if (frame.patch[j + 3]) canvas.set(frame.patch.subarray(j, j + 4), i)
    })
    const result: Frame = { image: { width, height, data: canvas.slice() }, delay: Math.max(20, frame.delay ?? 100) }
    if (previous) canvas.set(previous)
    if (frame.disposalType === 2)
      layer(left, top, w, h, (i) => {
        canvas.set(background && frame.transparentIndex === undefined ? [...background, 255] : transparent, i)
      })
    return result
  })
  return { frames, parsed }
}
async function fixtureGif() {
  const source = (color: RGBA) => fromSource(6, 4, () => color)
  const output = asGif(
    [
      { image: source([201, 20, 55, 255]), delay: 170 },
      { image: source([20, 43, 205, 255]), delay: 120 },
      { image: source([201, 20, 55, 255]), delay: 140 },
    ],
    'demo',
  )
  return new File([output.file.blob], 'sample.gif', { type: 'image/gif' })
}
function tool(
  id: number,
  ar: string,
  extras: FieldSpec[],
  work: (
    frames: Frame[],
    values: string[],
    parsed: ReturnType<typeof parseGIF>,
  ) => Output | string | Promise<Output | string>,
  expected: Operation['expected'],
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'media',
    fields: [gif, ...extras],
    expected,
    prepare: async () => [[await fixtureGif()], ...extras.map((x) => x.sample)],
    run: async ([file, ...input]) => {
      if (!Array.isArray(file)) invalid()
      const x = actualFrames(await file[0].arrayBuffer())
      return work(x.frames, input as string[], x.parsed)
    },
  }
}
const animated =
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><circle cx="30" cy="40" r="18" fill="#a13865"><animate attributeName="cx" from="30" to="170" dur="2s" repeatCount="indefinite"/></circle></svg>'
function sprite(
  id: number,
  ar: string,
  extra: FieldSpec[],
  work: (img: PixelImage, values: string[]) => Output | string,
  expected: Operation['expected'],
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'media',
    fields: [still, ...extra],
    expected,
    prepare: () => [
      [fixture(fromSource(12, 6, (x, y) => (x < 6 ? [x * 20, y * 30, 200, 255] : [x * 20, y * 30, 20, 255])))],
      ...extra.map((x) => x.sample),
    ],
    run: async ([file, ...input]) => {
      if (!Array.isArray(file)) invalid()
      return work(await image(file[0]), input as string[])
    },
  }
}
function sequence(img: PixelImage, cols: number, rows: number, delay: number) {
  if (cols * rows > 60 || img.width % cols || img.height % rows)
    invalid(
      'The frame grid must divide the image evenly and contain at most 60 frames.',
      'يجب أن تقسم الشبكة الصورة بالتساوي وألا تتجاوز ٦٠ إطارًا.',
    )
  const w = img.width / cols,
    h = img.height / rows
  return Array.from({ length: cols * rows }, (_, i) => ({
    image: fromSource(w, h, (x, y) => at(img, (i % cols) * w + x, Math.floor(i / cols) * h + y)),
    delay,
  }))
}
const columns = n('Frame columns', 'أعمدة الإطارات', 2),
  rows = n('Frame rows', 'صفوف الإطارات', 1)
function gifRepeat(parsed: ReturnType<typeof parseGIF>) {
  const app = parsed.frames.find((frame) => 'application' in frame && frame.application.id === 'NETSCAPE2.0')
  if (!app || !('application' in app)) return -1
  const bytes = app.application.blocks
  return bytes[0] === 1 && bytes.length >= 3 ? bytes[1] + bytes[2] * 256 : -1
}
export const operations: Operation[] = [
  {
    ...tool(
      84,
      'استخراج إطارات GIF متحرك كصور PNG',
      [],
      async (frames) => {
        const entries: Record<string, Uint8Array> = Object.create(null)
        for (const [i, item] of frames.entries())
          entries['frame-' + String(i + 1).padStart(3, '0') + '.png'] = new Uint8Array(
            await output(item.image, 'frame').file!.blob.arrayBuffer(),
          )
        return zip(entries, 'animation-frames')
      },
      'frame-001.png\nframe-002.png\nframe-003.png',
    ),
    category: 'image',
    description: p(
      'Extract composited frames from an animated GIF as individual PNG files in a ZIP.',
      'استخرج إطارات GIF المتحرك كصور PNG داخل ملف ZIP.',
    ),
  },
  tool(
    177,
    'تحرير ترتيب إطارات GIF',
    [f('Frame order, comma-separated and starting at 1', 'ترتيب الإطارات مفصول بفواصل بدءًا من ١', '3,1')],
    (values, [input], parsed) => {
      const order = numbers(input)
      if (order.length > 160) invalid()
      return asGif(
        order.map((v) => {
          if (!Number.isInteger(v) || v <= 0 || v > values.length) invalid()
          return values[v - 1]
        }),
        'edited-animation',
        gifRepeat(parsed),
      )
    },
    '2 frames',
  ),
  tool(
    178,
    'تعديل عدد مرات تكرار GIF',
    [n('Repeat count: 0 forever, -1 no repeat', 'عدد التكرار: ٠ بلا حد و-١ بلا تكرار', 2)],
    (values, [input]) => {
      const loops = between(integer(input), -1, 65535)
      return {
        ...asGif(values, 'loop-count', loops),
        text: loops === 0 ? 'Infinite repeats' : 'Repeats: ' + Math.max(0, loops),
      }
    },
    'Repeats: 2',
  ),
  tool(
    179,
    'تحسين GIF بتقليل لوحة ألوان الإطارات',
    [n('Maximum colors per frame', 'أقصى عدد ألوان لكل إطار', 48), n('Maximum width (px)', 'أقصى عرض بالبكسل', 300)],
    (values, [input, width], parsed) => {
      const colors = between(integer(input), 2, 256),
        limit = between(integer(width), 2, 1200)
      return asGif(
        values.map((value) => {
          const { image, delay } = value,
            scale = Math.min(1, limit / image.width)
          return {
            delay,
            image: fromSource(Math.ceil(image.width * scale), Math.ceil(image.height * scale), (x, y) =>
              at(image, Math.floor(x / scale), Math.floor(y / scale)),
            ),
          }
        }),
        'optimized-animation',
        gifRepeat(parsed),
        colors,
      )
    },
    '3 frames',
  ),
  operation(
    182,
    'معاينة رسوم SVG متحركة',
    'media',
    [b('Animated SVG source (safe SMIL only)', 'شيفرة SVG متحركة باستخدام SMIL آمن', animated)],
    ([input]) => {
      const svg = sanitizedSvg(input, true)
      const count = svg.getElementsByTagName('animate').length + svg.getElementsByTagName('animateTransform').length
      return {
        ...outputFile(new XMLSerializer().serializeToString(svg), 'animated.svg', 'image/svg+xml', true),
        text: count + ' animation elements',
      }
    },
    '1 animation elements',
  ),
  operation(
    183,
    'فحص ملف رسوم Lottie JSON',
    'media',
    [
      b(
        'Lottie JSON',
        'بيانات Lottie بتنسيق JSON',
        '{"v":"5.12.0","fr":30,"ip":0,"op":90,"w":400,"h":300,"layers":[{"ty":4,"nm":"Logo"}]}',
      ),
    ],
    ([value]) => {
      const data = JSON.parse(value)
      if (
        !data ||
        !Array.isArray(data.layers) ||
        !Number.isFinite(data.fr) ||
        data.fr <= 0 ||
        !Number.isFinite(data.op - data.ip) ||
        data.op <= data.ip ||
        !Number.isInteger(data.w) ||
        !Number.isInteger(data.h) ||
        data.w < 1 ||
        data.h < 1 ||
        data.layers.length > 3000
      )
        invalid()
      return asJson({
        version: data.v,
        width: data.w,
        height: data.h,
        framesPerSecond: data.fr,
        durationSeconds: (data.op - data.ip) / data.fr,
        layers: data.layers.map((layer: Record<string, unknown>) => ({ type: layer.ty, name: layer.nm })),
        embeddedAssets: Array.isArray(data.assets) ? data.assets.length : 0,
      })
    },
    /"durationSeconds": 3/,
  ),
  {
    number: 190,
    arabic: 'تنظيم إطارات لوحة القصة مع التعليقات',
    category: 'media',
    fields: [
      files(p('Storyboard images', 'صور لوحة القصة'), '.png,.jpg,.jpeg', true),
      b('One caption per frame, in upload order', 'تعليق واحد لكل إطار وفق ترتيب الرفع', 'Opening\nClosing'),
    ],
    expected: '2 panels',
    prepare: () => [[fixture(), fixture()], 'Opening\nClosing'],
    run: async ([files, value]) => {
      if (!Array.isArray(files) || files.length > 20 || typeof value !== 'string') invalid()
      const notes = value.split(/\r?\n/)
      if (notes.length !== files.length) invalid('Provide one caption per image.', 'أدخل تعليقًا لكل صورة.')
      const groups = await Promise.all(
        files.map(async (input, i) => {
          const original = await image(input),
            width = 160,
            height = Math.max(1, Math.min(106, Math.round((original.height / original.width) * width)))
          const frame = fromSource(width, height, (x, y) =>
            at(original, Math.floor((x / width) * original.width), Math.floor((y / height) * original.height)),
          )
          const bytes = new Uint8Array(await output(frame, 'frame').file!.blob.arrayBuffer())
          const data = 'data:image/png;base64,' + btoa(Array.from(bytes, (v) => String.fromCharCode(v)).join(''))
          const x = (i % 3) * 180,
            y = Math.floor(i / 3) * 152
          return (
            '<rect x="' +
            x +
            '" y="' +
            y +
            '" width="176" height="146" fill="#221e24"/><image x="' +
            (x + 8) +
            '" y="' +
            (y + 8) +
            '" width="160" height="106" href="' +
            data +
            '"/><text x="' +
            (x + 8) +
            '" y="' +
            (y + 136) +
            '" font-size="12" fill="#fff">' +
            (i + 1) +
            '. ' +
            escapeMarkup(notes[i].slice(0, 23)) +
            '</text>'
          )
        }),
      )
      const grid = svg(groups.join(''), 540, Math.ceil(files.length / 3) * 152, 'storyboard.svg')
      return { ...grid, text: files.length + ' panels' }
    },
  },
  sprite(
    191,
    'معاينة رسوم متحركة من لوحة Sprite',
    [columns, rows, n('Frame delay (ms)', 'زمن الإطار بالمللي ثانية', 160)],
    (img, [x, y, delay]) =>
      asGif(
        sequence(img, between(integer(x), 1, 24), between(integer(y), 1, 24), between(integer(delay), 20, 2000)),
        'sprite-loop',
      ),
    '2 frames',
  ),
  sprite(
    192,
    'مقارنة تكرار الإطارات بالمزج البيني',
    [columns, rows, n('Frame delay (ms)', 'زمن الإطار بالمللي ثانية', 160)],
    (img, [x, y, delay]) => {
      const frames = sequence(
        img,
        between(integer(x), 1, 24),
        between(integer(y), 1, 24),
        Math.max(60, between(integer(delay), 60, 2000)),
      )
      if (frames.length < 2 || img.width * img.height > 1_100_000) invalid()
      const difference = frames.flatMap((frame, i) => {
        const next = frames[(i + 1) % frames.length]
        const merge = (a: PixelImage, b: PixelImage, s: number, x: number, y: number) =>
          at(a, x, y).map((v, z) => v * (1 - s) + at(b, x, y)[z] * s) as RGBA
        return [0, 0.5].map((s) => ({
          delay: frame.delay / 2,
          image: fromSource(frame.image.width * 2, frame.image.height, (x, y) =>
            x < frame.image.width ? at(frame.image, x, y) : merge(frame.image, next.image, s, x - frame.image.width, y),
          ),
        }))
      })
      return {
        ...asGif(difference, 'interpolation-comparison'),
        text: 'Left: duplicated frames\nRight: blended frames',
      }
    },
    'Left: duplicated frames\nRight: blended frames',
  ),
  tool(
    195,
    'فحص سلاسة حلقة GIF عند نقطة التكرار',
    [],
    (frames) => {
      if (frames.length < 2) invalid()
      const compare = (a: Frame, b: Frame) =>
        (a.image.data.reduce((sum, byte, i) => sum + Math.abs(byte - b.image.data[i]), 0) /
          (255 * a.image.data.length)) *
        100
      const gap = compare(frames[0], frames.at(-1)!),
        avg = frames.slice(1).reduce((sum, frame, i) => sum + compare(frame, frames[i]), 0) / (frames.length - 1)
      return 'Loop boundary difference: ' + format(gap, 4) + '%\nMean frame difference: ' + format(avg, 4) + '%'
    },
    /^Loop boundary difference: 0%/,
  ),
]
