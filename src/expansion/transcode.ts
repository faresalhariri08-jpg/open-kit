import { encode as png } from 'fast-png'
import { zipSync } from 'fflate'
import type { Core } from '@ffmpeg/core'
import {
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
  pair,
  text,
  type FieldSpec,
  type Input,
  type Operation,
  type Output,
} from './model'
import { command, probeMedia, withMedia, type MediaInfo } from './transcode-engine'
import { exampleMedia } from './video'

const p = pair
const n = (en: string, ar: string, sample: number, whole = false) => decimal(p(en, ar), sample, whole)
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const clipExtensions = '.mp4,.mov,.webm,.mkv,.avi,.m4v'
const audioExtensions = '.wav,.mp3,.m4a,.aac,.ogg,.opus,.flac,.webm'
const stillExtensions = '.png,.jpg,.jpeg,.webp'
const vids = (many = false) =>
  files(
    p(many ? 'Video files in order' : 'Video file', many ? 'ملفات الفيديو بالترتيب' : 'ملف فيديو'),
    clipExtensions,
    many,
  )
const aud = files(p('Audio file', 'ملف صوتي'), audioExtensions)
const images = files(p('Images in filename order', 'الصور بترتيب الأسماء'), stillExtensions, true)
const widthField = (value: number) => n('Width (px, even)', 'العرض بالبكسل، عدد زوجي', value, true)
const heightField = (value: number) => n('Height (px, even)', 'الارتفاع بالبكسل، عدد زوجي', value, true)
const seconds = (en: string, ar: string, sample: number) => n(en + ' (seconds)', ar + ' بالثواني', sample)
const fps = (sample: number) => n('Frames per second', 'الإطارات في الثانية', sample, true)
const inputOptions = ['-protocol_whitelist', 'file', '-threads', '1']
const outputOptions = ['-threads', '1', '-map_metadata', '-1']
const h264 = [
  '-c:v',
  'libx264',
  '-preset',
  'ultrafast',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  '-c:a',
  'aac',
]
const mimeTypes: Record<string, string> = {
  mp4: 'video/mp4',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
  apng: 'image/apng',
  gif: 'image/gif',
  webp: 'image/webp',
  png: 'image/png',
  zip: 'application/zip',
  srt: 'text/plain',
}
type Context = {
  core: Core
  media: MediaInfo[]
  paths: string[]
  input: (index?: number) => string[]
  write: (path: string, contents: string | Uint8Array) => void
  export: (args: string[], ext: string, title: string, preview?: boolean) => Output
}
type Worker = (ctx: Context, values: string[]) => Output | string | Promise<Output | string>
function blobDownload(core: Core, path: string, ext: string, title: string, preview = false): Output {
  const bytes = core.FS.readFile(path)
  if (!bytes.length || bytes.length > 96 * 1024 * 1024)
    invalid('The output exceeds the browser limit.', 'تجاوز الناتج حدود المتصفح.')
  const name = title + '.' + ext
  return { text: name, file: { name, blob: new Blob([bytes], { type: mimeTypes[ext] }) }, preview }
}
function dimensions(w: string, h: string) {
  const x = between(integer(w), 2, 1920),
    y = between(integer(h), 2, 1080)
  if (x % 2 || y % 2) invalid('Use even video dimensions.', 'استخدم أبعاد فيديو زوجية.')
  return [x, y]
}
function getVideo(value: MediaInfo) {
  const stream = value.streams.find((s) => s.codec_type === 'video')
  if (!stream || !stream.width || !stream.height)
    invalid('This file has no supported video track.', 'لا يحتوي الملف على مسار فيديو مدعوم.')
  return stream as typeof stream & { width: number; height: number }
}
const hasAudio = (info: MediaInfo) => info.streams.some((s) => s.codec_type === 'audio')
const duration = (value: MediaInfo) => Number(value.format?.duration ?? 0)
const frameRate = (value: string) => between(integer(value), 1, 60)
function videoFixture() {
  return new File([Uint8Array.from(atob(exampleMedia), (ch) => ch.charCodeAt(0))], 'sample.webm', {
    type: 'video/webm',
  })
}
function imageFixture(name: string, c: number) {
  const width = 16,
    height = 16
  const data = Uint8Array.from({ length: width * height * 3 }, (_, i) => (i + c) % 256)
  return new File([Uint8Array.from(png({ width, height, data, channels: 3 }))], name, { type: 'image/png' })
}
function audioFixture() {
  const frames = 22050,
    rate = 44100
  const bytes = new Uint8Array(44 + frames * 2),
    view = new DataView(bytes.buffer)
  for (const [offset, value] of [
    [0, 'RIFF'],
    [8, 'WAVE'],
    [12, 'fmt '],
    [36, 'data'],
  ] as const)
    bytes.set(new TextEncoder().encode(value), offset)
  view.setUint32(4, bytes.length - 8, true)
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  view.setUint32(40, frames * 2, true)
  for (let i = 0; i < frames; i++) view.setInt16(44 + i * 2, 5500 * Math.sin((2 * Math.PI * 440 * i) / rate), true)
  return new File([bytes], 'tone.wav', { type: 'audio/wav' })
}
const fixture = {
  video: () => [videoFixture()],
  videos: () => [videoFixture(), videoFixture()],
  audio: () => [audioFixture()],
  images: () => [imageFixture('01.png', 1), imageFixture('02.png', 40), imageFixture('03.png', 80)],
  still: () => [imageFixture('01.png', 1)],
}
type Asset = readonly [FieldSpec, () => File[]]
const videoAsset = [vids(), fixture.video] as const
const videosAsset = [vids(true), fixture.videos] as const
const audioAsset = [aud, fixture.audio] as const
const imagesAsset = [images, fixture.images] as const
const stillAsset = [files(p('Still image', 'صورة ثابتة'), stillExtensions), fixture.still] as const
const localDescription = p(
  'Process supported media locally. Use up to 90 seconds per file and video up to 1080p.',
  'عالج الوسائط المدعومة محليًا. استخدم ملفات حتى ٩٠ ثانية وفيديو حتى ١٠٨٠ بكسل.',
)
async function readAsset(url: URL) {
  if (url.protocol !== 'file:') {
    const response = await fetch(url, { credentials: 'same-origin' })
    if (!response.ok) invalid()
    return new Uint8Array(await response.arrayBuffer())
  }
  const name = 'node:fs/promises'
  const fs = (await import(/* @vite-ignore */ name)) as typeof import('node:fs/promises')
  return new Uint8Array(await fs.readFile(url))
}
function transcode(
  id: number,
  ar: string,
  assets: Asset[],
  fields: FieldSpec[],
  run: Worker,
  expected: Operation['expected'],
  description = localDescription,
): Operation {
  const output: Operation = {
    number: id,
    arabic: ar,
    category: 'media',
    fields: [...assets.map(([field]) => field), ...fields],
    expected,
    description,
    prepare: () => [...assets.map(([, make]) => make()), ...fields.map((field) => field.sample)],
    run: (inputs: Input[]) =>
      withMedia(async (core) => {
        const paths: string[] = [],
          media: MediaInfo[] = []
        let total = 0
        for (let i = 0; i < assets.length; i++) {
          const inputFiles = inputs[i]
          if (!Array.isArray(inputFiles) || inputFiles.length > 30) invalid()
          const group =
            assets[i] === imagesAsset
              ? [...inputFiles].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
              : inputFiles
          for (const file of group) {
            total += file.size
            if (total > 48 * 1024 * 1024) invalid('Use up to 48 MiB total.', 'استخدم حتى ٤٨ ميبيبايت إجمالًا.')
            const extension = /\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1].toLowerCase() ?? 'bin'
            const path = 'input-' + paths.length + '.' + extension
            core.FS.writeFile(path, new Uint8Array(await file.arrayBuffer()))
            paths.push(path)
            const info = probeMedia(core, path)
            const stream = info.streams.find((s) => s.codec_type === 'video')
            if (duration(info) > 90 || (stream && ((stream.width ?? 0) > 1920 || (stream.height ?? 0) > 1080)))
              invalid('Use up to 90 seconds and 1920 × 1080 pixels.', 'استخدم حتى ٩٠ ثانية و١٩٢٠ × ١٠٨٠ بكسل.')
            media.push(info)
          }
        }
        const values = inputs.slice(assets.length) as string[]
        return run(
          {
            core,
            media,
            paths,
            input: (index = 0) => [...inputOptions, '-i', paths[index]],
            write: (path, contents) =>
              core.FS.writeFile(path, typeof contents === 'string' ? new TextEncoder().encode(contents) : contents),
            export: (args, ext, title, preview) => {
              const path = 'output-.' + ext
              command(core, [...args, ...outputOptions, path])
              return blobDownload(core, path, ext, title, preview)
            },
          },
          values,
        )
      }),
  }
  return output
}
function videoFilter(ctx: Context, title: string, filter: string, extras: string[] = []) {
  getVideo(ctx.media[0])
  return ctx.export([...ctx.input(), '-vf', filter, ...h264, ...extras], 'mp4', title)
}
function targetTime(value: string, info: MediaInfo) {
  const time = between(number(value), 0, 90)
  if (duration(info) && time >= duration(info))
    invalid('Use a time before the end of the media.', 'استخدم وقتًا قبل نهاية الوسائط.')
  return String(time)
}
function dumpFrames(core: Core, extension: string, filename: string) {
  const result: Record<string, Uint8Array> = Object.create(null)
  for (const name of core.FS.readdir('/')
    .filter((p) => /^frames-\d+\./.test(p))
    .sort())
    result[name] = core.FS.readFile(name)
  if (!Object.keys(result).length || Object.values(result).reduce((n, x) => n + x.length, 0) > 60 * 1024 * 1024)
    invalid()
  if (!Object.keys(result).every((name) => name.endsWith('.' + extension))) invalid()
  return {
    text: Object.keys(result).length + ' files',
    file: { blob: new Blob([Uint8Array.from(zipSync(result))], { type: 'application/zip' }), name: filename + '.zip' },
  }
}
function sheet(ctx: Context, count: number, columns: number, title: string) {
  const length = duration(ctx.media[0])
  if (!length) invalid('The file duration is unknown.', 'مدة الملف غير معروفة.')
  const filter =
    'fps=' +
    count / length +
    ',scale=180:102:force_original_aspect_ratio=decrease,pad=180:102:(ow-iw)/2:(oh-ih)/2,tile=' +
    columns +
    'x' +
    Math.ceil(count / columns)
  return ctx.export([...ctx.input(), '-an', '-vf', filter, '-frames:v', '1'], 'png', title, true)
}
const content = (sample: string) => block(p('Caption text', 'نص الترجمة'), sample)
const sampleCaption = '1\n00:00:00,000 --> 00:00:00,450\nOpen Kit\n'
function useAudio(ctx: Context) {
  if (!hasAudio(ctx.media[0]))
    invalid('The input has no supported audio track.', 'المدخل لا يحتوي على مسار صوتي مدعوم.')
  return [...ctx.input(), '-vn', '-sn', '-map', '0:a:0']
}
const audioFormat = choice(p('Output format', 'صيغة الإخراج'), [
  ['mp3', 'MP3', 'MP3'],
  ['wav', 'WAV PCM', 'WAV PCM'],
  ['ogg', 'Ogg Opus', 'Ogg Opus'],
  ['flac', 'FLAC', 'FLAC'],
  ['m4a', 'AAC (.m4a)', 'AAC (.m4a)'],
])
const codecs: Record<string, string> = { mp3: 'libmp3lame', wav: 'pcm_s16le', ogg: 'libopus', flac: 'flac', m4a: 'aac' }
const rateField = n('Target bitrate (kbps)', 'معدل البت المستهدف بالكيلوبت في الثانية', 96, true)
function clipInputs(ctx: Context, durationLimit = 90) {
  const sum = ctx.media.reduce((s, info) => s + duration(info), 0)
  if (sum > durationLimit) invalid('The combined duration is too long.', 'المدة المجمعة طويلة جدًا.')
  return ctx.paths.flatMap((_, i) => ctx.input(i))
}
function combined(ctx: Context, title: string, filter: string) {
  getVideo(ctx.media[0])
  getVideo(ctx.media[1])
  return ctx.export(
    [...clipInputs(ctx), '-filter_complex', filter, '-map', '[v]', '-map', '0:a?', '-shortest', ...h264],
    'mp4',
    title,
  )
}
function tempo(value: number) {
  return 'atempo=' + (value < 0.5 ? '0.5,atempo=' + value / 0.5 : value > 2 ? '2,atempo=' + value / 2 : String(value))
}
async function font(ctx: Context) {
  ctx.write('guide-.ttf', await readAsset(new URL('./media-assets/DejaVuSans.ttf', import.meta.url)))
}

function sequence(ctx: Context, rate: number, ext: string, title: string, loop: boolean, pingPong = false) {
  if (ctx.paths.length < 2 || ctx.paths.length > 25) invalid('Choose 2–25 frames.', 'اختر من إطارين إلى ٢٥ إطارًا.')
  const order = ctx.paths.map((_, index) => index)
  if (pingPong) order.push(...order.slice(1, -1).reverse())
  const { width, height } = getVideo(ctx.media[0])
  const x = Math.max(2, width - (width % 2)),
    y = Math.max(2, height - (height % 2))
  for (const [index, frame] of order.entries())
    command(ctx.core, [
      ...ctx.input(frame),
      '-frames:v',
      '1',
      '-vf',
      'scale=' +
        x +
        ':' +
        y +
        ':force_original_aspect_ratio=decrease,pad=' +
        x +
        ':' +
        y +
        ':(ow-iw)/2:(oh-ih)/2,setsar=1',
      'frames-' + String(index).padStart(3, '0') + '.png',
    ])
  const args = ['-framerate', String(rate), '-i', 'frames-%03d.png', '-an']
  if (ext === 'apng') args.push('-f', 'apng', '-plays', loop ? '0' : '1')
  else if (ext === 'webp') args.push('-c:v', 'libwebp_anim', '-loop', loop ? '0' : '1')
  else if (ext === 'gif') args.push('-loop', loop ? '0' : '-1')
  else args.push(...h264)
  return ctx.export(args, ext, title, ext !== 'mp4')
}

export const operations: Operation[] = [
  transcode(
    127,
    'قص الفيديو',
    [videoAsset],
    [seconds('Start', 'البداية', 0), seconds('End', 'النهاية', 0.4)],
    (ctx, [start, end]) => {
      const from = Number(targetTime(start, ctx.media[0])),
        to = between(number(end), from + 0.001, duration(ctx.media[0]) || 90)
      return ctx.export([...ctx.input(), '-ss', String(from), '-t', String(to - from), ...h264], 'mp4', 'trimmed-video')
    },
    'trimmed-video.mp4',
  ),
  transcode(
    128,
    'ضغط الفيديو',
    [videoAsset],
    [
      n('Compression (18–40, Higher reduces quality)', 'الضغط من ١٨ إلى ٤٠، الأعلى يقلل الجودة', 30, true),
      n('Maximum height (px)', 'أقصى ارتفاع بالبكسل', 720, true),
    ],
    (ctx, [crf, cap]) => {
      const height = between(integer(cap), 16, 1080)
      return videoFilter(ctx, 'compressed-video', "scale=-2:'trunc(min(ih," + height + ")/2)*2'", [
        '-crf',
        String(between(integer(crf), 18, 40)),
        '-b:a',
        '96k',
      ])
    },
    'compressed-video.mp4',
  ),
  transcode(
    129,
    'ضم مقاطع الفيديو',
    [videosAsset],
    [],
    (ctx) => {
      if (ctx.paths.length < 2 || ctx.paths.length > 8) invalid('Choose 2–8 clips.', 'اختر من مقطعين إلى ٨ مقاطع.')
      const { width, height } = getVideo(ctx.media[0])
      const x = Math.max(2, width - (width % 2)),
        y = Math.max(2, height - (height % 2))
      const keepAudio = ctx.media.every(hasAudio)
      const filters = ctx.media.flatMap((info, i) => {
        getVideo(info)
        return [
          '[' +
            i +
            ':v]scale=' +
            x +
            ':' +
            y +
            ':force_original_aspect_ratio=decrease,pad=' +
            x +
            ':' +
            y +
            ':(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,fps=30,setpts=PTS-STARTPTS[v' +
            i +
            ']',
          ...(keepAudio
            ? ['[' + i + ':a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS[a' + i + ']']
            : []),
        ]
      })
      const labels = ctx.media.map((_, i) => '[v' + i + ']' + (keepAudio ? '[a' + i + ']' : '')).join('')
      const filter =
        filters.join(';') +
        ';' +
        labels +
        'concat=n=' +
        ctx.paths.length +
        ':v=1:a=' +
        Number(keepAudio) +
        '[v]' +
        (keepAudio ? '[a]' : '')
      return ctx.export(
        [...clipInputs(ctx), '-filter_complex', filter, '-map', '[v]', ...(keepAudio ? ['-map', '[a]'] : []), ...h264],
        'mp4',
        'joined-video',
      )
    },
    'joined-video.mp4',
    p(
      'Join 2–8 clips. Audio is preserved when every input has an audio track. The combined input may be up to 90 seconds.',
      'اضمم من مقطعين إلى ٨ مقاطع. يُحفظ الصوت عند وجوده في كل المقاطع. الحد الإجمالي ٩٠ ثانية.',
    ),
  ),
  transcode(
    130,
    'تقسيم الفيديو إلى مقاطع',
    [videoAsset],
    [seconds('Segment length', 'طول المقطع', 0.25)],
    (ctx, [value]) => {
      const length = between(number(value), 0.1, 90)
      if (duration(ctx.media[0]) / length > 50)
        invalid('Generate no more than 50 segments.', 'أنشئ ٥٠ مقطعًا على الأكثر.')
      command(ctx.core, [
        ...ctx.input(),
        ...h264,
        '-force_key_frames',
        'expr:gte(t,n_forced*' + length + ')',
        '-f',
        'segment',
        '-segment_time',
        String(length),
        '-reset_timestamps',
        '1',
        ...outputOptions,
        'frames-%03d.mp4',
      ])
      return dumpFrames(ctx.core, 'mp4', 'video-segments')
    },
    '2 files',
  ),
  transcode(
    131,
    'اقتصاص إطار الفيديو',
    [videoAsset],
    [
      widthField(8),
      heightField(8),
      n('Left offset (px)', 'الإزاحة اليسرى بالبكسل', 2, true),
      n('Top offset (px)', 'الإزاحة العلوية بالبكسل', 2, true),
    ],
    (ctx, [w, h, x, y]) => {
      const [a, b] = dimensions(w, h),
        original = getVideo(ctx.media[0])
      const left = between(integer(x), 0, original.width - a),
        top = between(integer(y), 0, original.height - b)
      return videoFilter(ctx, 'cropped-video', ['crop', a + ':' + b + ':' + left + ':' + top + ':exact=1'].join('='))
    },
    'cropped-video.mp4',
  ),
  transcode(
    132,
    'تغيير أبعاد الفيديو',
    [videoAsset],
    [widthField(24), heightField(16)],
    (ctx, [w, h]) => videoFilter(ctx, 'resized-video', 'scale=' + dimensions(w, h).join(':') + ',setsar=1'),
    'resized-video.mp4',
  ),
  transcode(
    133,
    'تدوير الفيديو وقلبه',
    [videoAsset],
    [
      choice(p('Transform', 'التحويل'), [
        ['transpose=1', 'Rotate right 90°', 'دوران ٩٠° يمينًا'],
        ['transpose=2', 'Rotate left 90°', 'دوران ٩٠° يسارًا'],
        ['hflip,vflip', 'Rotate 180°', 'دوران ١٨٠°'],
        ['hflip', 'Flip horizontally', 'قلب أفقي'],
        ['vflip', 'Flip vertically', 'قلب عمودي'],
      ]),
    ],
    (ctx, [filter]) => videoFilter(ctx, 'rotated-video', filter),
    'rotated-video.mp4',
  ),
  transcode(
    134,
    'تغيير سرعة تشغيل الفيديو',
    [videoAsset],
    [n('Speed multiplier', 'مضاعف السرعة', 1.5)],
    (ctx, [value]) => {
      const multiplier = between(number(value), 0.25, 4)
      return ctx.export(
        [
          ...ctx.input(),
          '-vf',
          'setpts=PTS/' + multiplier,
          ...(hasAudio(ctx.media[0]) ? ['-af', tempo(multiplier)] : []),
          ...h264,
        ],
        'mp4',
        'retimed-video',
      )
    },
    'retimed-video.mp4',
  ),
  transcode(
    135,
    'عكس تشغيل الفيديو والصوت',
    [videoAsset],
    [],
    (ctx) => {
      const info = getVideo(ctx.media[0])
      if (duration(ctx.media[0]) > 10 || info.width * info.height > 921600)
        invalid('Reverse up to 10 seconds at 720p.', 'اعكس حتى ١٠ ثوانٍ بدقة ٧٢٠ بكسل.')
      return videoFilter(ctx, 'reversed-video', 'reverse', hasAudio(ctx.media[0]) ? ['-af', 'areverse'] : [])
    },
    'reversed-video.mp4',
  ),
  transcode(
    136,
    'استخراج لقطة من الفيديو',
    [videoAsset],
    [seconds('Timestamp', 'التوقيت', 0.15)],
    (ctx, [value]) =>
      ctx.export(
        [...ctx.input(), '-ss', targetTime(value, ctx.media[0]), '-frames:v', '1', '-an'],
        'png',
        'video-screenshot',
        true,
      ),
    'video-screenshot.png',
  ),
  transcode(
    137,
    'إنشاء لوحة مصغرات للفيديو',
    [videoAsset],
    [n('Thumbnail count', 'عدد الصور المصغرة', 4, true), n('Column count', 'عدد الأعمدة', 2, true)],
    (ctx, [count, cols]) =>
      sheet(ctx, between(integer(count), 2, 40), between(integer(cols), 1, 8), 'video-thumbnails'),
    'video-thumbnails.png',
  ),
  transcode(
    138,
    'اكتشاف تبدّل المشاهد في الفيديو',
    [videoAsset],
    [n('Minimum scene change score (0–1)', 'أدنى درجة لتغير المشهد من ٠ إلى ١', 0.3)],
    (ctx, [input]) => {
      const threshold = between(number(input), 0, 1)
      const diagnostics = command(ctx.core, [
        ...ctx.input(),
        '-vf',
        "select='gt(scene," + threshold + ")',showinfo",
        '-an',
        '-f',
        'null',
        '-',
      ])
      const cuts = [...diagnostics.matchAll(/\bpts_time:([0-9.]+)/g)]
      return (
        'Detected cuts: ' + cuts.length + (cuts.length ? '\n' + cuts.map((match) => match[1] + ' s').join('\n') : '')
      )
    },
    /^Detected cuts: \d+/,
  ),
  transcode(
    140,
    'استبدال المسار الصوتي للفيديو',
    [videoAsset, audioAsset],
    [],
    (ctx) => {
      getVideo(ctx.media[0])
      if (!hasAudio(ctx.media[1])) invalid()
      return ctx.export(
        [...clipInputs(ctx), '-map', '0:v:0', '-map', '1:a:0', '-af', 'apad', '-shortest', ...h264],
        'mp4',
        'video-new-soundtrack',
      )
    },
    'video-new-soundtrack.mp4',
  ),
  transcode(
    142,
    'دمج الترجمة المرئية بإطارات الفيديو',
    [videoAsset],
    [content(sampleCaption)],
    async (ctx, [captions]) => {
      if (captions.length > 100_000 || !/^\s*\d+\r?\n\d\d:\d\d:\d\d,\d{3} --> /.test(captions))
        invalid('Use SRT subtitle text.', 'استخدم ترجمات بصيغة SRT.')
      await font(ctx)
      ctx.write('captions-.srt', captions)
      return videoFilter(
        ctx,
        'captioned-video',
        "subtitles=captions-.srt:fontsdir=.:force_style='FontName=DejaVu Sans,FontSize=18'",
      )
    },
    'captioned-video.mp4',
  ),
  transcode(
    143,
    'استخراج مسار الترجمة النصية من الفيديو',
    [videoAsset],
    [n('Subtitle track index (starting at 1)', 'رقم مسار الترجمة بدءًا من ١', 1, true)],
    (ctx, [track]) => {
      const index = between(integer(track), 1, 20) - 1
      if (ctx.media[0].streams.filter((s) => s.codec_type === 'subtitle').length <= index)
        invalid('No subtitle track exists at this index.', 'لا يوجد مسار ترجمة بهذا الرقم.')
      return ctx.export([...ctx.input(), '-map', '0:s:' + index, '-c:s', 'srt'], 'srt', 'extracted-captions')
    },
    'extracted-captions.srt',
    p(
      'Extract embedded text subtitle tracks such as SubRip, ASS and mov_text. Bitmap captions require OCR.',
      'استخرج مسارات النص المضمنة مثل SubRip وASS وmov_text. تتطلب ترجمات الصور تعرّفًا بصريًا.',
    ),
  ),
  transcode(
    144,
    'إضافة مسار ترجمة اختياري إلى فيديو',
    [videoAsset],
    [content(sampleCaption)],
    (ctx, [captions]) => {
      if (captions.length > 100_000 || !/^\s*\d+\r?\n\d\d:\d\d:\d\d,\d{3} --> /.test(captions)) invalid()
      ctx.write('captions-.srt', captions)
      return ctx.export(
        [
          ...ctx.input(),
          ...inputOptions,
          '-i',
          'captions-.srt',
          '-map',
          '0:v:0',
          '-map',
          '0:a?',
          '-map',
          '1:s:0',
          '-c:v',
          'copy',
          '-c:a',
          'copy',
          '-c:s',
          'srt',
        ],
        'mkv',
        'video-with-subtitles',
      )
    },
    'video-with-subtitles.mkv',
  ),
  transcode(
    145,
    'إضافة أشرطة لملاءمة نسبة أبعاد الفيديو',
    [videoAsset],
    [widthField(32), heightField(18)],
    (ctx, [w, h]) => {
      const [x, y] = dimensions(w, h)
      return videoFilter(
        ctx,
        'letterboxed-video',
        'scale=' +
          x +
          ':' +
          y +
          ':force_original_aspect_ratio=decrease:force_divisible_by=2,pad=' +
          x +
          ':' +
          y +
          ':(ow-iw)/2:(oh-ih)/2,setsar=1',
      )
    },
    'letterboxed-video.mp4',
  ),
  transcode(
    146,
    'تركيب فيديو داخل فيديو',
    [videosAsset],
    [n('Overlay width as percent', 'نسبة عرض الفيديو المصغّر', 50, true)],
    (ctx, [value]) => {
      if (ctx.paths.length !== 2) invalid('Choose exactly two videos.', 'اختر مقطعي فيديو بالضبط.')
      const base = getVideo(ctx.media[0])
      const x = Math.max(2, 2 * Math.floor((base.width * between(integer(value), 10, 70)) / 200))
      return combined(
        ctx,
        'picture-in-picture',
        '[1:v]scale=' + x + ':-2[small];[0:v][small]overlay=W-w-2:H-h-2:shortest=1[v]',
      )
    },
    'picture-in-picture.mp4',
  ),
  transcode(
    147,
    'تركيب مقطعي فيديو جنبًا إلى جنب',
    [videosAsset],
    [heightField(16)],
    (ctx, [value]) => {
      if (ctx.paths.length !== 2) invalid()
      const h = dimensions('2', value)[1]
      return combined(
        ctx,
        'side-by-side-video',
        '[0:v]scale=-2:' +
          h +
          ':force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:' +
          h +
          ':0:(oh-ih)/2,setsar=1[a];[1:v]scale=-2:' +
          h +
          ':force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:' +
          h +
          ':0:(oh-ih)/2,setsar=1[b];[a][b]hstack=shortest=1[v]',
      )
    },
    'side-by-side-video.mp4',
  ),
  transcode(
    148,
    'تكرار مقطع الفيديو',
    [videoAsset],
    [n('Number of plays', 'عدد مرات التشغيل', 3, true)],
    (ctx, [value]) => {
      const plays = between(integer(value), 2, 15)
      if (!duration(ctx.media[0]) || duration(ctx.media[0]) * plays > 90) invalid()
      return ctx.export(['-stream_loop', String(plays - 1), ...ctx.input(), ...h264], 'mp4', 'looped-video')
    },
    'looped-video.mp4',
  ),
  transcode(
    151,
    'تحويل صيغ الملفات الصوتية',
    [audioAsset],
    [audioFormat],
    (ctx, [target]) => ctx.export([...useAudio(ctx), '-c:a', codecs[target]], target, 'converted-audio'),
    'converted-audio.mp3',
  ),
  transcode(
    153,
    'ضغط الصوت بمعدل بت مستهدف',
    [audioAsset],
    [rateField],
    (ctx, [value]) =>
      ctx.export(
        [...useAudio(ctx), '-c:a', 'libmp3lame', '-b:a', between(integer(value), 32, 320) + 'k'],
        'mp3',
        'compressed-audio',
      ),
    'compressed-audio.mp3',
  ),
  transcode(
    162,
    'تقليل ضجيج الصوت',
    [audioAsset],
    [n('Noise reduction (dB)', 'خفض الضجيج بالديسيبل', 12)],
    (ctx, [value]) =>
      ctx.export(
        [...useAudio(ctx), '-af', 'afftdn=nr=' + between(number(value), 1, 40), '-c:a', 'pcm_s16le'],
        'wav',
        'denoised-audio',
      ),
    'denoised-audio.wav',
  ),
  transcode(
    163,
    'تغيير طبقة الصوت مع الحفاظ على المدة',
    [audioAsset],
    [n('Semitones', 'أنصاف الدرجات الموسيقية', 4)],
    (ctx, [value]) => {
      const scale = 2 ** (between(number(value), -12, 12) / 12)
      return ctx.export(
        [
          ...useAudio(ctx),
          '-af',
          'aresample=44100,asetrate=' + Math.round(44100 * scale) + ',aresample=44100,' + tempo(1 / scale),
          '-c:a',
          'pcm_s16le',
        ],
        'wav',
        'pitch-shifted-audio',
      )
    },
    'pitch-shifted-audio.wav',
  ),
  transcode(
    164,
    'تغيير إيقاع الصوت مع الحفاظ على طبقته',
    [audioAsset],
    [n('Tempo multiplier', 'مضاعف الإيقاع', 1.5)],
    (ctx, [value]) =>
      ctx.export(
        [...useAudio(ctx), '-af', tempo(between(number(value), 0.25, 4)), '-c:a', 'pcm_s16le'],
        'wav',
        'tempo-adjusted-audio',
      ),
    'tempo-adjusted-audio.wav',
  ),
  transcode(
    171,
    'عرض المخطط الطيفي للصوت',
    [audioAsset],
    [
      choice(p('Frequency axis', 'محور التردد'), [
        ['lin', 'Linear', 'خطي'],
        ['log', 'Logarithmic', 'لوغاريتمي'],
      ]),
    ],
    (ctx, [value]) => {
      if (!hasAudio(ctx.media[0])) invalid()
      return ctx.export(
        [...ctx.input(), '-lavfi', 'showspectrumpic=s=960x480:fscale=' + value + ':legend=0', '-frames:v', '1', '-an'],
        'png',
        'audio-spectrogram',
        true,
      )
    },
    'audio-spectrogram.png',
  ),
  transcode(
    172,
    'تحرير بيانات المقاطع الصوتية',
    [audioAsset],
    [f('Title', 'العنوان', 'Demo'), f('Artist', 'الفنان', 'Open Kit'), f('Album', 'الألبوم', '', true)],
    (ctx, [title, artist, album]) => {
      if ([title, artist, album].some((x) => x.length > 200 || /[\x00-\x1f]/.test(x))) invalid()
      // Write explicit tags after metadata-copy is disabled.
      command(ctx.core, [
        ...useAudio(ctx),
        '-map_metadata',
        '-1',
        '-metadata',
        'title=' + title,
        '-metadata',
        'artist=' + artist,
        '-metadata',
        'album=' + album,
        '-id3v2_version',
        '3',
        '-c:a',
        'libmp3lame',
        'output-.mp3',
      ])
      return blobDownload(ctx.core, 'output-.mp3', 'mp3', 'tagged-audio')
    },
    'tagged-audio.mp3',
    p(
      'Set title, artist and album tags on a new MP3. Existing tags are removed.',
      'عيّن وسوم العنوان والفنان والألبوم في MP3 جديد. تزال الوسوم القديمة.',
    ),
  ),
  transcode(
    176,
    'تحويل مقطع فيديو إلى GIF',
    [videoAsset],
    [seconds('Duration', 'المدة', 0.4), fps(12), n('Maximum width (px)', 'أقصى عرض بالبكسل', 320, true)],
    (ctx, [length, rate, w]) => {
      const filter =
        'fps=' +
        between(integer(rate), 1, 25) +
        ",scale='min(iw," +
        between(integer(w), 16, 800) +
        ")':-2:flags=lanczos,split[x][y];[x]palettegen[p];[y][p]paletteuse"
      return ctx.export(
        [
          ...ctx.input(),
          '-t',
          String(between(number(length), 0.1, 15)),
          '-filter_complex',
          filter,
          '-an',
          '-loop',
          '0',
        ],
        'gif',
        'video-animation',
        true,
      )
    },
    'video-animation.gif',
  ),
  transcode(
    180,
    'تحويل تسلسل صور إلى WebP متحرك',
    [imagesAsset],
    [fps(6)],
    (ctx, [rate]) => sequence(ctx, Math.min(30, frameRate(rate)), 'webp', 'image-sequence', true),
    'image-sequence.webp',
  ),
  transcode(
    181,
    'إنشاء رسوم PNG متحركة',
    [imagesAsset],
    [fps(6)],
    (ctx, [rate]) => sequence(ctx, Math.min(30, frameRate(rate)), 'apng', 'image-sequence', true),
    'image-sequence.apng',
  ),
  transcode(
    187,
    'صنع فيديو بتقنية إيقاف الحركة',
    [imagesAsset],
    [fps(8)],
    (ctx, [rate]) => sequence(ctx, Math.min(30, frameRate(rate)), 'mp4', 'stop-motion', false),
    'stop-motion.mp4',
  ),
  transcode(
    188,
    'إنشاء عرض شرائح متحرك',
    [imagesAsset],
    [n('Seconds per slide', 'الثواني لكل شريحة', 2, true)],
    (ctx, [value]) => {
      const hold = between(integer(value), 1, 10)
      if (ctx.paths.length * hold > 90) invalid()
      return sequence(ctx, 1 / hold, 'gif', 'animated-slideshow', true)
    },
    'animated-slideshow.gif',
  ),
  transcode(
    189,
    'تحريك تسلسل صور ذهابًا وإيابًا',
    [imagesAsset],
    [fps(6)],
    (ctx, [rate]) => sequence(ctx, Math.min(30, frameRate(rate)), 'gif', 'ping-pong-animation', true, true),
    'ping-pong-animation.gif',
  ),
  transcode(
    193,
    'إنشاء حركة تكبير من صورة ثابتة',
    [stillAsset],
    [n('Final zoom', 'التكبير النهائي', 1.6), n('Duration (seconds)', 'المدة بالثواني', 1, true)],
    (ctx, [zoom, seconds]) => {
      const length = between(integer(seconds), 1, 20),
        scale = between(number(zoom), 1, 3)
      const filter =
        "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,zoompan=z='1+on*" +
        (scale - 1) / (length * 24 - 1) +
        "':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=" +
        length * 24 +
        ':s=640x360:fps=24'
      return ctx.export([...ctx.input(), '-vf', filter, ...h264], 'mp4', 'pan-and-zoom')
    },
    'pan-and-zoom.mp4',
  ),
  transcode(
    194,
    'إضافة طبقة نص متحركة على الفيديو',
    [videoAsset],
    [
      f('Overlay text', 'النص المتراكب', 'Open Kit'),
      n('Horizontal speed (px per second)', 'السرعة الأفقية بالبكسل في الثانية', 10, true),
    ],
    async (ctx, [caption, velocity]) => {
      if ([...caption].length > 200) invalid()
      await font(ctx)
      ctx.write('notes-.txt', caption)
      const size = Math.max(8, Math.round(getVideo(ctx.media[0]).height / 12))
      return videoFilter(
        ctx,
        'text-animation',
        'drawtext=fontfile=guide-.ttf:textfile=notes-.txt:expansion=none:fontcolor=white:borderw=1:fontsize=' +
          size +
          ':x=w-t*' +
          between(integer(velocity), 1, 2000) +
          ':y=(h-th)/2',
      )
    },
    'text-animation.mp4',
  ),
]
const muxer = operations.find((o) => o.number === 144)!
operations.find((o) => o.number === 143)!.prepare = async () => {
  const result = (await muxer.run([[videoFixture()], sampleCaption])) as Output
  return [[new File([result.file!.blob], 'captioned.mkv')], '1']
}
for (const operation of operations) {
  if (operation.expected instanceof RegExp || operation.number === 130) continue
  operation.verify = async (output) => {
    const data = new Uint8Array(await output.file!.blob.arrayBuffer())
    if (data.length < 16) throw new Error('Media output is too short')
    const type = output.file!.blob.type
    const ascii = new TextDecoder().decode(data.subarray(0, 16))
    if ((type === 'video/mp4' || type === 'audio/mp4') && ascii.slice(4, 8) !== 'ftyp')
      throw new Error('MP4 signature missing')
    if (type === 'image/png' && data[0] !== 137) throw new Error('PNG signature missing')
    if (type === 'image/gif' && !ascii.startsWith('GIF8')) throw new Error('GIF signature missing')
    if (type === 'audio/wav' && !(ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WAVE'))
      throw new Error('WAV signature missing')
    if (type === 'image/webp' && (ascii.slice(0, 4) !== 'RIFF' || ascii.slice(8, 12) !== 'WEBP'))
      throw new Error('WebP signature missing')
    if (operation.number === 143 && !new TextDecoder().decode(data).includes('Open Kit'))
      throw new Error('Subtitle text was lost')
    if (operation.number === 172 && !new TextDecoder().decode(data.subarray(0, 512)).includes('Open Kit'))
      throw new Error('ID3 artist tag is missing')
  }
}
