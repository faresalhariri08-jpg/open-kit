import { DOMParser, type Document, type Element } from '@xmldom/xmldom'
import { zipSync, strToU8 } from 'fflate'
import initSqlJs from 'sql.js'
import { csv, csvString, rectangular } from './data'
import { zipFiles } from './files'
import {
  asJson,
  block,
  choice,
  escapeMarkup,
  files,
  format,
  invalid,
  itemList,
  operation,
  outputFile,
  pair,
  svg,
  text,
  type FieldSpec,
  type Operation,
} from './model'

const p = pair
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const dev = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  run: Parameters<typeof operation>[4],
  expected: Operation['expected'],
  description?: Operation['description'],
) => operation(id, ar, 'developer', fields, run, expected, description)
const csvField = (sample: string) => b('CSV with headers', 'بيانات CSV مع رؤوس', sample)

export function safeXml(source: string): Document {
  if (/<!\s*(?:DOCTYPE|ENTITY)/i.test(source))
    invalid('XML document types and entities are disabled.', 'أنواع مستند XML وكياناته غير مسموحة.')
  try {
    const doc = new DOMParser({
      onError(level) {
        if (level !== 'warning') throw new Error('Invalid XML')
      },
    }).parseFromString(source, 'application/xml')
    if (!doc.documentElement) invalid()
    return doc
  } catch {
    return invalid('Enter well-formed XML.', 'أدخل XML سليم البنية.')
  }
}
export function direct(node: Document | Element, name: string) {
  return Array.from(node.childNodes).filter(
    (child): child is Element => child.nodeType === 1 && (child as Element).localName === name,
  )
}
function field(node: Element, name: string) {
  return direct(node, name)[0]?.textContent?.trim() ?? ''
}
function http(value: string) {
  try {
    const url = new URL(value)
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url
  } catch {
    /* Invalid URL is handled below. */
  }
  return invalid(
    'Use absolute HTTP(S) URLs without credentials.',
    'استخدم عناوين HTTP أو HTTPS مطلقة دون بيانات اعتماد.',
  )
}
const cell = (value: string) => (/^[=+\-@\t\r\n]/.test(value) && !/^-?\d+(?:\.\d+)?$/.test(value) ? "'" + value : value)
function safeCsv(rows: string[][], name: string) {
  return outputFile(csvString(rows.map((row) => row.map(cell))), name, 'text/csv')
}
function address(column: number) {
  let name = ''
  for (let i = column + 1; i; i = Math.floor((i - 1) / 26)) name = String.fromCharCode(65 + ((i - 1) % 26)) + name
  return name
}
const contentTypes =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'
const relationshipBase = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const relationshipNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships'
const spreadsheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
function spreadsheet(rows: string[][]) {
  if (
    rows.length * Math.max(...rows.map((r) => r.length)) > 80_000 ||
    rows.some((row) => row.some((v) => v.length > 32767 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v)))
  )
    invalid('The workbook exceeds spreadsheet cell limits.', 'يتجاوز المصنف حدود خلايا الجداول.')
  const sheet = rows
    .map(
      (row, y) =>
        '<row r="' +
        (y + 1) +
        '">' +
        row
          .map(
            (value, x) =>
              '<c r="' +
              address(x) +
              (y + 1) +
              '" t="inlineStr"><is><t xml:space="preserve">' +
              escapeMarkup(value) +
              '</t></is></c>',
          )
          .join('') +
        '</row>',
    )
    .join('')
  const sources = {
    '[Content_Types].xml': contentTypes,
    '_rels/.rels':
      '<Relationships xmlns="' +
      relationshipNamespace +
      '"><Relationship Id="rId1" Type="' +
      relationshipBase +
      '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':
      '<workbook xmlns="' +
      spreadsheetNamespace +
      '" xmlns:r="' +
      relationshipBase +
      '"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      '<Relationships xmlns="' +
      relationshipNamespace +
      '"><Relationship Id="rId1" Type="' +
      relationshipBase +
      '/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':
      '<worksheet xmlns="' + spreadsheetNamespace + '"><sheetData>' + sheet + '</sheetData></worksheet>',
  }
  return Uint8Array.from(
    zipSync(Object.fromEntries(Object.entries(sources).map(([name, contents]) => [name, strToU8(contents)]))),
  )
}
function xlsxRows(bytes: Uint8Array, page: string) {
  const archive = zipFiles(bytes)
  const parse = (path: string) => {
    if (!archive[path]) invalid('The workbook is missing a required entry.', 'المصنف يفتقد بندًا مطلوبًا.')
    return safeXml(new TextDecoder().decode(archive[path])).documentElement!
  }
  const workbook = parse('xl/workbook.xml')
  const sheets = direct(direct(workbook, 'sheets')[0], 'sheet')
  const current = page ? sheets.find((sheet) => sheet.getAttribute('name') === page) : sheets[0]
  if (!current) invalid('The worksheet name was not found.', 'لم يُعثر على اسم ورقة العمل.')
  const sheetId = current.getAttributeNS(relationshipBase, 'id') || current.getAttribute('r:id')
  const relation = direct(parse('xl/_rels/workbook.xml.rels'), 'Relationship').find(
    (item) => item.getAttribute('Id') === sheetId,
  )
  const target = relation?.getAttribute('Target') ?? ''
  const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target
  if (!/^xl\/worksheets\/[-\w]+\.xml$/.test(path) || relation?.getAttribute('TargetMode') === 'External') invalid()
  const rows = direct(direct(parse(path), 'sheetData')[0], 'row')
  const strings = archive['xl/sharedStrings.xml']
    ? direct(parse('xl/sharedStrings.xml'), 'si').map(
        (item) =>
          field(item, 't') ||
          direct(item, 'r')
            .map((run) => field(run, 't'))
            .join(''),
      )
    : []
  const result: string[][] = []
  let width = 0
  for (const row of rows) {
    const y = Number(row.getAttribute('r')) - 1
    if (!Number.isInteger(y) || y < 0 || y >= 10000)
      invalid('Use the first 10,000 rows and 256 columns of a worksheet.', 'استخدم أول ١٠ آلاف صف و٢٥٦ عمودًا.')
    result[y] ??= []
    for (const node of direct(row, 'c')) {
      const match = /^([A-Z]{1,3})[1-9]\d*$/.exec(node.getAttribute('r') ?? '')
      if (!match) invalid()
      const x = [...match[1]].reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1
      if (x >= 256) invalid()
      width = Math.max(width, x + 1)
      const raw = field(node, 'v')
      const type = node.getAttribute('t')
      const inline = direct(node, 'is')[0]
      result[y][x] =
        type === 's'
          ? (strings[Number(raw)] ?? '')
          : type === 'inlineStr' && inline
            ? field(inline, 't') ||
              direct(inline, 'r')
                .map((run) => field(run, 't'))
                .join('')
            : type === 'b'
              ? raw === '1'
                ? 'TRUE'
                : 'FALSE'
              : raw
    }
  }
  if (width * result.length > 120000) invalid('Export up to 120,000 cells.', 'صدّر حتى ١٢٠ ألف خلية.')
  return Array.from({ length: result.length }, (_, y) => Array.from({ length: width }, (_, x) => result[y]?.[x] ?? ''))
}
const rawExample = 'Item,Price\nPencil,1.5\nNotebook,3'
const wb = [
  files(p('XLSX workbook', 'مصنف XLSX'), '.xlsx'),
  text(p('Worksheet name (leave blank for first sheet)', 'اسم ورقة العمل، اتركه فارغًا للأولى'), '', { empty: true }),
]
const tint = '#8f4262'
function workbookPreview(rows: string[][], key: string, compare: string, threshold: string) {
  const source = rows[0].indexOf(key)
  const testValue = (value: string) =>
    compare === 'contains'
      ? value.includes(threshold)
      : compare === 'equal'
        ? value === threshold
        : value.trim() !== '' &&
          threshold.trim() !== '' &&
          Number.isFinite(Number(value)) &&
          Number(value) >= Number(threshold)
  if (source < 0 || rows.length > 81 || rows[0].length > 8)
    invalid(
      'Use up to 80 data rows and 8 columns with an existing header.',
      'استخدم حتى ٨٠ صف بيانات و٨ أعمدة مع رأس موجود.',
    )
  const width = rows[0].length * 150,
    height = rows.length * 25
  let matched = 0
  const body = rows
    .map((row, y) =>
      row
        .map((value, x) => {
          const active = y > 0 && x === source && testValue(value)
          if (active) matched++
          return (
            '<rect x="' +
            x * 150 +
            '" y="' +
            y * 25 +
            '" width="150" height="25" fill="' +
            (active ? tint : y ? '#fff' : '#20232b') +
            '" stroke="#aaa" stroke-width=".5"/>' +
            '<text x="' +
            (x * 150 + 7) +
            '" y="' +
            (y * 25 + 17) +
            '" font-size="12" fill="' +
            (active || !y ? '#fff' : '#222') +
            '">' +
            escapeMarkup([...value].slice(0, 21).join('')) +
            '</text>'
          )
        })
        .join(''),
    )
    .join('')
  return { ...svg(body, width, height, 'conditional-formatting.svg'), text: matched + ' matching cells' }
}
async function sqlite() {
  const url =
    typeof self === 'undefined' ? undefined : new URL('../../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url)
  return initSqlJs(url ? { locateFile: () => url.href } : {})
}
function ident(value: string) {
  return '"' + value.replace(/"/g, '""') + '"'
}
const page = b(
  'HTML source',
  'شيفرة HTML',
  '<html><head><meta property="og:title" content="Open Kit"><meta property="og:description" content="Free local tools"></head></html>',
)
const rss =
  '<?xml version="1.0"?><rss version="2.0"><channel><title>Open Kit</title><link>https://example.org/</link><description>News</description><item><title>New tool</title><link>https://example.org/tool</link><description>Try it.</description><guid>https://example.org/tool</guid></item></channel></rss>'
type Entry = { title: string; link: string; body: string; id: string; published?: string }
type Feed = { title: string; link: string; body: string; entries: Entry[] }
const tags = (name: string, value: string) => '<' + name + '>' + escapeMarkup(value) + '</' + name + '>'
const httpText = (value: string) => http(value).href
function feedData(value: string): Feed {
  const doc = safeXml(value).documentElement!
  const atom = doc.localName === 'feed'
  if (!atom && doc.localName !== 'rss')
    invalid('Use an RSS 2.0 or Atom 1.0 document.', 'استخدم مستند RSS 2.0 أو Atom 1.0.')
  const feed = atom ? doc : direct(doc, 'channel')[0]
  if (!feed) invalid()
  const link = (node: Element) =>
    atom
      ? (direct(node, 'link')
          .find((child) => !child.getAttribute('rel') || child.getAttribute('rel') === 'alternate')
          ?.getAttribute('href') ?? '')
      : field(node, 'link')
  const entries = direct(feed, atom ? 'entry' : 'item').map((entry) => ({
    title: field(entry, 'title'),
    link: link(entry),
    body: field(entry, atom ? 'summary' : 'description') || (atom ? field(entry, 'content') : ''),
    id: field(entry, atom ? 'id' : 'guid') || link(entry),
    published: field(entry, atom ? 'updated' : 'pubDate') || undefined,
  }))
  if (entries.length > 1000) invalid()
  return {
    title: field(feed, 'title'),
    body: field(feed, atom ? 'subtitle' : 'description'),
    link: link(feed),
    entries,
  }
}
const xmlHead = '<?xml version="1.0" encoding="utf-8"?>\n'
function createRss(feed: Feed) {
  const entry = (item: Entry) =>
    '<item>' +
    tags('title', item.title) +
    tags('link', httpText(item.link)) +
    tags('description', item.body) +
    '<guid isPermaLink="false">' +
    escapeMarkup(item.id) +
    '</guid>' +
    (item.published && Number.isFinite(Date.parse(item.published))
      ? tags('pubDate', new Date(item.published).toUTCString())
      : '') +
    '</item>'
  return outputFile(
    xmlHead +
      '<rss version="2.0"><channel>' +
      tags('title', feed.title) +
      tags('link', httpText(feed.link)) +
      tags('description', feed.body) +
      '\n' +
      feed.entries.map(entry).join('\n') +
      '\n</channel></rss>\n',
    'feed.xml',
    'application/rss+xml',
  )
}
function validateFeed(feed: Feed) {
  const errors: string[] = []
  const usable = (url: string) => {
    try {
      http(url)
      return true
    } catch {
      return false
    }
  }
  if (!feed.title || !usable(feed.link) || !feed.body) errors.push('Feed needs a title, description and HTTP(S) link.')
  const ids = new Set<string>()
  for (const [i, entry] of feed.entries.entries()) {
    if (!entry.title && !entry.body) errors.push('Item ' + (i + 1) + ' needs a title or description.')
    if (entry.link && !usable(entry.link)) errors.push('Item ' + (i + 1) + ' has an invalid link.')
    if (entry.id && ids.has(entry.id)) errors.push('Item ' + (i + 1) + ' duplicates an identifier.')
    if (entry.id) ids.add(entry.id)
    if (entry.published && !Number.isFinite(Date.parse(entry.published)))
      errors.push('Item ' + (i + 1) + ' has an invalid publication date.')
  }
  return errors
}
function keyCsv(value: string, required: string[]) {
  const [head, ...rows] = rectangular(value)
  if (required.some((key) => !head.includes(key)))
    invalid('Required columns: ' + required.join(', '), 'الأعمدة المطلوبة: ' + required.join(', '))
  const select = (row: string[], key: string) => row[head.indexOf(key)] ?? ''
  return { rows, head, select }
}
const logs = b(
  'JSON log entries, one object per line',
  'سجلات JSON، كائن واحد لكل سطر',
  '{"level":"error","message":"Example"}\n{"level":"info","message":"Ready"}',
)
async function sourcePages(value: string) {
  const data = JSON.parse(value) as unknown
  if (
    !Array.isArray(data) ||
    data.length > 50 ||
    !data.length ||
    data.some((row) => !row || typeof row.url !== 'string' || typeof row.html !== 'string' || row.html.length > 100000)
  )
    invalid()
  const { parse } = await import('parse5')
  return data.map(({ url, html }: { url: string; html: string }) => ({ url: httpText(url), doc: parse(html) }))
}
const pairPages =
  '[{"url":"https://example.org/en/","html":"<link rel=\\"alternate\\" hreflang=\\"ar\\" href=\\"/ar/\\"><a href=\\"/ar/\\">Arabic</a>"},{"url":"https://example.org/ar/","html":"<link rel=\\"alternate\\" hreflang=\\"en\\" href=\\"/en/\\">"}]'
const pagesField = b('JSON array of {url, html} pages', 'مصفوفة JSON من الصفحات {url, html}', pairPages)
import type { DefaultTreeAdapterTypes as Tree } from 'parse5'
function collect(root: Tree.Node, tag: string) {
  const pending = [root],
    elements: Tree.Element[] = []
  while (pending.length) {
    const node = pending.pop()!
    if ('tagName' in node && node.tagName === tag) elements.push(node)
    if ('childNodes' in node) pending.push(...node.childNodes.slice(0, 10000))
  }
  return elements
}
const attr = (element: Tree.Element, property: string) => element.attrs.find((a) => a.name === property)?.value ?? ''
function resolve(link: string, base: string) {
  if (!link) return null
  try {
    return httpText(new URL(link, base).href.split('#')[0])
  } catch {
    return null
  }
}

export const operations: Operation[] = [
  dev(
    354,
    'تحويل CSV إلى مصنف XLSX',
    [csvField(rawExample)],
    ([value]) => {
      const bytes = spreadsheet(csv(value))
      return { text: 'workbook.xlsx', file: { name: 'workbook.xlsx', blob: new Blob([bytes], { type: xlsxType }) } }
    },
    'workbook.xlsx',
    p(
      'Create one Excel sheet from CSV. Values are stored as text so formulas and leading zeros are preserved safely.',
      'أنشئ ورقة Excel من CSV. تُحفظ القيم كنص لحماية البيانات والأصفار البادئة.',
    ),
  ),
  {
    number: 355,
    arabic: 'تصدير ورقة XLSX إلى CSV',
    category: 'developer',
    fields: wb,
    expected: rawExample,
    prepare: () => [[new File([spreadsheet(csv(rawExample))], 'data.xlsx')], ''],
    run: async ([file, sheet]) => {
      if (!Array.isArray(file) || typeof sheet !== 'string') invalid()
      return safeCsv(xlsxRows(new Uint8Array(await file[0].arrayBuffer()), sheet), 'worksheet.csv')
    },
    description: p(
      'Export a worksheet using raw cell values and cached formula results. Formula-like CSV values are escaped.',
      'صدّر ورقة عمل بقيم الخلايا ونتائج الصيغ المحفوظة. تُرمّز القيم الشبيهة بالصيغ في CSV.',
    ),
  },
  dev(
    374,
    'معاينة التنسيق الشرطي للجداول',
    [
      csvField(rawExample),
      f('Column heading', 'عنوان العمود', 'Price'),
      choice(p('Condition', 'الشرط'), [
        ['gte', 'Numeric ≥', 'رقمي ≥'],
        ['equal', 'Text equals', 'النص يساوي'],
        ['contains', 'Text contains', 'النص يحتوي'],
      ]),
      f('Comparison value', 'قيمة المقارنة', '2'),
    ],
    ([value, key, compare, max]) => workbookPreview(rectangular(value), key, compare, max),
    '1 matching cells',
  ),
  dev(
    423,
    'تشغيل استعلام SQL محليًا على بيانات CSV',
    [
      csvField(rawExample),
      b(
        'SQLite SELECT statement, table name data',
        'استعلام SELECT في SQLite، اسم الجدول data',
        'SELECT Item FROM data WHERE Price > 2',
      ),
    ],
    async ([value, query]) => {
      const [header, ...data] = rectangular(value)
      if (header.length > 64 || data.length > 10000 || !/^\s*(?:SELECT|WITH)\b/i.test(query))
        invalid(
          'Use a read-only SELECT query and up to 10,000 rows.',
          'استخدم استعلام SELECT للقراءة فقط وحتى ١٠ آلاف صف.',
        )
      const SQL = await sqlite()
      const db = new SQL.Database()
      try {
        const numeric = header.map(
          (_, i) =>
            data.every((row) => row[i] === '' || /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(row[i])) &&
            data.some((row) => row[i] !== ''),
        )
        db.run(
          'CREATE TABLE data (' +
            header.map((name, i) => ident(name) + (numeric[i] ? ' REAL' : ' TEXT')).join(', ') +
            ')',
        )
        db.run('BEGIN')
        const insert = db.prepare('INSERT INTO data VALUES (' + header.map(() => '?').join(', ') + ')')
        try {
          for (const row of data) insert.run(row.map((x, i) => (numeric[i] ? (x ? Number(x) : null) : x)))
        } finally {
          insert.free()
        }
        db.run('COMMIT')
        db.run('PRAGMA query_only = ON')
        const statement = db.prepare(query)
        try {
          const columns = statement.getColumnNames()
          if (!columns.length) invalid()
          const rows: string[][] = [columns]
          while (statement.step()) {
            if (rows.length > 1000) invalid('Limit the query to 1,000 result rows.', 'حدد نتيجة الاستعلام بألف صف.')
            rows.push(statement.get().map((v) => (v === null ? '' : v instanceof Uint8Array ? '[binary]' : String(v))))
          }
          return safeCsv(rows, 'query-result.csv')
        } finally {
          statement.free()
        }
      } finally {
        db.close()
      }
    },
    'Item\nNotebook',
  ),
  dev(
    448,
    'تلوين السجلات المهيكلة حسب المستوى',
    [logs],
    ([value]) => {
      const raw = itemList(value)
      if (raw.length > 150) invalid()
      const colors = new Map([
        ['error', '#edafb9'],
        ['fatal', '#edafb9'],
        ['warn', '#f4c88a'],
        ['info', '#a6d2bb'],
        ['debug', '#b0c2ea'],
      ])
      const items = raw.map((line) => {
        const item = JSON.parse(line)
        if (typeof item !== 'object' || item === null || typeof item.message !== 'string') invalid()
        return { level: String(item.level ?? 'unknown').toLowerCase(), text: item.message as string }
      })
      const height = 24 + items.length * 23
      return {
        ...svg(
          '<rect width="950" height="' +
            height +
            '" fill="#17171c"/>' +
            items
              .map(
                ({ level, text }, i) =>
                  '<text x="12" y="' +
                  (24 + i * 23) +
                  '" fill="' +
                  (colors.get(level) ?? '#eee') +
                  '" font-family="monospace" font-size="14">' +
                  escapeMarkup('[' + level + '] ' + [...text].slice(0, 104).join('')) +
                  '</text>',
              )
              .join(''),
          950,
          height,
          'logs.svg',
        ),
        text: items.map(({ level, text }) => '[' + level + '] ' + text).join('\n'),
      }
    },
    '[error] Example\n[info] Ready',
  ),
  operation(
    727,
    'مولد روابط حملات تسويقية دفعة واحدة من CSV',
    'business',
    [csvField('url,utm_source,utm_medium,utm_campaign\nhttps://example.org/,newsletter,email,winter')],
    ([value]) => {
      const { head, rows, select } = keyCsv(value, ['url', 'utm_source', 'utm_medium', 'utm_campaign'])
      if (rows.length > 4000 || head.includes('campaign_url')) invalid()
      return safeCsv(
        [
          [...head, 'campaign_url'],
          ...rows.map((row) => {
            const url = http(select(row, 'url'))
            for (const name of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_content', 'utm_term'])
              if (select(row, name)) url.searchParams.set(name, select(row, name))
            return [...row, url.href]
          }),
        ],
        'campaign-links.csv',
      )
    },
    /https:\/\/example\.org\/\?utm_source=newsletter&utm_medium=email&utm_campaign=winter/,
  ),
  operation(
    749,
    'فحص الحقول المطلوبة في خلاصة المنتجات',
    'business',
    [
      csvField('id,title,price\n1,Example,12\n2,,15'),
      f('Required headers separated by commas', 'الرؤوس المطلوبة مفصولة بفواصل', 'id,title,price'),
    ],
    ([value, rules]) => {
      const required = rules
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        [head, ...rows] = rectangular(value)
      const missing = required.filter((key) => !head.includes(key))
      if (missing.length) return 'Missing headers: ' + missing.join(', ')
      if (!required.length || rows.length > 5000) invalid()
      return (
        rows
          .flatMap((row, i) => {
            const blank = required.filter((key) => !row[head.indexOf(key)].trim())
            return blank.length ? ['Row ' + (i + 2) + ': ' + blank.join(', ')] : []
          })
          .join('\n') || '✓'
      )
    },
    'Row 3: title',
  ),
  dev(
    977,
    'معاينة بطاقة المشاركة Open Graph',
    [page, f('Page URL', 'رابط الصفحة', 'https://example.org/tools/')],
    async ([html, url]) => {
      const { parse } = await import('parse5')
      const metadata = new Map(
        collect(parse(html), 'meta').map((element) => [attr(element, 'property'), attr(element, 'content')]),
      )
      const title = metadata.get('og:title') || 'Untitled',
        description = metadata.get('og:description') ?? '',
        image = resolve(metadata.get('og:image') ?? '', url)
      const drawing =
        '<rect width="620" height="225" rx="16" fill="#17171c"/><rect x="20" y="20" width="580" height="78" rx="10" fill="' +
        tint +
        '"/>' +
        '<text x="34" y="65" fill="#fff" font-size="13">' +
        (image ? 'Image URL supplied' : 'Image URL missing') +
        '</text>' +
        [http(url).hostname, title, description]
          .map(
            (line, i) =>
              '<text x="24" y="' +
              (130 + 34 * i) +
              '" fill="#fff" font-size="' +
              (i === 1 ? 22 : 14) +
              '">' +
              escapeMarkup([...line].slice(0, i === 1 ? 48 : 82).join('')) +
              '</text>',
          )
          .join('')
      return {
        ...svg(drawing, 620, 225, 'social-card.svg'),
        text: title + '\n' + description + (image ? '\n' + image : ''),
      }
    },
    'Open Kit\nFree local tools',
    p(
      'Preview the Open Graph title, description and domain. Image URLs are reported without fetching external images.',
      'عاين عنوان Open Graph ووصفه ونطاقه. يُعرض رابط الصورة دون جلب صور خارجية.',
    ),
  ),
  dev(
    981,
    'فحص روابط hreflang المتبادلة للصفحات المدخلة',
    [pagesField],
    async ([value]) => {
      const documents = await sourcePages(value)
      const indexed = new Map(
        documents.map(({ url, doc }) => [
          url,
          collect(doc, 'link')
            .filter((link) => attr(link, 'rel').split(/\s+/).includes('alternate') && attr(link, 'hreflang'))
            .map((link) => resolve(attr(link, 'href'), url))
            .filter(Boolean) as string[],
        ]),
      )
      let total = 0,
        success = 0
      const problems: string[] = []
      for (const [url, links] of indexed)
        for (const target of new Set(links)) {
          total++
          if (indexed.get(target)?.includes(url)) success++
          else
            problems.push(
              url + ' → ' + target + (indexed.has(target) ? ' (missing return link)' : ' (page not supplied)'),
            )
        }
      return success + ' of ' + total + ' reciprocal links' + (problems.length ? '\n' + problems.join('\n') : '')
    },
    '2 of 2 reciprocal links',
  ),
  dev(
    991,
    'مولد موجز RSS',
    [
      f('Feed title', 'عنوان الموجز', 'Open Kit'),
      f('Site URL', 'عنوان الموقع', 'https://example.org/'),
      f('Feed description', 'وصف الموجز', 'Updates'),
      csvField('title,link,description\nNew tool,https://example.org/tool,Try it.'),
    ],
    ([title, link, body, raw]) => {
      const { rows, select } = keyCsv(raw, ['title', 'link', 'description'])
      if (rows.length > 1000) invalid()
      return createRss({
        title,
        link,
        body,
        entries: rows.map((row) => ({
          title: select(row, 'title'),
          link: select(row, 'link'),
          body: select(row, 'description'),
          id: select(row, 'guid') || select(row, 'link'),
          published: select(row, 'pubDate'),
        })),
      })
    },
    /<item><title>New tool<\/title><link>https:\/\/example\.org\/tool<\/link>/,
  ),
  dev(
    992,
    'التحقق من موجز RSS',
    [b('RSS 2.0 XML', 'ملف RSS 2.0 XML', rss)],
    ([value]) => {
      const doc = safeXml(value).documentElement!
      if (doc.localName !== 'rss' || doc.getAttribute('version') !== '2.0')
        invalid('Use RSS version 2.0.', 'استخدم الإصدار RSS 2.0.')
      const feed = feedData(value),
        errors = validateFeed(feed)
      return errors.length ? errors.join('\n') : '✓ RSS 2.0 · ' + feed.entries.length + ' items'
    },
    '✓ RSS 2.0 · 1 items',
  ),
  dev(
    993,
    'التحويل بين موجزَي RSS وAtom',
    [
      b('RSS 2.0 or Atom XML', 'XML بصيغة RSS 2.0 أو Atom', rss),
      choice(p('Output format', 'صيغة الإخراج'), [
        ['atom', 'Atom 1.0', 'Atom 1.0'],
        ['rss', 'RSS 2.0', 'RSS 2.0'],
      ]),
      f('Default date for undated entries (ISO 8601)', 'تاريخ افتراضي للبنود غير المؤرخة', '2026-01-01T00:00:00Z'),
    ],
    ([value, mode, fallback]) => {
      const feed = feedData(value)
      if (!feed.title || !feed.link || !Number.isFinite(Date.parse(fallback))) invalid()
      if (mode === 'rss') return createRss(feed)
      const date = (v: string | undefined) => new Date(v && Number.isFinite(Date.parse(v)) ? v : fallback).toISOString()
      const link = (v: string) => '<link href="' + escapeMarkup(httpText(v)) + '"/>'
      const items = feed.entries.map(
        (item) =>
          '<entry>' +
          tags('title', item.title) +
          (item.link ? link(item.link) : '') +
          tags('id', item.id || httpText(item.link)) +
          tags('updated', date(item.published)) +
          tags('summary', item.body) +
          '</entry>',
      )
      const newest =
        feed.entries
          .map((item) => date(item.published))
          .sort()
          .at(-1) || date(undefined)
      return outputFile(
        xmlHead +
          '<feed xmlns="http://www.w3.org/2005/Atom">' +
          tags('title', feed.title) +
          link(feed.link) +
          tags('id', httpText(feed.link)) +
          tags('updated', newest) +
          tags('subtitle', feed.body) +
          '<author><name>' +
          escapeMarkup(feed.title) +
          '</name></author>\n' +
          items.join('\n') +
          '\n</feed>\n',
        'feed.atom',
        'application/atom+xml',
      )
    },
    /<feed xmlns="http:\/\/www.w3.org\/2005\/Atom">/,
  ),
  dev(
    996,
    'إنشاء رسم الروابط الداخلية من صفحات مدخلة',
    [pagesField],
    async ([value]) => {
      const documents = await sourcePages(value)
      const pairs = new Set<string>()
      for (const { url, doc } of documents)
        for (const element of collect(doc, 'a')) {
          const target = resolve(attr(element, 'href'), url)
          if (target && new URL(target).origin === new URL(url).origin) pairs.add(JSON.stringify([url, target]))
        }
      const rows = [...pairs].sort().map((row) => JSON.parse(row) as [string, string])
      const dot =
        'digraph Site {\n' +
        rows.map(([a, b]) => '  ' + JSON.stringify(a) + ' -> ' + JSON.stringify(b) + ';').join('\n') +
        '\n}\n'
      return outputFile(dot, 'internal-links.dot', 'text/vnd.graphviz')
    },
    /"https:\/\/example\.org\/en\/" -> "https:\/\/example\.org\/ar\/"/,
  ),
]
