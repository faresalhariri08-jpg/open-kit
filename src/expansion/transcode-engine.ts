import { gunzipSync } from 'fflate'
import type { Core } from '@ffmpeg/core'
import { invalid } from './model'

export type MediaStream = {
  codec_type: string
  codec_name?: string
  width?: number
  height?: number
  sample_rate?: string
  duration?: string
}
export type MediaInfo = { format: { duration?: string }; streams: MediaStream[] }
let instance: Promise<Core> | undefined

async function start(): Promise<Core> {
  if (typeof self === 'undefined') {
    // The installed binary is used by the same adapter in automated Node tests.
    const moduleName = 'node:module'
    const fsName = 'node:fs/promises'
    const { createRequire } = (await import(/* @vite-ignore */ moduleName)) as typeof import('node:module')
    const { readFile } = (await import(/* @vite-ignore */ fsName)) as typeof import('node:fs/promises')
    const require = createRequire(import.meta.url)
    const create = require('@ffmpeg/core') as typeof import('@ffmpeg/core').default
    const bytes = await readFile(require.resolve('@ffmpeg/core/wasm'))
    Object.defineProperty(globalThis, 'self', { value: { location: { href: import.meta.url } }, configurable: true })
    try {
      return await create({ wasmBinary: bytes })
    } finally {
      Reflect.deleteProperty(globalThis, 'self')
    }
  }
  const [create, response] = await Promise.all([
    import('@ffmpeg/core'),
    fetch(new URL('./generated/ffmpeg-core.wasm.gz', import.meta.url), { credentials: 'same-origin' }),
  ])
  if (!response.ok) invalid('The local media engine failed to load.', 'تعذر تحميل محرك الوسائط المحلي.')
  const asset = new Uint8Array(await response.arrayBuffer())
  const bytes = asset[0] === 0x1f && asset[1] === 0x8b ? gunzipSync(asset) : asset
  if (bytes[0] !== 0 || bytes[1] !== 0x61 || bytes[2] !== 0x73 || bytes[3] !== 0x6d)
    invalid('The local media engine asset is invalid.', 'ملف محرك الوسائط المحلي غير صالح.')
  return create.default({ wasmBinary: bytes })
}
let queue = Promise.resolve()
export async function withMedia<T>(run: (core: Core) => Promise<T>) {
  const task = queue.then(async () => {
    instance ??= start()
    const core = await instance
    try {
      return await run(core)
    } finally {
      core.reset()
      for (const file of core.FS.readdir('/'))
        if (/^(?:input|output|probe|captions|frames|guide|notes)[-.]/.test(file)) core.FS.unlink('/' + file)
    }
  })
  queue = task.then(
    () => undefined,
    () => undefined,
  )
  return task
}
export function command(core: Core, args: string[], probe = false) {
  const lines: string[] = []
  core.setLogger(({ message }) => {
    if (lines.length < 3000) lines.push(message)
  })
  core.reset()
  core.setTimeout(43000)
  // Disable external protocols. All input and output paths are internal, generated names.
  const parameters = probe ? ['-v', 'error', ...args] : ['-hide_banner', '-nostats', '-loglevel', 'info', ...args]
  const exit = probe ? core.ffprobe(...parameters) : core.exec(...parameters)
  if (!probe && exit !== 0)
    invalid(
      'Could not process this media with the current settings. Check the file format and limits.',
      'تعذرت معالجة هذه الوسائط بالإعدادات الحالية. تحقق من الصيغة والحدود.',
    )
  return lines.join('\n')
}
export function probeMedia(core: Core, path: string): MediaInfo {
  const raw = command(
    core,
    [
      '-protocol_whitelist',
      'file',
      '-show_entries',
      'format=duration:stream=codec_type,codec_name,width,height,sample_rate,duration',
      '-of',
      'json',
      '-i',
      path,
    ],
    true,
  )
  const start = raw.indexOf('{'),
    end = raw.lastIndexOf('}')
  if (start < 0 || end < 0) invalid('Could not identify the media streams.', 'تعذر تحديد مسارات الوسائط.')
  return JSON.parse(raw.slice(start, end + 1)) as MediaInfo
}
