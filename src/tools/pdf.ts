import { PDFDocument } from 'pdf-lib'
import { pageSelection, ToolError } from './logic'

export async function processPdf(buffers: ArrayBuffer[], range?: string) {
  const output = await PDFDocument.create()
  for (const bytes of buffers) {
    let input: PDFDocument
    try { input = await PDFDocument.load(bytes, { updateMetadata: false }) }
    catch { throw new ToolError('A PDF is damaged, unsupported or password-protected.', 'أحد ملفات PDF تالف أو غير مدعوم أو محمي بكلمة مرور.') }
    const count = input.getPageCount()
    if (!count || count + output.getPageCount() > 3000) throw new ToolError('Use PDFs with between 1 and 3,000 pages in total.', 'استخدم ملفات PDF بمجموع يتراوح بين صفحة و3000 صفحة.')
    const pages = await output.copyPages(input, range === undefined ? input.getPageIndices() : pageSelection(range, count))
    for (const page of pages) output.addPage(page)
  }
  return output.save()
}
