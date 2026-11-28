import { parse as cssParse, generate as cssGenerate, walk as cssWalk } from 'css-tree'
import { parse as parseHtml, parseFragment, serialize, type DefaultTreeAdapterTypes } from 'parse5'
import { XMLParser, XMLValidator } from 'fast-xml-parser'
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
  operation,
  outputFile,
  pair,
  text,
  type FieldSpec,
} from './model'

type Node = DefaultTreeAdapterTypes.Node
type Element = DefaultTreeAdapterTypes.Element
const p = pair
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const n = (en: string, ar: string, sample: number) => decimal(p(en, ar), sample, true)
const html = (sample: string) => b('Pasted HTML source', 'شيفرة HTML ملصقة', sample)
const web = (id: number, ar: string, fields: FieldSpec[], run: Parameters<typeof operation>[4], expected: string) =>
  operation(id, ar, 'developer', fields, run, expected)

function document(input: string) {
  if (input.length > 180000) invalid('Use at most 180,000 characters of HTML.', 'استخدم حتى ١٨٠ ألف محرف HTML.')
  return parseHtml(input, { sourceCodeLocationInfo: true })
}
function elements(root: Node) {
  const result: Element[] = []
  const stack = [root]
  while (stack.length) {
    const item = stack.pop()!
    if ('tagName' in item) result.push(item)
    if ('childNodes' in item) for (let i = item.childNodes.length - 1; i >= 0; i--) stack.push(item.childNodes[i])
  }
  return result
}
function attr(node: Element, name: string) {
  return node.attrs.find((attribute) => attribute.name === name)?.value
}
function label(node: Element) {
  let contents = ''
  const pending: Node[] = [...node.childNodes].reverse()
  while (pending.length) {
    const next = pending.pop()!
    if (next.nodeName === '#text' && 'value' in next) contents += next.value + ' '
    if ('tagName' in next && ['script', 'style', 'template'].includes(next.tagName)) continue
    if ('childNodes' in next) for (let i = next.childNodes.length - 1; i >= 0; i--) pending.push(next.childNodes[i])
  }
  return contents.trim().replace(/\s+/g, ' ')
}
function desc(node: Element) {
  return '<' + node.tagName + '>' + (attr(node, 'id') ? '#' + attr(node, 'id') : '')
}
function lineNumber(node: Element) {
  return node.sourceCodeLocation?.startLine ?? 0
}
function headings(nodes: Element[]) {
  return nodes.filter((node) => /^h[1-6]$/.test(node.tagName))
}
function landmarks(nodes: Element[]) {
  const implicit: Record<string, string> = {
    main: 'main',
    nav: 'navigation',
    aside: 'complementary',
    header: 'banner',
    footer: 'contentinfo',
    form: 'form',
  }
  return nodes.flatMap((node) => {
    let role = attr(node, 'role')?.split(/\s+/)[0]
    if (!role && ['footer', 'header'].includes(node.tagName)) {
      let parent = node.parentNode
      while (parent && 'tagName' in parent && !['html', 'body'].includes(parent.tagName)) {
        if (['article', 'aside', 'main', 'nav', 'section'].includes(parent.tagName)) return []
        parent = parent.parentNode
      }
    }
    if (!role && node.tagName === 'form' && !attr(node, 'aria-label') && !attr(node, 'aria-labelledby')) return []
    role ??= implicit[node.tagName]
    return role &&
      ['banner', 'complementary', 'contentinfo', 'form', 'main', 'navigation', 'region', 'search'].includes(role)
      ? [role + '\t' + desc(node) + '\t' + (attr(node, 'aria-label') ?? '')]
      : []
  })
}
function webUrl(value: string) {
  const result = new URL(value)
  if (!['http:', 'https:'].includes(result.protocol) || result.username || result.password)
    invalid('Enter a valid HTTP or HTTPS URL.', 'أدخل رابط HTTP أو HTTPS صالحًا.')
  return result
}
function links(source: string) {
  return elements(document(source)).filter((node) => node.tagName === 'a' && attr(node, 'href'))
}
function language(value: string) {
  try {
    return Intl.getCanonicalLocales(value).length === 1
  } catch {
    return false
  }
}
function xmlText(value: string, tag: string) {
  if (/<!DOCTYPE/i.test(value) || XMLValidator.validate(value) !== true)
    invalid('Provide valid XML without a DOCTYPE.', 'أدخل XML صالحًا دون DOCTYPE.')
  const parsed = new XMLParser({ ignoreAttributes: false, parseTagValue: false }).parse(value)
  const root = Object.keys(parsed).find((key) => !key.startsWith('?'))
  if (root !== tag)
    invalid('Expected an XML root element named ' + tag + '.', 'عنصر XML الجذري المتوقع هو ' + tag + '.')
  return parsed[tag]
}
function sourceLabel(nodes: Element[], node: Element) {
  const refs = attr(node, 'aria-labelledby')
  if (refs) {
    const matches = refs
      .trim()
      .split(/\s+/)
      .map((id) => nodes.find((item) => attr(item, 'id') === id))
      .filter((item) => item !== undefined)
    const lookup = matches.map((item) => label(item)).filter(Boolean)
    if (lookup.length) return lookup.join(' ')
  }
  return attr(node, 'aria-label')?.trim() || label(node) || attr(node, 'title')?.trim() || ''
}
function checks(nodes: Element[], tags: string[]) {
  return nodes.filter((node) => tags.includes(node.tagName))
}
function meta(nodes: Element[], key: string) {
  return nodes
    .filter((node) => node.tagName === 'meta')
    .find((node) => (attr(node, 'name') ?? attr(node, 'property'))?.toLowerCase() === key)
}
function scriptCode(value: string) {
  return value
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}
function xPattern(pattern: string) {
  return new RegExp(
    '^' +
      pattern
        .split('*')
        .map((part, i, all) => {
          const end = i === all.length - 1 && part.endsWith('$')
          return (end ? part.slice(0, -1) : part).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (end ? '$' : '')
        })
        .join('.*'),
  )
}
async function prettier(input: string, mode: 'html' | 'css' | 'babel') {
  if (input.length > 160000) invalid('Use at most 160,000 characters.', 'استخدم حتى ١٦٠ ألف محرف.')
  const formatter = await import('prettier/standalone')
  if (mode === 'html')
    return formatter.format(input, { parser: 'html', plugins: [(await import('prettier/plugins/html')).default] })
  if (mode === 'css')
    return formatter.format(input, { parser: 'css', plugins: [(await import('prettier/plugins/postcss')).default] })
  const plugins = await Promise.all([import('prettier/plugins/babel'), import('prettier/plugins/estree')])
  return formatter.format(input, { parser: 'babel', plugins: plugins.map((plugin) => plugin.default) })
}

export const operations = [
  web(
    376,
    'تنسيق HTML',
    [html('<p>one</p><p>two</p>')],
    ([input]) => prettier(input, 'html'),
    '<p>one</p>\n<p>two</p>\n',
  ),
  web(
    377,
    'تصغير HTML بإزالة التعليقات العادية',
    [html('<p> Hello </p><!-- note --><p>World</p>')],
    ([input]) => {
      const fragment = parseFragment(input, { sourceCodeLocationInfo: true, scriptingEnabled: true })
      const stack: Node[] = [fragment]
      const ranges: [number, number][] = []
      while (stack.length) {
        const item = stack.pop()!
        if (
          item.nodeName === '#comment' &&
          'data' in item &&
          'sourceCodeLocation' in item &&
          item.sourceCodeLocation &&
          !/^\s*\[if/i.test(item.data)
        ) {
          ranges.push([item.sourceCodeLocation.startOffset, item.sourceCodeLocation.endOffset])
        }
        if ('childNodes' in item) stack.push(...item.childNodes.slice(0, 25000))
      }
      let output = input
      for (const [start, finish] of ranges.sort((a, b) => b[0] - a[0]))
        output = output.slice(0, start) + output.slice(finish)
      return output.trim()
    },
    '<p> Hello </p><p>World</p>',
  ),
  web(
    378,
    'تنسيق CSS',
    [b('CSS source', 'شيفرة CSS', '.x{color:red}')],
    ([input]) => prettier(input, 'css'),
    '.x {\n  color: red;\n}\n',
  ),
  web(
    379,
    'تصغير CSS',
    [b('CSS source', 'شيفرة CSS', '.x { color: red; }')],
    ([input]) =>
      cssGenerate(
        cssParse(input, {
          onParseError: (error) => {
            throw error
          },
        }),
      ),
    '.x{color:red}',
  ),
  web(
    380,
    'تنسيق JavaScript',
    [b('JavaScript source', 'شيفرة JavaScript', 'const x={a:1}')],
    ([input]) => prettier(input, 'babel'),
    'const x = { a: 1 };\n',
  ),
  web(
    381,
    'تصغير JavaScript',
    [b('JavaScript source', 'شيفرة JavaScript', 'function twice(value){ return value * 2; }')],
    async ([input]) => {
      if (input.length > 150000)
        invalid('Use JavaScript under 150,000 characters.', 'استخدم شيفرة JavaScript لا تتجاوز ١٥٠ ألف محرف.')
      const { minify } = await import('terser')
      return (await minify(input, { mangle: false })).code ?? ''
    },
    'function twice(value){return 2*value}',
  ),
  web(
    383,
    'التحقق من صياغة مستند HTML',
    [html('<!doctype html><html lang=en><head><title>Demo</title></head><body><p>Hello</p></body></html>')],
    ([input]) => {
      const errors: string[] = []
      parseHtml(input, {
        onParseError: (error) => {
          if (errors.length < 100) errors.push(error.startLine + ':' + error.startCol + '\t' + error.code)
        },
      })
      return errors.join('\n') || 'No HTML parser errors'
    },
    'No HTML parser errors',
  ),
  web(
    384,
    'عرض هيكل عناوين ومعالم مستند HTML',
    [html('<main><h1>Docs</h1><h2>Examples</h2></main>')],
    ([input]) => {
      const nodes = elements(document(input))
      const heads = headings(nodes).map((node) => node.tagName.toUpperCase() + '\t' + label(node))
      const regions = landmarks(nodes)
      return 'Headings:\n' + (heads.join('\n') || '—') + '\nLandmarks:\n' + (regions.join('\n') || '—')
    },
    'Headings:\nH1\tDocs\nH2\tExamples\nLandmarks:\nmain\t<main>\t',
  ),
  web(
    385,
    'تحرير دمج خلايا جدول HTML',
    [
      html('<table><tr><td id="cell">Total</td></tr></table>'),
      f('Cell ID', 'معرّف الخلية', 'cell'),
      n('Column span', 'امتداد الأعمدة', 2),
      n('Row span', 'امتداد الصفوف', 1),
    ],
    ([input, target, x, y]) => {
      const fragment = parseFragment(input)
      const selected = checks(elements(fragment), ['td', 'th']).filter((node) => attr(node, 'id') === target)
      if (selected.length !== 1)
        invalid('Exactly one matching table cell ID is required.', 'يجب أن يوجد معرّف خلية جدول مطابق وفريد.')
      const attrs = selected[0].attrs.filter((item) => !['rowspan', 'colspan'].includes(item.name))
      const cols = between(integer(x), 1, 1000),
        rows = between(integer(y), 1, 65534)
      if (cols > 1) attrs.push({ name: 'colspan', value: String(cols) })
      if (rows > 1) attrs.push({ name: 'rowspan', value: String(rows) })
      selected[0].attrs = attrs
      return serialize(fragment)
    },
    '<table><tbody><tr><td id="cell" colspan="2">Total</td></tr></tbody></table>',
  ),
  web(
    386,
    'إنشاء نموذج HTML ذي حقول معنونة',
    [
      b(
        'Rows: field name | label | input type',
        'الأسطر: اسم الحقل | التسمية | نوع الحقل',
        'email | Your email | email',
      ),
    ],
    ([input]) => {
      const rows = itemList(input)
      const used = new Set<string>()
      if (rows.length > 100) invalid()
      const fields = rows.map((row) => {
        const [key, label, kind, ...rest] = row.split('|').map((value) => value.trim())
        if (
          !/^\w[\w-]{0,50}$/.test(key) ||
          !label ||
          used.has(key) ||
          !['text', 'email', 'date', 'number', 'tel', 'url', 'password'].includes(kind) ||
          rest.length
        )
          invalid()
        used.add(key)
        return (
          '  <label for="' +
          key +
          '">' +
          escapeMarkup(label) +
          '</label>\n  <input type="' +
          kind +
          '" id="' +
          key +
          '" name="' +
          key +
          '">'
        )
      })
      return '<form>\n' + fields.join('\n') + '\n  <button type="submit">Submit</button>\n</form>'
    },
    '<form>\n  <label for="email">Your email</label>\n  <input type="email" id="email" name="email">\n  <button type="submit">Submit</button>\n</form>',
  ),
  web(
    387,
    'تكوين قيود iframe في HTML',
    [
      f('Embedded HTTPS URL', 'عنوان HTTPS للمحتوى', 'https://example.com/'),
      f('Frame title', 'عنوان الإطار', 'Embedded content'),
      f('Sandbox permissions (space-separated)', 'أذونات sandbox (مفصولة بمسافات)', 'allow-forms', true),
    ],
    ([url, title, permissions]) => {
      const uri = webUrl(url)
      if (uri.protocol !== 'https:') invalid()
      const allow = new Set([
        'allow-downloads',
        'allow-forms',
        'allow-modals',
        'allow-orientation-lock',
        'allow-pointer-lock',
        'allow-popups',
        'allow-popups-to-escape-sandbox',
        'allow-presentation',
        'allow-same-origin',
        'allow-scripts',
        'allow-storage-access-by-user-activation',
        'allow-top-navigation-by-user-activation',
      ])
      const parts = permissions.trim().split(/\s+/).filter(Boolean)
      if (parts.some((token) => !allow.has(token)))
        invalid('Use valid iframe sandbox tokens.', 'استخدم رموز sandbox صالحة.')
      return (
        '<iframe src="' +
        escapeMarkup(uri.href) +
        '" title="' +
        escapeMarkup(title) +
        '" sandbox="' +
        [...new Set(parts)].join(' ') +
        '" loading="lazy"></iframe>'
      )
    },
    '<iframe src="https://example.com/" title="Embedded content" sandbox="allow-forms" loading="lazy"></iframe>',
  ),
  web(
    388,
    'فحص روابط المعالم الداخلية في HTML',
    [html('<a href="#missing">Jump</a><div id="here">Here</div>')],
    ([input]) => {
      const nodes = elements(document(input)),
        ids = new Set(nodes.map((node) => attr(node, 'id')).filter(Boolean))
      return (
        nodes
          .filter((el) => el.tagName === 'a')
          .flatMap((el) => {
            const href = attr(el, 'href')
            if (!href?.startsWith('#') || href.length === 1) return []
            const fragment = decodeURIComponent(href.slice(1))
            return ids.has(fragment) ? [] : [lineNumber(el) + '\tMissing #' + fragment]
          })
          .join('\n') || 'No missing fragment targets'
      )
    },
    '1\tMissing #missing',
  ),
  web(
    391,
    'تنسيق جدول Markdown من صفوف مفصولة بشرطات عمودية',
    [b('Header and rows with | between cells', 'رأس وصفوف مفصولة بعلامة |', 'Name|Score\nAda|99')],
    ([raw]) => {
      const rows = itemList(raw).map((line) =>
        line
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((v) => v.trim()),
      )
      if (!rows.length || rows[0].length > 50 || rows.some((row) => row.length !== rows[0].length)) invalid()
      const widths = rows[0].map((_, i) => Math.max(3, ...rows.map((row) => row[i].length)))
      const row = (items: string[]) => '| ' + items.map((c, i) => c.padEnd(widths[i])).join(' | ') + ' |'
      return [row(rows[0]), row(widths.map((w) => '-'.repeat(w))), ...rows.slice(1).map(row)].join('\n')
    },
    '| Name | Score |\n| ---- | ----- |\n| Ada  | 99    |',
  ),
  web(
    392,
    'تحديث بيانات Markdown الأمامية',
    [
      b('Markdown source', 'مصدر Markdown', '---\ntitle: Old\n---\n# Page'),
      f('Property name', 'اسم الخاصية', 'title'),
      f('Property value', 'قيمة الخاصية', 'Updated'),
    ],
    async ([raw, key, value]) => {
      if (!/^[a-z][a-z0-9_-]{0,79}$/i.test(key) || ['constructor', 'prototype', '__proto__'].includes(key)) invalid()
      const { default: yaml } = await import('yaml')
      const normalized = raw.replace(/\r\n/g, '\n')
      const header = /^---[\t ]*\n([\s\S]*?)\n---[\t ]*(?:\n|$)/.exec(normalized)
      const parsed = header ? yaml.parse(header[1], { maxAliasCount: 20 }) : {}
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        invalid('Use a mapping in the YAML front matter.', 'استخدم خريطة مفاتيح في ترويسة YAML.')
      return (
        '---\n' +
        yaml.stringify(Object.fromEntries([...Object.entries(parsed), [key, value]])) +
        '---\n' +
        normalized.slice(header?.[0].length ?? 0)
      )
    },
    '---\ntitle: Updated\n---\n# Page',
  ),
  web(
    393,
    'التحقق من مراجع الروابط في Markdown',
    [b('Markdown source', 'مصدر Markdown', '[Example][missing]\n\n[other]: https://example.com/')],
    ([input]) => {
      const refs = new Set([...input.matchAll(/^ {0,3}\[([^\]\n]+)\]:\s*\S+/gm)].map((match) => match[1].toLowerCase()))
      const usage = [
        ...new Set(
          [...input.matchAll(/\[([^\]\n]+)\]\[([^\]\n]*)\]/g)].map((match) => (match[2] || match[1]).toLowerCase()),
        ),
      ]
      return usage.filter((id) => !refs.has(id)).join('\n') || 'All explicit reference links resolve'
    },
    'missing',
  ),
  web(
    398,
    'إنشاء تخطيط CSS Grid',
    [n('Equal-width columns', 'أعمدة متساوية', 3), n('Gap (px)', 'الفجوة (بكسل)', 12)],
    ([cols, gap]) =>
      'display: grid;\ngrid-template-columns: repeat(' +
      between(integer(cols), 1, 48) +
      ', minmax(0, 1fr));\ngap: ' +
      between(integer(gap), 0, 1000) +
      'px;',
    'display: grid;\ngrid-template-columns: repeat(3, minmax(0, 1fr));\ngap: 12px;',
  ),
  web(
    399,
    'إنشاء تخطيط CSS Flexbox',
    [
      choice(p('Direction', 'الاتجاه'), [
        ['row', 'Row', 'صف'],
        ['column', 'Column', 'عمود'],
      ]),
      choice(p('Justify content', 'محاذاة المحتوى'), [
        ['space-between', 'Space between', 'مسافة بين العناصر'],
        ['center', 'Center', 'وسط'],
        ['start', 'Start', 'البداية'],
      ]),
      n('Gap (px)', 'الفجوة (بكسل)', 12),
    ],
    ([direction, align, gap]) =>
      'display: flex;\nflex-direction: ' +
      direction +
      ';\njustify-content: ' +
      align +
      ';\ngap: ' +
      between(integer(gap), 0, 1000) +
      'px;',
    'display: flex;\nflex-direction: row;\njustify-content: space-between;\ngap: 12px;',
  ),
  web(
    480,
    'فحص ترتيب مستويات العناوين',
    [html('<h1>Title</h1><h3>Skip</h3>')],
    ([source]) => {
      let previous = 0
      const issues = []
      for (const item of headings(elements(document(source)))) {
        const next = Number(item.tagName[1])
        if (next > previous + 1) issues.push(lineNumber(item) + '\tH' + previous + ' → H' + next + '\t' + label(item))
        previous = next
      }
      return issues.join('\n') || 'No skipped heading levels'
    },
    '1\tH1 → H3\tSkip',
  ),
  web(
    481,
    'فحص معالم الصفحة من HTML',
    [html('<nav aria-label="Main"></nav><main id="content"></main>')],
    ([source]) => landmarks(elements(document(source))).join('\n') || 'No landmarks recognized',
    'navigation\t<nav>\tMain\nmain\t<main>#content\t',
  ),
  web(
    483,
    'فحص ارتباط تسميات حقول النموذج',
    [html('<label for="mail">Email</label><input id="mail"><input id="name">')],
    ([source]) => {
      const nodes = elements(document(source)),
        labels = checks(nodes, ['label'])
      return (
        checks(nodes, ['input', 'select', 'textarea'])
          .filter((el) => attr(el, 'type') !== 'hidden')
          .flatMap((el) => {
            const key = attr(el, 'id')
            if (key && labels.some((node) => attr(node, 'for') === key)) return []
            let parent = el.parentNode
            while (parent && 'tagName' in parent) {
              if (parent.tagName === 'label' && !attr(parent, 'for')) return []
              parent = parent.parentNode
            }
            if (attr(el, 'aria-label')?.trim()) return []
            if (
              attr(el, 'aria-labelledby')
                ?.split(/\s+/)
                .some((id) => nodes.some((node) => attr(node, 'id') === id && label(node)))
            )
              return []
            return [lineNumber(el) + '\t' + desc(el) + '\tNo associated label']
          })
          .join('\n') || 'No missing form labels'
      )
    },
    '1\t<input>#name\tNo associated label',
  ),
  web(
    484,
    'فحص النص البديل للصور من HTML',
    [html('<img src="hero.png"><img src="decor.png" alt="">')],
    ([source]) =>
      checks(elements(document(source)), ['img'])
        .flatMap((el) =>
          attr(el, 'alt') === undefined ? [lineNumber(el) + '\tMissing alt\t' + (attr(el, 'src') ?? '')] : [],
        )
        .join('\n') || 'Each image has an alt attribute',
    '1\tMissing alt\thero.png',
  ),
  web(
    485,
    'فحص ترميز الصور التزيينية',
    [html('<img src="shape.svg" role="presentation" alt="Shape">')],
    ([source]) =>
      checks(elements(document(source)), ['img'])
        .flatMap((el) =>
          ['presentation', 'none'].includes(attr(el, 'role') ?? '') && attr(el, 'alt') !== ''
            ? [lineNumber(el) + '\tPresentational image should have alt=""\t' + (attr(el, 'src') ?? '')]
            : [],
        )
        .join('\n') || 'No conflicts in explicitly presentational images',
    '1\tPresentational image should have alt=""\tshape.svg',
  ),
  web(
    486,
    'معاينة ترتيب التركيز وفق عناصر HTML وtabindex',
    [html('<button id="one">A</button><button id="two" tabindex="2">B</button>')],
    ([source]) => {
      const nodes = elements(document(source))
      const list = nodes
        .flatMap((node, i) => {
          const tab = attr(node, 'tabindex'),
            previous = tab && /^-?\d+$/.test(tab) ? Number(tab) : 0
          if (
            previous < 0 ||
            attr(node, 'disabled') !== undefined ||
            attr(node, 'hidden') !== undefined ||
            attr(node, 'type') === 'hidden'
          )
            return []
          if (
            tab === undefined &&
            !['button', 'input', 'select', 'textarea', 'summary'].includes(node.tagName) &&
            !(node.tagName === 'a' && attr(node, 'href') !== undefined)
          )
            return []
          let parent = node.parentNode
          while (parent && 'tagName' in parent) {
            if (attr(parent, 'hidden') !== undefined || attr(parent, 'inert') !== undefined) return []
            parent = parent.parentNode
          }
          return [{ node, i, order: previous > 0 ? previous : Infinity }]
        })
        .sort((a, b) => a.order - b.order || a.i - b.i)
      return (
        list.map(({ node }, i) => i + 1 + '\t' + desc(node) + '\t' + sourceLabel(nodes, node)).join('\n') ||
        'No static focus targets'
      )
    },
    '1\t<button>#two\tB\n2\t<button>#one\tA',
  ),
  web(
    489,
    'كشف تكرار اسم الرابط لوجهات مختلفة',
    [html('<a href="/a">Details</a><a href="/b">Details</a>')],
    ([source]) => {
      const nodes = elements(document(source)),
        groups = new Map<string, Set<string>>()
      for (const node of checks(nodes, ['a'])) {
        const href = attr(node, 'href'),
          name = sourceLabel(nodes, node)
        if (!href || !name) continue
        const items = groups.get(name) ?? new Set()
        items.add(href)
        groups.set(name, items)
      }
      return (
        [...groups]
          .filter(([, urls]) => urls.size > 1)
          .map(([name, urls]) => name + '\t' + [...urls].join(', '))
          .join('\n') || 'No repeated names with different destinations'
      )
    },
    'Details\t/a, /b',
  ),
  web(
    492,
    'فحص قواعد CSS الخاصة بتقليل الحركة',
    [b('CSS stylesheet', 'ورقة أنماط CSS', '@media (prefers-reduced-motion: reduce){.a{animation:none}}')],
    ([source]) => {
      const media: string[] = []
      cssWalk(cssParse(source), {
        visit: 'Atrule',
        enter(node) {
          if (node.name === 'media' && node.prelude) {
            const query = cssGenerate(node.prelude)
            if (/\(prefers-reduced-motion:reduce\)/i.test(query)) media.push(query)
          }
        },
      })
      return media.join('\n') || 'No reduced-motion media query found'
    },
    '(prefers-reduced-motion:reduce)',
  ),
  web(
    494,
    'التحقق من تحديد لغة الصفحة',
    [html('<html lang="ar"></html>')],
    ([source]) => {
      const node = elements(document(source)).find((el) => el.tagName === 'html'),
        mark = node ? attr(node, 'lang') : undefined
      return mark && language(mark)
        ? 'Valid language: ' + Intl.getCanonicalLocales(mark)[0]
        : 'Missing or invalid html lang'
    },
    'Valid language: ar',
  ),
  web(
    495,
    'فحص سمات اللغة في المقاطع متعددة اللغات',
    [html('<html lang="en"><p>Read <span lang="ar">مرحبا</span></p></html>')],
    ([source]) =>
      elements(document(source))
        .filter((node) => node.tagName !== 'html' && attr(node, 'lang') !== undefined)
        .map((node) => {
          const lang = attr(node, 'lang')!
          return lineNumber(node) + '\t' + desc(node) + '\t' + lang + '\t' + (language(lang) ? 'valid' : 'invalid')
        })
        .join('\n') || 'No inline language declarations found',
    '1\t<span>\tar\tvalid',
  ),
  web(
    496,
    'فحص وسم العرض للجوال في HTML',
    [html('<meta name="viewport" content="width=device-width, initial-scale=1">')],
    ([source]) => {
      const viewport = meta(elements(document(source)), 'viewport')
      if (!viewport) return 'Missing viewport meta tag'
      const content = attr(viewport, 'content') ?? ''
      return (
        content +
        '\nResponsive width: ' +
        (/width\s*=\s*device-width/i.test(content) ? 'Yes' : 'No') +
        '\nZoom restriction detected: ' +
        (/user-scalable\s*=\s*(?:no|0)\b|max(?:imum)?-scale\s*=\s*1(?:\.0+)?(?:,|$)/i.test(content) ? 'Yes' : 'No')
      )
    },
    'width=device-width, initial-scale=1\nResponsive width: Yes\nZoom restriction detected: No',
  ),
  web(
    499,
    'فحص وسوم المتحدث والمؤثرات في الترجمة',
    [
      b(
        'SRT or WebVTT caption text',
        'نص ترجمة SRT أو WebVTT',
        '1\n00:00:01,000 --> 00:00:03,000\nALEX: Hello.\n[door opens]',
      ),
    ],
    ([input]) => {
      const speaker = [...input.matchAll(/^(?:\p{Lu}[\p{Lu}\d ]{1,29}:|<v [^>]+>)/gmu)].length
      const cues = [...input.matchAll(/\[[^\]\n]{1,80}\]|♪[^♪\n]{1,140}♪/g)].length
      return 'Speaker labels found: ' + speaker + '\nSound cues found: ' + cues
    },
    'Speaker labels found: 1\nSound cues found: 1',
  ),
  web(
    500,
    'إنشاء تقرير مشكلة إمكانية وصول',
    [
      f('Page or component', 'الصفحة أو المكوّن', 'Account form'),
      f('Issue', 'المشكلة', 'Missing label'),
      b('How to reproduce', 'خطوات التكرار', 'Tab to the email input.'),
      b('Expected behavior', 'السلوك المتوقع', 'The control is announced as Email.'),
    ],
    ([page, issue, steps, expected]) =>
      outputFile(
        '# ' +
          issue +
          '\n\nPage: ' +
          page +
          '\n\n## Steps to reproduce\n\n' +
          steps +
          '\n\n## Expected behavior\n\n' +
          expected +
          '\n',
        'accessibility-report.md',
        'text/markdown',
      ),
    '# Missing label\n\nPage: Account form\n\n## Steps to reproduce\n\nTab to the email input.\n\n## Expected behavior\n\nThe control is announced as Email.\n',
  ),
  web(
    982,
    'إنشاء بيانات Schema.org بصيغة JSON-LD',
    [
      f('Schema type', 'نوع Schema', 'WebSite'),
      f('Name', 'الاسم', 'Open Kit'),
      f('Website URL', 'رابط الموقع', 'https://example.com/'),
    ],
    ([kind, name, url]) => {
      if (!/^[A-Z][a-zA-Z0-9]{1,60}$/.test(kind)) invalid()
      return (
        '<script type="application/ld+json">' +
        scriptCode(asJson({ '@context': 'https://schema.org', '@type': kind, name, url: webUrl(url).href })) +
        '</script>'
      )
    },
    '<script type="application/ld+json">{\n  "@context": "https://schema.org",\n  "@type": "WebSite",\n  "name": "Open Kit",\n  "url": "https://example.com/"\n}</script>',
  ),
  web(
    985,
    'اختبار مسار حسب قواعد robots.txt',
    [
      b('robots.txt text', 'نص robots.txt', 'User-agent: *\nDisallow: /private/\nAllow: /private/public'),
      f('Crawler product token', 'رمز الزاحف', 'ExampleBot'),
      f('URL path including query', 'مسار الرابط مع الاستعلام', '/private/public/file'),
    ],
    ([input, crawler, path]) => {
      if (!/^[\w-]{1,80}$/.test(crawler) || !/^\/[^\s]*$/.test(path) || input.length > 50000) invalid()
      type Rule = { allow: boolean; pattern: string }
      type Group = { agents: string[]; rules: Rule[] }
      const groups: Group[] = []
      let current: Group = { agents: [], rules: [] }
      let declarations = false
      for (const line of itemList(input)) {
        const m = /^\s*(User-agent|Allow|Disallow):\s*([^#]*)/i.exec(line)
        if (!m) continue
        const name = m[1].toLowerCase(),
          value = m[2].trim()
        if (name === 'user-agent') {
          if (declarations) {
            groups.push(current)
            current = { agents: [], rules: [] }
            declarations = false
          }
          current.agents.push(value.toLowerCase())
        } else if (current.agents.length) {
          declarations = true
          if (value && /^\//.test(value) && value.length < 1000 && value.split('*').length <= 12)
            current.rules.push({ allow: name === 'allow', pattern: value })
        }
      }
      groups.push(current)
      const exact = groups.filter((g) => g.agents.includes(crawler.toLowerCase()))
      const applicable = exact.length ? exact : groups.filter((g) => g.agents.includes('*'))
      const match = applicable
        .flatMap((g) => g.rules)
        .filter((rule) => xPattern(rule.pattern).test(path))
        .sort((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow))[0]
      return match ? (match.allow ? 'Allowed' : 'Disallowed') + ' · ' + match.pattern : 'Allowed · No matching rule'
    },
    'Allowed · /private/public',
  ),
  web(
    988,
    'التحقق من خريطة الموقع XML',
    [
      b(
        'XML sitemap source',
        'نص خريطة الموقع XML',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/</loc></url></urlset>',
      ),
    ],
    ([source]) => {
      const root = xmlText(source, 'urlset')
      if (root?.['@_xmlns'] !== 'http://www.sitemaps.org/schemas/sitemap/0.9')
        invalid('Check the sitemap XML namespace.', 'تحقق من نطاق أسماء XML لخريطة الموقع.')
      const rows = Array.isArray(root.url) ? root.url : root.url ? [root.url] : []
      if (!rows.length || rows.length > 50000) invalid()
      const urls = rows.map((row: { loc: string }) => webUrl(row.loc))
      if (new Set(urls.map((u: URL) => u.origin)).size !== 1)
        invalid('Use one origin per sitemap.', 'استخدم أصلًا واحدًا لكل خريطة موقع.')
      return 'Valid URL sitemap · ' + urls.length + ' URLs'
    },
    'Valid URL sitemap · 1 URLs',
  ),
  web(
    989,
    'إنشاء فهرس لخرائط الموقع',
    [b('Sitemap URLs, one per line', 'عنوان خريطة موقع في كل سطر', 'https://example.com/tools.xml')],
    ([raw]) => {
      const links = [...new Set(itemList(raw).map((x) => webUrl(x).href))]
      if (!links.length || links.length > 15000 || new Set(links.map((x) => new URL(x).origin)).size !== 1) invalid()
      return outputFile(
        '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          links.map((url) => '  <sitemap><loc>' + escapeMarkup(url) + '</loc></sitemap>').join('\n') +
          '\n</sitemapindex>\n',
        'sitemap-index.xml',
        'application/xml',
      )
    },
    '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap><loc>https://example.com/tools.xml</loc></sitemap>\n</sitemapindex>\n',
  ),
  web(
    990,
    'تصدير روابط خريطة الموقع إلى CSV',
    [b('XML sitemap', 'خريطة موقع XML', '<urlset><url><loc>https://example.com/</loc></url></urlset>')],
    ([source]) => {
      const root = xmlText(source, 'urlset'),
        rows = Array.isArray(root.url) ? root.url : root.url ? [root.url] : []
      if (!rows.length) invalid()
      return outputFile(
        'url\n' + rows.map((row: { loc: string }) => '"' + webUrl(row.loc).href.replace(/"/g, '""') + '"').join('\n'),
        'sitemap-urls.csv',
        'text/csv',
      )
    },
    'url\n"https://example.com/"',
  ),
  web(
    995,
    'جرد نصوص الروابط من HTML مدخل',
    [html('<a href="/guide">Guide</a>')],
    ([source]) =>
      links(source)
        .map((node) => attr(node, 'href') + '\t' + (label(node) || attr(node, 'aria-label') || '[no text]'))
        .join('\n') || 'No links found',
    '/guide\tGuide',
  ),
  web(
    997,
    'استخراج الصفحات اليتيمة من نتائج زحف مدخلة',
    [
      b(
        'All site URLs, one per line',
        'روابط الموقع جميعها، رابط لكل سطر',
        'https://example.com/a\nhttps://example.com/b',
      ),
      b('Linked destinations, one per line', 'الوجهات المشار إليها، عنوان لكل سطر', 'https://example.com/a'),
    ],
    ([source, destinations]) => {
      const full = (url: string) => {
        const item = webUrl(url)
        item.hash = ''
        return item.href
      }
      const used = new Set(itemList(destinations).map(full))
      return (
        [...new Set(itemList(source).map(full))].filter((value) => !used.has(value)).join('\n') ||
        'No orphaned URLs in these inputs'
      )
    },
    'https://example.com/b',
  ),
  web(
    1000,
    'استخراج تقرير بيانات وصفية من HTML',
    [
      html(
        '<title>Demo</title><meta name="description" content="Description"><link rel="canonical" href="https://example.com/">',
      ),
    ],
    ([source]) => {
      const nodes = elements(document(source))
      const title = nodes.find((node) => node.tagName === 'title')
      const description = meta(nodes, 'description'),
        canonical = nodes.find(
          (node) => node.tagName === 'link' && attr(node, 'rel')?.split(/\s+/).includes('canonical'),
        )
      const robots = meta(nodes, 'robots')
      return (
        'Title: ' +
        (title ? label(title) : '—') +
        '\nDescription: ' +
        (description ? (attr(description, 'content') ?? '—') : '—') +
        '\nCanonical: ' +
        (canonical ? (attr(canonical, 'href') ?? '—') : '—') +
        '\nRobots: ' +
        (robots ? (attr(robots, 'content') ?? '—') : '—')
      )
    },
    'Title: Demo\nDescription: Description\nCanonical: https://example.com/\nRobots: —',
  ),
]

operations.push(
  web(
    411,
    'اختبار التعبير النمطي وعرض مجموعات المطابقة',
    [
      f('JavaScript regular expression (without delimiters)', 'تعبير JavaScript نمطي (دون delimiters)', '(a)(b)'),
      f('Flags (optional)', 'الخيارات (اختياري)', 'g', true),
      b('Test string', 'نص الاختبار', 'abc ab'),
    ],
    ([pattern, flags, input]) => {
      if (
        pattern.length > 512 ||
        input.length > 50_000 ||
        /[^dgimsuv]/.test(flags) ||
        new Set(flags).size !== flags.length ||
        (flags.includes('u') && flags.includes('v'))
      ) {
        invalid(
          'Use up to 512 pattern characters and 50,000 text characters with valid JavaScript flags.',
          'استخدم حتى ٥١٢ محرفًا للنمط و٥٠ ألف محرف للنص مع خيارات JavaScript صالحة.',
        )
      }
      let regex: RegExp
      try {
        regex = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g')
      } catch {
        return invalid('The regular expression is invalid.', 'التعبير النمطي غير صالح.')
      }
      const rows: string[] = []
      for (const match of input.matchAll(regex)) {
        if (rows.length >= 1000) {
          rows.push('Stopped after 1,000 matches')
          break
        }
        rows.push(match.index + '\t' + JSON.stringify(match[0]) + '\t' + JSON.stringify(match.slice(1)))
      }
      return rows.join('\n') || 'No matches'
    },
    '0\t"ab"\t["a","b"]\n4\t"ab"\t["a","b"]',
  ),
)
