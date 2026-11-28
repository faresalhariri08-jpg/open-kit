import { Validator, type Schema } from '@cfworker/json-schema'
import { DOMParser } from '@xmldom/xmldom'
import { CronExpressionParser } from 'cron-parser'
import { selectAll } from 'css-select'
import { generate as cssOutput, parse as cssParse, walk as cssWalk } from 'css-tree'
import { applyPatch, createPatch } from 'diff'
import jsonPatch from 'fast-json-patch'
import { buildSchema, parse as parseGraphql, print, validate } from 'graphql'
import { parseDocument } from 'htmlparser2'
import { getReasonPhrase } from 'http-status-codes'
import ignore from 'ignore'
import { marked } from 'marked'
import mime from 'mime-db'
import { parseFragment, serialize, type DefaultTreeAdapterTypes } from 'parse5'
import picomatch from 'picomatch'
import { calculate as specificity } from 'specificity'
import { format as sql } from 'sql-formatter'
import Turndown from 'turndown'
import xpath from 'xpath'
import ipaddr from 'ipaddr.js'
import {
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
  svg,
  text,
  type FieldSpec,
} from './model'

const p = pair
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const b = (en: string, ar: string, sample: string, empty = false) => block(p(en, ar), sample, empty)
const n = (en: string, ar: string, sample: number, int = false) => decimal(p(en, ar), sample, int)
const raw = (sample: string) => b('Paste input', 'ألصق المدخل', sample)
const json = (sample: string) => b('JSON input', 'مدخل JSON', sample)
const web = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  fn: Parameters<typeof operation>[4],
  expected: string | RegExp,
) => operation(id, ar, 'developer', fields, fn, expected)
const net = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  fn: Parameters<typeof operation>[4],
  expected: string | RegExp,
) => operation(id, ar, 'networking', fields, fn, expected)
function object(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Use a JSON object.', 'استخدم كائن JSON.')
  return value as Record<string, unknown>
}
function jsonObj(value: string) {
  return object(JSON.parse(value))
}
function mayObject(value: unknown) {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}
function url(value: string) {
  const parsed = new URL(value)
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password)
    invalid('Enter HTTP(S) without credentials.', 'أدخل رابط HTTP أو HTTPS دون بيانات اعتماد.')
  return parsed
}
function xml(value: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(value) || value.length > 250000)
    invalid('Use XML without DTD or entity declarations.', 'استخدم XML دون تعريف DTD أو كيانات.')
  return new DOMParser({ onError: () => invalid('Malformed XML.', 'XML غير سليم.') }).parseFromString(
    value,
    'application/xml',
  )
}
function safeMarkup(source: string) {
  type Node = DefaultTreeAdapterTypes.Node
  const fragment = parseFragment(source)
  const allowed = new Set([
    'a',
    'abbr',
    'b',
    'blockquote',
    'br',
    'caption',
    'code',
    'dd',
    'del',
    'div',
    'dl',
    'dt',
    'em',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'hr',
    'i',
    'kbd',
    'li',
    'mark',
    'ol',
    'p',
    'pre',
    's',
    'small',
    'span',
    'strong',
    'sub',
    'sup',
    'table',
    'tbody',
    'td',
    'th',
    'thead',
    'tr',
    'ul',
  ])
  const pending: Node[] = [fragment]
  while (pending.length) {
    const node = pending.pop()!
    if ('tagName' in node)
      node.attrs = node.attrs.filter(
        ({ name, value }) =>
          name === 'title' ||
          name === 'lang' ||
          (node.tagName === 'a' && name === 'href' && /^(https?:\/\/|mailto:|\/[^/]|#)/i.test(value)),
      )
    if ('childNodes' in node) {
      node.childNodes = node.childNodes.filter((child) => !('tagName' in child) || allowed.has(child.tagName))
      for (const child of node.childNodes) pending.push(child)
    }
  }
  return serialize(fragment)
}
function protocolHeaders(value: string) {
  return itemList(value).map((line) => {
    const split = line.indexOf(':')
    const name = line.slice(0, split).trim()
    if (split < 1 || !/^[!#$%&'*+.^_`|~\da-z-]+$/i.test(name))
      invalid('Use one Name: value header per line.', 'استخدم رأسًا بصيغة الاسم: القيمة لكل سطر.')
    return [name, line.slice(split + 1).trim()] as const
  })
}
const escapeShell = (word: string) => "'" + word.replaceAll("'", "'\\''") + "'"
function shellTokens(command: string) {
  const output: string[] = []
  let inside = '',
    value = '',
    started = false
  for (let i = 0; i < command.length; i++) {
    const char = command[i]
    if (char === '\\' && inside !== "'") {
      if (!command[i + 1]) invalid()
      if (command[i + 1] === '\n') {
        i++
        continue
      }
      value += command[++i]
      started = true
    } else if (char === inside) {
      inside = ''
    } else if (!inside && (char === "'" || char === '"')) {
      inside = char
      started = true
    } else if (!inside && /\s/.test(char)) {
      if (started) {
        output.push(value)
        value = ''
        started = false
      }
    } else {
      if (!inside && /[;|&<>]/.test(char))
        invalid(
          'Use one literal cURL command without shell operators.',
          'استخدم أمر cURL حرفيًا واحدًا دون معاملات shell.',
        )
      value += char
      started = true
    }
  }
  if (inside) invalid('Close quotation marks in the command.', 'أغلق علامات الاقتباس في الأمر.')
  if (started) output.push(value)
  return output
}
function parsedCurl(value: string) {
  const [cmd, ...args] = shellTokens(value)
  if (cmd !== 'curl' || args.length > 90) invalid('Paste one cURL command.', 'ألصق أمر cURL واحدًا.')
  let target = '',
    method = '',
    data: string | undefined
  const headers: Record<string, string> = Object.create(null)
  for (let i = 0; i < args.length; i++) {
    const flag = args[i]
    if (['-X', '--request'].includes(flag)) method = args[++i]
    else if (['--url'].includes(flag)) target = args[++i]
    else if (['-H', '--header'].includes(flag)) {
      const [[key, v]] = protocolHeaders(args[++i] ?? '')
      headers[key] = v
    } else if (['-d', '--data', '--data-raw', '--data-binary'].includes(flag)) {
      data = args[++i]
      if (data?.startsWith('@') && flag !== '--data-raw')
        invalid('File references are not imported. Paste data inline.', 'ألصق البيانات بدل مراجع الملفات.')
    } else if (!flag.startsWith('-') && !target) target = flag
    else if (!['-s', '--silent', '-S', '--show-error', '-L', '--location'].includes(flag))
      invalid('Unsupported cURL flag: ' + flag, 'خيار cURL غير مدعوم: ' + flag)
  }
  const verb = method || (data !== undefined ? 'POST' : 'GET')
  if (!/^[A-Z]+$/.test(verb)) invalid()
  return { target: url(target).href, method: verb, headers, data }
}
const utf8 = new TextEncoder()
function unbase64(value: string) {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) invalid()
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0))
}
function pathFile(value: string) {
  if (!value || value.startsWith('/') || value.split('/').includes('..') || value.includes('\\'))
    invalid('Use repository-relative paths.', 'استخدم مسارات نسبية داخل المستودع.')
  return value
}
function reqHar(value: string) {
  const log = mayObject(jsonObj(value).log)
  if (!Array.isArray(log.entries) || log.entries.length > 5000) invalid()
  return log.entries.map(mayObject)
}
function hosts(source: string) {
  return itemList(source).map((value) => {
    const parsed = url(value)
    return parsed.hostname.toLowerCase()
  })
}
function subnetInput(input: string) {
  const [source, prefix, ...extra] = input.split('/')
  if (!/^\d{1,3}$/.test(prefix ?? '') || extra.length || !ipaddr.isValid(source)) invalid()
  const buf = ipaddr.parse(source).toByteArray(),
    size = buf.length * 8,
    bits = between(integer(prefix), 0, size)
  const value = buf.reduce((state, byte) => (state << 8n) + BigInt(byte), 0n)
  const host = BigInt(size - bits),
    start = (value >> host) << host
  return { size, bits, start }
}
function ipText(value: bigint, size: number) {
  return ipaddr
    .fromByteArray(Array.from({ length: size / 8 }, (_, i) => Number((value >> BigInt(size - 8 - 8 * i)) & 255n)))
    .toString()
}
function nextULID(date: number) {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
  let combined =
    (BigInt(date) << 80n) +
    crypto.getRandomValues(new Uint8Array(10)).reduce((acc, value) => (acc << 8n) + BigInt(value), 0n)
  let result = ''
  for (let i = 0; i < 26; i++) {
    result = alphabet[Number(combined & 31n)] + result
    combined >>= 5n
  }
  return result
}
const vSchema = 'type Query { hello: String }'
const jsType = f('Format mode', 'وضع التنسيق', '')
const zoneKey = f('Time zone (IANA)', 'المنطقة الزمنية (IANA)', 'UTC')

export const operations = [
  web(
    318,
    'استعراض وحدات ذاكرة الترجمة TMX',
    [
      raw(
        '<tmx version="1.4"><body><tu><tuv xml:lang="en"><seg>Hello</seg></tuv><tuv xml:lang="ar"><seg>مرحبًا</seg></tuv></tu></body></tmx>',
      ),
    ],
    ([value]) => {
      const document = xml(value)
      if (document.documentElement?.localName !== 'tmx') invalid()
      const units = Array.from(document.getElementsByTagName('tu'))
      if (units.length > 5000) invalid()
      return (
        units
          .map((node) =>
            Array.from(node.getElementsByTagName('tuv'))
              .map((item) => {
                return (
                  (item.getAttribute('xml:lang') || item.getAttribute('lang') || '—') +
                  ': ' +
                  (item.getElementsByTagName('seg')[0]?.textContent ?? '')
                )
              })
              .join('\t'),
          )
          .join('\n') || 'No translation units'
      )
    },
    'en: Hello\tar: مرحبًا',
  ),
  web(
    329,
    'التحقق من JSON وفق مخطط JSON',
    [json('{"id":4}'), json('{"type":"object","required":["id"],"properties":{"id":{"type":"integer"}}}')],
    ([value, rawSchema]) => {
      const schema = JSON.parse(rawSchema) as Schema
      if (typeof schema !== 'boolean' && (!schema || typeof schema !== 'object' || Array.isArray(schema))) invalid()
      const validator = new Validator(schema)
      const result = validator.validate(JSON.parse(value))
      return result.valid
        ? 'Valid against the schema'
        : result.errors
            .slice(0, 100)
            .map((error) => error.instanceLocation + ' · ' + error.error)
            .join('\n')
    },
    'Valid against the schema',
  ),
  web(
    335,
    'معاينة تطبيق رقعة JSON',
    [json('{"item":"old"}'), json('[{"op":"replace","path":"/item","value":"new"}]')],
    ([source, changes]) => {
      const operations = JSON.parse(changes)
      if (!Array.isArray(operations) || operations.length > 3000) invalid()
      return asJson(jsonPatch.applyPatch(JSON.parse(source), operations, true, false, true).newDocument)
    },
    '{\n  "item": "new"\n}',
  ),
  web(
    341,
    'تحويل JSON إلى XML منظم',
    [json('{"item":"Open Kit","count":2}')],
    ([source]) => {
      function convert(value: unknown, name: string, depth: number): string {
        if (depth > 50 || !/^[A-Za-z_][\w.-]*$/.test(name))
          invalid('Use valid XML element names and at most 50 levels.', 'استخدم أسماء عناصر XML صالحة وحتى ٥٠ مستوى.')
        if (value === null) return '<' + name + '/>'
        if (Array.isArray(value))
          return '<' + name + '>' + value.map((item) => convert(item, 'item', depth + 1)).join('') + '</' + name + '>'
        const content =
          typeof value === 'object'
            ? Object.entries(value)
                .map(([key, val]) => convert(val, key, depth + 1))
                .join('')
            : escapeMarkup(String(value))
        return '<' + name + '>' + content + '</' + name + '>'
      }
      return outputFile(
        '<?xml version="1.0" encoding="UTF-8"?>\n' + convert(JSON.parse(source), 'root', 0),
        'data.xml',
        'application/xml',
      )
    },
    '<?xml version="1.0" encoding="UTF-8"?>\n<root><item>Open Kit</item><count>2</count></root>',
  ),
  web(
    346,
    'تنفيذ استعلام XPath على XML',
    [raw('<root><item>A</item><item>B</item></root>'), f('XPath expression', 'تعبير XPath', '//item[2]/text()')],
    ([value, path]) => {
      if (path.length > 500) invalid()
      const document = xml(value)
      const found = xpath.select(path, document as unknown as Node)
      return Array.isArray(found)
        ? found.map((node) => node.nodeValue ?? node.toString()).join('\n') || 'No matches'
        : String(found)
    },
    'B',
  ),
  web(
    349,
    'تحرير قيمة في ملف INI',
    [
      raw('[app]\ncolor=dark'),
      f('Section', 'القسم', 'app'),
      f('Key', 'المفتاح', 'color'),
      f('Value', 'القيمة', 'light', true),
    ],
    ([input, section, key, value]) => {
      if (!/^[\w .-]{1,100}$/.test(section) || !/^[\w.-]{1,80}$/.test(key) || /[\r\n]/.test(value)) invalid()
      const out = input.replace(/\r\n/g, '\n').split('\n')
      const start = out.findIndex((line) => line.trim() === '[' + section + ']')
      if (start < 0) return out.join('\n').trimEnd() + '\n\n[' + section + ']\n' + key + '=' + value
      let end = out.findIndex((line, i) => i > start && /^\s*\[.*\]\s*$/.test(line))
      if (end < 0) end = out.length
      const exact = out.findIndex(
        (line, i) => i > start && i < end && line.split('=')[0].trim() === key && line.includes('='),
      )
      if (exact >= 0) out[exact] = key + '=' + value
      else out.splice(end, 0, key + '=' + value)
      return out.join('\n')
    },
    '[app]\ncolor=light',
  ),
  web(
    372,
    'فحص مراجع الخلايا في صيغ الجداول',
    [raw('=SUM(A1:B4)+D1048577')],
    ([formula]) => {
      const input = formula.replace(/"(?:""|[^"])*"/g, '')
      const matches = [
        ...new Set(
          [...input.matchAll(/(?<![\w.])\$?([A-Z]{1,4})\$?(\d+)(?![\w.(])/gi)].map(
            (row) => row[1].toUpperCase() + row[2],
          ),
        ),
      ]
      const bad = matches.filter((value) => {
        const [letters, row] = value.match(/[A-Z]+|\d+/g)!
        const col = [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0)
        return col > 16384 || Number(row) > 1048576 || Number(row) < 1
      })
      return 'References: ' + (matches.join(', ') || '—') + '\nOutside Excel grid: ' + (bad.join(', ') || '—')
    },
    'References: A1, B4, D1048577\nOutside Excel grid: D1048577',
  ),
  web(
    389,
    'تحويل Markdown إلى HTML آمن قابل للنسخ',
    [raw('# Hello\n\n**World**')],
    async ([input]) => safeMarkup(await marked.parse(input)),
    '<h1>Hello</h1>\n<p><strong>World</strong></p>\n',
  ),
  web(
    390,
    'تحويل HTML إلى Markdown',
    [raw('<h1>Title</h1><p><strong>Bold</strong></p>')],
    ([input]) => {
      if (input.length > 150000) invalid('Use up to 150,000 HTML characters.', 'استخدم حتى ١٥٠ ألف محرف HTML.')
      return new Turndown({ headingStyle: 'atx', codeBlockStyle: 'fenced' }).turndown(safeMarkup(input))
    },
    '# Title\n\n**Bold**',
  ),
  web(
    394,
    'اختبار محدّد CSS على HTML ملصق',
    [raw('<p class="note">A</p><p>B</p>'), f('CSS selector', 'محدّد CSS', '.note')],
    ([input, selector]) => {
      if (input.length > 180000 || selector.length > 500) invalid()
      const matches = selectAll(selector, parseDocument(input).children)
      return (
        matches
          .filter((node) => 'attribs' in node)
          .slice(0, 500)
          .map(
            (node) =>
              '<' +
              node.name +
              '>' +
              (node.attribs.id
                ? '#' + node.attribs.id
                : node.attribs.class
                  ? '.' + node.attribs.class.replace(/\s+/g, '.')
                  : ''),
          )
          .join('\n') || 'No matches'
      )
    },
    '<p>.note',
  ),
  web(
    395,
    'حساب خصوصية محدّد CSS',
    [f('Single selector', 'محدّد واحد', '#app.note p')],
    ([input]) => {
      const { A, B, C } = specificity(input)
      return [A, B, C].join(', ')
    },
    '1, 1, 1',
  ),
  web(
    396,
    'تعديل قيمة متغيّر CSS',
    [
      raw(':root { --ink: #000; }'),
      f('Custom property', 'اسم الخاصية', '--ink'),
      f('Replacement value', 'القيمة البديلة', '#fff'),
    ],
    ([input, key, value]) => {
      if (!/^--[\w-]{1,79}$/.test(key) || /[{};<>]/.test(value)) invalid()
      const tree = cssParse(input)
      const next = cssParse(value, { context: 'value' })
      let matches = 0
      cssWalk(tree, {
        visit: 'Declaration',
        enter(node) {
          if (node.property === key) {
            node.value = next as typeof node.value
            matches++
          }
        },
      })
      if (!matches) invalid('The custom property was not declared.', 'لم يُعرّف المتغيّر المطلوب.')
      return cssOutput(tree)
    },
    ':root{--ink:#fff}',
  ),
  web(
    397,
    'تحويل px وrem وem وvw وفق المقاسات المدخلة',
    [
      n('Source value', 'القيمة الأصلية', 32),
      choice(p('Source unit', 'الوحدة الأصلية'), [
        ['px', 'px', 'px'],
        ['rem', 'rem', 'rem'],
        ['em', 'em', 'em'],
        ['vw', 'vw', 'vw'],
      ]),
      n('Root font size (px)', 'حجم الخط الجذري بالبكسل', 16),
      n('Element font size (px)', 'حجم خط العنصر بالبكسل', 20),
      n('Viewport width (px)', 'عرض المنفذ بالبكسل', 800),
    ],
    ([raw, unit, root, element, screen]) => {
      const units: Record<string, number> = {
        px: 1,
        rem: between(number(root), 1, 1000),
        em: between(number(element), 1, 1000),
        vw: between(number(screen), 1, 100000) / 100,
      }
      const pixels = number(raw) * units[unit]
      return Object.entries(units)
        .map(([key, ratio]) => format(pixels / ratio) + ' ' + key)
        .join('\n')
    },
    '32 px\n2 rem\n1.6 em\n4 vw',
  ),
  web(
    400,
    'معاينة استعلامات عرض منفذ CSS',
    [
      f(
        'Media query (min/max-width in px)',
        'استعلام الوسائط (min/max-width بالبكسل)',
        '(min-width: 600px) and (max-width: 900px)',
      ),
      n('Viewport width (px)', 'عرض المنفذ (بكسل)', 800),
    ],
    ([input, viewport]) => {
      const width = between(number(viewport), 0, 30000)
      const matched = input
        .replace(/^@media\s+/, '')
        .trim()
        .split(',')
        .some((group) => {
          return group
            .trim()
            .replace(/^(?:only\s+)?(?:screen|all)\s+and\s+/i, '')
            .split(/\s+and\s+/i)
            .every((condition) => {
              const part = /^\(\s*(min|max)-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)$/i.exec(condition.trim())
              if (!part)
                invalid('Only min-width and max-width in px are supported.', 'يُدعم min-width وmax-width بالبكسل فقط.')
              return part[1].toLowerCase() === 'min' ? width >= Number(part[2]) : width <= Number(part[2])
            })
        })
      return matched ? 'Matches this viewport' : 'Does not match this viewport'
    },
    'Matches this viewport',
  ),
  web(
    409,
    'إنشاء ULID وفحص طابعه الزمني',
    [f('ULID (blank to generate)', 'معرّف ULID (فارغ للإنشاء)', '01ARZ3NDEKTSV4RRFFQ69G5FAV', true)],
    ([input]) => {
      if (!input.trim()) return nextULID(Date.now())
      const value = input.trim().toUpperCase(),
        alpha = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
      if (!/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(value)) invalid('Enter a valid ULID.', 'أدخل ULID صالحًا.')
      const stamp = [...value.slice(0, 10)].reduce((time, c) => time * 32 + alpha.indexOf(c), 0)
      return new Date(stamp).toISOString()
    },
    '2016-07-30T23:54:10.259Z',
  ),
  web(
    413,
    'اختبار أنماط glob لمسارات الملفات',
    [f('Glob pattern', 'نمط glob', 'src/**/*.{ts,tsx}'), raw('src/a.ts\nsrc/sub/b.tsx\nREADME.md')],
    ([pattern, items]) => {
      if (pattern.length > 200) invalid()
      const match = picomatch(pattern, { dot: true, maxLength: 200 })
      return (
        itemList(items)
          .filter((path) => match(path))
          .join('\n') || 'No matching paths'
      )
    },
    'src/a.ts\nsrc/sub/b.tsx',
  ),
  web(
    414,
    'معاينة مواعيد تنفيذ تعبير Cron',
    [
      f('Cron expression', 'تعبير Cron', '0 * * * *'),
      f('Start instant (ISO UTC)', 'وقت البداية بصيغة ISO UTC', '2026-11-28T12:30:00Z'),
      zoneKey,
      n('Show next', 'المواعيد التالية', 2, true),
    ],
    ([input, now, tz, count]) => {
      if (input.length > 150 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?Z$/.test(now)) invalid()
      const cron = CronExpressionParser.parse(input, { currentDate: new Date(now), tz })
      return cron
        .take(between(integer(count), 1, 40))
        .map((date) => date.toISOString())
        .join('\n')
    },
    '2026-11-28T13:00:00.000Z\n2026-11-28T14:00:00.000Z',
  ),
  web(
    421,
    'تنسيق استعلام SQL',
    [
      raw('select a from t'),
      choice(p('Dialect', 'لهجة SQL'), [
        ['sql', 'Standard SQL', 'SQL القياسية'],
        ['postgresql', 'PostgreSQL', 'PostgreSQL'],
        ['mysql', 'MySQL', 'MySQL'],
      ]),
    ],
    ([value, dialect]) => sql(value, { language: dialect as 'sql' | 'postgresql' | 'mysql', keywordCase: 'upper' }),
    'SELECT\n  a\nFROM\n  t',
  ),
  web(
    422,
    'تحويل نتائج SQL الجدولية إلى Markdown',
    [raw('id\tname\n1\tAda')],
    ([input]) => {
      const rows = itemList(input).map((line) => line.split('\t').map((cell) => cell.replace(/\|/g, '\\|')))
      if (!rows.length || !rows.every((row) => row.length === rows[0].length))
        invalid(
          'Use the tab-separated result table from your SQL client.',
          'أدخل جدول النتائج المفصول بالتبوّيب من عميل SQL.',
        )
      const row = (list: string[]) => '| ' + list.join(' | ') + ' |'
      return [row(rows[0]), row(rows[0].map(() => '---')), ...rows.slice(1).map(row)].join('\n')
    },
    '| id | name |\n| --- | --- |\n| 1 | Ada |',
  ),
  web(
    424,
    'إنشاء رقعة موحّدة للنص أو تطبيقها',
    [
      raw('a\n'),
      raw('b\n'),
      choice(p('Action', 'الإجراء'), [
        ['create', 'Generate a patch', 'أنشئ رقعة'],
        ['apply', 'Apply an existing patch', 'طبّق رقعة قائمة'],
      ]),
    ],
    ([source, other, mode]) => {
      if (source.length + other.length > 30000) invalid()
      if (mode === 'create') return createPatch('input.txt', source, other)
      const output = applyPatch(source, other)
      return output !== false
        ? output
        : invalid('The patch does not apply to the original text.', 'الرقعة غير قابلة للتطبيق على النص الأصلي.')
    },
    /^Index: input\.txt[\s\S]*@@ -1,1 \+1,1 @@\n-a\n\+b\n$/,
  ),
  web(
    425,
    'اختبار قواعد gitignore',
    [raw('*.log\n!important.log'), raw('app.log\nimportant.log\nsrc/app.ts')],
    ([input, files]) => {
      const rules = ignore().add(input)
      return itemList(files)
        .map((file) => file + '\t' + (rules.ignores(pathFile(file)) ? 'ignored' : 'tracked'))
        .join('\n')
    },
    'app.log\tignored\nimportant.log\ttracked\nsrc/app.ts\ttracked',
  ),
  web(
    427,
    'تحويل أمر cURL إلى Fetch',
    [raw("curl -X POST -H 'Content-Type: text/plain' --data-raw 'hello' https://example.com/api")],
    ([raw]) => {
      if (raw.length > 10000) invalid()
      const { target, method, headers, data } = parsedCurl(raw)
      return (
        'fetch(' +
        JSON.stringify(target) +
        ', ' +
        asJson({ method, headers, ...(data === undefined ? {} : { body: data }) }) +
        ')'
      )
    },
    'fetch("https://example.com/api", {\n  "method": "POST",\n  "headers": {\n    "Content-Type": "text/plain"\n  },\n  "body": "hello"\n})',
  ),
  web(
    428,
    'تحويل خيارات Fetch إلى أمر cURL',
    [
      f('Target URL', 'عنوان الهدف', 'https://example.com/api'),
      json('{"method":"POST","headers":{"Content-Type":"text/plain"},"body":"hello"}'),
    ],
    ([input, options]) => {
      const { method = 'GET', headers = {}, body } = jsonObj(options)
      if (typeof method !== 'string' || !/^[A-Z]+$/.test(method) || (body !== undefined && typeof body !== 'string'))
        invalid()
      const pairs = Object.entries(object(headers)).map(([name, value]) => {
        if (typeof value !== 'string' || /[\r\n]/.test(value)) invalid()
        protocolHeaders(name + ': ' + value)
        return ' --header ' + escapeShell(name + ': ' + value)
      })
      return (
        'curl --request ' +
        method +
        ' ' +
        escapeShell(url(input).href) +
        pairs.join('') +
        (body === undefined ? '' : ' --data-binary ' + escapeShell(body))
      )
    },
    "curl --request POST 'https://example.com/api' --header 'Content-Type: text/plain' --data-binary 'hello'",
  ),
  web(
    430,
    'معرفة عبارة حالة HTTP',
    [n('Status code', 'رمز الحالة', 404, true)],
    ([input]) => {
      const value = between(integer(input), 100, 599)
      try {
        return String(value) + ' ' + getReasonPhrase(value)
      } catch {
        return String(value) + ' · No registered reason phrase in the reference'
      }
    },
    '404 Not Found',
  ),
  web(
    433,
    'تحليل أنواع الوسائط وأولويتها في Accept',
    [f('Accept header value', 'قيمة رأس Accept', 'application/json, text/plain;q=0.8')],
    ([input]) => {
      const values = input.split(',').map((part) => {
        const [kind, ...params] = part
          .trim()
          .split(';')
          .map((x) => x.trim())
        if (!/^[*\w.+-]+\/[*\w.+-]+$/.test(kind)) invalid()
        const q = params.find((parameter) => parameter.startsWith('q='))
        return { kind, quality: q ? between(number(q.slice(2)), 0, 1) : 1 }
      })
      return values
        .sort((a, b) => b.quality - a.quality)
        .map(({ kind, quality }) => kind + '\tq=' + quality)
        .join('\n')
    },
    'application/json\tq=1\ntext/plain\tq=0.8',
  ),
  web(
    434,
    'معاينة سياسة CORS لطلب بسيط',
    [
      f('Request origin', 'أصل الطلب', 'https://example.com'),
      f('Access-Control-Allow-Origin header', 'رأس Access-Control-Allow-Origin', '*'),
      choice(p('Credentials mode', 'وضع بيانات الاعتماد'), [
        ['omit', 'Without credentials', 'دون بيانات اعتماد'],
        ['include', 'Include credentials', 'مع بيانات اعتماد'],
      ]),
      choice(p('Allow-Credentials header', 'رأس Allow-Credentials'), [
        ['no', 'Absent or false', 'غائب أو false'],
        ['true', 'true', 'true'],
      ]),
    ],
    ([origin, allow, mode, credential]) => {
      const input = url(origin).origin
      const permits = mode === 'include' ? allow === input && credential === 'true' : allow === '*' || allow === input
      return permits ? 'Origin and credentials check passes' : 'Browser would reject this origin or credentials setting'
    },
    'Origin and credentials check passes',
  ),
  web(
    438,
    'التحقق من توقيع JWT ‏HS256 بمفتاح محلي',
    [
      raw(
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
      ),
      { label: p('Shared key (UTF-8)', 'المفتاح المشترك (UTF-8)'), kind: 'password', sample: 'your-256-bit-secret' },
    ],
    async ([input, key]) => {
      const parts = input.trim().split('.')
      if (parts.length !== 3) invalid()
      const header = jsonObj(new TextDecoder('utf-8', { fatal: true }).decode(unbase64(parts[0])))
      if (header.alg !== 'HS256' || header.crit !== undefined)
        invalid(
          'Only HS256 JWTs without critical extensions are supported.',
          'يُدعم JWT بتوقيع HS256 دون امتدادات حرجة.',
        )
      const secret = await crypto.subtle.importKey('raw', utf8.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, [
        'verify',
      ])
      const result = await crypto.subtle.verify(
        'HMAC',
        secret,
        unbase64(parts[2]),
        utf8.encode(parts[0] + '.' + parts[1]),
      )
      return result ? 'Signature valid · claims were not validated' : 'Invalid signature'
    },
    'Signature valid · claims were not validated',
  ),
  web(
    439,
    'استعراض عمليات OpenAPI من JSON',
    [json('{"openapi":"3.1.0","paths":{"/items":{"get":{"summary":"List items"}}}}')],
    ([input]) => {
      const project = jsonObj(input),
        methods = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']
      if (!String(project.openapi).startsWith('3.'))
        invalid('Use an OpenAPI 3.x JSON document.', 'أدخل مستند OpenAPI ٣ بصيغة JSON.')
      return (
        Object.entries(object(project.paths))
          .flatMap(([path, value]) => {
            return Object.entries(object(value))
              .filter(([verb]) => methods.includes(verb))
              .map(
                ([verb, metadata]) =>
                  verb.toUpperCase() + ' ' + path + '\t' + String(mayObject(metadata).summary ?? ''),
              )
          })
          .join('\n') || 'No operations'
      )
    },
    'GET /items\tList items',
  ),
  web(
    440,
    'مقارنة مسارات عمليات OpenAPI',
    [json('{"paths":{"/a":{"get":{}}}}'), json('{"paths":{"/b":{"post":{}}}}')],
    ([a, b]) => {
      const verbs = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'])
      const list = (v: string) =>
        new Set(
          Object.entries(object(jsonObj(v).paths)).flatMap(([path, value]) =>
            Object.keys(object(value))
              .filter((method) => verbs.has(method))
              .map((method) => method.toUpperCase() + ' ' + path),
          ),
        )
      const old = list(a),
        newer = list(b)
      return (
        'Added: ' +
        ([...newer].filter((op) => !old.has(op)).join(', ') || '—') +
        '\nRemoved: ' +
        ([...old].filter((op) => !newer.has(op)).join(', ') || '—')
      )
    },
    'Added: POST /b\nRemoved: GET /a',
  ),
  web(
    441,
    'تنسيق استعلام GraphQL',
    [raw('query Demo{hello}')],
    ([input]) => print(parseGraphql(input, { maxTokens: 20000 })),
    'query Demo {\n  hello\n}',
  ),
  web(
    442,
    'التحقق من استعلام GraphQL مقابل مخطط مدخل',
    [b('GraphQL schema (SDL)', 'مخطط GraphQL (SDL)', vSchema), b('Operation', 'العملية', '{ hello }')],
    ([schema, operation]) => {
      const result = validate(buildSchema(schema), parseGraphql(operation, { maxTokens: 20000 }), undefined, {
        maxErrors: 100,
      })
      return result.map((error) => error.message).join('\n') || 'Valid operation'
    },
    'Valid operation',
  ),
  web(
    443,
    'عرض مخطط توقيت طلبات HAR',
    [
      json(
        '{"log":{"entries":[{"startedDateTime":"2026-11-28T00:00:00Z","time":25,"request":{"url":"https://example.com/a"}}]}}',
      ),
    ],
    ([input]) => {
      const entries = reqHar(input)
      if (!entries.length || entries.length > 150)
        invalid('Use 1–150 request entries.', 'استخدم من طلب واحد إلى ١٥٠ طلبًا.')
      const list = entries.map((entry) => ({
        url: url(String(mayObject(entry.request).url)).hostname,
        at: Date.parse(String(entry.startedDateTime)),
        spent: between(number(String(entry.time)), 0, 86400000),
      }))
      if (list.some(({ at }) => !Number.isFinite(at))) invalid()
      const start = Math.min(...list.map((x) => x.at)),
        span = Math.max(1, ...list.map((x) => x.at + x.spent - start)),
        height = 24 * list.length + 20
      const lines = list
        .map(
          (e, i) =>
            '<text x="12" y="' +
            (20 + i * 24) +
            '" font-family="sans-serif" font-size="12">' +
            escapeMarkup(e.url.slice(0, 30)) +
            '</text><rect x="' +
            (200 + (400 * (e.at - start)) / span) +
            '" y="' +
            (8 + i * 24) +
            '" width="' +
            Math.max(1, (400 * e.spent) / span) +
            '" height="12" fill="#881337"/>',
        )
        .join('')
      return {
        ...svg('<rect width="620" height="' + height + '" fill="#fff"/>' + lines, 620, height, 'har-waterfall.svg'),
        text: list.length + ' requests · ' + format(span) + ' ms',
      }
    },
    '1 requests · 25 ms',
  ),
  web(
    444,
    'تنقية بيانات HAR بإبقاء التوقيت وحالة الطلب فقط',
    [
      json(
        '{"log":{"entries":[{"startedDateTime":"2026-11-28T00:00:00Z","time":25,"request":{"url":"https://example.com/a?key=secret","method":"GET"},"response":{"status":200}}]}}',
      ),
    ],
    ([input]) => {
      const entries = reqHar(input).map((entry) => {
        const request = mayObject(entry.request),
          response = mayObject(entry.response),
          method = String(request.method)
        const code = between(integer(String(response.status)), 0, 599)
        if (
          !/^(?:GET|POST|PUT|HEAD|OPTIONS|PATCH|DELETE|CONNECT|TRACE)$/.test(method) ||
          !Number.isFinite(Date.parse(String(entry.startedDateTime)))
        )
          invalid()
        return {
          startedDateTime: new Date(String(entry.startedDateTime)).toISOString(),
          time: between(number(String(entry.time)), 0, 86400000),
          request: { method, url: 'https://redacted.invalid/' },
          response: { status: code },
        }
      })
      return outputFile(
        asJson({ log: { version: '1.2', creator: { name: 'Open Kit', version: '1' }, entries } }),
        'redacted.har',
        'application/json',
      )
    },
    '{\n  "log": {\n    "version": "1.2",\n    "creator": {\n      "name": "Open Kit",\n      "version": "1"\n    },\n    "entries": [\n      {\n        "startedDateTime": "2026-11-28T00:00:00.000Z",\n        "time": 25,\n        "request": {\n          "method": "GET",\n          "url": "https://redacted.invalid/"\n        },\n        "response": {\n          "status": 200\n        }\n      }\n    ]\n  }\n}',
  ),
  net(
    454,
    'دمج نطاقات CIDR المتجاورة والمتداخلة',
    [raw('192.0.2.0/25\n192.0.2.128/25')],
    ([input]) => {
      const blocks = itemList(input)
      if (blocks.length > 1000) invalid()
      const spans = blocks
        .map(subnetInput)
        .map(({ bits, size, start }) => ({ size, start, end: start + (1n << BigInt(size - bits)) - 1n }))
        .sort((a, b) => a.size - b.size || (a.start === b.start ? 0 : a.start < b.start ? -1 : 1))
      const union: typeof spans = []
      for (const block of spans) {
        const prev = union.at(-1)
        if (prev?.size === block.size && block.start <= prev.end + 1n) {
          if (block.end > prev.end) prev.end = block.end
        } else union.push({ ...block })
      }
      const result: string[] = []
      for (const { size, start, end } of union) {
        let position = start
        while (position <= end) {
          let exponent = 0
          while (
            exponent < size &&
            position % (1n << BigInt(exponent + 1)) === 0n &&
            position + (1n << BigInt(exponent + 1)) - 1n <= end
          )
            exponent++
          result.push(ipText(position, size) + '/' + (size - exponent))
          position += 1n << BigInt(exponent)
        }
      }
      return result.join('\n')
    },
    '192.0.2.0/24',
  ),
  net(
    463,
    'فحص ترميز سجل SPF وحدود آلياته الأساسية',
    [f('SPF record', 'سجل SPF', 'v=spf1 include:example.com -all')],
    ([input]) => {
      const tokens = input.trim().split(/\s+/)
      if (tokens.shift()?.toLowerCase() !== 'v=spf1' || !tokens.length) invalid()
      const known = new Set(['all', 'include', 'a', 'mx', 'ptr', 'ip4', 'ip6', 'exists', 'redirect', 'exp'])
      const unknown = tokens.filter((token) => !known.has(token.replace(/^[+?~-]/, '').split(/[:/=]/)[0]))
      return (
        'Terms: ' +
        tokens.length +
        '\nRecognized final all: ' +
        (/^[+?~-]?all$/i.test(tokens.at(-1) ?? '') ? 'Yes' : 'No') +
        '\nUnknown terms: ' +
        (unknown.join(', ') || '—')
      )
    },
    'Terms: 2\nRecognized final all: Yes\nUnknown terms: —',
  ),
  net(
    464,
    'إنشاء سجل سياسة DMARC',
    [
      choice(p('Policy', 'السياسة'), [
        ['none', 'Monitor', 'مراقبة'],
        ['quarantine', 'Quarantine', 'حجر'],
        ['reject', 'Reject', 'رفض'],
      ]),
      f('Aggregate reporting email (optional)', 'بريد التقارير المجمّعة (اختياري)', 'reports@example.com', true),
      n('Percent of messages', 'النسبة المئوية للرسائل', 100, true),
    ],
    ([policy, email, percent]) => {
      if (email && !/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(email)) invalid()
      return (
        'v=DMARC1; p=' + policy + '; pct=' + between(integer(percent), 0, 100) + (email ? '; rua=mailto:' + email : '')
      )
    },
    'v=DMARC1; p=none; pct=100; rua=mailto:reports@example.com',
  ),
  net(
    465,
    'عرض حقول سجل DKIM العام',
    [f('DKIM TXT record', 'سجل TXT لـDKIM', 'v=DKIM1; k=rsa; p=')],
    ([input]) => {
      const entries = new Map<string, string>()
      for (const piece of input
        .split(';')
        .map((term) => term.trim())
        .filter(Boolean)) {
        const at = piece.indexOf('='),
          name = piece.slice(0, at).toLowerCase()
        if (at < 1 || entries.has(name)) invalid()
        entries.set(name, piece.slice(at + 1).trim())
      }
      if ((entries.get('v') && entries.get('v') !== 'DKIM1') || !entries.has('p')) invalid()
      const key = (entries.get('p') ?? '').replace(/\s+/g, '')
      if (key && !/^[A-Za-z0-9+/]+={0,2}$/.test(key)) invalid()
      return (
        'Key type: ' +
        (entries.get('k') || 'rsa') +
        '\n' +
        (key ? 'Public key: ' + key : 'Public key is revoked (empty p=)')
      )
    },
    'Key type: rsa\nPublic key is revoked (empty p=)',
  ),
  web(
    222,
    'البحث عن أنواع MIME لامتداد ملف',
    [f('File extension', 'امتداد الملف', 'png')],
    ([input]) => {
      const extension = input.toLowerCase().replace(/^\./, '')
      if (!/^[a-z\d]{1,20}$/.test(extension)) invalid()
      return (
        Object.entries(mime)
          .filter(([, type]) => type.extensions?.includes(extension))
          .map(([name]) => name)
          .join('\n') || 'No registered match'
      )
    },
    'image/png',
  ),
]
