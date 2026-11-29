import {
  ADTS,
  MATROSKA,
  MP4,
  MP3,
  OGG,
  QTFF,
  WEBM,
  AdtsOutputFormat,
  BlobSource,
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  Input,
  MkvOutputFormat,
  Mp3OutputFormat,
  Mp4OutputFormat,
  OggOutputFormat,
  Output,
  WebMOutputFormat,
  type InputAudioTrack,
  type InputVideoTrack,
  type OutputFormat,
} from 'mediabunny'
import { choice, files, invalid, pair, type FieldSpec, type Operation, type Output as ToolOutput } from './model'

const videoInput = files(pair('MP4, MOV, WebM or MKV video', 'فيديو MP4 أو MOV أو WebM أو MKV'), '.mp4,.mov,.webm,.mkv')
const videoFormats = [MP4, QTFF, WEBM, MATROSKA]
const supported = ['mp4', 'webm', 'mkv'] as const
type Container = (typeof supported)[number]

function input(blob: Blob) {
  return new Input({ source: new BlobSource(blob), formats: videoFormats })
}

function makeFormat(value: Container): OutputFormat {
  if (value === 'mp4') return new Mp4OutputFormat({ fastStart: 'in-memory' })
  if (value === 'webm') return new WebMOutputFormat()
  return new MkvOutputFormat()
}

async function mux(
  format: OutputFormat,
  trackVideo: InputVideoTrack | null,
  trackAudio: InputAudioTrack | null,
  filename: string,
) {
  if (!trackVideo && !trackAudio) invalid('The required track is missing.', 'المسار المطلوب مفقود.')
  const target = new BufferTarget()
  const output = new Output({ format, target })
  const pipelines: (() => Promise<void>)[] = []
  if (trackVideo) {
    const codec = await trackVideo.getCodec()
    const config = await trackVideo.getDecoderConfig()
    if (!codec || !config || !format.getSupportedVideoCodecs().includes(codec)) {
      invalid(
        'This container cannot carry the source video codec without re-encoding.',
        'الحاوية المحدّدة لا تدعم ترميز الفيديو الأصلي دون إعادة الترميز.',
      )
    }
    const source = new EncodedVideoPacketSource(codec)
    output.addVideoTrack(source, { rotation: await trackVideo.getRotation() })
    pipelines.push(async () => {
      let first = true
      for await (const packet of new EncodedPacketSink(trackVideo).packets()) {
        if (first && packet.type !== 'key')
          invalid('The source does not start on a video keyframe.', 'الفيديو الأصلي لا يبدأ بإطار مفتاحي.')
        await source.add(packet, first ? { decoderConfig: config } : undefined)
        first = false
      }
      if (first) invalid('The video track is empty.', 'مسار الفيديو فارغ.')
      source.close()
    })
  }
  if (trackAudio) {
    const codec = await trackAudio.getCodec()
    const config = await trackAudio.getDecoderConfig()
    if (!codec || !config || !format.getSupportedAudioCodecs().includes(codec))
      invalid(
        'The source audio codec is incompatible with this container.',
        'ترميز الصوت الأصلي غير متوافق مع الحاوية.',
      )
    const source = new EncodedAudioPacketSource(codec)
    output.addAudioTrack(source)
    pipelines.push(async () => {
      let first = true
      for await (const packet of new EncodedPacketSink(trackAudio).packets()) {
        await source.add(packet, first ? { decoderConfig: config } : undefined)
        first = false
      }
      if (first) invalid('The audio track is empty.', 'مسار الصوت فارغ.')
      source.close()
    })
  }
  await output.start()
  try {
    await Promise.all(pipelines.map((run) => run()))
    await output.finalize()
  } catch (error) {
    await output.cancel().catch(() => undefined)
    throw error
  }
  const file = filename + format.fileExtension
  const mime = (await output.getMimeType()).split(';')[0]
  if (!target.buffer?.byteLength) invalid()
  return { text: file, file: { name: file, blob: new Blob([target.buffer], { type: mime }) } }
}
function video(
  id: number,
  ar: string,
  more: FieldSpec[],
  work: (video: Input, values: string[]) => Promise<ToolOutput | string>,
  expected: string,
  verify?: Operation['verify'],
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'media',
    fields: [videoInput, ...more],
    expected,
    prepare: () => {
      const data = Uint8Array.from(atob(exampleMedia), (char) => char.charCodeAt(0))
      return [[new File([data], 'example.webm', { type: 'video/webm' })], ...more.map((spec) => spec.sample)]
    },
    run: async ([file, ...fields]) => {
      if (!Array.isArray(file)) invalid()
      const source = input(file[0])
      try {
        return await work(source, fields as string[])
      } finally {
        source.dispose()
      }
    },
    verify,
  }
}

export const operations = [
  {
    ...video(
      126,
      'إعادة تغليف الفيديو بصيغة MP4 أو WebM أو MKV',
      [
        choice(pair('Target container (codec must be compatible)', 'الحاوية المطلوبة (يلزم توافق الترميز)'), [
          ['mkv', 'Matroska (.mkv)', 'Matroska (.mkv)'],
          ['mp4', 'MP4', 'MP4'],
          ['webm', 'WebM', 'WebM'],
        ]),
      ],
      async (source, [target]) => {
        const track = await source.getPrimaryVideoTrack()
        if (!track) invalid('Choose a file with a video track.', 'اختر ملفًا يضم مسار فيديو.')
        return mux(makeFormat(target as Container), track, await source.getPrimaryAudioTrack(), 'converted-video')
      },
      'converted-video.mkv',
      async (result) => {
        const source = input(result.file!.blob)
        try {
          if (
            (await source.getFormat()).name !== 'Matroska' ||
            (await (await source.getPrimaryVideoTrack())?.getCodec()) !== 'vp9' ||
            (await (await source.getPrimaryAudioTrack())?.getCodec()) !== 'opus'
          )
            throw new Error('Remuxed output did not preserve the media codecs')
        } finally {
          source.dispose()
        }
      },
    ),
    description: pair(
      'Move the primary video and audio to a new container without re-encoding. Available formats depend on the source codecs.',
      'انقل مسارَي الفيديو والصوت الرئيسيين إلى حاوية جديدة دون إعادة الترميز. تعتمد الصيغ المتاحة على ترميز المصدر.',
    ),
  },
  video(
    139,
    'استخراج مسار الصوت الرئيسي من فيديو',
    [],
    async (source) => {
      if (!(await source.getPrimaryVideoTrack())) invalid('Choose a video file.', 'اختر ملف فيديو.')
      const track = await source.getPrimaryAudioTrack()
      if (!track) invalid('The video does not have an audio track.', 'الفيديو لا يضم مسار صوت.')
      const codec = await track.getCodec()
      const format =
        codec === 'opus' || codec === 'vorbis'
          ? new OggOutputFormat()
          : codec === 'mp3'
            ? new Mp3OutputFormat()
            : codec === 'aac'
              ? new AdtsOutputFormat()
              : new MkvOutputFormat()
      return mux(format, null, track, 'soundtrack')
    },
    'soundtrack.ogg',
    async (result) => {
      const source = new Input({ source: new BlobSource(result.file!.blob), formats: [ADTS, MP3, OGG, MATROSKA] })
      try {
        if ((await source.getPrimaryVideoTrack()) || (await source.getPrimaryAudioTrack())?.type !== 'audio')
          throw new Error('Output is not audio only')
      } finally {
        source.dispose()
      }
    },
  ),
  video(
    141,
    'كتم فيديو بإزالة مسارات الصوت',
    [],
    async (source) => {
      const track = await source.getPrimaryVideoTrack()
      if (!track) invalid('Choose a file with a video track.', 'اختر ملفًا يضم مسار فيديو.')
      const format = await source.getFormat()
      return mux(
        format === WEBM ? makeFormat('webm') : format === MP4 ? makeFormat('mp4') : makeFormat('mkv'),
        track,
        null,
        'muted-video',
      )
    },
    'muted-video.webm',
    async (result) => {
      const source = input(result.file!.blob)
      try {
        if ((await source.getPrimaryAudioTrack()) || (await source.getPrimaryVideoTrack())?.type !== 'video')
          throw new Error('Output still contains audio or does not contain video')
      } finally {
        source.dispose()
      }
    },
  ),
  video(
    149,
    'فحص ترميز الفيديو والدقة',
    [],
    async (source) => {
      const track = await source.getPrimaryVideoTrack()
      if (!track) invalid('Choose a file with a video track.', 'اختر ملفًا يضم مسار فيديو.')
      const [format, codec, w, h, duration, audio] = await Promise.all([
        source.getFormat(),
        track.getCodec(),
        track.getDisplayWidth(),
        track.getDisplayHeight(),
        source.computeDuration(),
        source.getPrimaryAudioTrack(),
      ])
      return (
        'Container: ' +
        format.name +
        '\nVideo: ' +
        (codec ?? 'unknown') +
        ' · ' +
        w +
        ' × ' +
        h +
        ' px\nAudio: ' +
        ((await audio?.getCodec()) ?? '—') +
        '\nDuration: ' +
        duration.toFixed(3) +
        ' s'
      )
    },
    'Container: WebM\nVideo: vp9 · 16 × 16 px\nAudio: opus\nDuration: 0.500 s',
  ),
]

// Tiny WebM fixture generated from a color card and a tone.
export const exampleMedia =
  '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'
