import { createRequire } from 'node:module'
import { copyFile, mkdir, cp } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const pdf = dirname(require.resolve('pdfjs-dist/package.json'))
const work = new URL('../public/pdf-engine/', import.meta.url)
await mkdir(work, { recursive: true })
for (const directory of ['cmaps', 'standard_fonts', 'iccs', 'wasm'])
  await cp(join(pdf, directory), new URL(directory, work), { recursive: true })
const ocr = new URL('../public/ocr-engine/', import.meta.url)
await mkdir(ocr, { recursive: true })
const core = dirname(require.resolve('tesseract.js-core'))
const worker = dirname(require.resolve('tesseract.js/package.json'))
await copyFile(join(worker, 'dist', 'worker.min.js'), new URL('worker.js', ocr))
await copyFile(join(core, 'tesseract-core-lstm.wasm.js'), new URL('tesseract-core-lstm.wasm.js', ocr))
for (const lang of ['eng', 'ara'])
  await copyFile(join(dirname(require.resolve('@tesseract.js-data/' + lang)), '4.0.0_best_int', lang + '.traineddata.gz'), new URL(lang + '.traineddata.gz', ocr))
