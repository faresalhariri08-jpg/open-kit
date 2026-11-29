import { ToolError } from '../tools/logic'
import type { Category, Translation } from '../registry'

export type FieldSpec = {
  label: Translation
  kind: 'text' | 'multiline' | 'password' | 'decimal' | 'integer' | 'date' | 'color' | 'choice' | 'file' | 'files'
  sample: string
  choices?: readonly { value: string; label: Translation }[]
  accept?: string
  directory?: boolean
  empty?: boolean
}
export type Input = string | File[]
export type Download = { blob: Blob; name: string; label?: string }
export type Panel =
  | { kind: 'focus'; style: string }
  | { kind: 'clock'; zones: string[] }
  | { kind: 'timer'; phases: { label: string; seconds: number }[]; stopwatch?: boolean }
  | { kind: 'typing'; phrase: string }
  | { kind: 'ipa'; symbols: string[]; initial: string }
export type Output = { panel?: Panel; text?: string; file?: Download; downloads?: Download[]; preview?: boolean }
type Result = string | Output
export type Operation = {
  number: number
  arabic: string
  category: Category
  fields: FieldSpec[]
  expected: string | RegExp
  run(inputs: Input[]): Result | Promise<Result>
  prepare?: () => Input[] | Promise<Input[]>
  verify?: (output: Output) => void | Promise<void>
  draft?: boolean
  description?: Translation
}
export const pair = (en: string, ar: string): Translation => [en, ar]

export function invalid(en = 'Check the input values.', ar = 'تحقق من قيم المدخلات.'): never {
  throw new ToolError(en, ar)
}

export function text(
  label: Translation,
  sample: string,
  options: { multiline?: boolean; empty?: boolean } = {},
): FieldSpec {
  return { label, kind: options.multiline ? 'multiline' : 'text', sample, empty: options.empty }
}
export function block(label: Translation, sample: string, empty = false): FieldSpec {
  return text(label, sample, { multiline: true, empty })
}
export function decimal(label: Translation, sample: number, integer = false): FieldSpec {
  return { label, kind: integer ? 'integer' : 'decimal', sample: String(sample) }
}
export function choice(
  label: Translation,
  values: readonly (readonly [string, string, string])[],
  sample = values[0]?.[0] ?? '',
): FieldSpec {
  return { label, kind: 'choice', sample, choices: values.map(([value, en, ar]) => ({ value, label: pair(en, ar) })) }
}
export function date(label: Translation, sample: string): FieldSpec {
  return { label, kind: 'date', sample }
}
export function files(label: Translation, accept: string, multiple = false): FieldSpec {
  return { label, kind: multiple ? 'files' : 'file', sample: '', accept }
}
export function strings(inputs: Input[]) {
  if (inputs.some((input) => typeof input !== 'string')) invalid()
  return inputs as string[]
}
export function localDigits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, (char) => String((char.charCodeAt(0) & 15) % 10)).replace(/٫/g, '.')
}
export function number(value: string) {
  const normalized = localDigits(value).trim()
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) {
    return invalid('Enter a valid number.', 'أدخل رقمًا صالحًا.')
  }
  const result = Number(normalized)
  return Number.isFinite(result) ? result : invalid('The number is out of range.', 'الرقم خارج النطاق.')
}
export function integer(value: string) {
  const result = number(value)
  return Number.isSafeInteger(result)
    ? result
    : invalid('Enter a whole number in range.', 'أدخل عددًا صحيحًا ضمن النطاق.')
}
export function between(value: number, min: number, max: number) {
  return value >= min && value <= max
    ? value
    : invalid(`Enter a value from ${min} to ${max}.`, `أدخل قيمة من ${min} إلى ${max}.`)
}
export function aboveZero(value: number) {
  return value > 0 ? value : invalid('Enter a value greater than zero.', 'أدخل قيمة أكبر من الصفر.')
}
export function nonnegative(value: number) {
  return value >= 0 ? value : invalid('Enter zero or a positive value.', 'أدخل صفرًا أو قيمة موجبة.')
}
export function format(value: number, digits = 12) {
  if (!Number.isFinite(value))
    return invalid('The calculation is undefined or out of range.', 'الحساب غير معرّف أو خارج النطاق.')
  return String(Number(value.toPrecision(digits)))
}
export function itemList(value: string) {
  return value
    .split(/\r\n|\n|\r/)
    .map((line) => line.trim())
    .filter(Boolean)
}
export function numbers(value: string) {
  const values = value
    .trim()
    .split(/[,;\s]+/)
    .filter(Boolean)
  if (values.length === 0 || values.length > 10_000)
    invalid('Enter 1 to 10,000 numbers.', 'أدخل من رقم واحد إلى ١٠٠٠٠ رقم.')
  return values.map(number)
}
export function allLines(value: string) {
  return value.replace(/\r\n?|\n/g, '\n').split('\n')
}
export function escapeMarkup(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  )
}
export function outputFile(text: string, name: string, type: string, preview = false): Output {
  const blob = new Blob([text], { type })
  return { text, file: { blob, name }, preview }
}
export function htmlFile(body: string, title: string, name: string): Output {
  const html =
    '<!doctype html>\n<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    escapeMarkup(title) +
    '</title><h1>' +
    escapeMarkup(title) +
    '</h1>' +
    body +
    '</html>\n'
  return outputFile(html, name, 'text/html')
}
export function svg(body: string, width: number, height: number, name: string): Output {
  return outputFile(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
    name,
    'image/svg+xml',
    true,
  )
}
export function asJson(value: unknown) {
  return JSON.stringify(value, null, 2)
}

export function operation(
  number: number,
  arabic: string,
  category: Category,
  fields: FieldSpec[],
  run: (inputs: string[]) => Result | Promise<Result>,
  expected: string | RegExp,
  description?: Translation,
): Operation {
  return { number, arabic, category, fields, expected, run: (input) => run(strings(input)), description }
}

export function calculation(
  id: number,
  arabic: string,
  category: Category,
  fields: readonly (readonly [string, string, number])[],
  formula: (...values: number[]) => number | string,
  expected: number | string,
  unit = '',
) {
  return operation(
    id,
    arabic,
    category,
    fields.map(([en, ar, example]) => decimal(pair(en, ar), example)),
    (inputs) => {
      const answer = formula(...inputs.map(number))
      return typeof answer === 'number' ? format(answer) + unit : answer
    },
    typeof expected === 'number' ? format(expected) + unit : expected,
  )
}

export async function execute(definition: Operation, inputs: Input[]): Promise<Output> {
  if (inputs.length !== definition.fields.length) return invalid()
  definition.fields.forEach((field, index) => {
    const value = inputs[index]
    if (field.kind === 'files' || field.kind === 'file') {
      const maximum = field.kind === 'file' ? 1 : 40
      if (
        !Array.isArray(value) ||
        (!field.empty && value.length === 0) ||
        value.length > maximum ||
        value.reduce((size, file) => size + file.size, 0) > 96 * 1024 ** 2
      ) {
        invalid('Choose valid files up to 96 MiB total.', 'اختر ملفات صالحة بحجم إجمالي لا يتجاوز ٩٦ ميبيبايت.')
      }
      return
    }
    if (typeof value !== 'string' || (!field.empty && value.length === 0) || value.length > 500_000) {
      return invalid('Enter valid input up to 500,000 characters.', 'أدخل نصًا صالحًا لا يتجاوز ٥٠٠ ألف محرف.')
    }
    if (field.kind === 'integer') integer(value)
    if (field.kind === 'decimal') number(value)
    if (field.kind === 'choice' && !field.choices?.some((option) => option.value === value)) invalid()
  })
  const result = await definition.run(inputs)
  return typeof result === 'string' ? { text: result } : result
}
