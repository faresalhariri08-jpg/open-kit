import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
  StandardFonts,
  rgb,
} from 'pdf-lib'
import { OPS, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { zipSync } from 'fflate'
import { csvString } from './data'
import {
  asJson,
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
  numbers,
  outputFile,
  pair,
  text,
  type FieldSpec,
  type Operation,
  type Output,
} from './model'
import {
  createCanvas,
  details,
  isNode,
  ocrLanguages,
  openPdf,
  pdfLocal,
  pngBlob,
  raster,
  readOcr,
  textContent,
} from './pdf-engine'

const p = pair
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const n = (en: string, ar: string, sample: number, whole = false) => decimal(p(en, ar), sample, whole)
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const pdf = files(p('PDF document', 'مستند PDF'), '.pdf,application/pdf')
const first = n('Page number (starts at 1)', 'رقم الصفحة بدءًا من ١', 1, true)
const scaleInput = n('Render DPI (72–216)', 'الدقة من ٧٢ إلى ٢١٦ نقطة في البوصة', 144, true)
const password = (en: string, ar: string, value: string): FieldSpec => ({
  label: p(en, ar),
  kind: 'password',
  sample: value,
})
type Work = (files: File[], values: string[]) => Output | string | Promise<Output | string>
const sampleText = 'OPEN KIT'
async function example(count = 2, notes = sampleText) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 0; i < count; i++) {
    const page = doc.addPage([200, 165])
    page.drawText(notes, { size: 19, color: rgb(0, 0, 0), x: 16, y: 128, font })
    page.drawText('Price', { size: 14, x: 114, y: 128, font })
    page.drawText('Book', { size: 14, x: 16, y: 95, font })
    page.drawText('12', { size: 14, x: 114, y: 95, font })
    const mark = await createCanvas(12, 12)
    const context = mark.getContext('2d')
    context.fillStyle = '#82255a'
    context.fillRect(0, 0, 12, 12)
    const icon = await doc.embedPng(await (await pngBlob(mark)).arrayBuffer())
    page.drawImage(icon, { x: 16, y: 12, width: 20, height: 20 })
  }
  return new File([new Uint8Array(await doc.save())], 'sample.pdf', { type: 'application/pdf' })
}
function tool(
  id: number,
  ar: string,
  extra: FieldSpec[],
  work: Work,
  expected: Operation['expected'],
  description = pdfLocal,
  many = false,
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'pdf',
    fields: [many ? files(p('Two PDF files in order', 'ملفا PDF بالترتيب'), pdf.accept!, true) : pdf, ...extra],
    prepare: async () => [
      [await example(), ...(many ? [await example(2, 'CHANGED')] : [])],
      ...extra.map((field) => field.sample),
    ],
    run: async ([selected, ...values]) => {
      if (!Array.isArray(selected) || selected.length !== (many ? 2 : 1)) invalid()
      return work(selected, values as string[])
    },
    expected,
    description,
  }
}
async function work<T>(file: File, fn: (doc: PDFDocumentProxy) => Promise<T>) {
  const { doc: source, close } = await openPdf(file)
  try {
    return await fn(source)
  } finally {
    await close()
  }
}
function file(blob: Blob, name: string, details = name, preview = false) {
  return { text: details, file: { blob, name }, preview }
}
async function docFile(newDoc: PDFDocument, name: string) {
  return file(new Blob([Uint8Array.from(await newDoc.save())], { type: 'application/pdf' }), name)
}
const pages = (doc: PDFDocumentProxy, n: string) => between(integer(n), 1, doc.numPages)
const dpi = (value: string) => between(integer(value), 72, 216) / 72
async function plainDoc(input: File) {
  const doc = await PDFDocument.load(await input.arrayBuffer())
  if (!doc.getPageCount() || doc.getPageCount() > 100) invalid()
  return doc
}
const safeText = (value: string) => /^[^\u0000-\u001f\u007f]+$/.test(value) && value.length <= 100
async function qpdf(fileInput: Blob, argv: string[]) {
  const instantiate = (await import('@neslinesli93/qpdf-wasm')).default
  let wasm: string
  if (isNode) {
    const name = 'node:module'
    const { createRequire } = (await import(/* @vite-ignore */ name)) as typeof import('node:module')
    wasm = createRequire(import.meta.url).resolve('@neslinesli93/qpdf-wasm/dist/qpdf.wasm')
  } else wasm = new URL('../../node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm', import.meta.url).href
  const core = await instantiate({ locateFile: () => wasm })
  const fs = core.FS as typeof core.FS & { writeFile(path: string, bytes: Uint8Array): void }
  fs.writeFile('/input.pdf', new Uint8Array(await fileInput.arrayBuffer()))
  const result = core.callMain(argv)
  if (result !== 0 && result !== 3)
    invalid(
      'Could not decrypt or process the PDF. Check the current password and file.',
      'تعذر فك تشفير PDF أو معالجته. تحقق من كلمة المرور والملف.',
    )
  const bytes = Uint8Array.from(fs.readFile('/output.pdf'))
  if (bytes.length < 100) invalid()
  return new Blob([bytes], { type: 'application/pdf' })
}
const safeWord = 'open-kit-example'
async function rasterPdf(
  doc: PDFDocumentProxy,
  ratio: number,
  modify?: (page: number, canvas: Awaited<ReturnType<typeof raster>>) => void,
) {
  if (doc.numPages > 20) invalid('Use up to 20 pages for image rendering.', 'استخدم حتى ٢٠ صفحة للتصيير.')
  const next = await PDFDocument.create()
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const box = page.getViewport({ scale: 1 })
    const canvas = await raster(page, ratio)
    modify?.(i, canvas)
    const { width, height } = box
    const image = await next.embedPng(await (await pngBlob(canvas)).arrayBuffer())
    next.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height })
  }
  return next
}
function archived(paths: Record<string, Uint8Array>, name: string) {
  if (!Object.keys(paths).length) invalid('No supported images were found.', 'لم يُعثر على صور مدعومة.')
  return file(
    new Blob([Uint8Array.from(zipSync(paths))], { type: 'application/zip' }),
    name,
    Object.keys(paths).length + ' images',
  )
}
function textRows(items: Awaited<ReturnType<typeof details>>, anchors: number[]) {
  const groups: { y: number; items: typeof items }[] = []
  for (const item of items.filter((item) => item.text.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const group = groups.at(-1)
    if (group && Math.abs(group.y - item.y) <= 4) group.items.push(item)
    else groups.push({ y: item.y, items: [item] })
  }
  return groups
    .map(({ items }) => {
      const row = anchors.map(() => [] as string[])
      for (const item of items.sort((a, b) => a.x - b.x)) {
        const column = anchors.findLastIndex((anchor) => anchor <= item.x + 3)
        if (column >= 0) row[column].push(item.text)
      }
      return row
        .map((column) => column.join(' ').trim())
        .map((value) => (/^[=+\-@\t\r\n]/.test(value) && !/^-?\d+(?:\.\d+)?$/.test(value) ? "'" + value : value))
    })
    .filter((row) => row.some(Boolean))
}
const sigName = PDFName.of('ByteRange')
export const operations: Operation[] = [
  tool(
    17,
    'تقسيم ملصق PDF إلى أوراق متداخلة',
    [
      first,
      n('Tile width (pt)', 'عرض البلاطة بالنقاط', 120, true),
      n('Tile height (pt)', 'ارتفاع البلاطة بالنقاط', 100, true),
      n('Tile overlap (pt)', 'تداخل البلاطات بالنقاط', 12, true),
    ],
    async ([input], [page, w, h, o]) => {
      const source = await plainDoc(input),
        target = source.getPage(between(integer(page), 1, source.getPageCount()) - 1),
        out = await PDFDocument.create()
      const { width, height } = target.getSize(),
        tileW = between(integer(w), 72, 1400),
        tileH = between(integer(h), 72, 1400)
      const overlap = between(integer(o), 0, Math.min(tileW, tileH) - 12)
      const columns = Math.max(1, Math.ceil((width - overlap) / (tileW - overlap))),
        rows = Math.max(1, Math.ceil((height - overlap) / (tileH - overlap)))
      if (columns * rows > 100 || target.getRotation().angle !== 0)
        invalid('Choose an unrotated page with up to 100 tiles.', 'اختر صفحة غير مدوّرة بما لا يزيد على ١٠٠ بلاطة.')
      for (let row = 0; row < rows; row++)
        for (let col = 0; col < columns; col++) {
          const top = height - row * (tileH - overlap),
            bottom = Math.max(0, top - tileH),
            left = col * (tileW - overlap),
            right = Math.min(width, left + tileW)
          const tile = await out.embedPage(target, { left, bottom, right, top })
          out.addPage([tileW, tileH]).drawPage(tile, { x: 0, y: tileH - (top - bottom) })
        }
      return docFile(out, 'pdf-poster-tiles.pdf')
    },
    'pdf-poster-tiles.pdf',
  ),
  tool(
    22,
    'إضافة مساحة نزف وعلامات قص إلى PDF',
    [n('Bleed padding (pt)', 'هامش النزف بالنقاط', 9), n('Crop mark length (pt)', 'طول علامة القص بالنقاط', 12)],
    async ([input], [bleedValue, lengthValue]) => {
      const source = await plainDoc(input),
        out = await PDFDocument.create()
      const slug = between(number(bleedValue), 0, 72),
        length = between(number(lengthValue), 3, 72)
      const padding = slug + length + 3
      for (const target of source.getPages()) {
        const { width, height } = target.getSize()
        if (target.getRotation().angle) invalid('Rotate pages to 0° before adding marks.', 'دوّر الصفحات إلى ٠° أولًا.')
        const page = out.addPage([width + 2 * padding, height + 2 * padding])
        page.drawPage(await out.embedPage(target), { x: padding, y: padding })
        page.setTrimBox(padding, padding, width, height)
        page.setBleedBox(padding - slug, padding - slug, width + 2 * slug, height + 2 * slug)
        for (const dx of [-1, 1])
          for (const dy of [-1, 1]) {
            const x = padding + (dx === 1 ? width : 0),
              y = padding + (dy === 1 ? height : 0)
            page.drawLine({
              start: { x: x + dx * (slug + 1), y },
              end: { x: x + dx * (slug + length + 1), y },
              thickness: 0.45,
            })
            page.drawLine({
              start: { x, y: y + dy * (slug + 1) },
              end: { x, y: y + dy * (slug + length + 1) },
              thickness: 0.45,
            })
          }
      }
      return docFile(out, 'pdf-crop-marks.pdf')
    },
    'pdf-crop-marks.pdf',
    p(
      'Add crop marks and PDF trim/bleed boxes around unrotated pages. The bleed padding is blank.',
      'أضف علامات القص وحدود النزف والقص إلى الصفحات غير المدوّرة. يبقى هامش النزف فارغًا.',
    ),
  ),
  tool(
    27,
    'تحويل صفحة PDF إلى صورة PNG',
    [first, scaleInput],
    ([input], [index, resolution]) =>
      work(input, async (doc) => {
        const page = pages(doc, index)
        return file(
          await pngBlob(await raster(await doc.getPage(page), dpi(resolution))),
          'pdf-page-' + page + '.png',
          'Page ' + page,
          true,
        )
      }),
    'Page 1',
  ),
  tool(
    29,
    'استخراج النص العادي من PDF',
    [],
    ([input]) =>
      work(input, async (doc) => {
        const blocks: string[] = []
        for (let i = 1; i <= doc.numPages; i++) blocks.push(textContent(await details(doc, i)))
        if (!blocks.some(Boolean))
          invalid(
            'No selectable text was found. Use scanned PDF OCR.',
            'لم يُعثر على نص قابل للتحديد. استخدم OCR للملفات الممسوحة.',
          )
        return outputFile(blocks.join('\n\n'), 'pdf-text.txt', 'text/plain')
      }),
    /^OPEN KIT +Price\nBook +12/,
  ),
  tool(
    30,
    'التعرّف على النص في PDF الممسوح',
    [first, choice(p('Recognition language', 'لغة التعرف'), ocrLanguages)],
    ([input], [index, language]) =>
      work(input, async (doc) => {
        const canvas = await raster(await doc.getPage(pages(doc, index)), 3)
        const [value] = await readOcr([await pngBlob(canvas)], language)
        return outputFile(value, 'recognized-text.txt', 'text/plain')
      }),
    /OPEN KIT/i,
    p(
      'Recognize English or Arabic text on one selected PDF page. OCR models load from Open Kit.',
      'تعرّف على النص الإنجليزي أو العربي في صفحة PDF تختارها. تُحمّل النماذج من Open Kit.',
    ),
  ),
  tool(
    31,
    'استخراج الصور المضمّنة من PDF',
    [first],
    ([input], [index]) =>
      work(input, async (doc) => {
        const page = await doc.getPage(pages(doc, index)),
          list = await page.getOperatorList()
        const images: Record<string, Uint8Array> = Object.create(null)
        const names = new Set<string>()
        for (const [i, id] of list.fnArray.entries()) {
          if (id !== OPS.paintImageXObject && id !== OPS.paintInlineImageXObject) continue
          const raw = list.argsArray[i]?.[0]
          if (typeof raw === 'string' && names.has(raw)) continue
          if (typeof raw === 'string') names.add(raw)
          const image =
            typeof raw === 'string'
              ? await new Promise<any>((resolve) =>
                  (raw.startsWith('g_') ? page.commonObjs : page.objs).get(raw, resolve),
                )
              : raw
          if (!image?.width || !image?.height || images['image-21.png']) continue
          const canvas = await createCanvas(image.width, image.height),
            context = canvas.getContext('2d')
          if (image.bitmap) context.drawImage(image.bitmap, 0, 0)
          else {
            const pixels = context.createImageData(image.width, image.height)
            if (image.kind === 3) pixels.data.set(image.data)
            else if (image.kind === 2)
              for (let p = 0; p < image.width * image.height; p++) {
                pixels.data.set(image.data.slice(p * 3, p * 3 + 3), p * 4)
                pixels.data[p * 4 + 3] = 255
              }
            else if (image.kind === 1) {
              for (let y = 0; y < image.height; y++)
                for (let x = 0; x < image.width; x++) {
                  const white = image.data[y * Math.ceil(image.width / 8) + (x >> 3)] & (128 >> (x % 8)) ? 255 : 0
                  pixels.data.set([white, white, white, 255], (y * image.width + x) * 4)
                }
            } else continue
            context.putImageData(pixels, 0, 0)
          }
          images['image-' + (Object.keys(images).length + 1) + '.png'] = new Uint8Array(
            await (await pngBlob(canvas)).arrayBuffer(),
          )
        }
        return archived(images, 'pdf-images.zip')
      }),
    '1 images',
  ),
  tool(
    33,
    'استخراج جدول PDF إلى CSV بإحداثيات الأعمدة',
    [
      first,
      f(
        'Column left positions in PDF points, comma-separated',
        'حدود الأعمدة اليسرى بنقاط PDF مفصولة بفواصل',
        '12, 110',
      ),
    ],
    ([input], [index, positions]) =>
      work(input, async (doc) => {
        const anchors = numbers(positions)
        if (anchors.length < 2 || anchors.length > 20 || anchors.some((x, i) => i > 0 && x <= anchors[i - 1])) invalid()
        const rows = textRows(await details(doc, pages(doc, index)), anchors)
        if (!rows.length) invalid()
        return outputFile(csvString(rows), 'pdf-table.csv', 'text/csv')
      }),
    'OPEN KIT,Price\nBook,12',
    p(
      'Extract a text table using left column coordinates in PDF points. Review merged cells and unusual layouts after export.',
      'استخرج جدولاً نصيًا باستخدام إحداثيات حدود الأعمدة اليسرى بنقاط PDF. راجع الخلايا المدمجة والتنسيقات غير المعتادة.',
    ),
  ),
  tool(
    36,
    'تسطيح حقول PDF والتعليقات المرئية',
    [scaleInput],
    ([input], [resolution]) =>
      work(input, async (doc) => docFile(await rasterPdf(doc, dpi(resolution)), 'flattened.pdf')),
    'flattened.pdf',
    p(
      'Rasterize each page and its visible annotations to a fresh PDF. Text selection, links and interactive fields are removed. Up to 20 pages.',
      'حوّل كل صفحة وتعليقاتها المرئية إلى صور في PDF جديد. تزال إمكانية تحديد النص والروابط والحقول التفاعلية. الحد ٢٠ صفحة.',
    ),
  ),
  tool(
    39,
    'تحرير الإشارات المرجعية في PDF',
    [
      b(
        'New bookmarks: Title | page number, one per line',
        'الإشارات الجديدة: العنوان | رقم الصفحة، واحدة في كل سطر',
        'Start | 1\nSecond page | 2',
      ),
    ],
    async ([input], [value]) => {
      const doc = await plainDoc(input),
        ctx = doc.context,
        bookmarks = itemList(value).map((line) => {
          const [name, page] = line.split('|').map((v) => v.trim())
          if (!name || !page || name.length > 180) invalid()
          return { name, page: doc.getPage(between(integer(page), 1, doc.getPageCount()) - 1) }
        })
      if (!bookmarks.length || bookmarks.length > 100) invalid()
      const root = ctx.nextRef(),
        refs = bookmarks.map(() => ctx.nextRef())
      ctx.assign(root, ctx.obj({ Type: 'Outlines', First: refs[0], Last: refs.at(-1), Count: refs.length }))
      bookmarks.forEach(({ name, page }, i) =>
        ctx.assign(
          refs[i],
          ctx.obj({
            Title: PDFHexString.fromText(name),
            Parent: root,
            Dest: [page.ref, 'Fit'],
            ...(i ? { Prev: refs[i - 1] } : {}),
            ...(i + 1 < refs.length ? { Next: refs[i + 1] } : {}),
          }),
        ),
      )
      doc.catalog.set(PDFName.of('Outlines'), root)
      doc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'))
      return docFile(doc, 'bookmarked.pdf')
    },
    'bookmarked.pdf',
    p(
      'Replace the PDF outline with named page bookmarks from a list.',
      'استبدل فهرس PDF بإشارات مرجعية مسماة من القائمة.',
    ),
  ),
  tool(
    44,
    'حماية PDF بكلمة مرور باستخدام AES-256',
    [password('Password (8–100 characters)', 'كلمة مرور من ٨ إلى ١٠٠ محرف', safeWord)],
    async ([input], [key]) => {
      if (!safeText(key) || key.length < 8) invalid()
      const owner = Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) => v.toString(16).padStart(2, '0')).join(
        '',
      )
      return file(
        await qpdf(input, ['--encrypt', key, owner, '256', '--', '/input.pdf', '/output.pdf']),
        'protected.pdf',
      )
    },
    'protected.pdf',
  ),
  tool(
    45,
    'إزالة كلمة مرور PDF باستخدام كلمة المرور الحالية',
    [password('Current password', 'كلمة المرور الحالية', safeWord)],
    async ([input], [key]) => {
      if (!safeText(key)) invalid()
      return file(await qpdf(input, ['--password=' + key, '--decrypt', '/input.pdf', '/output.pdf']), 'unlocked.pdf')
    },
    'unlocked.pdf',
  ),
  tool(
    46,
    'تنقيح PDF نهائيًا بحذف بكسلات المناطق المحددة',
    [
      b(
        'One rectangle per line: page, x, y from top left, width, height (pt)',
        'مستطيل لكل سطر: الصفحة، س، ص من أعلى اليسار، العرض، الارتفاع بالنقاط',
        '1, 10, 15, 140, 32',
      ),
      scaleInput,
    ],
    ([input], [value, resolution]) =>
      work(input, async (doc) => {
        const redactions = itemList(value).map(numbers)
        if (
          !redactions.length ||
          redactions.length > 200 ||
          redactions.some(
            ([page, x, y, w, h], i) =>
              redactions[i].length !== 5 ||
              !Number.isInteger(page) ||
              page < 1 ||
              page > doc.numPages ||
              x < 0 ||
              y < 0 ||
              w <= 0 ||
              h <= 0,
          )
        )
          invalid()
        const ratio = dpi(resolution)
        for (const [index, x, y, w, h] of redactions) {
          const { width, height } = (await doc.getPage(index)).getViewport({ scale: 1 })
          if (x + w > width || y + h > height)
            invalid('Use rectangles within the page boundaries.', 'استخدم مستطيلات ضمن حدود الصفحة.')
        }
        const next = await rasterPdf(doc, ratio, (index, canvas) => {
          const con = canvas.getContext('2d')
          con.fillStyle = '#000'
          for (const [page, x, y, w, h] of redactions)
            if (page === index)
              con.fillRect(
                Math.floor(x * ratio),
                Math.floor(y * ratio),
                Math.ceil((x + w) * ratio) - Math.floor(x * ratio),
                Math.ceil((y + h) * ratio) - Math.floor(y * ratio),
              )
        })
        return docFile(next, 'redacted.pdf')
      }),
    'redacted.pdf',
    p(
      'Create a new image-only PDF with black pixels replacing the listed regions. Original text, attachments and annotations are excluded. Review every region visually before sharing.',
      'أنشئ PDF جديدًا من الصور باستبدال بكسلات المناطق المذكورة بالأسود. يُزال النص والمرفقات والتعليقات الأصلية. راجع كل منطقة بصريًا قبل المشاركة.',
    ),
  ),
  tool(
    47,
    'فحص حقول التوقيعات الرقمية في PDF',
    [],
    async ([input]) => {
      const doc = await plainDoc(input)
      const out = doc.context.enumerateIndirectObjects().flatMap(([, value]) => {
        if (!(value instanceof PDFDict) || !value.has(sigName)) return []
        const field = (key: string) => {
          return valueFor(valueOfKey(value, key)) ?? ''
        }
        const raw = value.lookupMaybe(sigName, PDFArray)
        return [
          {
            name: field('Name'),
            reason: field('Reason'),
            date: field('M'),
            subFilter: field('SubFilter'),
            byteRange: raw?.asArray().map((val) => (val instanceof PDFNumber ? val.asNumber() : null)),
          },
        ]
      })
      return out.length
        ? asJson({ inspected: out, cryptographicVerification: false })
        : 'No signature dictionaries found.'
      function valueOfKey(value: PDFDict, key: string) {
        return value.get(PDFName.of(key))
      }
      function valueFor(value: ReturnType<typeof valueOfKey>) {
        return value instanceof PDFString || value instanceof PDFHexString
          ? value.decodeText()
          : value instanceof PDFName
            ? value.asString()
            : undefined
      }
    },
    'No signature dictionaries found.',
    p(
      'Inspect signature metadata and byte ranges. Cryptographic validity and certificate trust are outside this inspection.',
      'افحص البيانات الوصفية ونطاقات البايت للتوقيع. لا يتضمن الفحص الصلاحية التشفيرية أو الثقة بالشهادة.',
    ),
  ),
  tool(
    48,
    'البحث في نص PDF مع أرقام الصفحات',
    [f('Search phrase', 'عبارة البحث', 'OPEN KIT')],
    ([input], [query]) =>
      work(input, async (doc) => {
        const pattern = query.toLocaleLowerCase()
        if (pattern.length > 220) invalid()
        const lines: string[] = []
        for (let i = 1; i <= doc.numPages; i++) {
          const matches = textContent(await details(doc, i))
            .split('\n')
            .filter((value) => value.toLocaleLowerCase().includes(pattern))
          if (matches.length) lines.push('Page ' + i + ': ' + matches.length + '\n' + matches.slice(0, 20).join('\n'))
        }
        return lines.join('\n\n') || 'No matches.'
      }),
    /^Page 1: 1\nOPEN KIT/,
  ),
  tool(
    49,
    'عمل لوحة صور مصغرة من صفحات PDF',
    [n('Columns', 'عدد الأعمدة', 2, true)],
    ([input], [value]) =>
      work(input, async (doc) => {
        const columns = between(integer(value), 1, 6)
        if (doc.numPages > 40) invalid()
        const thumbWidth = 180,
          thumbHeight = 210
        const canvas = await createCanvas(thumbWidth * columns, thumbHeight * Math.ceil(doc.numPages / columns))
        const context = canvas.getContext('2d')
        context.fillStyle = '#e5e3e7'
        context.fillRect(0, 0, canvas.width, canvas.height)
        for (let i = 0; i < doc.numPages; i++) {
          const page = await doc.getPage(i + 1),
            base = page.getViewport({ scale: 1 })
          const thumbnail = await raster(page, Math.min(160 / base.width, 182 / base.height))
          const x = (i % columns) * thumbWidth + (thumbWidth - thumbnail.width) / 2,
            y = Math.floor(i / columns) * thumbHeight + 6
          context.drawImage(thumbnail as never, x, y)
          context.fillStyle = '#222'
          context.font = '12px sans-serif'
          context.fillText(String(i + 1), (i % columns) * thumbWidth + 12, y + 196)
        }
        return file(await pngBlob(canvas), 'page-contact-sheet.png', doc.numPages + ' pages', true)
      }),
    '2 pages',
  ),
  tool(
    50,
    'مقارنة صفحتين بصريًا من ملفي PDF',
    [first],
    ([a, b], [index]) =>
      work(a, async (doc) =>
        work(b, async (other) => {
          const i = pages(doc, index),
            j = pages(other, index)
          const [x, y] = await Promise.all([raster(await doc.getPage(i), 1), raster(await other.getPage(j), 1)])
          const width = Math.max(x.width, y.width),
            height = Math.max(x.height, y.height)
          const output = await createCanvas(width, height),
            cx = output.getContext('2d')
          const left = x.getContext('2d').getImageData(0, 0, x.width, x.height).data,
            right = y.getContext('2d').getImageData(0, 0, y.width, y.height).data
          const diff = cx.createImageData(width, height)
          let changed = 0
          for (let row = 0; row < height; row++)
            for (let col = 0; col < width; col++) {
              const k = (row * width + col) * 4,
                i = (row * x.width + col) * 4,
                j = (row * y.width + col) * 4
              const present = col < x.width && row < x.height && col < y.width && row < y.height
              const distance = present ? Math.max(...[0, 1, 2].map((m) => Math.abs(left[i + m] - right[j + m]))) : 255
              if (distance > 10) {
                changed++
                diff.data.set([178, 36, 92, 255], k)
              } else {
                const gray = Math.round((left[i] + left[i + 1] + left[i + 2]) / 6 + 127)
                diff.data.set([gray, gray, gray, 255], k)
              }
            }
          cx.putImageData(diff, 0, 0)
          return file(
            await pngBlob(output),
            'visual-difference.png',
            format((changed * 100) / (width * height), 5) + '% changed pixels',
            true,
          )
        }),
      ),
    /^\d(?:[\d.]+)?% changed pixels$/,
    pdfLocal,
    true,
  ),
  tool(
    497,
    'عرض شجرة وسوم إمكانية الوصول في PDF',
    [first],
    ([input], [index]) =>
      work(input, async (doc) => {
        const data = await (await doc.getPage(pages(doc, index))).getStructTree()
        return data ? asJson(data) : 'No structure tags found on this page.'
      }),
    'No structure tags found on this page.',
  ),
  tool(
    498,
    'معاينة ترتيب القراءة المستخرج من PDF',
    [first],
    ([input], [index]) =>
      work(input, async (doc) => {
        const i = pages(doc, index),
          list = await details(doc, i)
        const found = list.filter((item) => item.text.trim()).map((item, position) => position + 1 + '\t' + item.text)
        return found.join('\n') || 'No selectable text found.'
      }),
    /^1\tOPEN KIT/,
    p('Inspect text in PDF content-stream order for a selected page.', 'افحص النص بترتيب تدفق محتوى PDF لصفحة محددة.'),
  ),
]
const protector = operations.find((item) => item.number === 44)!
const unlocker = operations.find((item) => item.number === 45)!
unlocker.prepare = async () => {
  const result = (await protector.run([[await example()], safeWord])) as Output
  return [[new File([result.file!.blob], 'protected.pdf')], safeWord]
}
unlocker.verify = async (result) => {
  const doc = await PDFDocument.load(await result.file!.blob.arrayBuffer())
  if (doc.getPageCount() !== 2 || doc.isEncrypted) throw new Error('PDF remained encrypted or lost pages')
}
operations.find((item) => item.number === 46)!.verify = async (result) => {
  const { doc, close } = await openPdf(result.file!.blob)
  try {
    if (textContent(await details(doc, 1))) throw new Error('Redacted PDF retained selectable original text')
    const canvas = await raster(await doc.getPage(1), 1)
    const pixels = canvas.getContext('2d').getImageData(20, 20, 1, 1).data
    if (pixels[0] + pixels[1] + pixels[2] > 3) throw new Error('Redaction box did not cover the specified area')
  } finally {
    await close()
  }
}
