import { gzipSync, zipSync } from 'fflate'
import {
  aboveZero,
  between,
  choice,
  decimal,
  files,
  format,
  integer,
  invalid,
  number,
  operation,
  pair,
  svg,
  type FieldSpec,
  type Operation,
  type Output,
} from './model'

type Audio = { rate: number; channels: Float32Array[]; depth: number }
type SampleWork = (sample: Audio, settings: string[]) => Output | string
const p = pair
const n = (en: string, ar: string, example: number, integer = false) => decimal(p(en, ar), example, integer)
const inputWav = files(p('PCM WAV or IEEE Float WAV', 'ملف WAV بصيغة PCM أو IEEE Float'), '.wav,audio/wav,audio/x-wav')
const frameCap = 8_000_000
const shortSample: Audio = { rate: 8000, depth: 16, channels: [new Float32Array([0, 0.25, 0.5, -0.5, -1, 0, 0, 0])] }

function decode(data: ArrayBuffer): Audio {
  const bytes = new Uint8Array(data)
  const view = new DataView(data)
  const id = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4))
  if (data.byteLength < 44 || id(0) !== 'RIFF' || id(8) !== 'WAVE')
    invalid('Choose a supported WAV file.', 'اختر ملف WAV مدعومًا.')
  let info = 0,
    offset = 0,
    size = 0
  for (let i = 12; i + 8 <= bytes.length;) {
    const length = view.getUint32(i + 4, true)
    if (length > bytes.length - i - 8) invalid('WAV chunk length exceeds the file.', 'يتجاوز طول جزء WAV حجم الملف.')
    if (id(i) === 'fmt ' && length >= 16) info = i + 8
    if (id(i) === 'data') {
      offset = i + 8
      size = length
    }
    i += 8 + length + (length % 2)
  }
  if (!info || !offset || !size) invalid()
  const type = view.getUint16(info, true)
  const count = view.getUint16(info + 2, true)
  const rate = between(view.getUint32(info + 4, true), 1000, 192000)
  const depth = view.getUint16(info + 14, true)
  if (count < 1 || count > 2 || !((type === 1 && [8, 16, 24, 32].includes(depth)) || (type === 3 && depth === 32))) {
    invalid(
      'Use mono or stereo PCM WAV (8/16/24/32-bit) or 32-bit float WAV.',
      'استخدم WAV أحاديًا أو ثنائيًا بصيغة PCM ‏٨/١٦/٢٤/٣٢ بت أو ٣٢ بت عائمًا.',
    )
  }
  const stride = (count * depth) / 8
  if (size % stride || view.getUint16(info + 12, true) !== stride || size / stride > frameCap)
    invalid('The frame count or block size is unsupported.', 'عدد الإطارات أو حجم الكتلة غير مدعوم.')
  const channels = Array.from({ length: count }, () => new Float32Array(size / stride))
  for (let frame = 0; frame < channels[0].length; frame++)
    for (let ch = 0; ch < count; ch++) {
      const index = offset + frame * stride + (ch * depth) / 8
      channels[ch][frame] =
        type === 3
          ? view.getFloat32(index, true) || 0
          : depth === 8
            ? (bytes[index] - 128) / 128
            : depth === 16
              ? view.getInt16(index, true) / 32768
              : depth === 24
                ? (((bytes[index] | (bytes[index + 1] << 8) | (bytes[index + 2] << 16)) << 8) >> 8) / 8388608
                : view.getInt32(index, true) / 2147483648
      if (!Number.isFinite(channels[ch][frame])) channels[ch][frame] = 0
    }
  return { rate, depth, channels }
}
function encode({ rate, channels, depth }: Audio) {
  const count = channels.length,
    frames = channels[0]?.length ?? 0,
    stride = (count * depth) / 8
  const length = stride * frames
  if (
    frames < 1 ||
    frames > frameCap ||
    count < 1 ||
    count > 2 ||
    channels.some((ch) => ch.length !== frames) ||
    ![8, 16, 24, 32].includes(depth)
  )
    invalid()
  const padding = length % 2
  const out = new ArrayBuffer(44 + length + padding),
    view = new DataView(out)
  const label = (position: number, tag: string) =>
    [...tag].forEach((value, i) => view.setUint8(position + i, value.charCodeAt(0)))
  label(0, 'RIFF')
  view.setUint32(4, 36 + length + padding, true)
  label(8, 'WAVE')
  label(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, count, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * stride, true)
  view.setUint16(32, stride, true)
  view.setUint16(34, depth, true)
  label(36, 'data')
  view.setUint32(40, length, true)
  const scale = 2 ** (depth - 1)
  for (let i = 0; i < frames; i++)
    for (let j = 0; j < count; j++) {
      const sample = Math.max(-scale, Math.min(scale - 1, Math.round(channels[j][i] * scale)))
      const offset = 44 + i * stride + (j * depth) / 8
      if (depth === 8) view.setUint8(offset, sample + 128)
      else if (depth === 16) view.setInt16(offset, sample, true)
      else if (depth === 32) view.setInt32(offset, sample, true)
      else {
        view.setUint8(offset, sample & 255)
        view.setUint8(offset + 1, (sample >> 8) & 255)
        view.setUint8(offset + 2, (sample >> 16) & 255)
      }
    }
  return out
}
function sampleFile(value = shortSample) {
  return new File([encode(value)], 'sample.wav', { type: 'audio/wav' })
}
function summary(audio: Audio) {
  return (
    audio.channels[0].length +
    ' frames · ' +
    audio.rate +
    ' Hz · ' +
    audio.channels.length +
    ' ch · ' +
    audio.depth +
    '-bit PCM'
  )
}
function download(audio: Audio, name: string): Output {
  const buffer = encode(audio)
  return { text: summary(audio), file: { name, blob: new Blob([buffer], { type: 'audio/wav' }) } }
}
function edit(
  id: number,
  ar: string,
  settings: FieldSpec[],
  work: SampleWork,
  expected: string,
  fixture = shortSample,
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'media',
    fields: [inputWav, ...settings],
    expected,
    prepare: () => [[sampleFile(fixture)], ...settings.map((field) => field.sample)],
    run: async ([file, ...options]) => {
      if (!Array.isArray(file)) invalid()
      return work(decode(await file[0].arrayBuffer()), options as string[])
    },
    verify: async (output) => {
      if (
        output.file?.blob.type === 'audio/wav' &&
        summary(decode(await output.file.blob.arrayBuffer())) !== output.text
      ) {
        throw new Error('The saved WAV format does not match the reported output')
      }
    },
  }
}
function mapSamples(audio: Audio, fn: (value: number, i: number, channel: number) => number): Audio {
  return {
    ...audio,
    depth: 16,
    channels: audio.channels.map((samples, channel) => samples.map((value, i) => fn(value, i, channel))),
  }
}
const dB = (level: number) => 20 * Math.log10(level)
const threshold = (sample = -30) => n('Silence threshold (dBFS)', 'عتبة الصمت (ديسيبل)', sample)
function loud(audio: Audio, index: number, threshold: number) {
  return audio.channels.some((ch) => Math.abs(ch[index]) > threshold)
}
function gainPeak(audio: Audio) {
  let peak = 0
  for (const ch of audio.channels) for (const value of ch) peak = Math.max(peak, Math.abs(value))
  return peak
}

export const operations: Operation[] = [
  {
    number: 154,
    arabic: 'دمج مقاطع WAV متطابقة المعدل والقنوات',
    category: 'media',
    expected: '16 frames · 8000 Hz · 1 ch · 16-bit PCM',
    fields: [
      files(
        p('WAV clips in order (same rate and channel count)', 'ملفات WAV بالترتيب (نفس المعدل والقنوات)'),
        '.wav,audio/wav',
        true,
      ),
    ],
    prepare: () => [[sampleFile(), sampleFile()]],
    run: async ([inputs]) => {
      if (!Array.isArray(inputs)) invalid()
      const decoded: Audio[] = []
      for (const file of inputs) decoded.push(decode(await file.arrayBuffer()))
      const first = decoded[0]
      const total = decoded.reduce((sum, item) => sum + item.channels[0].length, 0)
      if (
        total > frameCap ||
        decoded.some((item) => item.rate !== first.rate || item.channels.length !== first.channels.length)
      )
        invalid(
          'Clips must share sample rate and channel count.',
          'يجب أن تتطابق معدلات العينات وعدد القنوات في المقاطع.',
        )
      const channels = first.channels.map((_, ch) => {
        const out = new Float32Array(total)
        let offset = 0
        for (const item of decoded) {
          out.set(item.channels[ch], offset)
          offset += item.channels[ch].length
        }
        return out
      })
      return download({ ...first, channels, depth: 16 }, 'joined.wav')
    },
  },
  edit(
    155,
    'إزالة الصمت من بداية WAV ونهايته',
    [threshold()],
    (audio, [value]) => {
      const threshold = 10 ** (between(number(value), -100, -1) / 20)
      let start = 0,
        end = audio.channels[0].length
      while (start < end && !loud(audio, start, threshold)) start++
      while (end > start && !loud(audio, end - 1, threshold)) end--
      if (start === end) invalid('The input is silent at the selected threshold.', 'لا يوجد صوت عند العتبة المحددة.')
      return download(
        { ...audio, depth: 16, channels: audio.channels.map((ch) => ch.slice(start, end)) },
        'no-edge-silence.wav',
      )
    },
    '4 frames · 8000 Hz · 1 ch · 16-bit PCM',
  ),
  edit(
    156,
    'تقسيم صوت WAV عند فترات الصمت',
    [threshold(), n('Minimum silence (seconds)', 'الحد الأدنى للصمت بالثواني', 0.0002)],
    (audio, [level, check]) => {
      const threshold = 10 ** (between(number(level), -100, -1) / 20)
      const silence = Math.max(1, Math.round(aboveZero(number(check)) * audio.rate))
      const result: Record<string, Uint8Array> = Object.create(null)
      let start = 0,
        lastAudible = -1,
        count = 0
      const save = () => {
        if (lastAudible < start) return
        if (++count > 80) invalid('The settings create more than 80 segments.', 'تنتج الإعدادات أكثر من ٨٠ مقطعًا.')
        result['track-' + count + '.wav'] = new Uint8Array(
          encode({
            ...audio,
            depth: 16,
            channels: audio.channels.map((channel) => channel.slice(start, lastAudible + 1)),
          }),
        )
      }
      for (let frame = 0; frame < audio.channels[0].length; frame++) {
        if (!loud(audio, frame, threshold)) continue
        if (lastAudible < 0 || frame - lastAudible - 1 >= silence) {
          if (lastAudible >= 0) save()
          start = frame
        }
        lastAudible = frame
      }
      save()
      if (!count) invalid('No sound above the threshold.', 'لا صوت فوق العتبة.')
      return {
        text: count + ' tracks',
        file: {
          name: 'audio-tracks.zip',
          blob: new Blob([new Uint8Array(zipSync(result, { level: 0 }))], { type: 'application/zip' }),
        },
      }
    },
    '1 tracks',
  ),
  edit(
    158,
    'توحيد مستوى صوت WAV حسب القمة',
    [n('Target peak (dBFS)', 'القمة المطلوبة (ديسيبل)', -3)],
    (audio, [value]) => {
      const peak = gainPeak(audio)
      if (!peak) invalid('A silent file cannot be normalized.', 'لا يمكن توحيد مستوى ملف صامت.')
      const factor = 10 ** (between(number(value), -100, 0) / 20) / peak
      return download(
        mapSamples(audio, (sample) => sample * factor),
        'normalized.wav',
      )
    },
    '8 frames · 8000 Hz · 1 ch · 16-bit PCM',
  ),
  edit(
    159,
    'فحص قمة الصوت والقص في WAV',
    [],
    (audio) => {
      const peak = gainPeak(audio)
      const clipped = audio.channels.reduce(
        (count, ch) =>
          count + ch.reduce((sum, value) => sum + (Math.abs(value) >= 1 - 2 ** (1 - audio.depth) ? 1 : 0), 0),
        0,
      )
      return 'Peak: ' + (peak ? dB(peak).toFixed(2) : '−∞') + ' dBFS\nSamples at full scale: ' + clipped
    },
    'Peak: 0.00 dBFS\nSamples at full scale: 1',
  ),
  edit(
    160,
    'إضافة تدرّج دخول وخروج إلى WAV',
    [
      n('Fade-in seconds', 'مدة الدخول التدريجي بالثواني', 0.0002),
      n('Fade-out seconds', 'مدة الخروج التدريجي بالثواني', 0.0002),
    ],
    (audio, [a, b]) => {
      const frames = audio.channels[0].length
      const length = (value: string) => between(Math.floor(number(value) * audio.rate), 0, frames)
      const start = length(a),
        end = length(b)
      return download(
        mapSamples(audio, (value, i) => value * Math.min(1, start ? i / start : 1, end ? (frames - i - 1) / end : 1)),
        'faded.wav',
      )
    },
    '8 frames · 8000 Hz · 1 ch · 16-bit PCM',
  ),
  edit(
    161,
    'موازنة ترددات الصوت المنخفضة والعالية',
    [
      n('Low shelf gain (dB)', 'رفع الترددات المنخفضة (ديسيبل)', 3),
      n('High shelf gain (dB)', 'رفع الترددات العالية (ديسيبل)', -3),
      n('Crossover (Hz)', 'تردد الفصل (هرتز)', 1000),
    ],
    (audio, [low, high, hz]) => {
      const fc = between(number(hz), 1, audio.rate / 2 - 1)
      const lowGain = 10 ** (between(number(low), -24, 24) / 20),
        highGain = 10 ** (between(number(high), -24, 24) / 20)
      const k = -Math.expm1((-2 * Math.PI * fc) / audio.rate)
      const states = audio.channels.map(() => 0)
      return download(
        mapSamples(audio, (v, _i, ch) => {
          states[ch] += (v - states[ch]) * k
          return states[ch] * lowGain + (v - states[ch]) * highGain
        }),
        'equalized.wav',
      )
    },
    '8 frames · 8000 Hz · 1 ch · 16-bit PCM',
  ),
  edit(
    165,
    'مزج قنوات WAV إلى قناة أحادية',
    [],
    (audio) => {
      const out = audio.channels[0].map((value, i) =>
        audio.channels.length === 1 ? value : (value + audio.channels[1][i]) / 2,
      )
      return download({ ...audio, channels: [out], depth: 16 }, 'mono.wav')
    },
    '8 frames · 8000 Hz · 1 ch · 16-bit PCM',
    { ...shortSample, channels: [shortSample.channels[0], shortSample.channels[0].map((x) => -x)] },
  ),
  edit(
    166,
    'فصل قناتَي WAV الاستريو',
    [],
    (audio) => {
      if (audio.channels.length !== 2) invalid('Choose a stereo WAV.', 'اختر ملف WAV ثنائي القنوات.')
      const enc = (ch: number) => new Uint8Array(encode({ ...audio, depth: 16, channels: [audio.channels[ch]] }))
      return {
        text: '2 mono WAV files',
        file: {
          name: 'audio-channels.zip',
          blob: new Blob([new Uint8Array(zipSync({ 'left.wav': enc(0), 'right.wav': enc(1) }, { level: 0 }))], {
            type: 'application/zip',
          }),
        },
      }
    },
    '2 mono WAV files',
    { ...shortSample, channels: [shortSample.channels[0], shortSample.channels[0].map((x) => -x)] },
  ),
  edit(
    167,
    'تعديل توازن قناتَي الصوت',
    [n('Balance (−1 left to +1 right)', 'التوازن (−١ يسار إلى +١ يمين)', -0.5)],
    (audio, [input]) => {
      const balance = between(number(input), -1, 1)
      const original =
        audio.channels.length === 1 ? { ...audio, channels: [audio.channels[0], audio.channels[0]] } : audio
      return download(
        mapSamples(
          original,
          (value, _index, ch) => value * (ch === 0 ? 1 - Math.max(0, balance) : 1 + Math.min(0, balance)),
        ),
        'balanced.wav',
      )
    },
    '8 frames · 8000 Hz · 2 ch · 16-bit PCM',
  ),
  edit(
    168,
    'تحويل معدل عينات WAV',
    [n('Target sample rate (Hz)', 'معدل العينات المطلوب (هرتز)', 16000, true)],
    (audio, [input]) => {
      const rate = between(integer(input), 1000, 192000)
      const count = Math.max(1, Math.round((audio.channels[0].length * rate) / audio.rate))
      if (count > frameCap) invalid()
      const stride = audio.rate / rate
      const channels = audio.channels.map((channel) =>
        Float32Array.from({ length: count }, (_, i) => {
          const target = i * stride
          if (stride > 1) {
            const start = Math.min(channel.length - 1, Math.floor(target)),
              end = Math.min(channel.length, Math.max(start + 1, Math.floor(target + stride)))
            let total = 0
            for (let j = start; j < end; j++) total += channel[j]
            return total / (end - start)
          }
          const before = Math.min(channel.length - 1, Math.floor(target)),
            after = Math.min(channel.length - 1, before + 1)
          return channel[before] + (channel[after] - channel[before]) * (target - Math.floor(target))
        }),
      )
      return download({ rate, channels, depth: 16 }, 'resampled.wav')
    },
    '16 frames · 16000 Hz · 1 ch · 16-bit PCM',
  ),
  edit(
    169,
    'تحويل عمق البت في ملفات WAV',
    [
      choice(p('Target depth (PCM)', 'عمق البت المطلوب (PCM)'), [
        ['8', '8-bit', '٨ بت'],
        ['16', '16-bit', '١٦ بت'],
        ['24', '24-bit', '٢٤ بت'],
        ['32', '32-bit', '٣٢ بت'],
      ]),
    ],
    (audio, [depth]) => download({ ...audio, depth: Number(depth) }, 'wav-depth.wav'),
    '8 frames · 8000 Hz · 1 ch · 8-bit PCM',
  ),
  edit(
    170,
    'تصدير شكل الموجة الصوتية إلى SVG',
    [],
    (audio) => {
      const source = audio.channels[0],
        width = Math.min(source.length, 560)
      const path = Array.from({ length: width }, (_, i) => {
        const start = Math.floor((i * source.length) / width),
          end = Math.floor(((i + 1) * source.length) / width)
        let lo = 0,
          hi = 0
        for (let j = start; j < end; j++) {
          lo = Math.min(lo, source[j])
          hi = Math.max(hi, source[j])
        }
        const x = 20 + (i * 560) / width
        return 'M' + x + ' ' + (90 - hi * 75) + 'V' + (90 - lo * 75)
      }).join(' ')
      return {
        ...svg(
          '<rect width="600" height="180" fill="#fff"/><path d="M20 90H580" stroke="#bbb"/><path d="' +
            path +
            '" stroke="#881337"/>',
          600,
          180,
          'waveform.svg',
        ),
        text: 'Channel 1 · ' + source.length + ' frames',
      }
    },
    'Channel 1 · 8 frames',
  ),
  edit(
    173,
    'إزالة وسوم وصور غلاف WAV',
    [],
    (audio) => download({ ...audio, depth: 16 }, 'wav-without-tags.wav'),
    '8 frames · 8000 Hz · 1 ch · 16-bit PCM',
  ),
  operation(
    174,
    'توليد نغمة جيبية ومسح ترددي',
    'media',
    [
      n('Start frequency (Hz)', 'تردد البداية (هرتز)', 440),
      n('End frequency (Hz)', 'تردد النهاية (هرتز)', 440),
      n('Length (seconds)', 'المدة بالثواني', 1),
    ],
    ([a, b, t]) => {
      const rate = 44100,
        seconds = between(number(t), 0.01, 30),
        start = between(number(a), 20, rate / 2 - 1),
        end = between(number(b), 20, rate / 2 - 1)
      const channels = [
        Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => {
          const t = i / rate
          return 0.25 * Math.sin(2 * Math.PI * (start * t + ((end - start) / (2 * seconds)) * t * t))
        }),
      ]
      return download({ rate, channels, depth: 16 }, 'generated-tone.wav')
    },
    '44100 frames · 44100 Hz · 1 ch · 16-bit PCM',
  ),
  operation(
    175,
    'توليد ضوضاء بيضاء أو وردية أو بنية',
    'media',
    [
      choice(p('Noise color', 'لون الضوضاء'), [
        ['white', 'White', 'أبيض'],
        ['pink', 'Pink', 'وردي'],
        ['brown', 'Brown', 'بني'],
      ]),
      n('Length (seconds)', 'المدة بالثواني', 1),
      n('Random seed', 'بذرة التوليد', 1, true),
    ],
    ([mode, duration, seed]) => {
      const rate = 22050,
        durationLimit = between(number(duration), 0.01, 30)
      let state = integer(seed) >>> 0,
        brown = 0,
        b0 = 0,
        b1 = 0,
        b2 = 0
      const channel = Float32Array.from({ length: Math.round(rate * durationLimit) }, () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        const white = state / 2147483648 - 1
        if (mode === 'white') return white * 0.25
        if (mode === 'brown') {
          brown = (brown + 0.02 * white) / 1.02
          return brown * 0.7
        }
        b0 = 0.99765 * b0 + 0.099046 * white
        b1 = 0.963 * b1 + 0.2965164 * white
        b2 = 0.57 * b2 + 1.0526913 * white
        return 0.08 * (b0 + b1 + b2 + 0.1848 * white)
      })
      return download({ rate, channels: [channel], depth: 16 }, 'noise.wav')
    },
    '22050 frames · 22050 Hz · 1 ch · 16-bit PCM',
  ),
]
