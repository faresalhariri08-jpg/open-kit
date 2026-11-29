import { invalid, pair } from './model'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'

export const isNode = typeof self === 'undefined'
export type Canvas = {
  width: number
  height: number
  getContext(type: '2d'): CanvasRenderingContext2D
  toBuffer?: (mime: 'image/png') => Uint8Array
  convertToBlob?: () => Promise<Blob>
}
export type Details = { dir: string; text: string; x: number; y: number; width: number; eol: boolean }

export async function openPdf(input: Blob) {
  const library = await import('pdfjs-dist/legacy/build/pdf.mjs')
  if (!isNode)
    library.GlobalWorkerOptions.workerSrc = new URL(
      '../../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',
      import.meta.url,
    ).href
  const paths = isNode
    ? {
        standardFontDataUrl: new URL('../../node_modules/pdfjs-dist/standard_fonts/', import.meta.url).pathname,
      }
    : {
        cMapUrl: '/pdf-engine/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/pdf-engine/standard_fonts/',
        wasmUrl: '/pdf-engine/wasm/',
        iccUrl: '/pdf-engine/iccs/',
      }
  const task = library.getDocument({
    data: new Uint8Array(await input.arrayBuffer()),
    ...paths,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
    isOffscreenCanvasSupported: !isNode,
    maxImageSize: 16_000_000,
  })
  try {
    const doc = await task.promise
    if (doc.numPages > 100) {
      await task.destroy()
      invalid('Use a PDF with up to 100 pages.', 'استخدم PDF من ١٠٠ صفحة كحد أقصى.')
    }
    return { doc, close: () => task.destroy() }
  } catch {
    await task.destroy().catch(() => undefined)
    return invalid(
      'Could not open the PDF. It may be damaged or password-protected.',
      'تعذر فتح PDF. قد يكون تالفًا أو محميًا بكلمة مرور.',
    )
  }
}
export async function createCanvas(width: number, height: number): Promise<Canvas> {
  const w = Math.ceil(width),
    h = Math.ceil(height)
  if (w <= 0 || h <= 0 || w * h > 10_000_000 || w > 8000 || h > 8000)
    invalid('The rendered image exceeds the pixel limit.', 'تتجاوز الصورة الناتجة حد البكسلات.')
  if (!isNode) return new OffscreenCanvas(w, h) as unknown as Canvas
  const moduleName = '@napi-rs/canvas'
  const library = await import(/* @vite-ignore */ moduleName)
  return library.createCanvas(w, h) as Canvas
}
export async function pngBlob(canvas: Canvas) {
  return canvas.convertToBlob
    ? canvas.convertToBlob()
    : new Blob([Uint8Array.from(canvas.toBuffer!('image/png'))], { type: 'image/png' })
}
export async function raster(page: PDFPageProxy, ratio: number) {
  const viewport = page.getViewport({ scale: ratio })
  const canvas = await createCanvas(viewport.width, viewport.height)
  const con = canvas.getContext('2d')
  await page.render({ canvas: canvas as never, canvasContext: con, viewport, annotationMode: 2 }).promise
  return canvas
}
export async function details(doc: PDFDocumentProxy, pageNumber: number) {
  const page = await doc.getPage(pageNumber)
  const content = await page.getTextContent()
  return content.items.flatMap((item): Details[] =>
    'str' in item
      ? [
          {
            dir: item.dir,
            text: item.str,
            x: item.transform[4],
            y: item.transform[5],
            width: item.width,
            eol: item.hasEOL,
          },
        ]
      : [],
  )
}
export function textContent(items: Details[]) {
  return items
    .map(({ text, eol }, index) => {
      if (eol) return text + '\n'
      const after = items[index + 1]
      if (text && after?.text) {
        if (Math.abs(after.y - items[index].y) > 2) return text + '\n'
        if (after.x - (items[index].x + items[index].width) > 2) return text + ' '
      }
      return text
    })
    .join('')
    .trim()
}
export const ocrLanguages = [
  ['eng', 'English', 'الإنجليزية'],
  ['ara', 'Arabic', 'العربية'],
  ['eng+ara', 'English and Arabic', 'الإنجليزية والعربية'],
] as const
export async function readOcr(images: Blob[], langs: string) {
  const { createWorker, OEM } = await import('tesseract.js')
  let options: Parameters<typeof createWorker>[2]
  if (isNode) {
    const name = 'node:module'
    const { createRequire } = (await import(/* @vite-ignore */ name)) as typeof import('node:module')
    const require = createRequire(import.meta.url)
    const fsName = 'node:fs/promises'
    const { mkdtemp, copyFile, rm } = (await import(/* @vite-ignore */ fsName)) as typeof import('node:fs/promises')
    const osName = 'node:os'
    const { tmpdir } = (await import(/* @vite-ignore */ osName)) as typeof import('node:os')
    const dir = await mkdtemp(tmpdir().replace(/\/$/, '') + '/open-kit-ocr-')
    try {
      for (const lang of langs.split('+')) {
        const path = require.resolve('@tesseract.js-data/' + lang).replace(/[^/\\]+$/, '')
        await copyFile(path + '4.0.0_best_int/' + lang + '.traineddata.gz', dir + '/' + lang + '.traineddata.gz')
      }
      const worker = await createWorker(langs, OEM.LSTM_ONLY, { cacheMethod: 'none', langPath: dir })
      try {
        return await readWith(worker, images)
      } finally {
        await worker.terminate()
      }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
  const origin = self.location.origin
  options = {
    workerPath: origin + '/ocr-engine/worker.js',
    corePath: origin + '/ocr-engine/tesseract-core-lstm.wasm.js',
    langPath: origin + '/ocr-engine',
    workerBlobURL: false,
    cacheMethod: 'none',
    gzip: true,
  }
  const worker = await createWorker(langs, OEM.LSTM_ONLY, options)
  try {
    return await readWith(worker, images)
  } finally {
    await worker.terminate()
  }

  async function readWith(worker: Awaited<ReturnType<typeof createWorker>>, items: Blob[]) {
    const result = []
    for (const item of items)
      result.push((await worker.recognize(isNode ? Buffer.from(await item.arrayBuffer()) : item)).data.text.trim())
    if (!result.some(Boolean))
      invalid(
        'No text was recognized. Try a clearer image or a different language.',
        'لم يُتعرّف على نص. جرّب صورة أوضح أو لغة مختلفة.',
      )
    return result
  }
}
export const pdfLocal = pair(
  'Process a PDF locally. Scanned pages need OCR for text extraction.',
  'عالج PDF محليًا. تحتاج الصفحات الممسوحة إلى OCR لاستخراج نصها.',
)
