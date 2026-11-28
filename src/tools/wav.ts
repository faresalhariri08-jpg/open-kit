import { ToolError } from './logic'

export function encodeWav(sampleRate: number, channels: Float32Array[], start: number, end: number) {
  const frames = end - start
  const dataSize = frames * channels.length * 2
  if (!channels.length || channels.length > 2 || !Number.isInteger(start) || !Number.isInteger(end) ||
      start < 0 || frames <= 0 || channels.some(channel => end > channel.length) || dataSize > 64 * 1024 ** 2) {
    throw new ToolError('Choose a valid mono or stereo clip with a WAV output under 64 MB.', 'اختر مقطعًا أحاديًا أو ثنائيًا صالحًا بحجم WAV أقل من 64 ميغابايت.')
  }
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)
  const identifier = (offset: number, value: string) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)))
  identifier(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  identifier(8, 'WAVE')
  identifier(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels.length, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * channels.length * 2, true)
  view.setUint16(32, channels.length * 2, true)
  view.setUint16(34, 16, true)
  identifier(36, 'data')
  view.setUint32(40, dataSize, true)
  let offset = 44
  for (let frame = start; frame < end; frame++) for (const channel of channels) {
    const sample = Math.max(-1, Math.min(1, channel[frame]))
    view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true)
    offset += 2
  }
  return buffer
}
