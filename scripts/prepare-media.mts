import { createRequire } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const require = createRequire(import.meta.url)
const dir = new URL('../src/expansion/generated/', import.meta.url)
await mkdir(dir, { recursive: true })
const core = await readFile(require.resolve('@ffmpeg/core/wasm'))
await writeFile(new URL('ffmpeg-core.wasm.gz', dir), gzipSync(core))
