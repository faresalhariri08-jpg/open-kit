import { Gunzip, Unzlib, gzipSync, unzipSync, zipSync, type Zippable } from 'fflate'
import {
  PDFArray,
  PDFBool,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRef,
  PDFRawStream,
  decodePDFRawStream,
  PDFString,
  PDFTextField,
  StandardFonts,
  degrees,
  rgb,
  type PDFPage,
} from 'pdf-lib'
import { digest, pageSelection } from '../tools/logic'
import {
  allLines,
  asJson,
  between,
  block,
  choice,
  decimal,
  files,
  format,
  integer,
  invalid,
  operation,
  outputFile,
  pair,
  strings,
  text,
  type FieldSpec,
  type Input,
  type Operation,
  type Output,
} from './model'

const p = pair
const pdfField = files(p('PDF file', 'ملف PDF'), '.pdf,application/pdf')
const pagesField = (sample: string) =>
  text(p('Page numbers or ranges, in order', 'أرقام الصفحات أو نطاقاتها بالترتيب'), sample)
const universal = files(p('File', 'الملف'), '')
const multi = files(p('Files', 'الملفات'), '', true)
const zipField = files(p('ZIP file', 'ملف ZIP'), '.zip,application/zip')
const n = (en: string, ar: string, sample: number) => decimal(p(en, ar), sample, true)
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const pdfType = 'application/pdf'
const zipType = 'application/zip'
const bytes = (file: File) => file.arrayBuffer().then((buffer) => new Uint8Array(buffer))
function dataFile(bytes: Uint8Array, type: string, name: string, text: string): Output {
  return { file: { blob: new Blob([new Uint8Array(bytes)], { type }), name }, text }
}
function first(inputs: Input, count = 1) {
  if (!Array.isArray(inputs) || inputs.length !== count)
    invalid('Choose the required number of files.', 'اختر عدد الملفات المطلوب.')
  return inputs
}
async function open(file: File) {
  const document = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false })
  if (document.getPageCount() < 1 || document.getPageCount() > 300)
    invalid('Use a PDF with 1–300 pages.', 'استخدم PDF من صفحة واحدة إلى ٣٠٠ صفحة.')
  return document
}
async function samplePdf(form = false) {
  const doc = await PDFDocument.create()
  doc.setTitle('Example PDF')
  doc.setAuthor('Open Kit')
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (const [i, size] of [
    [300, 400],
    [400, 300],
    [300, 300],
  ].entries()) {
    const page = doc.addPage([size[0], size[1]])
    page.drawText('Example ' + (i + 1), { x: 30, y: 40, size: 14, font })
  }
  if (form) {
    const field = doc.getForm().createTextField('name')
    field.addToPage(doc.getPage(0), { x: 40, y: 80, width: 100, height: 20 })
    field.setText('Before')
  }
  return new File([new Uint8Array(await doc.save())], 'sample.pdf', { type: pdfType })
}
const pages = (doc: PDFDocument) => 'Pages: ' + doc.getPageCount()
async function portable(doc: PDFDocument, name: string) {
  return dataFile(await doc.save(), pdfType, name, pages(doc))
}
function pdfTool(
  id: number,
  ar: string,
  more: FieldSpec[],
  run: (pdf: PDFDocument, values: string[]) => Promise<Output | string> | Output | string,
  expected: string,
  options: { form?: boolean; verify?: (output: Output) => Promise<void> } = {},
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'pdf',
    fields: [pdfField, ...more],
    expected,
    prepare: async () => [[await samplePdf(options.form)], ...more.map((field) => field.sample)],
    run: async ([input, ...values]) => run(await open(first(input)[0]), strings(values)),
    verify: options.verify,
  }
}
function binary(
  id: number,
  ar: string,
  extra: FieldSpec[],
  run: (file: File, values: string[]) => ReturnType<Operation['run']>,
  expected: string,
  fixture = 'abc',
  name = 'sample.txt',
  field = universal,
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'general',
    fields: [field, ...extra],
    expected,
    prepare: () => [[new File([fixture], name)], ...extra.map((item) => item.sample)],
    run: ([input, ...values]) => run(first(input)[0], strings(values)),
  }
}
function multiple(
  id: number,
  ar: string,
  extra: FieldSpec[],
  run: (files: File[], values: string[]) => ReturnType<Operation['run']>,
  expected: string,
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'general',
    fields: [multi, ...extra],
    expected,
    prepare: () => [
      [new File(['abc'], 'one.txt', { lastModified: 0 }), new File(['defg'], 'two.txt', { lastModified: 1000 })],
      ...extra.map((field) => field.sample),
    ],
    run: ([input, ...values]) => {
      if (!Array.isArray(input)) invalid()
      return run(input, strings(values))
    },
  }
}
function testZip(
  id: number,
  ar: string,
  run: (zip: Uint8Array) => ReturnType<Operation['run']>,
  expected: string,
): Operation {
  return {
    number: id,
    arabic: ar,
    category: 'general',
    fields: [zipField],
    expected,
    prepare: () => [[new File([new Uint8Array(zipSync({ 'a.txt': new Uint8Array([1, 2, 3]) }))], 'sample.zip')]],
    run: async ([input]) => run(await bytes(first(input)[0])),
  }
}
async function copy(source: PDFDocument, indexes: number[]) {
  if (!indexes.length || indexes.length > 300) invalid()
  const output = await PDFDocument.create()
  const unique = [...new Set(indexes)]
  const initial = await output.copyPages(source, unique)
  const remaining = new Map(unique.map((index, i) => [index, initial[i]]))
  for (const index of indexes) {
    const page = remaining.get(index) ?? (await output.copyPages(source, [index]))[0]
    remaining.delete(index)
    output.addPage(page)
  }
  return output
}
function verifyPdf(check: (doc: PDFDocument) => boolean) {
  return async (out: Output) => {
    if (!out.file || !check(await PDFDocument.load(await out.file.blob.arrayBuffer())))
      throw new Error('PDF fixture failed to match saved contents')
  }
}
function safeFilename(value: string) {
  const input = value
    .trim()
    .replace(/[\/\\<>:"|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '_')
    .replace(/^[. ]+|[. ]+$/g, '')
  return [...input].slice(0, 180).join('') || 'file'
}
function archiveItem(name: string) {
  return name
    .replaceAll('\\', '/')
    .split('/')
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .map(safeFilename)
    .join('/')
}
function zipInventory(data: Uint8Array) {
  const list: { name: string; original: number; compressed: number }[] = []
  unzipSync(data, {
    filter: (file) => {
      if (list.length >= 1000) invalid('The archive exceeds 1,000 entries.', 'يتجاوز الأرشيف ألف عنصر.')
      list.push({ name: file.name, original: file.originalSize, compressed: file.size })
      return false
    },
  })
  return list
}
function pageSummary(page: PDFPage) {
  const { width, height } = page.getSize()
  const rotation = (page.getRotation().angle + 360) % 360
  const horizontal = rotation === 90 || rotation === 270 ? height : width
  const vertical = rotation === 90 || rotation === 270 ? width : height
  return (
    format(horizontal) +
    ' × ' +
    format(vertical) +
    ' pt · ' +
    (horizontal === vertical ? 'square' : horizontal > vertical ? 'landscape' : 'portrait')
  )
}
function printableText(value: string) {
  if (value.length > 220) invalid('Use up to 220 characters.', 'استخدم حتى ٢٢٠ محرفًا.')
  if (!/^[\x20-\x7e]*$/.test(value))
    invalid('This PDF stamping font supports ASCII text only.', 'خط ختم PDF هذا يدعم محارف ASCII فقط.')
  return value
}
function fileInfo(file: File) {
  return file.name + '\t' + file.size + ' B'
}
function infoText(doc: PDFDocument) {
  const values = [
    ['Title', doc.getTitle()],
    ['Author', doc.getAuthor()],
    ['Subject', doc.getSubject()],
    ['Creator', doc.getCreator()],
    ['Producer', doc.getProducer()],
    ['Keywords', doc.getKeywords()],
  ]
  return (
    values
      .filter(([, value]) => value)
      .map(([key, value]) => key + ': ' + value)
      .join('\n') || 'No document metadata'
  )
}
function pt(value: string) {
  return between(integer(value), 0, 500)
}

export const operations: Operation[] = [
  pdfTool(
    2,
    'تقسيم PDF إلى ملفات حسب النطاق',
    [f('Ranges separated by a semicolon', 'نطاقات تفصلها فاصلة منقوطة', '1-2;3')],
    async (doc, [input]) => {
      const ranges = input.split(';')
      if (ranges.length > 30) invalid()
      const plans = ranges.map((range) => pageSelection(range, doc.getPageCount()))
      if (plans.reduce((sum, pages) => sum + pages.length, 0) > 300) invalid()
      const parts: Zippable = Object.create(null)
      for (let i = 0; i < plans.length; i++)
        parts['part-' + (i + 1) + '.pdf'] = await (await copy(doc, plans[i])).save()
      return dataFile(zipSync(parts, { level: 0 }), zipType, 'pdf-parts.zip', plans.length + ' PDF files')
    },
    '2 PDF files',
    {
      verify: async (output) => {
        const entries = unzipSync(new Uint8Array(await output.file!.blob.arrayBuffer()))
        if (
          (await PDFDocument.load(entries['part-1.pdf'])).getPageCount() !== 2 ||
          (await PDFDocument.load(entries['part-2.pdf'])).getPageCount() !== 1
        )
          throw new Error('Wrong split page counts')
      },
    },
  ),
  pdfTool(
    4,
    'حذف صفحات PDF',
    [pagesField('2')],
    async (doc, [input]) => {
      const remove = new Set(pageSelection(input, doc.getPageCount()))
      return portable(
        await copy(
          doc,
          doc.getPageIndices().filter((index) => !remove.has(index)),
        ),
        'pages-removed.pdf',
      )
    },
    'Pages: 2',
    { verify: verifyPdf((doc) => doc.getPageCount() === 2 && doc.getPage(1).getWidth() === 300) },
  ),
  pdfTool(
    5,
    'عكس ترتيب صفحات PDF',
    [],
    async (doc) => portable(await copy(doc, doc.getPageIndices().reverse()), 'reversed.pdf'),
    'Pages: 3',
    { verify: verifyPdf((doc) => doc.getPage(0).getHeight() === 300 && doc.getPage(2).getHeight() === 400) },
  ),
  pdfTool(
    6,
    'إعادة ترتيب صفحات PDF',
    [pagesField('2,3,1')],
    async (doc, [input]) => {
      const order = pageSelection(input, doc.getPageCount())
      if (order.length !== doc.getPageCount() || new Set(order).size !== order.length)
        invalid('List every page once.', 'اذكر كل صفحة مرة واحدة.')
      return portable(await copy(doc, order), 'reordered.pdf')
    },
    'Pages: 3',
    { verify: verifyPdf((doc) => doc.getPage(0).getWidth() === 400) },
  ),
  pdfTool(
    7,
    'تدوير صفحات PDF',
    [
      pagesField('1'),
      choice(p('Clockwise rotation', 'الدوران مع عقارب الساعة'), [
        ['90', '90°', '٩٠°'],
        ['180', '180°', '١٨٠°'],
        ['270', '270°', '٢٧٠°'],
      ]),
    ],
    async (doc, [input, angle]) => {
      for (const index of pageSelection(input, doc.getPageCount())) {
        const page = doc.getPage(index)
        page.setRotation(degrees((page.getRotation().angle + Number(angle)) % 360))
      }
      return portable(doc, 'rotated.pdf')
    },
    'Pages: 3',
    {
      verify: verifyPdf((doc) => doc.getPage(0).getRotation().angle === 90 && doc.getPage(1).getRotation().angle === 0),
    },
  ),
  pdfTool(
    8,
    'تكرار صفحات PDF',
    [pagesField('2'), n('Extra copies per selected page', 'النسخ الإضافية لكل صفحة مختارة', 1)],
    async (doc, [input, count]) => {
      const extra = between(integer(count), 1, 10)
      const selected = new Set(pageSelection(input, doc.getPageCount()))
      const order = doc
        .getPageIndices()
        .flatMap((index) => Array.from({ length: selected.has(index) ? extra + 1 : 1 }, () => index))
      return portable(await copy(doc, order), 'duplicated.pdf')
    },
    'Pages: 4',
    { verify: verifyPdf((doc) => doc.getPageCount() === 4 && doc.getPage(2).getWidth() === 400) },
  ),
  pdfTool(
    9,
    'إدراج صفحة فارغة في PDF',
    [n('Insert after page (0 for the beginning)', 'أدرج بعد الصفحة (٠ للبداية)', 1)],
    async (doc, [after]) => {
      const position = between(integer(after), 0, doc.getPageCount())
      const nearby = doc.getPage(Math.max(0, position - 1))
      doc.insertPage(position, [nearby.getWidth(), nearby.getHeight()])
      return portable(doc, 'inserted-blank.pdf')
    },
    'Pages: 4',
    { verify: verifyPdf((doc) => !doc.getPage(1).node.Contents() && doc.getPage(1).getHeight() === 400) },
  ),
  {
    number: 10,
    arabic: 'ترتيب صفحات ملفّي PDF بالتناوب',
    category: 'pdf',
    fields: [pdfField, pdfField],
    expected: 'Pages: 6',
    prepare: async () => [[await samplePdf()], [await samplePdf()]],
    run: async ([a, b]) => {
      const left = await open(first(a)[0])
      const right = await open(first(b)[0])
      if (left.getPageCount() + right.getPageCount() > 300) invalid()
      const output = await PDFDocument.create()
      const leftPages = await output.copyPages(left, left.getPageIndices())
      const second = await output.copyPages(right, right.getPageIndices())
      for (let i = 0; i < Math.max(leftPages.length, second.length); i++) {
        if (leftPages[i]) output.addPage(leftPages[i])
        if (second[i]) output.addPage(second[i])
      }
      return portable(output, 'interleaved.pdf')
    },
    verify: verifyPdf(
      (doc) =>
        doc.getPage(0).getHeight() === 400 && doc.getPage(1).getHeight() === 400 && doc.getPage(2).getWidth() === 400,
    ),
  },
  pdfTool(
    11,
    'فصل صفحات PDF الفردية والزوجية',
    [],
    async (doc) => {
      if (doc.getPageCount() < 2) invalid('Use a PDF with at least two pages.', 'استخدم ملف PDF من صفحتين على الأقل.')
      const [odd, even] = await Promise.all(
        [0, 1].map((remainder) =>
          copy(
            doc,
            doc.getPageIndices().filter((i) => i % 2 === remainder),
          ),
        ),
      )
      const files = { 'odd.pdf': await odd.save(), 'even.pdf': await even.save() }
      return dataFile(
        zipSync(files, { level: 0 }),
        zipType,
        'odd-even.zip',
        'Odd: ' + odd.getPageCount() + '\nEven: ' + even.getPageCount(),
      )
    },
    'Odd: 2\nEven: 1',
  ),
  pdfTool(
    13,
    'اقتصاص هوامش PDF',
    [
      n('Left margin (pt)', 'الهامش الأيسر بالنقاط', 10),
      n('Right margin (pt)', 'الهامش الأيمن بالنقاط', 10),
      n('Bottom margin (pt)', 'الهامش السفلي بالنقاط', 10),
      n('Top margin (pt)', 'الهامش العلوي بالنقاط', 10),
    ],
    async (doc, [l, r, b, t]) => {
      const [left, right, bottom, top] = [l, r, b, t].map(pt)
      for (const page of doc.getPages()) {
        const box = page.getCropBox()
        const w = box.width - left - right
        const h = box.height - top - bottom
        if (w < 1 || h < 1) invalid('Margins consume a page.', 'تستهلك الهوامش مساحة صفحة كاملة.')
        page.setCropBox(box.x + left, box.y + bottom, w, h)
      }
      return portable(doc, 'cropped-margins.pdf')
    },
    'Pages: 3',
    { verify: verifyPdf((doc) => doc.getPage(0).getCropBox().width === 280) },
  ),
  pdfTool(
    18,
    'إضافة رأس وتذييل إلى صفحات PDF',
    [
      f('Header text (ASCII)', 'نص الرأس (ASCII)', 'Open Kit'),
      f('Footer text (ASCII)', 'نص التذييل (ASCII)', 'Sample'),
    ],
    async (doc, [h, f]) => {
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const top = printableText(h),
        bottom = printableText(f)
      for (const page of doc.getPages()) {
        const box = page.getCropBox()
        if (box.width < 50 || box.height < 45) invalid()
        if (font.widthOfTextAtSize(top, 10) > box.width - 36 || font.widthOfTextAtSize(bottom, 10) > box.width - 36)
          invalid('Text does not fit on every page.', 'النص لا يتسع في جميع الصفحات.')
        page.drawText(top, { x: box.x + 18, y: box.y + box.height - 18, font, size: 10 })
        page.drawText(bottom, { x: box.x + 18, y: box.y + 14, font, size: 10 })
      }
      return portable(doc, 'header-footer.pdf')
    },
    'Pages: 3',
  ),
  pdfTool(
    19,
    'إضافة أرقام صفحات PDF',
    [n('Starting number', 'رقم البداية', 1)],
    async (doc, [value]) => {
      const start = between(integer(value), 0, 1_000_000)
      const font = await doc.embedFont(StandardFonts.Helvetica)
      doc.getPages().forEach((page, i) => {
        const box = page.getCropBox()
        const label = String(start + i)
        page.drawText(label, {
          x: box.x + (box.width - font.widthOfTextAtSize(label, 10)) / 2,
          y: box.y + 13,
          font,
          size: 10,
        })
      })
      return portable(doc, 'numbered.pdf')
    },
    'Pages: 3',
  ),
  pdfTool(
    25,
    'فحص اتجاه صفحات PDF',
    [],
    (doc) =>
      doc
        .getPages()
        .map((page, i) => i + 1 + '\t' + pageSummary(page))
        .join('\n'),
    '1\t300 × 400 pt · portrait\n2\t400 × 300 pt · landscape\n3\t300 × 300 pt · square',
  ),
  {
    number: 28,
    arabic: 'تحويل صور JPEG وPNG إلى PDF',
    category: 'pdf',
    fields: [files(p('JPEG or PNG images', 'صور JPEG أو PNG'), 'image/jpeg,image/png', true)],
    expected: 'Pages: 1',
    prepare: () => {
      const fixture = Uint8Array.from(
        atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX1sAAAAASUVORK5CYII='),
        (c) => c.charCodeAt(0),
      )
      return [[new File([fixture], 'pixel.png', { type: 'image/png' })]]
    },
    run: async ([input]) => {
      if (!Array.isArray(input)) invalid()
      const doc = await PDFDocument.create()
      for (const file of input) {
        const data = await bytes(file)
        const image = data[0] === 0xff && data[1] === 0xd8 ? await doc.embedJpg(data) : await doc.embedPng(data)
        const ratio = Math.min(1, 1200 / Math.max(image.width, image.height))
        const page = doc.addPage([image.width * ratio, image.height * ratio])
        page.drawImage(image, { width: page.getWidth(), height: page.getHeight(), x: 0, y: 0 })
      }
      return portable(doc, 'images.pdf')
    },
    verify: verifyPdf((doc) => doc.getPageCount() === 1 && doc.getPage(0).getWidth() === 1),
  },
  pdfTool(
    34,
    'تعبئة حقل في نموذج PDF',
    [
      f('Field name', 'اسم الحقل', 'name'),
      f('Value (or true / false for a checkbox)', 'القيمة (أو true / false لمربع الاختيار)', 'After'),
    ],
    async (doc, [key, value]) => {
      const form = doc.getForm()
      const field = form.getField(key)
      if (field instanceof PDFTextField) field.setText(printableText(value))
      else if (field instanceof PDFCheckBox && /^(true|false)$/i.test(value))
        value.toLowerCase() === 'true' ? field.check() : field.uncheck()
      else
        invalid(
          'Choose a text field or a checkbox with a true/false value.',
          'اختر حقل نص أو مربع اختيار بقيمة true أو false.',
        )
      return portable(doc, 'filled-form.pdf')
    },
    'Pages: 3',
    { form: true, verify: verifyPdf((doc) => doc.getForm().getTextField('name').getText() === 'After') },
  ),
  pdfTool(
    35,
    'فحص حقول نموذج PDF',
    [],
    (doc) =>
      doc
        .getForm()
        .getFields()
        .map(
          (field) =>
            field.getName() +
            '\t' +
            (field instanceof PDFTextField ? 'text' : field instanceof PDFCheckBox ? 'checkbox' : 'other') +
            (field instanceof PDFTextField ? '\t' + (field.getText() ?? '') : ''),
        )
        .join('\n') || 'No form fields',
    'name\ttext\tBefore',
    { form: true },
  ),
  pdfTool(
    38,
    'إزالة تعليقات PDF مع إبقاء حقول النموذج',
    [],
    async (doc) => {
      for (const page of doc.getPages()) {
        const annotations = page.node.Annots()
        if (!annotations) continue
        for (let i = annotations.size() - 1; i >= 0; i--) {
          const node = annotations.lookupMaybe(i, PDFDict)
          if (node?.get(PDFName.of('Subtype')) !== PDFName.of('Widget')) annotations.remove(i)
        }
      }
      return portable(doc, 'annotations-removed.pdf')
    },
    'Pages: 3',
    { form: true, verify: verifyPdf((doc) => doc.getForm().getTextField('name').getText() === 'Before') },
  ),
  pdfTool(
    40,
    'استخراج الروابط الخارجية من PDF',
    [],
    (doc) => {
      const links: string[] = []
      for (const [i, page] of doc.getPages().entries()) {
        const linkList = page.node.Annots()
        if (!linkList) continue
        for (let j = 0; j < linkList.size(); j++) {
          const annotation = linkList.lookupMaybe(j, PDFDict)
          const action = annotation?.lookupMaybe(PDFName.of('A'), PDFDict)
          const uri = action?.get(PDFName.of('URI'))
          if (uri instanceof PDFString || uri instanceof PDFHexString) links.push(i + 1 + '\t' + uri.decodeText())
        }
      }
      return links.length ? links.join('\n') : 'No external links'
    },
    'No external links',
  ),
  pdfTool(
    42,
    'فحص البيانات الوصفية لـPDF',
    [],
    (doc) => infoText(doc),
    'Title: Example PDF\nAuthor: Open Kit\nCreator: pdf-lib (https://github.com/Hopding/pdf-lib)\nProducer: pdf-lib (https://github.com/Hopding/pdf-lib)',
  ),
  pdfTool(
    43,
    'إزالة بيانات PDF الوصفية',
    [],
    async (doc) => {
      delete doc.context.trailerInfo.Info
      doc.catalog.delete(PDFName.of('Metadata'))
      const oldRefs = doc.context.enumerateIndirectObjects()
      for (const [ref, object] of oldRefs) {
        const dict =
          object instanceof PDFDict ? object : 'dict' in object && object.dict instanceof PDFDict ? object.dict : null
        if (dict?.get(PDFName.of('Type')) === PDFName.of('Metadata')) doc.context.delete(ref)
        else if (dict) dict.delete(PDFName.of('Metadata'))
      }
      // Rebuild from the pages to omit the original information dictionary and unreferenced objects.
      const output = await copy(doc, doc.getPageIndices())
      const info = output.context.trailerInfo.Info
      if (info instanceof PDFRef) output.context.delete(info)
      delete output.context.trailerInfo.Info
      return portable(output, 'metadata-removed.pdf')
    },
    'Pages: 3',
    {
      verify: async (output) => {
        const doc = await PDFDocument.load(await output.file!.blob.arrayBuffer(), { updateMetadata: false })
        if (doc.getTitle() || doc.getAuthor() || doc.catalog.has(PDFName.of('Metadata')))
          throw new Error('PDF metadata remains')
      },
    },
  ),
  multiple(
    201,
    'إنشاء أرشيف ZIP',
    [],
    async (input) => {
      const entries: Zippable = Object.create(null)
      for (const file of input) {
        const name = safeFilename(file.name)
        if (Object.hasOwn(entries, name)) invalid('Choose files with distinct names.', 'اختر ملفات بأسماء مختلفة.')
        entries[name] = await bytes(file)
      }
      return dataFile(zipSync(entries, { level: 4 }), zipType, 'files.zip', input.length + ' files')
    },
    '2 files',
  ),
  testZip(
    203,
    'استعراض محتويات أرشيف ZIP',
    (data) =>
      zipInventory(data)
        .map((entry) => entry.name + '\t' + entry.original + ' B / ' + entry.compressed + ' B compressed')
        .join('\n'),
    'a.txt\t3 B / 5 B compressed',
  ),
  testZip(
    205,
    'تصدير قائمة ملفات ZIP',
    (data) =>
      outputFile(
        zipInventory(data)
          .map((entry) => entry.name.replace(/[\r\n]/g, ' '))
          .join('\n'),
        'zip-members.txt',
        'text/plain',
      ),
    'a.txt',
  ),
  binary(
    206,
    'ضغط ملف بصيغة GZIP',
    [],
    async (file) =>
      dataFile(gzipSync(await bytes(file)), 'application/gzip', safeFilename(file.name) + '.gz', 'GZIP compressed'),
    'GZIP compressed',
  ),
  multiple(
    207,
    'إعادة تسمية الملفات دفعة واحدة',
    [f('Filename prefix', 'بادئة اسم الملف', 'item'), n('Starting number', 'رقم البداية', 5)],
    async (input, [prefix, start]) => {
      const startNumber = between(integer(start), 0, 1_000_000)
      const entries: Zippable = Object.create(null)
      for (let i = 0; i < input.length; i++) {
        const ext = input[i].name.match(/\.[a-z\d]{1,10}$/i)?.[0] ?? ''
        entries[safeFilename(prefix) + '-' + String(startNumber + i) + ext] = await bytes(input[i])
      }
      return dataFile(zipSync(entries, { level: 0 }), zipType, 'renamed.zip', Object.keys(entries).join('\n'))
    },
    'item-5.txt\nitem-6.txt',
  ),
  binary(
    208,
    'تغيير امتداد الملف',
    [f('New extension', 'الامتداد الجديد', 'log')],
    async (file, [ext]) => {
      if (!/^[\da-z]{1,12}$/i.test(ext))
        invalid('Use letters and digits for the extension.', 'استخدم أحرفًا وأرقامًا للامتداد.')
      const name = safeFilename(file.name.replace(/\.[^.]*$/, '')) + '.' + ext
      return {
        file: { blob: new Blob([await file.arrayBuffer()], { type: 'application/octet-stream' }), name },
        text: name,
      }
    },
    'sample.log',
  ),
  multiple(
    209,
    'فرز الملفات حسب الحجم',
    [],
    (input) =>
      [...input]
        .sort((a, b) => b.size - a.size)
        .map(fileInfo)
        .join('\n'),
    'two.txt\t4 B\none.txt\t3 B',
  ),
  binary(
    210,
    'التحقق من بصمة ملف SHA-256',
    [
      f(
        'Expected SHA-256 hash',
        'البصمة المتوقعة SHA-256',
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      ),
    ],
    async (file, [expected]) => {
      if (!/^[a-f\d]{64}$/i.test(expected.trim())) invalid()
      const actual = await digest('SHA-256', await file.arrayBuffer())
      return (actual === expected.trim().toLowerCase() ? 'Match' : 'Mismatch') + '\n' + actual
    },
    'Match\nba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  ),
  operation(
    212,
    'مقارنة قائمتَي ملفات مجلّد',
    'general',
    [
      block(p('First relative path list', 'قائمة المسارات النسبية الأولى'), 'a.txt\nb.txt'),
      block(p('Second relative path list', 'قائمة المسارات النسبية الثانية'), 'b.txt\nc.txt'),
    ],
    ([a, b]) => {
      const first = new Set(allLines(a).map(archiveItem).filter(Boolean)),
        second = new Set(allLines(b).map(archiveItem).filter(Boolean))
      return (
        'Added: ' +
        ([...second].filter((name) => !first.has(name)).join(', ') || '—') +
        '\nRemoved: ' +
        ([...first].filter((name) => !second.has(name)).join(', ') || '—')
      )
    },
    'Added: c.txt\nRemoved: a.txt',
  ),
  multiple(
    213,
    'اكتشاف الملفات المكررة بالبصمة',
    [],
    async (input) => {
      const hashes = new Map<string, string[]>()
      for (const file of input) {
        const hash = await digest('SHA-256', await file.arrayBuffer())
        const names = hashes.get(hash) ?? []
        names.push(file.name)
        hashes.set(hash, names)
      }
      return (
        [...hashes.values()]
          .filter((names) => names.length > 1)
          .map((names) => names.join(' = '))
          .join('\n') || 'No identical files'
      )
    },
    'No identical files',
  ),
  binary(
    214,
    'فحص توقيع نوع الملف',
    [],
    async (file) => {
      const header = new Uint8Array(await file.slice(0, 16).arrayBuffer())
      const bytes = Array.from(header, (byte) => byte.toString(16).padStart(2, '0')).join('')
      const signatures: Record<string, string> = {
        '255044462d': 'PDF',
        '89504e470d0a1a0a': 'PNG',
        ffd8ff: 'JPEG',
        '47494638': 'GIF',
        '504b0304': 'ZIP',
        '1f8b08': 'GZIP',
        '7f454c46': 'ELF',
        '4f676753': 'Ogg',
      }
      const found = Object.entries(signatures).find(([sig]) => bytes.startsWith(sig))
      return found?.[1] ?? 'Unrecognized signature: ' + bytes
    },
    'Unrecognized signature: 616263',
  ),
  binary(
    215,
    'تقسيم ملف إلى أجزاء ثابتة الحجم',
    [n('Bytes per part', 'البايتات لكل جزء', 2)],
    async (file, [value]) => {
      const size = between(integer(value), 1, 96 * 1024 ** 2)
      const count = Math.ceil(file.size / size)
      if (!count || count > 500)
        invalid('Choose a part size that generates at most 500 parts.', 'اختر حجم جزء ينتج ٥٠٠ جزء على الأكثر.')
      const entries: Zippable = Object.create(null)
      const input = await bytes(file)
      const stem = safeFilename(file.name)
      for (let i = 0; i < count; i++)
        entries[stem + '.part-' + String(i + 1).padStart(4, '0')] = input.subarray(size * i, size * (i + 1))
      return dataFile(zipSync(entries, { level: 0 }), zipType, 'file-parts.zip', count + ' parts')
    },
    '2 parts',
  ),
  multiple(
    217,
    'جرد الطوابع الزمنية للملفات',
    [],
    (input) => input.map((file) => file.name + '\t' + new Date(file.lastModified).toISOString()).join('\n'),
    'one.txt\t1970-01-01T00:00:00.000Z\ntwo.txt\t1970-01-01T00:00:01.000Z',
  ),
  operation(
    218,
    'التحقق من قواعد اسم الملف',
    'general',
    [f('Filename', 'اسم الملف', 'draft?.txt')],
    ([value]) => {
      const messages: string[] = []
      if (/[\/\\<>:"|?*\u0000-\u001f]/.test(value)) messages.push('Contains a forbidden character')
      if (/[. ]$/.test(value)) messages.push('Ends with a dot or space')
      if (/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(value)) messages.push('Reserved device name')
      if (new TextEncoder().encode(value).length > 255) messages.push('Exceeds 255 UTF-8 bytes')
      return messages.join('\n') || 'Valid filename'
    },
    'Contains a forbidden character',
  ),
  operation(
    219,
    'فحص طول مسار الملف',
    'general',
    [f('Path', 'المسار', 'folder/report.txt'), n('Maximum UTF-8 bytes', 'أقصى عدد بايتات UTF-8', 20)],
    ([value, limit]) => {
      const count = new TextEncoder().encode(value).length
      return count + ' bytes · ' + (count <= between(integer(limit), 1, 32767) ? 'Within limit' : 'Over limit')
    },
    '17 bytes · Within limit',
  ),
  operation(
    221,
    'تنقية اسم الملف للتنزيل',
    'general',
    [f('Filename', 'اسم الملف', '../report?.pdf')],
    ([value]) => {
      const name = safeFilename(value)
      return /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(name) ? '_' + name : name
    },
    '_report_.pdf',
  ),
  binary(
    223,
    'عرض محتوى ملف بالست عشري مع بحث بالإزاحة',
    [n('Byte offset', 'إزاحة البايت', 0), n('Byte count', 'عدد البايتات', 16)],
    async (file, [offset, count]) => {
      const first = between(integer(offset), 0, file.size),
        length = between(integer(count), 1, 16384)
      const buffer = new Uint8Array(await file.slice(first, first + length).arrayBuffer())
      if (!buffer.length) return 'End of file'
      return Array.from({ length: Math.ceil(buffer.length / 16) }, (_, row) => {
        const bytes = buffer.slice(row * 16, (row + 1) * 16)
        return (
          (first + row * 16).toString(16).padStart(8, '0') +
          '  ' +
          Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
            .join(' ')
            .padEnd(47) +
          '  ' +
          Array.from(bytes, (byte) => (byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : '.')).join('')
        )
      }).join('\n')
    },
    '00000000  ' + '61 62 63'.padEnd(47) + '  abc',
  ),
  multiple(
    224,
    'مقارنة ملفّين ثنائيين',
    [],
    async (input) => {
      const [one, two] = first(input, 2)
      const a = await bytes(one),
        b = await bytes(two)
      let differences = 0,
        firstOffset = -1
      for (let i = 0; i < Math.max(a.length, b.length); i++)
        if (a[i] !== b[i]) {
          if (firstOffset < 0) firstOffset = i
          differences++
        }
      return differences ? 'Different bytes: ' + differences + '\nFirst offset: ' + firstOffset : 'Files are identical'
    },
    'Different bytes: 4\nFirst offset: 0',
  ),
  binary(
    225,
    'اكتشاف ترميز ملف نصي',
    [],
    async (file) => {
      const data = await bytes(file)
      if (data[0] === 0xef && data[1] === 0xbb && data[2] === 0xbf) return 'UTF-8 with BOM'
      if (data[0] === 0xff && data[1] === 0xfe) return 'UTF-16 LE with BOM'
      if (data[0] === 0xfe && data[1] === 0xff) return 'UTF-16 BE with BOM'
      if (data.every((byte) => [9, 10, 13].includes(byte) || (byte >= 32 && byte <= 126))) return 'ASCII (valid UTF-8)'
      try {
        new TextDecoder('utf-8', { fatal: true }).decode(data)
        return data.includes(0) ? 'Possible binary or UTF-16 without BOM' : 'Valid UTF-8'
      } catch {
        return 'Unknown encoding or binary'
      }
    },
    'ASCII (valid UTF-8)',
  ),
]

function paper(width: string, height: string) {
  return [between(integer(width), 72, 1800), between(integer(height), 72, 1800)] as [number, number]
}
const pageBox = [
  n('Target page width (pt)', 'عرض الصفحة المطلوب بالنقاط', 400),
  n('Target page height (pt)', 'ارتفاع الصفحة المطلوب بالنقاط', 500),
]

async function paintPage(
  output: PDFDocument,
  page: PDFPage,
  canvas: PDFPage,
  bounds: [number, number, number, number],
  rotation = true,
) {
  const source = page.getCropBox()
  const [x, y, width, height] = bounds
  const angle = rotation ? ((((page.getRotation().angle % 360) + 360) % 360) as 0 | 90 | 180 | 270) : 0
  const rotated = angle === 90 || angle === 270
  const effectiveWidth = rotated ? source.height : source.width
  const effectiveHeight = rotated ? source.width : source.height
  if (!page.node.Contents()) return
  if (effectiveWidth <= 0 || effectiveHeight <= 0 || width <= 0 || height <= 0) invalid()
  const ratio = Math.min(width / effectiveWidth, height / effectiveHeight)
  const left = x + (width - ratio * effectiveWidth) / 2
  const bottom = y + (height - ratio * effectiveHeight) / 2
  const embedded = await output.embedPage(page, {
    left: source.x,
    bottom: source.y,
    right: source.x + source.width,
    top: source.y + source.height,
  })
  // PDF's page rotation is clockwise in a viewer, while drawing rotates counterclockwise.
  const shift: Record<number, [number, number]> = {
    0: [0, 0],
    90: [0, source.width],
    180: [source.width, source.height],
    270: [source.height, 0],
  }
  if (!shift[angle]) invalid('Use page rotations in 90-degree increments.', 'استخدم دوران صفحات بمضاعفات ٩٠ درجة.')
  canvas.drawPage(embedded, {
    x: left + ratio * shift[angle][0],
    y: bottom + ratio * shift[angle][1],
    width: source.width * ratio,
    height: source.height * ratio,
    rotate: degrees(-angle),
  })
}
const mediaDescription = (definition: Operation, en: string, ar: string) => ({ ...definition, description: p(en, ar) })

operations.push(
  mediaDescription(
    pdfTool(
      14,
      'توحيد أبعاد صفحات PDF',
      pageBox,
      async (source, [w, h]) => {
        const [width, height] = paper(w, h)
        const output = await PDFDocument.create()
        for (const page of source.getPages())
          await paintPage(output, page, output.addPage([width, height]), [0, 0, width, height])
        return portable(output, 'same-size-pages.pdf')
      },
      'Pages: 3',
      {
        verify: verifyPdf((doc) => doc.getPages().every((page) => page.getWidth() === 400 && page.getHeight() === 500)),
      },
    ),
    'Fit the visible content of every page onto a common sheet size. Output pages no longer have interactive fields.',
    'لائم محتوى كل صفحة المرئي مع مقاس ورق موحّد. الصفحات الناتجة ثابتة دون حقول تفاعلية.',
  ),
  mediaDescription(
    pdfTool(
      15,
      'ترتيب صفحات PDF لطباعة كتيّب',
      [
        n('Spread width (pt)', 'عرض الصفحة المزدوجة بالنقاط', 792),
        n('Spread height (pt)', 'ارتفاع الصفحة المزدوجة بالنقاط', 612),
      ],
      async (source, [w, h]) => {
        const [width, height] = paper(w, h)
        const count = Math.ceil(source.getPageCount() / 4) * 4
        const out = await PDFDocument.create()
        for (let sheet = 0; sheet < count / 4; sheet++) {
          const adjacentPairs = [
            [count - 1 - sheet * 2, sheet * 2],
            [sheet * 2 + 1, count - 2 - sheet * 2],
          ]
          for (const slots of adjacentPairs) {
            const printed = out.addPage([width, height])
            for (const [side, i] of slots.entries()) {
              if (i < source.getPageCount())
                await paintPage(out, source.getPage(i), printed, [(side * width) / 2, 0, width / 2, height])
            }
          }
        }
        return portable(out, 'booklet-spreads.pdf')
      },
      'Pages: 2',
      { verify: verifyPdf((doc) => doc.getPageCount() === 2 && doc.getPage(1).getWidth() === 792) },
    ),
    'Arrange pages into left-bound booklet spreads and pad the final sheet with blanks. Review the print preview before duplex printing.',
    'رتّب الصفحات في فردات كتيّب يُجلّد من اليسار مع ملء الفراغات بصفحات بيضاء. راجع معاينة الطباعة قبل الطباعة على الوجهين.',
  ),
  pdfTool(
    16,
    'ترتيب عدة صفحات PDF على ورقة واحدة',
    [...pageBox, n('Columns per sheet', 'الأعمدة لكل ورقة', 2), n('Rows per sheet', 'الصفوف لكل ورقة', 2)],
    async (source, [w, h, cols, rows]) => {
      const [width, height] = paper(w, h)
      const x = between(integer(cols), 1, 6),
        y = between(integer(rows), 1, 6)
      const output = await PDFDocument.create()
      const batch = x * y
      const sizeX = width / x,
        sizeY = height / y
      let sheet: PDFPage | undefined
      for (const [index, page] of source.getPages().entries()) {
        const slot = index % batch
        if (!slot) sheet = output.addPage([width, height])
        await paintPage(output, page, sheet!, [
          (slot % x) * sizeX,
          height - (Math.floor(slot / x) + 1) * sizeY,
          sizeX,
          sizeY,
        ])
      }
      return portable(output, 'pages-per-sheet.pdf')
    },
    'Pages: 1',
    { verify: verifyPdf((doc) => doc.getPageCount() === 1 && doc.getPage(0).getHeight() === 500) },
  ),
  {
    number: 20,
    arabic: 'إضافة علامة مائية نصية أو مصوّرة إلى PDF',
    category: 'pdf',
    fields: [
      pdfField,
      text(
        p('Watermark text (ASCII; optional with an image)', 'نص العلامة المائية (ASCII؛ اختياري مع الصورة)'),
        'DRAFT',
        { empty: true },
      ),
      {
        ...files(
          p('Optional PNG or JPEG watermark', 'صورة علامة مائية PNG أو JPEG اختيارية'),
          '.png,.jpg,.jpeg,image/png,image/jpeg',
        ),
        empty: true,
      },
      n('Opacity percentage', 'نسبة العتامة', 25),
    ],
    expected: 'Pages: 3',
    prepare: async () => [[await samplePdf()], 'DRAFT', [], '25'],
    run: async ([input, text, logo, alpha]) => {
      if (typeof text !== 'string' || !Array.isArray(logo) || typeof alpha !== 'string' || (!text && !logo.length))
        invalid('Provide watermark text or an image.', 'أدخل نصًا أو صورة للعلامة المائية.')
      const doc = await open(first(input)[0])
      const font = await doc.embedFont(StandardFonts.HelveticaBold)
      const opacity = between(integer(alpha), 1, 100) / 100
      const message = printableText(text)
      const data = logo.length ? await bytes(logo[0]) : null
      const image = data
        ? data[0] === 0xff && data[1] === 0xd8
          ? await doc.embedJpg(data)
          : await doc.embedPng(data)
        : null
      for (const page of doc.getPages()) {
        const area = page.getCropBox()
        if (image) {
          const factor = Math.min(area.width / 3 / image.width, area.height / 3 / image.height)
          page.drawImage(image, {
            x: area.x + (area.width - image.width * factor) / 2,
            y: area.y + (area.height - image.height * factor) / 2,
            width: image.width * factor,
            height: image.height * factor,
            opacity,
          })
        }
        if (message) {
          const size = Math.min(72, (area.width * 0.8) / font.widthOfTextAtSize(message, 1), area.height * 0.2)
          page.drawText(message, {
            font,
            size,
            opacity,
            color: rgb(0.32, 0.06, 0.16),
            x: area.x + (area.width - font.widthOfTextAtSize(message, size)) / 2,
            y: area.y + area.height * (image ? 0.2 : 0.48),
          })
        }
      }
      return portable(doc, 'watermarked.pdf')
    },
    verify: verifyPdf((doc) => doc.getPage(0).node.Contents() instanceof PDFArray),
  },
  pdfTool(
    21,
    'تلوين خلفية صفحات PDF الشفافة',
    [{ label: p('Background color', 'لون الخلفية'), kind: 'color', sample: '#ffffdd' }],
    async (source, [hex]) => {
      if (!/^#[a-f0-9]{6}$/i.test(hex)) invalid()
      const [r, g, b] = hex
        .slice(1)
        .match(/../g)!
        .map((value) => parseInt(value, 16) / 255)
      const out = await PDFDocument.create()
      for (const original of source.getPages()) {
        const { width: w, height: h } = original.getCropBox()
        const angle = ((original.getRotation().angle % 360) + 360) % 360
        const [width, height] = angle === 90 || angle === 270 ? [h, w] : [w, h]
        const page = out.addPage([width, height])
        page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(r, g, b) })
        await paintPage(out, original, page, [0, 0, width, height])
      }
      return portable(out, 'pdf-background.pdf')
    },
    'Pages: 3',
  ),
  pdfTool(
    23,
    'دمج الصفحات المتتالية في أزواج جنبًا إلى جنب',
    [...pageBox],
    async (source, [w, h]) => {
      const [width, height] = paper(w, h)
      const out = await PDFDocument.create()
      for (let i = 0; i < source.getPageCount(); i += 2) {
        const page = out.addPage([width, height])
        await paintPage(out, source.getPage(i), page, [0, 0, width / 2, height])
        if (i + 1 < source.getPageCount())
          await paintPage(out, source.getPage(i + 1), page, [width / 2, 0, width / 2, height])
      }
      return portable(out, 'side-by-side.pdf')
    },
    'Pages: 2',
  ),
  pdfTool(
    24,
    'تقسيم كل صفحة مزدوجة في PDF إلى يسار ويمين',
    [],
    async (source) => {
      const count = source.getPageCount()
      if (count > 150) invalid()
      const doc = await PDFDocument.create()
      for (const original of source.getPages()) {
        if (((original.getRotation().angle % 360) + 360) % 360 !== 0)
          invalid(
            'Rotate the PDF to zero page rotation before dividing spreads.',
            'أزل دوران الصفحات قبل تقسيم الفردات.',
          )
        const box = original.getCropBox(),
          half = box.width / 2
        for (const side of [0, 1]) {
          const page = doc.addPage([half, box.height])
          if (original.node.Contents()) {
            const left = box.x + side * half
            const embedded = await doc.embedPage(original, {
              left,
              bottom: box.y,
              right: left + half,
              top: box.y + box.height,
            })
            page.drawPage(embedded)
          }
        }
      }
      return portable(doc, 'split-spreads.pdf')
    },
    'Pages: 6',
    { verify: verifyPdf((doc) => doc.getPageCount() === 6 && doc.getPage(0).getWidth() === 150) },
  ),
  {
    number: 26,
    arabic: 'ضغط بنية ملف PDF دون فقدان جودة الصور',
    category: 'pdf',
    fields: [pdfField],
    expected: 'PDF reduced without re-encoding images',
    description: p(
      'Compress PDF objects without re-encoding the images. Keeps the original bytes if they are already smaller.',
      'اضغط عناصر PDF دون إعادة ترميز الصور. تبقى البيانات الأصلية إذا كان حجمها أصغر.',
    ),
    prepare: async () => {
      const source = await open(await samplePdf())
      return [
        [
          new File([new Uint8Array(await source.save({ useObjectStreams: false }))], 'uncompressed.pdf', {
            type: pdfType,
          }),
        ],
      ]
    },
    run: async ([input]) => {
      const file = first(input)[0]
      const original = await bytes(file)
      const doc = await open(file)
      const reencoded = await doc.save({ useObjectStreams: true })
      const smaller = reencoded.byteLength < original.byteLength
      return dataFile(
        smaller ? reencoded : original,
        pdfType,
        'optimized.pdf',
        smaller ? 'PDF reduced without re-encoding images' : 'Original PDF was already smaller',
      )
    },
    verify: verifyPdf((doc) => doc.getPageCount() === 3 && doc.getTitle() === 'Example PDF'),
  },
)

const archiveLimit = 32 * 1024 * 1024

function safeRegularPath(raw: string) {
  const normalized = raw.replaceAll('\\', '/')
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized) || normalized.split('/').includes('..')) {
    invalid('Archive contains a path outside its folder.', 'يحتوي الأرشيف على مسار يتجاوز مجلده.')
  }
  return archiveItem(normalized)
}

export function zipFiles(data: Uint8Array) {
  let declaredBytes = 0
  let count = 0
  const content = unzipSync(data, {
    filter: (item) => {
      declaredBytes += item.originalSize
      if (++count > 500 || declaredBytes > archiveLimit) {
        invalid('Archive expansion exceeds 500 entries or 32 MiB.', 'يتجاوز الأرشيف ٥٠٠ بند أو ٣٢ ميبيبايت.')
      }
      safeRegularPath(item.name)
      return !item.name.endsWith('/')
    },
  })
  const output: Record<string, Uint8Array> = Object.create(null)
  for (const [path, value] of Object.entries(content)) {
    const name = safeRegularPath(path)
    if (!name || Object.hasOwn(output, name))
      invalid('Archive names overlap after cleanup.', 'تتداخل أسماء الأرشيف بعد التنقية.')
    output[name] = value
  }
  return output
}

function tarFiles(data: Uint8Array) {
  const view = (index: number, length: number) =>
    new TextDecoder()
      .decode(data.subarray(index, index + length))
      .split('\0')[0]
      .trimEnd()
  const result: Record<string, Uint8Array> = Object.create(null)
  let i = 0,
    count = 0
  while (i + 512 <= data.length) {
    if (data.subarray(i, i + 512).every((byte) => byte === 0)) return result
    if (++count > 500 || view(i + 257, 6) !== 'ustar')
      invalid('Use a USTAR archive without extended records.', 'استخدم أرشيف USTAR دون سجلات موسّعة.')
    const sizeText = view(i + 124, 12).trim()
    if (!/^[0-7]+$/.test(sizeText)) invalid()
    const size = parseInt(sizeText, 8)
    const sum = data
      .subarray(i, i + 512)
      .reduce((total, byte, index) => total + (index >= 148 && index < 156 ? 32 : byte), 0)
    if (sum !== Number.parseInt(view(i + 148, 8).trim(), 8) || i + 512 + size > data.length)
      invalid('TAR header or checksum is invalid.', 'رأس TAR أو بصمته غير صالح.')
    const type = data[i + 156]
    const next = i + 512 + Math.ceil(size / 512) * 512
    const prefix = view(i + 345, 155)
    const name = safeRegularPath([prefix, view(i, 100)].filter(Boolean).join('/'))
    if (type === 0 || type === 48) {
      if (!name || Object.hasOwn(result, name)) invalid()
      result[name] = data.subarray(i + 512, i + 512 + size)
    } else if (type !== 53)
      invalid('Only regular files and directories are supported.', 'تُدعم الملفات العادية والمجلدات فقط.')
    i = next
  }
  return invalid('Archive is missing its end marker.', 'علامة نهاية الأرشيف مفقودة.')
}

function decompressGzip(data: Uint8Array) {
  const parts: Uint8Array[] = []
  let total = 0
  const unzip = new Gunzip((part) => {
    total += part.length
    if (total > archiveLimit)
      invalid('Limit expanded GZIP data to 32 MiB.', 'يُحدّد حجم بيانات GZIP بعد الفك بـ٣٢ ميبيبايت.')
    parts.push(part)
  })
  for (let i = 0; i < data.length; i += 1024) unzip.push(data.subarray(i, i + 1024), i + 1024 >= data.length)
  const output = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    output.set(part, cursor)
    cursor += part.length
  }
  return output
}

function archiveFiles(data: Uint8Array, name: string) {
  if (data[0] === 80 && data[1] === 75) return zipFiles(data)
  if (data[0] === 31 && data[1] === 139) {
    const raw = decompressGzip(data)
    if (/\.(?:tgz|tar\.gz)$/i.test(name)) return tarFiles(raw)
    return { [safeFilename(name.replace(/\.gz$/i, ''))]: raw }
  }
  return tarFiles(data)
}
function crcOf(bytes: Uint8Array) {
  let crc = -1
  for (const byte of bytes) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ -1) >>> 0
}
function verifyZip(data: Uint8Array) {
  const items = zipFiles(data)
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  let locator = data.length - 22
  const endMinimum = Math.max(0, data.length - 65557)
  while (locator >= endMinimum && view.getUint32(locator, true) !== 0x06054b50) locator--
  if (locator < endMinimum || view.getUint16(locator + 4, true) || view.getUint16(locator + 6, true)) invalid()
  const count = view.getUint16(locator + 10, true),
    offset = view.getUint32(locator + 16, true)
  let next = offset
  let verified = 0
  for (let i = 0; i < count; i++) {
    if (next + 46 > locator || view.getUint32(next, true) !== 0x02014b50) invalid()
    const size = view.getUint32(next + 24, true)
    const nameLength = view.getUint16(next + 28, true)
    const length = 46 + nameLength + view.getUint16(next + 30, true) + view.getUint16(next + 32, true)
    const filename = new TextDecoder().decode(data.subarray(next + 46, next + 46 + nameLength))
    if (!filename.endsWith('/')) {
      const value = items[safeRegularPath(filename)]
      if (!value || value.length !== size || crcOf(value) !== view.getUint32(next + 16, true))
        invalid('ZIP entry failed checksum verification.', 'فشل بند ZIP في فحص البصمة.')
      verified++
    }
    next += length
  }
  if (verified !== Object.keys(items).length) invalid()
  return 'Verified ' + verified + ' ZIP entries'
}

async function attachmentSample() {
  const sample = await open(await samplePdf())
  await sample.attach(new Uint8Array([65, 66, 67]), 'fixture.txt', { mimeType: 'text/plain' })
  return new File([new Uint8Array(await sample.save())], 'attached.pdf', { type: pdfType })
}
function pdfAttachments(doc: PDFDocument) {
  const tree = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict)?.lookupMaybe(PDFName.of('EmbeddedFiles'), PDFDict)
  const output: Record<string, Uint8Array> = Object.create(null)
  const visited = new Set<PDFDict>()
  let expanded = 0
  function collect(tree: PDFDict) {
    if (visited.has(tree)) return
    if (visited.size >= 500) invalid()
    visited.add(tree)
    const files = tree.lookupMaybe(PDFName.of('Names'), PDFArray)
    if (files)
      for (let i = 0; i + 1 < files.size(); i += 2) {
        const key = files.lookup(i)
        if (!(key instanceof PDFString) && !(key instanceof PDFHexString)) continue
        const record = files.lookupMaybe(i + 1, PDFDict)
        const group = record?.lookupMaybe(PDFName.of('EF'), PDFDict)
        const stream = doc.context.lookup(group?.get(PDFName.of('UF')) ?? group?.get(PDFName.of('F')))
        if (!(stream instanceof PDFRawStream)) continue
        const name = safeFilename(key.decodeText())
        if (Object.hasOwn(output, name)) invalid()
        const filter = stream.dict.get(PDFName.of('Filter'))
        if (filter && String(filter) !== '/FlateDecode')
          invalid('Attachment uses an unsupported stream filter.', 'يستخدم المرفق مرشحًا غير مدعوم.')
        const raw = stream.getContents()
        if (raw.length > archiveLimit) invalid()
        if (filter) {
          const original = stream.dict
            .lookupMaybe(PDFName.of('Params'), PDFDict)
            ?.lookupMaybe(PDFName.of('Size'), PDFNumber)
            ?.asNumber()
          if (original === undefined || original > archiveLimit)
            invalid('Attachment expanded size is missing or too large.', 'الحجم الموسّع للمرفق مفقود أو كبير جدًا.')
          let expandedBytes = 0
          const verify = new Unzlib((chunk) => {
            expandedBytes += chunk.length
            if (expandedBytes > original || expanded + expandedBytes > archiveLimit)
              invalid('Attachment expands beyond the declared size.', 'يتجاوز المرفق حجمه المعلن.')
          })
          for (let i = 0; i < raw.length; i += 2048) verify.push(raw.subarray(i, i + 2048), i + 2048 >= raw.length)
        }
        const bytes = decodePDFRawStream(stream).decode()
        expanded += bytes.length
        if (expanded > archiveLimit) invalid()
        output[name] = bytes
      }
    const children = tree.lookupMaybe(PDFName.of('Kids'), PDFArray)
    if (children)
      for (let i = 0; i < children.size(); i++) {
        const item = children.lookupMaybe(i, PDFDict)
        if (item) collect(item)
      }
  }
  if (tree) collect(tree)
  return output
}
async function taggedPageFixture() {
  const doc = await open(await samplePdf())
  const page = doc.getPage(0)
  const tagged = doc.context.register(
    doc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [35, 35, 130, 60],
      Contents: PDFHexString.fromText('Example reference'),
      A: { S: 'URI', URI: PDFString.of('https://example.com/') },
    }),
  )
  page.node.addAnnot(tagged)
  return new File([new Uint8Array(await doc.save())], 'links.pdf', { type: pdfType })
}
function pageLinks(page: PDFPage) {
  const links: PDFDict[] = []
  const all = page.node.Annots()
  if (all)
    for (let i = 0; i < all.size(); i++) {
      const action = all.lookupMaybe(i, PDFDict)?.lookupMaybe(PDFName.of('A'), PDFDict)
      if (action?.get(PDFName.of('S')) === PDFName.of('URI')) links.push(action)
    }
  return links
}
operations.push(
  {
    ...pdfTool(
      12,
      'كشف صفحات PDF الفارغة بنيويًا',
      [],
      (doc) => {
        const indexes = doc.getPages().flatMap((page, i) => {
          const contents = page.node.Contents(),
            annotations = page.node.Annots()
          return !annotations?.size() && (!contents || (contents instanceof PDFArray && !contents.size()))
            ? [i + 1]
            : []
        })
        return indexes.length ? 'Structurally empty pages: ' + indexes.join(', ') : 'No structurally empty pages'
      },
      'Structurally empty pages: 4',
    ),
    prepare: async () => {
      const doc = await open(await samplePdf())
      doc.addPage()
      return [[new File([new Uint8Array(await doc.save())], 'blank.pdf', { type: pdfType })]]
    },
    description: p(
      'Find pages without content streams or annotations.',
      'اعثر على الصفحات التي لا تضم تدفقات محتوى أو تعليقات.',
    ),
  },
  {
    ...pdfTool(
      32,
      'استخراج الملفات المرفقة داخل PDF',
      [],
      (doc) => {
        const entries = pdfAttachments(doc)
        const names = Object.keys(entries)
        if (!names.length) return 'No embedded attachments'
        return dataFile(zipSync(entries, { level: 0 }), zipType, 'embedded-attachments.zip', names.join('\n'))
      },
      'fixture.txt',
      {
        verify: async (result) => {
          const found = unzipSync(new Uint8Array(await result.file!.blob.arrayBuffer()))
          if (new TextDecoder().decode(found['fixture.txt']) !== 'ABC')
            throw new Error('Extracted attachment bytes differed')
        },
      },
    ),
    prepare: async () => [[await attachmentSample()]],
  },
  {
    ...pdfTool(
      37,
      'استخراج محتويات التعليقات من PDF',
      [],
      (doc) => {
        return (
          doc
            .getPages()
            .flatMap((page, index) => {
              const items = page.node.Annots()
              const annotations: string[] = []
              for (let i = 0; i < (items?.size() ?? 0); i++) {
                const entry = items?.lookupMaybe(i, PDFDict)
                const type = entry?.get(PDFName.of('Subtype')),
                  content = entry?.get(PDFName.of('Contents'))
                if (type && type !== PDFName.of('Widget'))
                  annotations.push(
                    index +
                      1 +
                      '\t' +
                      String(type).replace(/^\//, '') +
                      '\t' +
                      (content instanceof PDFHexString || content instanceof PDFString ? content.decodeText() : ''),
                  )
              }
              return annotations
            })
            .join('\n') || 'No non-form annotations'
        )
      },
      '1\tLink\tExample reference',
    ),
    prepare: async () => [[await taggedPageFixture()]],
  },
  {
    ...pdfTool(
      41,
      'تحرير رابط خارجي داخل PDF',
      [
        n('Page number', 'رقم الصفحة', 1),
        n('Link index on that page', 'ترتيب الرابط في الصفحة', 1),
        f('New URL', 'الرابط الجديد', 'https://example.org/'),
      ],
      async (doc, [page, index, value]) => {
        const newUrl = new URL(value)
        if (!['https:', 'http:'].includes(newUrl.protocol) || newUrl.username || newUrl.password) invalid()
        const pageNumber = between(integer(page), 1, doc.getPageCount())
        const links = pageLinks(doc.getPage(pageNumber - 1))
        if (!links.length)
          invalid('The page contains no editable external links.', 'الصفحة لا تحتوي على روابط خارجية قابلة للتحرير.')
        links[between(integer(index), 1, links.length) - 1].set(PDFName.of('URI'), PDFString.of(newUrl.href))
        return portable(doc, 'updated-link.pdf')
      },
      'Pages: 3',
      {
        verify: verifyPdf(
          (doc) => String(pageLinks(doc.getPage(0))[0].get(PDFName.of('URI'))) === '(https://example.org/)',
        ),
      },
    ),
    prepare: async () => [[await taggedPageFixture()], '1', '1', 'https://example.org/'],
  },
  {
    number: 202,
    arabic: 'فك ZIP وUSTAR وGZIP محليًا',
    category: 'general',
    fields: [
      files(p('ZIP, TAR, TAR.GZ, TGZ or GZIP', 'ملف ZIP أو TAR أو TAR.GZ أو TGZ أو GZIP'), '.zip,.tar,.gz,.tgz'),
    ],
    expected: 'a.txt',
    prepare: () => [[new File([new Uint8Array(zipSync({ 'a.txt': new Uint8Array([1, 2, 3]) }))], 'sample.zip')]],
    run: async ([input]) => {
      const file = first(input)[0],
        entries = archiveFiles(await bytes(file), file.name),
        names = Object.keys(entries)
      if (!names.length) invalid('Archive contains no regular files.', 'لا يحتوي الأرشيف على ملفات عادية.')
      const output = dataFile(zipSync(entries, { level: 0 }), zipType, 'extracted-files.zip', names.join('\n'))
      const downloads =
        names.length <= 120
          ? names.map((path) => ({
              label: path,
              name: path.split('/').at(-1)!,
              blob: new Blob([new Uint8Array(entries[path])], { type: 'application/octet-stream' }),
            }))
          : undefined
      return { ...output, downloads }
    },
    verify: async (output) => {
      const found = unzipSync(new Uint8Array(await output.file!.blob.arrayBuffer()))
      const direct = output.downloads?.find((download) => download.name === 'a.txt')
      if (
        found['a.txt']?.join(',') !== '1,2,3' ||
        !direct ||
        new Uint8Array(await direct.blob.arrayBuffer()).join(',') !== '1,2,3'
      ) {
        throw new Error('Extracted output contents did not match')
      }
    },
  },
  testZip(204, 'التحقق من سلامة ملفات ZIP باستخدام CRC32', verifyZip, 'Verified 1 ZIP entries'),
  {
    number: 211,
    arabic: 'إنشاء قائمة ملفات مجلد وأحجامها',
    category: 'general',
    fields: [{ ...files(p('Choose a folder', 'اختر مجلدًا'), '', true), directory: true }],
    expected: 'path\tbytes\nfolder/one.txt\t3',
    prepare: () => {
      const file = new File(['abc'], 'one.txt')
      Object.defineProperty(file, 'webkitRelativePath', { value: 'folder/one.txt' })
      return [[file]]
    },
    run: ([input]) => {
      if (!Array.isArray(input) || input.some((file) => !file.webkitRelativePath))
        invalid(
          'Select a folder using a browser with directory selection.',
          'اختر مجلدًا باستخدام متصفح يدعم اختيار المجلدات.',
        )
      const data = input
        .map((file) => [safeRegularPath(file.webkitRelativePath), file.size] as const)
        .sort(([a], [b]) => a.localeCompare(b, 'en'))
      return outputFile(
        'path\tbytes\n' + data.map(([name, size]) => name + '\t' + size).join('\n'),
        'folder-manifest.tsv',
        'text/tab-separated-values',
      )
    },
  },
  {
    number: 216,
    arabic: 'إعادة تجميع أجزاء ملف بالترتيب',
    category: 'general',
    fields: [multi],
    expected: '3 bytes reassembled',
    prepare: () => [[new File(['c'], 'hello.txt.part-0002'), new File(['ab'], 'hello.txt.part-0001')]],
    run: async ([input]) => {
      if (!Array.isArray(input) || input.length > 40) invalid()
      const parts = input
        .map((file) => {
          const match = /^(.+)\.part-(\d{4})$/.exec(file.name)
          if (!match) invalid('Choose numbered .part-0001 files.', 'اختر ملفات مرقّمة بصيغة part-0001.')
          return { file, name: match[1], i: Number(match[2]) }
        })
        .sort((a, b) => a.i - b.i)
      if (parts.some((item, i) => item.i !== i + 1 || item.name !== parts[0].name))
        invalid('Part numbers must be consecutive and share a name.', 'يجب أن تكون الأجزاء متتالية وتحمل الاسم نفسه.')
      const file = new Blob(
        parts.map((item) => item.file),
        { type: 'application/octet-stream' },
      )
      return { file: { name: safeFilename(parts[0].name), blob: file }, text: file.size + ' bytes reassembled' }
    },
    verify: async (output) => {
      if ((await output.file!.blob.text()) !== 'abc') throw new Error('Part order failed')
    },
  },
)
