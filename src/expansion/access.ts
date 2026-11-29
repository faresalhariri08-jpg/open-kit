import { aria, roles, type ARIAProperty } from 'aria-query'
import { parse, type DefaultTreeAdapterTypes as Tree } from 'parse5'
import { createCanvas } from './pdf-engine'
import {
  between,
  block,
  choice,
  decimal,
  escapeMarkup,
  invalid,
  operation,
  pair,
  svg,
  text,
  type Operation,
  type FieldSpec,
} from './model'

const p = pair
const b = (a: string, b: string, s: string) => block(p(a, b), s)
const f = (a: string, b: string, s: string) => text(p(a, b), s)
const n = (a: string, b: string, s: number) => decimal(p(a, b), s, true)
const tool = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  run: Parameters<typeof operation>[4],
  expected: Operation['expected'],
  description?: Operation['description'],
) => operation(id, ar, 'developer', fields, run, expected, description)

function elements(source: string) {
  if (source.length > 120000) invalid()
  const root = parse(source, { sourceCodeLocationInfo: true })
  const remaining: Tree.Node[] = [root],
    flat: Tree.Element[] = []
  while (remaining.length) {
    const item = remaining.pop()!
    if ('tagName' in item) {
      flat.push(item)
      if (['script', 'style', 'template', 'noscript'].includes(item.tagName)) continue
    }
    if ('childNodes' in item) for (let i = item.childNodes.length - 1; i >= 0; i--) remaining.push(item.childNodes[i])
    if (flat.length > 3000) invalid('Use up to 3,000 HTML elements.', 'استخدم حتى ٣٠٠٠ عنصر HTML.')
  }
  return flat
}
const attr = (e: Tree.Element, key: string) => e.attrs.find((a) => a.name === key)?.value
function ownText(element: Tree.Element) {
  let text = ''
  const queue: Tree.Node[] = [...element.childNodes].reverse()
  while (queue.length) {
    const node = queue.pop()!
    if ('tagName' in node) {
      if (
        ['script', 'style', 'template'].includes(node.tagName) ||
        attr(node, 'hidden') !== undefined ||
        attr(node, 'aria-hidden') === 'true'
      )
        continue
      if (node.tagName === 'img') text += ' ' + (attr(node, 'alt') || '') + ' '
    }
    if (node.nodeName === '#text' && 'value' in node) text += node.value
    if ('childNodes' in node) for (let i = node.childNodes.length - 1; i >= 0; i--) queue.push(node.childNodes[i])
  }
  return text.replace(/\s+/g, ' ').trim()
}
function humanValue(meta: NonNullable<ReturnType<typeof aria.get>>, value: string, ids: Set<string>) {
  const tokens = value.trim().split(/\s+/).filter(Boolean)
  if (meta.type === 'id' || meta.type === 'idlist')
    return tokens.length > 0 && tokens.every((v) => ids.has(v)) && (meta.type !== 'id' || tokens.length === 1)
  if (meta.type === 'integer') return /^-?\d+$/.test(value) && Number.isSafeInteger(Number(value))
  if (meta.type === 'number') return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && Number.isFinite(Number(value))
  if (meta.type === 'boolean') return value === 'true' || value === 'false'
  if (meta.type === 'tristate') return ['true', 'false', 'mixed', 'undefined'].includes(value)
  if (meta.type === 'token' || meta.type === 'tokenlist') {
    const allowed = meta.values ?? []
    return (
      tokens.length > 0 &&
      tokens.every((v) => allowed.some((item) => String(item) === v)) &&
      (meta.type !== 'token' || tokens.length === 1)
    )
  }
  return true
}
function nameData(node: Tree.Element, all: Tree.Element[]) {
  const id = attr(node, 'id')
  const reference = (key: string) =>
    attr(node, key)
      ?.trim()
      .split(/\s+/)
      .map((id) => all.find((n) => attr(n, 'id') === id))
      .filter((n): n is Tree.Element => !!n && n !== node)
      .map((n) => attr(n, 'aria-label') || ownText(n))
      .filter(Boolean)
      .join(' ')
  const label = id
    ? all
        .filter((e) => e.tagName === 'label' && attr(e, 'for') === id)
        .map(ownText)
        .filter(Boolean)
        .join(' ')
    : ''
  let parent: Tree.ParentNode | null = node.parentNode
  while (parent && (!('tagName' in parent) || parent.tagName !== 'label'))
    parent = 'parentNode' in parent ? parent.parentNode : null
  const implicit = parent && 'tagName' in parent ? ownText(parent) : ''
  const alt = attr(node, 'alt'),
    value = attr(node, 'value'),
    type = attr(node, 'type')
  const linked = reference('aria-labelledby')
  const direct = attr(node, 'aria-label') || ''
  const native =
    node.tagName === 'img'
      ? (alt ?? '')
      : node.tagName === 'input' && ['button', 'submit', 'reset'].includes(type ?? '')
        ? (value ?? '')
        : node.tagName === 'input' && type === 'image'
          ? (alt ?? '')
          : ownText(node)
  const title = attr(node, 'title') ?? ''
  const items = [
    ['aria-labelledby', linked],
    ['aria-label', direct],
    ['label', label || implicit],
    ['native content', native],
    ['title', title],
  ]
  const [source, name] = items.find(([, value]) => value) || ['none', '']
  const description =
    reference('aria-describedby') || attr(node, 'aria-description') || (source === 'title' ? '' : title)
  return { name, description, source }
}
const cite = p(
  'Inspect common HTML and ARIA patterns from supplied markup. Results are a static review of supported checks.',
  'افحص أنماط HTML وARIA الشائعة من الشيفرة المدخلة. النتائج مراجعة ثابتة للفحوص المدعومة.',
)
export const operations: Operation[] = [
  tool(
    482,
    'التحقق من سمات وقيم ARIA في HTML',
    [b('HTML markup', 'شيفرة HTML', '<button role="button" aria-expanded="maybe">Menu</button>')],
    ([source]) => {
      const all = elements(source),
        ids = new Set(all.map((e) => attr(e, 'id')).filter((id): id is string => !!id)),
        out: string[] = []
      for (const node of all) {
        const line = node.sourceCodeLocation?.startLine || 1
        const role = attr(node, 'role')
          ?.trim()
          .split(/\s+/)
          .find((r) => roles.has(r as never))
        const meta = role ? roles.get(role as never) : undefined
        if (attr(node, 'role') && !role) out.push('Line ' + line + ': unknown role')
        for (const { name, value } of node.attrs.filter((a) => a.name.startsWith('aria-'))) {
          const check = aria.get(name as ARIAProperty)
          if (!check) out.push('Line ' + line + ': unknown attribute ' + name)
          else if (!humanValue(check, value, ids)) out.push('Line ' + line + ': invalid value for ' + name)
          else if (meta?.prohibitedProps && Object.hasOwn(meta.prohibitedProps, name))
            out.push('Line ' + line + ': ' + name + ' prohibited for ' + role)
        }
        if (meta && !meta.abstract)
          for (const property of Object.keys(meta.requiredProps)) {
            if (attr(node, property) === undefined) out.push('Line ' + line + ': ' + role + ' requires ' + property)
          }
      }
      return out.slice(0, 300).join('\n') || 'No issues found in supported ARIA checks.'
    },
    'Line 1: invalid value for aria-expanded',
    cite,
  ),
  tool(
    487,
    'اختبار ظهور مؤشر التركيز بلوحة المفاتيح',
    [
      choice(p('Focus ring example', 'مثال حلقة التركيز'), [
        ['solid', 'High-contrast solid focus ring', 'حلقة تركيز واضحة'],
        ['dotted', 'Dotted focus ring', 'حلقة تركيز منقطة'],
        ['default', 'Browser default', 'افتراضي المتصفح'],
      ]),
    ],
    ([style]) => ({ text: 'Focus style: ' + style, panel: { kind: 'focus', style } }),
    'Focus style: solid',
    p(
      'Tab through interactive controls to compare visible keyboard focus rings.',
      'تنقّل بين عناصر التحكم بزر Tab لمقارنة حلقات التركيز المرئية.',
    ),
  ),
  tool(
    488,
    'فحص الاسم والوصف الميسّرين لعنصر HTML',
    [
      b(
        'HTML containing the element and any labels',
        'شيفرة HTML للعنصر وتسمياته',
        '<label for="mail">Work email</label><input id="mail" aria-describedby="note"><p id="note">For account access</p>',
      ),
      f('Target ID', 'معرّف العنصر', 'mail'),
    ],
    ([source, id]) => {
      const all = elements(source),
        matches = all.filter((e) => attr(e, 'id') === id)
      if (matches.length !== 1) invalid('Provide a unique element ID.', 'أدخل معرّف عنصر فريدًا.')
      const result = nameData(matches[0], all)
      return (
        'Name: ' +
        (result.name || '—') +
        '\nDescription: ' +
        (result.description || '—') +
        '\nName source: ' +
        result.source
      )
    },
    'Name: Work email\nDescription: For account access\nName source: label',
    cite,
  ),
  tool(
    490,
    'فحص ارتباط رؤوس جداول HTML بالخلايا',
    [
      b(
        'One HTML table',
        'جدول HTML واحد',
        '<table><tr><th scope="col">Quarter</th><th scope="col">Sales</th></tr><tr><td>Q1</td><td>20</td></tr></table>',
      ),
    ],
    ([source]) => {
      const all = elements(source)
      if (all.filter((e) => e.tagName === 'table').length !== 1)
        invalid('Supply one table at a time.', 'أدخل جدولاً واحدًا كل مرة.')
      const cells = all.filter((e) => ['td', 'th'].includes(e.tagName))
      if (cells.some((e) => [attr(e, 'rowspan'), attr(e, 'colspan')].some((v) => v !== undefined && v !== '1')))
        invalid(
          'This checker supports simple tables without merged cells.',
          'يدعم الفاحص الجداول البسيطة دون خلايا مدمجة.',
        )
      const tableRows = all.filter((e) => e.tagName === 'tr')
      const grid = tableRows.map((tr) => cells.filter((c) => c.parentNode === tr))
      if (cells.length > 400) invalid()
      const report = grid.flatMap((row, y) =>
        row.flatMap((node, x) => {
          if (node.tagName !== 'td') return []
          const explicit = attr(node, 'headers')
          const stored = explicit
            ? explicit
                .split(/\s+/)
                .filter(Boolean)
                .map((id) => cells.find((c) => c.tagName === 'th' && attr(c, 'id') === id))
                .filter((e): e is Tree.Element => !!e)
            : [
                ...grid
                  .slice(0, y)
                  .map((r) => r[x])
                  .filter((e) => e?.tagName === 'th' && ['col', undefined].includes(attr(e, 'scope'))),
                ...row.slice(0, x).filter((e) => e.tagName === 'th' && attr(e, 'scope') === 'row'),
              ]
          const names = stored.map(ownText).filter(Boolean)
          return [
            String(y + 1) +
              ':' +
              (x + 1) +
              ' ' +
              ownText(node).slice(0, 48) +
              ' → ' +
              (names.join(' / ') || '(no header found)'),
          ]
        }),
      )
      return report.join('\n') || 'No data cells found.'
    },
    '2:1 Q1 → Quarter\n2:2 20 → Sales',
    cite,
  ),
  tool(
    491,
    'معاينة تكبير النص والتفافه في عرض ضيق',
    [
      b('Text sample', 'نص المعاينة', 'Open Kit works locally on every device.'),
      n('Viewport width (CSS px)', 'عرض مساحة العرض بالبكسل', 320),
      n('Text zoom percent', 'نسبة تكبير النص', 200),
    ],
    async ([value, w, z]) => {
      const width = between(Number(w), 160, 1100),
        fontsize = (16 * between(Number(z), 100, 400)) / 100
      if (value.length > 6000) invalid()
      const canvas = await createCanvas(width, 50),
        ctx = canvas.getContext('2d')
      ctx.font = fontsize + 'px sans-serif'
      const size = width - 32,
        lines: string[] = []
      let overflow = 0
      for (const paragraph of value.split(/\r?\n/)) {
        let row = ''
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
          if (ctx.measureText(word).width > size) overflow++
          const test = row ? row + ' ' + word : word
          if (row && ctx.measureText(test).width > size) {
            lines.push(row)
            row = word
          } else row = test
        }
        lines.push(row)
      }
      if (lines.length > 100) invalid()
      const height = 40 + lines.length * 1.35 * fontsize
      const image = svg(
        '<rect width="100%" height="100%" fill="#211e27"/>' +
          lines
            .map(
              (text, i) =>
                '<text x="16" y="' +
                (20 + fontsize + i * fontsize * 1.35) +
                '" font-size="' +
                fontsize +
                '" font-family="sans-serif" fill="#fff">' +
                escapeMarkup(text) +
                '</text>',
            )
            .join(''),
        width,
        height,
        'text-reflow.svg',
      )
      return { ...image, text: 'Lines: ' + lines.length + '\nUnbroken tokens wider than the viewport: ' + overflow }
    },
    /^Lines: [23]\nUnbroken tokens wider than the viewport: 0$/,
    p(
      'Preview normal word wrapping and detect unbroken words wider than a chosen viewport at the selected text zoom.',
      'عاين التفاف الكلمات الطبيعي واكتشف الكلمات غير القابلة للكسر التي تتجاوز عرض مساحة العرض عند التكبير.',
    ),
  ),
]
