import { base64, digest, formatJson, ToolError } from './logic'
import { decryptFile, encryptFile } from './crypto'

export type Work =
  | { type: 'json' | 'base64', content: string, mode: boolean }
  | { type: 'hash', algorithm: string, data: ArrayBuffer }
  | { type: 'pdf', buffers: ArrayBuffer[], range?: string }
  | { type: 'cipher', data: ArrayBuffer, password: string, decrypt: boolean }

self.addEventListener('message', async ({ data }: MessageEvent<Work>) => {
  try {
    if (data.type === 'json') self.postMessage({ result: formatJson(data.content, data.mode) })
    if (data.type === 'base64') self.postMessage({ result: base64(data.content, data.mode) })
    if (data.type === 'hash') self.postMessage({ result: await digest(data.algorithm, data.data) })
    if (data.type === 'pdf') {
      const { processPdf } = await import('./pdf')
      const result = (await processPdf(data.buffers, data.range)).buffer
      self.postMessage({ result }, { transfer: [result] })
    }
    if (data.type === 'cipher') {
      const result = await (data.decrypt ? decryptFile : encryptFile)(data.data, data.password)
      self.postMessage({ result }, { transfer: [result] })
    }
  } catch (error) {
    const message = error instanceof ToolError ? [error.english, error.arabic] : ['Processing failed. Verify the input and try again.', 'فشلت المعالجة. تحقق من المدخلات وأعد المحاولة.']
    self.postMessage({ message })
  }
})
