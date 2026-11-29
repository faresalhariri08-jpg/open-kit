import { XMLBuilder, XMLParser, XMLValidator } from 'fast-xml-parser'
import YAML from 'yaml'
import { parse as parseToml, stringify as toToml } from 'smol-toml'
import ipaddr from 'ipaddr.js'
import { formatJson } from '../tools/logic'
import {
  allLines,
  asJson,
  between,
  block,
  choice,
  decimal,
  escapeMarkup,
  format,
  integer,
  invalid,
  itemList,
  number,
  operation,
  outputFile,
  pair,
  text,
  type FieldSpec,
} from './model'

const p = pair
const f = (name: string, ar: string, sample: string, empty = false) => text(p(name, ar), sample, { empty })
const b = (name: string, ar: string, sample: string, empty = false) => block(p(name, ar), sample, empty)
const n = (name: string, ar: string, sample: number, int = false) => decimal(p(name, ar), sample, int)
const json = (sample: string) => b('JSON input', 'مدخل JSON', sample)
const raw = (sample: string) => b('Text input', 'النص المدخل', sample)
const csvInput = (sample: string) => b('CSV data (comma-separated)', 'بيانات CSV (مفصولة بفواصل)', sample)
const dev = (id: number, ar: string, fields: FieldSpec[], run: Parameters<typeof operation>[4], expected: string) =>
  operation(id, ar, 'developer', fields, run, expected)
const net = (id: number, ar: string, fields: FieldSpec[], run: Parameters<typeof operation>[4], expected: string) =>
  operation(id, ar, 'networking', fields, run, expected)
const safeKey = (key: string) => !['__proto__', 'constructor', 'prototype'].includes(key)
const parse = (value: string) => {
  formatJson(value, false)
  return JSON.parse(value) as unknown
}
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Provide a JSON object.', 'أدخل كائن JSON.')
  return value as Record<string, unknown>
}
const typeOf = (value: unknown) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value)
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, next]) => [key, sorted(next)]),
    )
  return value
}
function typesFor(value: unknown): string {
  if (Array.isArray(value)) {
    const types = [...new Set(value.slice(0, 100).map(typesFor))]
    return '(' + (types.join(' | ') || 'unknown') + ')[]'
  }
  if (value && typeof value === 'object')
    return (
      '{ ' +
      Object.entries(value)
        .map(([key, newValue]) => JSON.stringify(key) + ': ' + typesFor(newValue))
        .join('; ') +
      ' }'
    )
  return typeOf(value)
}
function schemaFor(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) {
    const schemas = [...new Set(value.slice(0, 100).map((item) => JSON.stringify(schemaFor(item))))].map((raw) =>
      JSON.parse(raw),
    )
    return { type: 'array', items: schemas.length > 1 ? { anyOf: schemas } : (schemas[0] ?? {}) }
  }
  if (value && typeof value === 'object') {
    return {
      type: 'object',
      properties: Object.fromEntries(Object.entries(value).map(([key, child]) => [key, schemaFor(child)])),
      required: Object.keys(value),
    }
  }
  return { type: typeOf(value) }
}
function xml(value: string) {
  if (/<!DOCTYPE/i.test(value)) invalid('External document types are disabled.', 'أنواع المستندات الخارجية غير مسموحة.')
  if (XMLValidator.validate(value) !== true) invalid('Enter well-formed XML.', 'أدخل XML سليم البنية.')
  return new XMLParser({
    ignoreAttributes: false,
    processEntities: false,
    preserveOrder: true,
    parseTagValue: false,
  }).parse(value)
}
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
function outputCsv(rows: string[][]) {
  return outputFile(csvString(rows), 'data.csv', 'text/csv')
}
function column(header: string[], key: string) {
  const index = header.indexOf(key)
  return index >= 0 ? index : invalid('Column name not found in the header.', 'اسم العمود غير موجود في الرأس.')
}
function htmlUrl(value: string) {
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    invalid('Provide an HTTP(S) URL without credentials.', 'أدخل عنوان HTTP أو HTTPS بلا بيانات اعتماد.')
  return url
}
const encode = (value: string) => new TextEncoder().encode(value)
const decode = (value: Uint8Array) => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(value)
const hex = (buf: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(buf), (byte) => byte.toString(16).padStart(2, '0')).join('')
const baseField = (sample: string) => raw(sample)
const encodingMode = choice(p('Mode', 'الطريقة'), [
  ['encode', 'Encode', 'ترميز'],
  ['decode', 'Decode', 'فك الترميز'],
])
const alpha32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const alpha58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function encode32(value: Uint8Array) {
  let state = 0,
    bits = 0,
    output = ''
  for (const byte of value) {
    state = (state << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      output += alpha32[(state >>> bits) & 31]
    }
  }
  if (bits) output += alpha32[(state << (5 - bits)) & 31]
  return output.padEnd(Math.ceil(output.length / 8) * 8, '=')
}
function decode32(value: string) {
  const normalized = value.trim().toUpperCase().replace(/=+$/, '')
  if (/[^A-Z2-7]/.test(normalized) || [1, 3, 6].includes(normalized.length % 8))
    invalid('Enter valid Base32.', 'أدخل Base32 صالحًا.')
  let state = 0,
    bits = 0
  const output = []
  for (const letter of normalized) {
    state = (state << 5) | alpha32.indexOf(letter)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      output.push((state >>> bits) & 255)
    }
  }
  const bytes = Uint8Array.from(output)
  if (encode32(bytes).replace(/=+$/, '') !== normalized) invalid()
  return bytes
}
function base58(value: string, mode: string) {
  if (value.length > 8192) invalid('Limit Base58 input to 8,192 characters.', 'اقتصر في Base58 على ٨١٩٢ محرفًا.')
  if (mode === 'encode') {
    const bytes = encode(value)
    let n = 0n
    for (const byte of bytes) n = (n << 8n) | BigInt(byte)
    let result = ''
    while (n > 0n) {
      result = alpha58[Number(n % 58n)] + result
      n /= 58n
    }
    const first = bytes.findIndex((byte) => byte !== 0)
    return '1'.repeat(first < 0 ? bytes.length : first) + result
  }
  let n = 0n
  for (const letter of value.trim()) {
    const digit = alpha58.indexOf(letter)
    if (digit < 0) invalid('Enter valid Base58.', 'أدخل Base58 صالحًا.')
    n = n * 58n + BigInt(digit)
  }
  const output = []
  while (n > 0n) {
    output.push(Number(n & 255n))
    n >>= 8n
  }
  return decode(
    new Uint8Array([
      ...(value
        .trim()
        .match(/^1*/)?.[0]
        .split('')
        .map(() => 0) ?? []),
      ...output.reverse(),
    ]),
  )
}
function cmdWord(word: string) {
  return "'" + word.replaceAll("'", "'\\''") + "'"
}
function pathGet(value: unknown, path: string) {
  if (!/^\$(?:(?:\.[a-zA-Z_$][\w$-]*)|\[\d+\])*$/.test(path))
    invalid('Use a single definite path, such as $.users[0].name.', 'استخدم مسارًا محددًا مثل ‎$.users[0].name.')
  let node: unknown = value
  for (const match of path.matchAll(/\.([a-zA-Z_$][\w$-]*)|\[(\d+)\]/g)) {
    const key = match[1] ?? match[2]
    if (!node || typeof node !== 'object' || !Object.hasOwn(node, key))
      invalid('No value at this path.', 'لا توجد قيمة في هذا المسار.')
    node = (node as Record<string, unknown>)[key]
  }
  return asJson(node)
}
function jsonLines(value: string) {
  return allLines(value)
    .map((line, i) => ({ line, i }))
    .filter((entry) => entry.line.trim())
    .map(({ line, i }) => {
      try {
        return parse(line)
      } catch {
        return invalid('Invalid JSON on line ' + (i + 1) + '.', 'JSON غير صالح في السطر ' + (i + 1) + '.')
      }
    })
}
function binaryBase(value: string, base: number) {
  const normalized = value.trim().toLowerCase()
  if (!/^[+-]?[0-9a-z]{1,500}$/.test(normalized)) invalid()
  let result = 0n
  for (const char of normalized.replace(/^[+-]/, '')) {
    const digit = parseInt(char, 36)
    if (digit >= base) invalid('Digit is outside the selected base.', 'الرقم خارج الأساس المختار.')
    result = result * BigInt(base) + BigInt(digit)
  }
  return normalized[0] === '-' ? -result : result
}
function safeHeaderLines(input: string) {
  return itemList(input).map((line) => {
    const index = line.indexOf(':')
    if (index < 1 || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(line.slice(0, index)))
      invalid('Use one Header-Name: value per line.', 'استخدم اسم الرأس: القيمة لكل سطر.')
    return [line.slice(0, index).toLowerCase(), line.slice(index + 1).trim()] as const
  })
}
function ip(value: string) {
  const input = value.trim()
  if (input.includes('%') || !ipaddr.isValid(input)) invalid('Enter a valid IP address.', 'أدخل عنوان IP صالحًا.')
  if (!input.includes(':') && !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(input))
    invalid('Enter four decimal IPv4 octets.', 'أدخل أربعة أجزاء عشرية لعنوان IPv4.')
  return ipaddr.parse(input)
}
function ipBig(addr: ipaddr.IPv4 | ipaddr.IPv6) {
  return addr.toByteArray().reduce((value, byte) => (value << 8n) + BigInt(byte), 0n)
}
function cidr(value: string) {
  const [input, bits, ...rest] = value.trim().split('/')
  if (!/^\d{1,3}$/.test(bits ?? '') || rest.length)
    invalid('Use address/prefix notation.', 'استخدم صيغة العنوان/البادئة.')
  const address = ip(input)
  const size = address.kind() === 'ipv4' ? 32 : 128
  const suffix = BigInt(size - between(integer(bits), 0, size))
  const start = (ipBig(address) >> suffix) << suffix
  const stop = start + (1n << suffix) - 1n
  return { size, start, stop, prefix: Number(bits) }
}
function stringifyIP(value: bigint, bits: number) {
  return ipaddr
    .fromByteArray(Array.from({ length: bits / 8 }, (_, i) => Number((value >> BigInt(bits - 8 - i * 8)) & 255n)))
    .toString()
}
const urlField = (sample: string) => f('HTTP(S) URL', 'رابط HTTP أو HTTPS', sample)

export const operations = [
  dev(327, 'تصغير JSON', [json('{ "ok": true }')], ([input]) => formatJson(input, false), '{"ok":true}'),
  dev(
    328,
    'التحقق من بناء JSON',
    [json('{"ok":true}')],
    ([input]) => {
      formatJson(input, false)
      return 'Valid JSON'
    },
    'Valid JSON',
  ),
  dev(
    330,
    'إنشاء مخطط JSON من مثال',
    [json('32')],
    ([input]) => asJson(schemaFor(parse(input))),
    '{\n  "type": "number"\n}',
  ),
  dev(
    331,
    'استعلام JSONPath لمفتاح محدد',
    [json('{"users":[{"name":"Ada"}]}'), f('JSONPath', 'مسار JSONPath', '$.users[0].name')],
    ([input, path]) => pathGet(parse(input), path),
    '"Ada"',
  ),
  dev(
    332,
    'استعراض شجرة JSON',
    [json('{"x":[5]}')],
    ([input]) => {
      const rows: string[] = []
      function walk(value: unknown, previous: string) {
        if (rows.length >= 20_000) invalid('The JSON tree exceeds 20,000 items.', 'تتجاوز شجرة JSON عشرين ألف عنصر.')
        rows.push(previous + '\t' + typeOf(value) + (value && typeof value === 'object' ? '' : '\t' + asJson(value)))
        if (value && typeof value === 'object')
          for (const [key, child] of Object.entries(value))
            walk(child, previous + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1'))
      }
      walk(parse(input), '$')
      return rows.join('\n')
    },
    '$\tobject\n$/x\tarray\n$/x/0\tnumber\t5',
  ),
  dev(
    333,
    'ترتيب مفاتيح JSON',
    [json('{"b":2,"a":1}')],
    ([input]) => asJson(sorted(parse(input))),
    '{\n  "a": 1,\n  "b": 2\n}',
  ),
  dev(
    334,
    'دمج كائنات JSON',
    [json('{"a":1}'), json('{"b":2}')],
    ([a, b]) => asJson({ ...object(parse(a)), ...object(parse(b)) }),
    '{\n  "a": 1,\n  "b": 2\n}',
  ),
  dev(
    336,
    'مقارنة بنية JSON',
    [json('{"value":1}'), json('{"value":"1"}')],
    ([a, b]) => {
      const results: string[] = []
      function compare(left: unknown, right: unknown, path: string) {
        const x = typeOf(left),
          y = typeOf(right)
        if (x !== y) {
          results.push(path + ': ' + x + ' → ' + y)
          return
        }
        if (left && right && typeof left === 'object' && typeof right === 'object') {
          const aa = left as Record<string, unknown>,
            bb = right as Record<string, unknown>
          for (const key of new Set([...Object.keys(aa), ...Object.keys(bb)])) {
            const sub = path + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1')
            if (!Object.hasOwn(aa, key)) results.push(sub + ': added')
            else if (!Object.hasOwn(bb, key)) results.push(sub + ': removed')
            else compare(aa[key], bb[key], sub)
          }
        }
      }
      compare(parse(a), parse(b), '$')
      return results.join('\n') || 'Same structure'
    },
    '$/value: number → string',
  ),
  dev(
    337,
    'توليد أنواع TypeScript من JSON',
    [json('{"enabled":true}')],
    ([input]) => 'type Root = ' + typesFor(parse(input)) + ';',
    'type Root = { "enabled": boolean };',
  ),
  dev(
    338,
    'التحقق من JSON Lines',
    [raw('{"a":1}\n{"a":2}')],
    ([input]) => jsonLines(input).length + ' valid JSON records',
    '2 valid JSON records',
  ),
  dev(339, 'تحويل JSON Lines إلى مصفوفة JSON', [raw('1\n2')], ([input]) => asJson(jsonLines(input)), '[\n  1,\n  2\n]'),
  dev(
    340,
    'تحويل JSON إلى CSV',
    [json('[{"name":"Ada","score":1},{"name":"Lin","score":2}]')],
    ([input]) => {
      const rows = parse(input)
      if (!Array.isArray(rows) || !rows.length)
        invalid('Provide a nonempty array of objects.', 'أدخل مصفوفة كائنات غير فارغة.')
      const objects = rows.map(object)
      const keys = [...new Set(objects.flatMap((row) => Object.keys(row)))]
      return outputCsv([
        keys,
        ...objects.map((row) =>
          keys.map((key) =>
            !Object.hasOwn(row, key) || row[key] === null
              ? ''
              : typeof row[key] === 'object'
                ? JSON.stringify(row[key])
                : String(row[key]),
          ),
        ),
      ])
    },
    'name,score\nAda,1\nLin,2',
  ),
  dev(
    342,
    'تحويل JSON إلى YAML',
    [json('{"name":"Open Kit"}')],
    ([input]) => outputFile(YAML.stringify(parse(input)), 'data.yaml', 'text/yaml'),
    'name: Open Kit\n',
  ),
  dev(
    343,
    'تحويل JSON إلى TOML',
    [json('{"name":"Open Kit"}')],
    ([input]) => outputFile(toToml(object(parse(input))), 'data.toml', 'application/toml'),
    'name = "Open Kit"\n',
  ),
  dev(
    344,
    'تنسيق XML',
    [raw('<x><y>1</y></x>')],
    ([input]) => {
      const formatter = new XMLBuilder({
        ignoreAttributes: false,
        processEntities: false,
        preserveOrder: true,
        format: true,
        suppressEmptyNode: true,
        indentBy: '  ',
      })
      return formatter.build(xml(input)).trim()
    },
    '<x>\n  <y>1</y>\n</x>',
  ),
  dev(
    345,
    'التحقق من بناء XML',
    [raw('<x/>')],
    ([input]) => {
      xml(input)
      return 'Valid XML'
    },
    'Valid XML',
  ),
  dev(
    347,
    'تنسيق YAML والتحقق منه',
    [raw('x: [1, 2]')],
    ([input]) => {
      const parsed = YAML.parseDocument(input)
      if (parsed.errors.length) invalid(parsed.errors[0].message, 'صيغة YAML غير صالحة.')
      parsed.toJS({ maxAliasCount: 20 })
      return parsed.toString()
    },
    'x: [ 1, 2 ]\n',
  ),
  dev(348, 'تنسيق TOML والتحقق منه', [raw('x=1')], ([input]) => toToml(parseToml(input)), 'x = 1\n'),
  dev(
    351,
    'اكتشاف فاصل CSV واقتباساته',
    [raw('name;age\n"Ada";28')],
    ([input]) => {
      const result = [
        [',', 'Comma'],
        [';', 'Semicolon'],
        ['\t', 'Tab'],
        ['|', 'Pipe'],
      ]
        .flatMap(([separator, label]) => {
          try {
            const data = csv(input, separator)
            const width = data[0].length
            return data.every((row) => row.length === width) ? [{ label, width }] : []
          } catch {
            return []
          }
        })
        .sort((a, b) => b.width - a.width)
      if (!result.length || result[0].width < 2)
        invalid('No consistent multi-column delimiter found.', 'لم يُعثر على فاصل متسق يفصل عدة أعمدة.')
      return (
        result[0].label +
        '\nColumns: ' +
        result[0].width +
        '\nQuote marks present: ' +
        (input.includes('"') ? 'Yes' : 'No')
      )
    },
    'Semicolon\nColumns: 2\nQuote marks present: Yes',
  ),
  dev(
    352,
    'التحقق من صحة CSV',
    [csvInput('name,age\nAda,28')],
    ([input]) => {
      const data = rectangular(input)
      return data.length - 1 + ' data rows · ' + data[0].length + ' columns'
    },
    '1 data rows · 2 columns',
  ),
  dev(
    353,
    'تحويل CSV وTSV',
    [
      raw('name,age\nAda,28'),
      choice(p('Direction', 'الاتجاه'), [
        ['csv', 'CSV → TSV', 'CSV ← TSV'],
        ['tsv', 'TSV → CSV', 'TSV ← CSV'],
      ]),
    ],
    ([input, mode]) =>
      mode === 'csv'
        ? outputFile(csvString(csv(input), '\t'), 'data.tsv', 'text/tab-separated-values')
        : outputCsv(csv(input, '\t')),
    'name\tage\nAda\t28',
  ),
  dev(
    356,
    'إعادة تحديد وترتيب أعمدة CSV',
    [
      csvInput('name,age\nAda,28'),
      f('Keep columns in this comma-separated order', 'الأعمدة المطلوبة بالترتيب', 'age,name'),
    ],
    ([input, fields]) => {
      const rows = rectangular(input)
      const order = csv(fields)[0].map((key) => column(rows[0], key.trim()))
      if (new Set(order).size !== order.length) invalid()
      return outputCsv(rows.map((row) => order.map((i) => row[i])))
    },
    'age,name\n28,Ada',
  ),
  dev(
    357,
    'تصفية صفوف CSV حسب قيمة',
    [
      csvInput('name,status\nAda,done\nLin,open'),
      f('Column', 'العمود', 'status'),
      f('Exact value', 'القيمة المطابقة', 'open', true),
    ],
    ([input, key, match]) => {
      const [header, ...rows] = rectangular(input)
      const i = column(header, key)
      return outputCsv([header, ...rows.filter((row) => row[i] === match)])
    },
    'name,status\nLin,open',
  ),
  dev(
    358,
    'فرز CSV بأعمدة متعددة',
    [
      csvInput('id,group\n2,A\n1,A\n5,B'),
      f('Sort columns (comma-separated, - for descending)', 'أعمدة الفرز (مفصولة بفواصل، - تنازلي)', 'group,id'),
    ],
    ([input, keys]) => {
      const [header, ...rows] = rectangular(input)
      const order = keys.split(',').map((key) => {
        const name = key.trim(),
          sign = name.startsWith('-') ? -1 : 1
        return [column(header, sign < 0 ? name.slice(1) : name), sign]
      })
      const compare = new Intl.Collator(undefined, { numeric: true }).compare
      return outputCsv([
        header,
        ...rows.sort((a, b) =>
          order.reduce((previous, [index, sign]) => previous || sign * compare(a[index], b[index]), 0),
        ),
      ])
    },
    'id,group\n1,A\n2,A\n5,B',
  ),
  dev(
    359,
    'إزالة الصفوف المكررة من CSV',
    [csvInput('a,b\n1,2\n1,2\n3,4')],
    ([input]) => {
      const [head, ...rows] = rectangular(input)
      return outputCsv([head, ...new Map(rows.map((row) => [JSON.stringify(row), row])).values()])
    },
    'a,b\n1,2\n3,4',
  ),
  dev(
    360,
    'إعادة تسمية رؤوس CSV',
    [csvInput('a,b\n1,2'), f('Old column name', 'اسم العمود القديم', 'a'), f('New name', 'الاسم الجديد', 'score')],
    ([input, old, next]) => {
      const [header, ...rows] = rectangular(input)
      if (header.includes(next) && old !== next)
        invalid('The new column name already exists.', 'اسم العمود الجديد موجود بالفعل.')
      header[column(header, old)] = next
      return outputCsv([header, ...rows])
    },
    'score,b\n1,2',
  ),
  dev(
    361,
    'تقسيم عمود CSV بفاصل',
    [csvInput('person\nAda|Lovelace'), f('Column', 'العمود', 'person'), f('Cell delimiter', 'فاصل الخلية', '|')],
    ([input, key, delimiter]) => {
      const [head, ...rows] = rectangular(input)
      const index = column(head, key)
      const data = rows.map((row) => row[index].split(delimiter))
      const count = Math.max(1, ...data.map((row) => row.length))
      if (count > 64 || count * rows.length > 200_000) invalid()
      const columns = Array.from({ length: count }, (_, i) => key + '_' + (i + 1))
      return outputCsv([
        [...head, ...columns],
        ...rows.map((row, i) => [...row, ...columns.map((_, j) => data[i][j] ?? '')]),
      ])
    },
    'person,person_1,person_2\nAda|Lovelace,Ada,Lovelace',
  ),
  dev(
    362,
    'دمج أعمدة CSV',
    [
      csvInput('first,last\nAda,Lovelace'),
      f('Column names', 'أسماء الأعمدة', 'first,last'),
      f('Separator', 'الفاصل', ' ', true),
      f('Output column name', 'اسم العمود الجديد', 'full'),
    ],
    ([input, keys, delimiter, name]) => {
      const [header, ...rows] = rectangular(input)
      const order = keys.split(',').map((key) => column(header, key.trim()))
      if (header.includes(name)) invalid()
      return outputCsv([
        [...header, name],
        ...rows.map((row) => [...row, order.map((index) => row[index]).join(delimiter)]),
      ])
    },
    'first,last,full\nAda,Lovelace,Ada Lovelace',
  ),
  dev(
    363,
    'تحليل أنواع أعمدة CSV',
    [csvInput('name,score\nAda,30\nLin,35')],
    ([input]) => {
      const [header, ...data] = rectangular(input)
      return header
        .map((key, index) => {
          const rows = data.map((row) => row[index].trim()).filter(Boolean)
          const kind = !rows.length
            ? 'empty'
            : rows.every((cell) => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(cell))
              ? 'numeric'
              : rows.every((cell) => /^(true|false)$/i.test(cell))
                ? 'boolean'
                : rows.every((cell) => /^\d{4}-\d\d-\d\d$/.test(cell))
                  ? 'date-like'
                  : 'text'
          return key + '\t' + kind + '\t' + rows.length + '/' + data.length
        })
        .join('\n')
    },
    'name\ttext\t2/2\nscore\tnumeric\t2/2',
  ),
  dev(
    364,
    'تقرير القيم الناقصة في CSV',
    [csvInput('name,year\nAda,\n,1843\nLin,2026')],
    ([input]) => {
      const [header, ...rows] = rectangular(input)
      return header
        .map((key, i) => key + '\t' + (rows.flatMap((row, j) => (row[i].trim() ? [] : [j + 2])).join(', ') || '—'))
        .join('\n')
    },
    'name\t3\nyear\t2',
  ),
  dev(
    365,
    'تبديل صفوف وأعمدة CSV',
    [csvInput('A,B,C\n1,2,3')],
    ([input]) => {
      const data = rectangular(input)
      return outputCsv(data[0].map((_, index) => data.map((row) => row[index])))
    },
    'A,1\nB,2\nC,3',
  ),
  dev(
    366,
    'إنشاء جدول محوري من CSV',
    [
      csvInput('team,quarter,amount\nA,Q1,2\nA,Q2,5\nA,Q1,3'),
      f('Row key', 'مفتاح الصف', 'team'),
      f('Column key', 'مفتاح العمود', 'quarter'),
      f('Numeric values to sum', 'عمود القيم الرقمية المجمّعة', 'amount'),
    ],
    ([input, rowKey, colKey, valueKey]) => {
      const [head, ...rows] = rectangular(input)
      const r = column(head, rowKey),
        c = column(head, colKey),
        v = column(head, valueKey)
      const cols = [...new Set(rows.map((row) => row[c]))]
      const oldRows = new Map<string, Map<string, number>>()
      for (const row of rows) {
        const data = oldRows.get(row[r]) ?? new Map<string, number>()
        data.set(row[c], (data.get(row[c]) ?? 0) + number(row[v]))
        oldRows.set(row[r], data)
      }
      if (oldRows.size * cols.length > 200_000) invalid()
      return outputCsv([
        [rowKey, ...cols],
        ...[...oldRows].map(([key, values]) => [key, ...cols.map((col) => format(values.get(col) ?? 0))]),
      ])
    },
    'team,Q1,Q2\nA,5,5',
  ),
  dev(
    367,
    'تحويل CSV من جدول عريض إلى طويل',
    [csvInput('name,jan,feb\nAda,2,3'), f('Identifier column', 'عمود المعرّف', 'name')],
    ([input, key]) => {
      const [head, ...rows] = rectangular(input)
      const index = column(head, key)
      if (rows.length * head.length > 200_000) invalid()
      return outputCsv([
        [key, 'field', 'value'],
        ...rows.flatMap((row) => head.flatMap((field, i) => (i === index ? [] : [[row[index], field, row[i]]]))),
      ])
    },
    'name,field,value\nAda,jan,2\nAda,feb,3',
  ),
  dev(
    368,
    'تجميع CSV بحسب مفتاح وحساب المجاميع',
    [
      csvInput('team,amount\nA,2\nB,3\nA,4'),
      f('Group column', 'عمود المجموعة', 'team'),
      f('Sum column', 'عمود القيم المجمّعة', 'amount'),
    ],
    ([input, group, value]) => {
      const [head, ...rows] = rectangular(input)
      const key = column(head, group),
        measure = column(head, value)
      const sums = new Map<string, { total: number; count: number }>()
      for (const row of rows) {
        const current = sums.get(row[key]) ?? { total: 0, count: 0 }
        current.total += number(row[measure])
        current.count++
        sums.set(row[key], current)
      }
      return outputCsv([
        [group, 'sum', 'count'],
        ...[...sums].map(([key, { total, count }]) => [key, format(total), String(count)]),
      ])
    },
    'team,sum,count\nA,6,2\nB,3,1',
  ),
  dev(
    369,
    'ربط جدولَي CSV بمفتاح',
    [csvInput('id,name\n1,Ada\n2,Lin'), csvInput('id,score\n1,99'), f('Join key', 'مفتاح الربط', 'id')],
    ([left, right, key]) => {
      const [lh, ...ls] = rectangular(left),
        [rh, ...rs] = rectangular(right)
      const l = column(lh, key),
        r = column(rh, key)
      if (new Set(rs.map((row) => row[r])).size !== rs.length)
        invalid('Right table keys must be unique.', 'يجب أن تكون مفاتيح الجدول الأيمن فريدة.')
      const values = new Map(rs.map((row) => [row[r], row.filter((_, i) => i !== r)]))
      const extra = rh.filter((_, i) => i !== r).map((name) => (lh.includes(name) ? 'right_' + name : name))
      return outputCsv([
        [...lh, ...extra],
        ...ls.map((row) => [...row, ...(values.get(row[l]) ?? extra.map(() => ''))]),
      ])
    },
    'id,name,score\n1,Ada,99\n2,Lin,',
  ),
  dev(
    370,
    'إلحاق صفوف ملف CSV بآخر',
    [csvInput('name,score\nAda,95'), csvInput('name,score\nLin,90')],
    ([left, right]) => {
      const first = rectangular(left),
        [header, ...data] = rectangular(right)
      if (JSON.stringify(first[0]) !== JSON.stringify(header))
        invalid('Both headers must match in order.', 'يجب أن تتطابق الرؤوس في الترتيب.')
      return outputCsv([...first, ...data])
    },
    'name,score\nAda,95\nLin,90',
  ),
  dev(
    371,
    'تصفية CSV ضمن مدى رقمي',
    [
      csvInput('a\n1\n4\n7'),
      f('Numeric column', 'العمود الرقمي', 'a'),
      n('Minimum', 'الحد الأدنى', 2),
      n('Maximum', 'الحد الأعلى', 5),
    ],
    ([input, name, min, max]) => {
      const [head, ...rows] = rectangular(input)
      const index = column(head, name),
        a = number(min),
        b = number(max)
      if (a > b) invalid()
      return outputCsv([
        head,
        ...rows.filter((row) => {
          const value = number(row[index])
          return value >= a && value <= b
        }),
      ])
    },
    'a\n4',
  ),
  dev(
    373,
    'تحويل الرقم التسلسلي لتاريخ جدول البيانات',
    [n('Excel date serial (1900 date system)', 'رقم تاريخ Excel (نظام ١٩٠٠)', 25569)],
    ([value]) => {
      const serial = between(number(value), 1, 2_958_465)
      if (serial >= 60 && serial < 61)
        invalid(
          'Serial 60 refers to the fictional Excel date 1900-02-29.',
          'الرقم التسلسلي ٦٠ يشير إلى تاريخ Excel غير الحقيقي ١٩٠٠-٠٢-٢٩.',
        )
      return new Date(Date.UTC(1899, 11, 31) + (serial - (serial >= 61 ? 1 : 0)) * 86_400_000).toISOString()
    },
    '1970-01-01T00:00:00.000Z',
  ),
  dev(
    375,
    'تحويل CSV إلى جدول HTML',
    [csvInput('name,score\nAda,99')],
    ([input]) => {
      const [head, ...rows] = rectangular(input)
      const row = (tag: string, cells: string[]) =>
        '<tr>' + cells.map((cell) => '<' + tag + '>' + escapeMarkup(cell) + '</' + tag + '>').join('') + '</tr>'
      return (
        '<table><thead>' +
        row('th', head) +
        '</thead><tbody>' +
        rows.map((cells) => row('td', cells)).join('') +
        '</tbody></table>'
      )
    },
    '<table><thead><tr><th>name</th><th>score</th></tr></thead><tbody><tr><td>Ada</td><td>99</td></tr></tbody></table>',
  ),
  dev(
    382,
    'ترميز كيانات HTML وفكها',
    [raw('<a> &'), encodingMode],
    ([value, mode]) => {
      if (mode === 'encode') return escapeMarkup(value)
      const names: Record<string, string> = { amp: '&', gt: '>', lt: '<', quot: '"', apos: "'", nbsp: '\u00A0' }
      return value.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{1,12});/gi, (source, key: string) => {
        if (!key.startsWith('#')) return Object.hasOwn(names, key) ? names[key] : source
        const point = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1))
        return point > 0x10ffff || point === 0 || (point >= 0xd800 && point <= 0xdfff)
          ? '\uFFFD'
          : String.fromCodePoint(point)
      })
    },
    '&lt;a&gt; &amp;',
  ),
  dev(
    402,
    'ترميز Base32 وفك ترميزه',
    [baseField('foo'), encodingMode],
    ([input, mode]) => (mode === 'encode' ? encode32(encode(input)) : decode(decode32(input))),
    'MZXW6===',
  ),
  dev(403, 'ترميز Base58 وفك ترميزه', [baseField('a'), encodingMode], ([input, mode]) => base58(input, mode), '2g'),
  dev(
    404,
    'ترميز البايتات ست عشريًا وفكها',
    [baseField('Hi'), encodingMode],
    ([input, mode]) => {
      if (mode === 'encode') return hex(encode(input))
      const normalized = input.replace(/\s/g, '')
      if (!/^(?:[a-f\d]{2})+$/i.test(normalized)) invalid()
      return decode(Uint8Array.from(normalized.match(/../g)!, (byte) => parseInt(byte, 16)))
    },
    '4869',
  ),
  dev(
    405,
    'ترميز النسبة المئوية وفكها',
    [baseField('a b/c'), encodingMode],
    ([input, mode]) => (mode === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input)),
    'a%20b%2Fc',
  ),
  dev(
    407,
    'إنشاء HMAC والتحقق منه',
    [
      raw('The quick brown fox jumps over the lazy dog'),
      f('Secret key', 'المفتاح السري', 'key'),
      f('Expected hex (optional)', 'الرمز الست عشري المتوقع (اختياري)', '', true),
    ],
    async ([input, key, expected]) => {
      const handle = await crypto.subtle.importKey('raw', encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, [
        'sign',
        'verify',
      ])
      if (expected) {
        if (!/^[a-f0-9]{64}$/i.test(expected)) invalid()
        return (await crypto.subtle.verify(
          'HMAC',
          handle,
          Uint8Array.from(expected.match(/../g)!, (chunk) => parseInt(chunk, 16)),
          encode(input),
        ))
          ? 'Valid HMAC'
          : 'Invalid HMAC'
      }
      return hex(await crypto.subtle.sign('HMAC', handle, encode(input)))
    },
    'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8',
  ),
  dev(
    408,
    'إنشاء UUID والتحقق منه',
    [
      f(
        'UUID (leave blank to generate)',
        'معرّف UUID (اتركه فارغًا للإنشاء)',
        '550e8400-e29b-41d4-a716-446655440000',
        true,
      ),
    ],
    ([input]) => {
      if (!input.trim()) return crypto.randomUUID()
      const value = input.toLowerCase().trim()
      if (value === '00000000-0000-0000-0000-000000000000') return 'Valid nil UUID'
      if (value === 'ffffffff-ffff-ffff-ffff-ffffffffffff') return 'Valid max UUID'
      const matched = /^[\da-f]{8}-[\da-f]{4}-([1-8])[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.exec(value)
      return matched ? 'Valid UUID v' + matched[1] : 'Invalid UUID'
    },
    'Valid UUID v4',
  ),
  dev(
    412,
    'معالجة المحارف الخاصة في التعابير النمطية',
    [raw('a+b?')],
    ([input]) => input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    'a\\+b\\?',
  ),
  dev(
    415,
    'تحويل أساس الأعداد الصحيحة',
    [
      f('Integer', 'العدد الصحيح', 'ff'),
      n('Source base (2–36)', 'الأساس الأصلي (٢–٣٦)', 16, true),
      n('Target base (2–36)', 'الأساس المستهدف (٢–٣٦)', 2, true),
    ],
    ([input, from, to]) => binaryBase(input, between(integer(from), 2, 36)).toString(between(integer(to), 2, 36)),
    '11111111',
  ),
  dev(
    416,
    'فحص ترميز الأعداد IEEE 754',
    [
      n('Number', 'الرقم', 1.5),
      choice(p('Format', 'الصيغة'), [
        ['64', '64-bit', '٦٤ بت'],
        ['32', '32-bit', '٣٢ بت'],
      ]),
    ],
    ([input, bits]) => {
      const buffer = new DataView(new ArrayBuffer(Number(bits) / 8))
      if (bits === '64') buffer.setFloat64(0, number(input))
      else buffer.setFloat32(0, number(input))
      const raw = new Uint8Array(buffer.buffer)
      const binary = Array.from(raw, (byte) => byte.toString(2).padStart(8, '0')).join('')
      const breakPoint = bits === '64' ? 12 : 9
      return '0x' + hex(raw) + '\n' + binary[0] + ' | ' + binary.slice(1, breakPoint) + ' | ' + binary.slice(breakPoint)
    },
    '0x3ff8000000000000\n0 | 01111111111 | 1000000000000000000000000000000000000000000000000000',
  ),
  dev(
    417,
    'حاسبة أقنعة البت',
    [
      f('Mask A (hex)', 'القناع أ (ست عشري)', 'f0'),
      f('Mask B (hex)', 'القناع ب (ست عشري)', '0f'),
      choice(p('Operation', 'العملية'), [
        ['or', 'OR', 'أو'],
        ['and', 'AND', 'و'],
        ['xor', 'XOR', 'أو حصري'],
      ]),
    ],
    ([a, b, op]) => {
      const left = binaryBase(a, 16),
        right = binaryBase(b, 16)
      if (left < 0n || right < 0n) invalid()
      return '0x' + (op === 'and' ? left & right : op === 'xor' ? left ^ right : left | right).toString(16)
    },
    '0xff',
  ),
  dev(
    418,
    'معاينة تجاوز مدى العدد الصحيح',
    [f('Integer', 'العدد الصحيح', '255'), n('Bit width', 'عدد البتات', 8, true)],
    ([value, bits]) => {
      const width = between(integer(bits), 1, 1024)
      const input = binaryBase(value, 10)
      return 'Unsigned: ' + BigInt.asUintN(width, input) + '\nSigned: ' + BigInt.asIntN(width, input)
    },
    'Unsigned: 255\nSigned: -1',
  ),
  dev(
    419,
    'عكس ترتيب البايتات',
    [f('Hex bytes (one word)', 'بايتات ست عشرية (كلمة واحدة)', 'A1B2C3D4')],
    ([input]) => {
      const v = input.replace(/\s/g, '')
      if (!/^(?:[a-f\d]{2})+$/i.test(v)) invalid()
      return v.match(/../g)!.reverse().join(' ').toUpperCase()
    },
    'D4 C3 B2 A1',
  ),
  dev(
    420,
    'تحليل سلسلة تاريخ JavaScript',
    [f('Date string', 'سلسلة التاريخ', '2026-11-28T14:30:00+03:00')],
    ([input]) => {
      const actual = new Date(input)
      if (!Number.isFinite(+actual))
        invalid('JavaScript could not parse this date.', 'تعذَّر تفسير التاريخ باستخدام JavaScript.')
      return actual.toISOString() + '\n' + actual.getTime() + ' ms since epoch'
    },
    '2026-11-28T11:30:00.000Z\n1795865400000 ms since epoch',
  ),
  dev(
    426,
    'إنشاء طلب HTTP بصيغة cURL',
    [
      urlField('https://example.com/api'),
      choice(
        p('Method', 'الطريقة'),
        ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((method) => [method, method, method]),
      ),
      b('Headers (Name: value)', 'الرؤوس (الاسم: القيمة)', 'Accept: application/json', true),
      b('Request body (optional)', 'المتن (اختياري)', '', true),
    ],
    ([url, method, headers, body]) => {
      const prefix = 'curl --request ' + method + ' ' + cmdWord(htmlUrl(url).href)
      return (
        prefix +
        safeHeaderLines(headers)
          .map(([key, v]) => ' --header ' + cmdWord(key + ': ' + v))
          .join('') +
        (body ? ' --data-binary ' + cmdWord(body) : '')
      )
    },
    "curl --request GET 'https://example.com/api' --header 'accept: application/json'",
  ),
  dev(
    429,
    'تنسيق رؤوس HTTP',
    [raw('Content-Type:  text/plain\nACCEPT: text/*')],
    ([input]) =>
      safeHeaderLines(input)
        .map(([name, value]) => name + ': ' + value)
        .join('\n'),
    'content-type: text/plain\naccept: text/*',
  ),
  dev(
    431,
    'فحص توجيهات التخزين المؤقت HTTP',
    [f('Cache-Control value', 'قيمة Cache-Control', 'public, max-age=3600')],
    ([input]) => {
      const pieces = input
        .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
        .map((item) => item.trim())
        .filter(Boolean)
      return pieces
        .map((item) => {
          const [key, value] = item.split(/=(.*)/s)
          const name = key.toLowerCase()
          if (!/^[\w-]+$/.test(name)) invalid()
          if (
            ['max-age', 's-maxage', 'stale-if-error', 'stale-while-revalidate'].includes(name) &&
            !/^"?\d+"?$/.test(value ?? '')
          ) {
            return name + ': invalid duration'
          }
          return name + '\t' + (value ?? 'enabled')
        })
        .join('\n')
    },
    'public\tenabled\nmax-age\t3600',
  ),
  dev(
    432,
    'توليد رأس Content-Type',
    [f('Media type', 'نوع الوسائط', 'text/plain'), f('Charset (optional)', 'ترميز المحارف (اختياري)', 'utf-8', true)],
    ([kind, charset]) => {
      if (!/^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/.test(kind) || (charset && !/^[\w.-]+$/.test(charset))) invalid()
      return 'Content-Type: ' + kind.toLowerCase() + (charset ? '; charset=' + charset.toLowerCase() : '')
    },
    'Content-Type: text/plain; charset=utf-8',
  ),
  dev(
    435,
    'ترميز رأس مصادقة Basic',
    [f('Username', 'اسم المستخدم', 'Aladdin'), f('Password', 'كلمة المرور', 'open sesame')],
    ([user, pw]) => {
      if (user.includes(':') || /[\r\n]/.test(user + pw)) invalid()
      return (
        'Authorization: Basic ' +
        btoa(Array.from(encode(user + ':' + pw), (byte) => String.fromCharCode(byte)).join(''))
      )
    },
    'Authorization: Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==',
  ),
  dev(
    436,
    'مقارنة قوائم نطاقات OAuth',
    [raw('read write'), raw('openid read')],
    ([a, b]) => {
      const first = new Set(a.trim().split(/\s+/)),
        second = new Set(b.trim().split(/\s+/))
      return (
        'Common: ' +
        [...first].filter((value) => second.has(value)).join(', ') +
        '\nFirst only: ' +
        [...first].filter((value) => !second.has(value)).join(', ') +
        '\nSecond only: ' +
        [...second].filter((value) => !first.has(value)).join(', ')
      )
    },
    'Common: read\nFirst only: write\nSecond only: openid',
  ),
  dev(
    437,
    'فحص مطالبات JWT دون التحقق من توقيعها',
    [raw('eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.')],
    ([input]) => {
      const fields = input.trim().split('.')
      if (fields.length !== 3) invalid('Enter a three-part signed JWT or unsecured JWT.', 'أدخل JWT من ثلاثة أجزاء.')
      const unpack = (value: string) =>
        parse(decode(Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))))
      return asJson({ verified: false, header: unpack(fields[0]), claims: unpack(fields[1]) })
    },
    '{\n  "verified": false,\n  "header": {\n    "alg": "none"\n  },\n  "claims": {\n    "sub": "1"\n  }\n}',
  ),
  dev(
    445,
    'توحيد الطوابع الزمنية في السجلات',
    [raw('2026-11-28T14:00:00+03:00 Test')],
    ([input]) =>
      input.replace(/\b\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)/g, (value) =>
        Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : value,
      ),
    '2026-11-28T11:00:00.000Z Test',
  ),
  dev(
    446,
    'تصفية أسطر السجل',
    [raw('INFO start\nERROR stop'), f('Case-insensitive literal search', 'نص البحث دون تمييز حالة الأحرف', 'error')],
    ([input, term]) =>
      allLines(input)
        .filter((line) => line.toLowerCase().includes(term.toLowerCase()))
        .join('\n'),
    'ERROR stop',
  ),
  dev(
    447,
    'عدّ أحداث السجل المكررة',
    [raw('A\nB\nA')],
    ([input]) => {
      const counts = new Map<string, number>()
      for (const line of itemList(input)) counts.set(line, (counts.get(line) ?? 0) + 1)
      return (
        [...counts]
          .filter(([, count]) => count > 1)
          .map(([event, count]) => count + '\t' + event)
          .join('\n') || 'No duplicate events'
      )
    },
    '2\tA',
  ),
  dev(
    449,
    'تنسيق تتبّع المكدّس',
    [raw('Error: test\n at main (app.js:1:2)')],
    ([input]) =>
      itemList(input)
        .map((line) => (/^(?:at\s|.+@(?:file:|https?:|\/))/.test(line) ? '  ' + line : line))
        .join('\n'),
    'Error: test\n  at main (app.js:1:2)',
  ),
  dev(
    450,
    'استخراج الملف ورقم السطر من تتبّع المكدّس',
    [raw('Error: test\n at main (app.js:1:2)')],
    ([input]) => {
      return (
        [...input.matchAll(/(?:\(|@|\s)([^\s()@]+):(\d+):(\d+)(?=\)|\s|$)/g)]
          .map(([, name, line, col]) => name + '\t' + line + '\t' + col)
          .join('\n') || 'No file locations found'
      )
    },
    'app.js\t1\t2',
  ),
  net(
    451,
    'التحقق من صيغة عنوان IP',
    [f('IP address', 'عنوان IP', '192.0.2.43')],
    ([input]) => {
      try {
        return 'Valid ' + (ip(input).kind() === 'ipv4' ? 'IPv4' : 'IPv6')
      } catch {
        return 'Invalid IP address'
      }
    },
    'Valid IPv4',
  ),
  net(
    453,
    'حاسبة بادئة IPv6',
    [f('IPv6 address/prefix', 'عنوان IPv6 والبادئة', '2001:db8::12/64')],
    ([input]) => {
      const network = cidr(input)
      if (network.size !== 128) invalid()
      return (
        'Network: ' +
        stringifyIP(network.start, 128) +
        '/' +
        network.prefix +
        '\nFirst: ' +
        stringifyIP(network.start, 128) +
        '\nLast: ' +
        stringifyIP(network.stop, 128) +
        '\nAddresses: ' +
        (network.stop - network.start + 1n)
      )
    },
    'Network: 2001:db8::/64\nFirst: 2001:db8::\nLast: 2001:db8::ffff:ffff:ffff:ffff\nAddresses: 18446744073709551616',
  ),
  net(
    455,
    'التحقق من انتماء IP إلى نطاق CIDR',
    [f('IP address', 'عنوان IP', '192.0.2.42'), f('CIDR block', 'نطاق CIDR', '192.0.2.0/24')],
    ([input, range]) => {
      const addr = ip(input),
        network = cidr(range),
        value = ipBig(addr)
      return addr.toByteArray().length * 8 === network.size && value >= network.start && value <= network.stop
        ? 'Inside range'
        : 'Outside range'
    },
    'Inside range',
  ),
  net(
    456,
    'التحقق من تداخل نطاقات IP',
    [
      f('First CIDR block', 'نطاق CIDR الأول', '192.0.2.0/24'),
      f('Second CIDR block', 'نطاق CIDR الثاني', '192.0.2.128/25'),
    ],
    ([first, second]) => {
      const a = cidr(first),
        b = cidr(second)
      if (a.size !== b.size || a.start > b.stop || b.start > a.stop) return 'No overlap'
      const start = a.start > b.start ? a.start : b.start,
        stop = a.stop < b.stop ? a.stop : b.stop
      return stringifyIP(start, a.size) + ' – ' + stringifyIP(stop, a.size)
    },
    '192.0.2.128 – 192.0.2.255',
  ),
  net(
    457,
    'ضغط وتوسيع عناوين IPv6',
    [f('IPv6 address', 'عنوان IPv6', '2001:0db8:0:0:0:0:0:1')],
    ([input]) => {
      const value = ip(input)
      if (value.kind() !== 'ipv6') invalid()
      const address = value as ipaddr.IPv6
      return (
        'Compressed: ' +
        address.toString() +
        '\nExpanded: ' +
        address.parts.map((word) => word.toString(16).padStart(4, '0')).join(':')
      )
    },
    'Compressed: 2001:db8::1\nExpanded: 2001:0db8:0000:0000:0000:0000:0000:0001',
  ),
  net(
    458,
    'تحويل IPv4 إلى عدد صحيح والعكس',
    [f('IPv4 or unsigned decimal', 'عنوان IPv4 أو عدد عشري غير موقّع', '192.0.2.1')],
    ([input]) => {
      if (/^\d+$/.test(input.trim())) return stringifyIP(BigInt(between(integer(input), 0, 2 ** 32 - 1)), 32)
      const addr = ip(input)
      if (addr.kind() !== 'ipv4') invalid()
      return String(ipBig(addr))
    },
    '3221225985',
  ),
  net(
    459,
    'إنشاء اسم DNS العكسي',
    [f('IP address', 'عنوان IP', '192.0.2.53')],
    ([input]) => {
      const value = ip(input)
      return value.kind() === 'ipv4'
        ? value.toByteArray().reverse().join('.') + '.in-addr.arpa.'
        : Array.from(value.toByteArray(), (byte) => byte.toString(16).padStart(2, '0'))
            .join('')
            .split('')
            .reverse()
            .join('.') + '.ip6.arpa.'
    },
    '53.2.0.192.in-addr.arpa.',
  ),
  net(
    466,
    'فرز سجلات MX بالأولوية',
    [raw('20 mail2.example.com.\n10 mail1.example.com.')],
    ([input]) => {
      const records = itemList(input).map((line) => {
        const match = /^(\d{1,5})\s+([\w.-]+)$/.exec(line)
        if (!match) invalid('Use priority and host per line.', 'أدخل الأولوية والمضيف في كل سطر.')
        return { order: between(integer(match[1]), 0, 65535), host: match[2] }
      })
      return records
        .sort((a, b) => a.order - b.order)
        .map((entry) => entry.order + ' ' + entry.host)
        .join('\n')
    },
    '10 mail1.example.com.\n20 mail2.example.com.',
  ),
  net(
    467,
    'تنسيق عنوان MAC',
    [f('MAC address', 'عنوان MAC', '0011.22ab.3344')],
    ([input]) => {
      const raw = input.replace(/[:.\-\s]/g, '')
      if (!/^[a-f\d]{12}$/i.test(raw)) invalid('Enter a 48-bit MAC address.', 'أدخل عنوان MAC بطول ٤٨ بت.')
      return raw.toUpperCase().match(/../g)!.join(':')
    },
    '00:11:22:AB:33:44',
  ),
  net(
    469,
    'تحليل مكوّنات الرابط',
    [urlField('https://example.com:8080/x?q=1#y')],
    ([input]) => {
      const url = htmlUrl(input)
      return (
        'Scheme: ' +
        url.protocol.slice(0, -1) +
        '\nHost: ' +
        url.hostname +
        '\nPort: ' +
        (url.port || 'default') +
        '\nPath: ' +
        url.pathname +
        '\nQuery: ' +
        (url.search.slice(1) || '—') +
        '\nFragment: ' +
        (url.hash.slice(1) || '—')
      )
    },
    'Scheme: https\nHost: example.com\nPort: 8080\nPath: /x\nQuery: q=1\nFragment: y',
  ),
  net(
    470,
    'تحرير معلمات الاستعلام في رابط',
    [
      urlField('https://example.com/?q=one'),
      f('Key', 'المفتاح', 'q'),
      f('New value', 'القيمة الجديدة', 'hello world', true),
      choice(p('Action', 'الإجراء'), [
        ['set', 'Set', 'تعيين'],
        ['add', 'Append', 'إلحاق'],
        ['remove', 'Remove', 'حذف'],
      ]),
    ],
    ([input, key, value, mode]) => {
      const url = htmlUrl(input)
      if (mode === 'remove') url.searchParams.delete(key)
      else if (mode === 'add') url.searchParams.append(key, value)
      else url.searchParams.set(key, value)
      return url.href
    },
    'https://example.com/?q=hello+world',
  ),
  net(
    471,
    'توحيد صيغة الرابط',
    [urlField('HTTPS://EXAMPLE.COM:443/a/../b?a=1')],
    ([input]) => htmlUrl(input).href,
    'https://example.com/b?a=1',
  ),
  net(
    472,
    'حل المسار النسبي من عنوان أساسي',
    [urlField('https://example.com/a/b/'), f('Relative URL', 'العنوان النسبي', '../c')],
    ([basis, path]) => htmlUrl(new URL(path, htmlUrl(basis)).href).href,
    'https://example.com/a/c',
  ),
  net(
    473,
    'استخراج أسماء النطاقات الفريدة من روابط',
    [raw('https://example.com/a\nhttps://example.com/b\nhttps://tools.example.org')],
    ([input]) => [...new Set(itemList(input).map((value) => htmlUrl(value).hostname))].sort().join('\n'),
    'example.com\ntools.example.org',
  ),
  net(
    474,
    'إنشاء قاعدة إعادة توجيه',
    [
      f('Old path', 'المسار القديم', '/old'),
      f('New path or URL', 'المسار أو الرابط الجديد', '/new'),
      choice(p('Status', 'الحالة'), [
        ['301', '301 Permanent', '٣٠١ دائم'],
        ['302', '302 Temporary', '٣٠٢ مؤقت'],
      ]),
    ],
    ([a, b, status]) => {
      if (!/^\/(?!\/)[^\s]*$/.test(a) || !(/^\/(?!\/)[^\s]*$/.test(b) || (b.includes('://') && htmlUrl(b)))) invalid()
      return a + ' ' + b + ' ' + status
    },
    '/old /new 301',
  ),
  net(
    475,
    'تحويل النطاق الدولي إلى Punycode',
    [f('Internationalized hostname', 'اسم المضيف الدولي', 'münchen.de')],
    ([input]) => {
      if (/[/@:#?\s]/.test(input)) invalid('Enter a hostname only.', 'أدخل اسم المضيف فقط.')
      return htmlUrl('https://' + input).hostname
    },
    'xn--mnchen-3ya.de',
  ),
]
