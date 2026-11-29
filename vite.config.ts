import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function ffmpegCompressedAsset(): Plugin {
  return {
    name: 'open-kit-ffmpeg-compressed-asset',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/@ffmpeg/core/dist/esm/ffmpeg-core.js')) return
      const fallback = 'new URL("ffmpeg-core.wasm",import.meta.url)'
      if (!code.includes(fallback)) throw new Error('Check the pinned FFmpeg WASM asset loader after upgrading @ffmpeg/core.')
      // The media engine provides decompressed wasmBinary. Do not package the unused 31 MiB fallback.
      return code.replace(fallback, 'new URL(/* @vite-ignore */ "ffmpeg-core.wasm",import.meta.url)')
    },
  }
}

export default defineConfig({
  plugins: [react(), ffmpegCompressedAsset()],
  worker: { format: 'es', plugins: () => [ffmpegCompressedAsset()] },
  build: { target: 'es2022' },
})
