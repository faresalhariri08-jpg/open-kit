import { invalid } from './model'

export function csv(value: string, delimiter = ',') {
  const input = value.replace(/^\uFEFF/, '')
  const result: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let finished = false
  for (let i = 0; i < input.length; i++) {
    const next = input[i]
    if (quoted) {
      if (next === '"') {
        if (input[i + 1] === '"') {
          cell += '"'
          i++
        } else {
          quoted = false
          finished = true
        }
      } else cell += next
      continue
    }
    if (next === delimiter || next === '\r' || next === '\n') {
      row.push(cell)
      cell = ''
      finished = false
      if (next === delimiter) continue
      if (next === '\r' && input[i + 1] === '\n') i++
      result.push(row)
      row = []
      continue
    }
    if (next === '"' && cell === '' && !finished) {
      quoted = true
      continue
    }
    if (finished || next === '"') invalid('Malformed CSV quoting.', 'علامات اقتباس CSV غير صالحة.')
    cell += next
  }
  if (quoted) invalid('A CSV quoted field is not closed.', 'حقل CSV مقتبس لم يُغلق.')
  if (row.length || cell.length || finished || !result.length) result.push([...row, cell])
  if (result.length > 20_000 || result.some((row) => row.length > 256))
    invalid('Use at most 20,000 rows and 256 columns.', 'استخدم حتى ٢٠ ألف صف و٢٥٦ عمودًا.')
  return result
}
export function rectangular(value: string) {
  const rows = csv(value)
  const width = rows[0].length
  if (
    !rows.every((row) => row.length === width) ||
    rows[0].some((name) => !name.trim()) ||
    new Set(rows[0]).size !== width
  )
    invalid(
      'Use unique headers and the same number of columns on every row.',
      'استخدم رؤوسًا فريدة وعدد الأعمدة نفسه في كل صف.',
    )
  return rows
}
export function csvString(rows: string[][], delimiter = ',') {
  return rows
    .map((row) =>
      row
        .map((cell) => (cell.includes(delimiter) || /["\n\r]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell))
        .join(delimiter),
    )
    .join('\n')
}
