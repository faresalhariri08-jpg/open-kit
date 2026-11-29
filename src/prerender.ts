import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { Writable } from 'node:stream'
import { createElement } from 'react'
import { renderToPipeableStream } from 'react-dom/server'
import { loadEnv } from 'vite'
import { App } from './app'
import { loadTool } from './tools/components'
import { categories, href, infoNames, lookup, routes, t, tools, type Route, type Translation } from './registry'

const fallbackOrigin = 'https://open-kit.pages.dev'
const rawOrigin = process.env.SITE_URL || loadEnv('production', process.cwd(), 'SITE_URL').SITE_URL || fallbackOrigin
const url = new URL(rawOrigin)
if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
  throw new Error('SITE_URL must be a bare HTTPS origin.')
}
const origin = url.origin
const assetRoot = 'dist'
const template = await readFile(join(assetRoot, 'index.html'), 'utf8')
const escape = (input: string) => input.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!))
const absolute = (path: string) => origin + path

const homeDescription: Translation = [
  `${tools.length} free browser tools for PDFs, images, video, code and more. Files stay on your device. Available in English and Arabic without sign-up.`,
  `${tools.length} أداة مجانية في المتصفح لملفات PDF والصور والفيديو والشيفرات وغيرها. تبقى ملفاتك على جهازك. متاحة بالعربية والإنجليزية دون تسجيل.`,
]
const descriptions: Record<string, Translation> = {
  about: ['Meet Open Kit, a free browser-based utility workspace.', 'تعرّف على Open Kit، مساحة أدوات مجانية تعمل في المتصفح.'],
  contact: ['How to send feedback or report an issue to Open Kit.', 'طريقة إرسال ملاحظاتك أو الإبلاغ عن مشكلة في Open Kit.'],
  privacy: ['How Open Kit handles files, browser settings and external links.', 'كيف يتعامل Open Kit مع الملفات وإعدادات المتصفح والروابط الخارجية.'],
  terms: ['Read the Open Kit terms for using its browser-based utilities.', 'اطّلع على شروط استخدام أدوات Open Kit في المتصفح.'],
  support: ['Ways to support the independent Open Kit project.', 'طرق دعم مشروع Open Kit المستقل.'],
  recent: ['Reopen tools recently used on this browser.', 'افتح الأدوات التي استخدمتها مؤخرًا في هذا المتصفح.'],
  favorites: ['Open your favorite tools on this browser.', 'افتح أدواتك المفضلة في هذا المتصفح.'],
  tools: [`Browse ${tools.length} free tools across 11 categories in the Open Kit directory.`, `تصفّح ${tools.length} أداة مجانية ضمن 11 فئة في دليل Open Kit.`],
}

function metadata(route: Route) {
  const { locale, path, tool, category, info } = route
  const name = tool ? t(tool.name, locale) : category ? t(categories[category], locale) :
    info ? t(infoNames[info], locale) : t(
      path === 'favorites' ? ['Favorites', 'المفضلة'] : path === 'recent' ? ['Recently used', 'المستخدمة مؤخرًا'] :
      path === 'tools' ? ['Tool Directory', 'دليل الأدوات'] : !route.found ? ['Page not found', 'الصفحة غير موجودة'] :
      ['Free Online Tools', 'أدوات مجانية عبر الإنترنت'], locale)
  const description = tool ? t(tool.description, locale) :
    category ? t([
      'Free browser-based ' + categories[category][0] + ' tools. ' + tools.filter(item => item.category === category).slice(0, 4).map(item => item.name[0]).join(', ') + '.',
      'أدوات مجانية لفئة ' + categories[category][1] + ' تعمل في المتصفح. ' + tools.filter(item => item.category === category).slice(0, 4).map(item => item.name[1]).join('، ') + '.',
    ], locale) : t(descriptions[path] ?? homeDescription, locale)
  const title = name + ' | Open Kit'
  const canonical = absolute(href(locale, path))
  const noIndex = !!route.collection || !route.found
  const schema = tool ? {
    '@context': 'https://schema.org', '@type': 'WebApplication',
    name, description, url: canonical, inLanguage: locale,
    operatingSystem: 'Any', applicationCategory: 'UtilitiesApplication', isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  } : !path ? { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Open Kit', url: canonical, inLanguage: locale } : null
  return [
    '<title>' + escape(title) + '</title>',
    '<meta name="description" content="' + escape(description) + '">',
    ...(noIndex ? ['<meta name="robots" content="noindex,follow">'] : [
      '<link rel="canonical" href="' + escape(canonical) + '">',
      ...(['en', 'ar', 'x-default'] as const).map(language =>
        '<link rel="alternate" hreflang="' + language + '" href="' + escape(absolute(href(language === 'ar' ? 'ar' : 'en', path))) + '">'),
      '<meta property="og:type" content="website">',
      '<meta property="og:title" content="' + escape(title) + '">',
      '<meta property="og:description" content="' + escape(description) + '">',
      '<meta property="og:url" content="' + escape(canonical) + '">',
    ]),
    ...(schema ? ['<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, '\\u003c') + '</script>'] : []),
  ].join('\n    ')
}

async function render(route: Route) {
  const toolComponent = route.tool ? await loadTool(route.tool.id) : undefined
  return new Promise<string>((resolve, reject) => {
    const output: Buffer[] = []
    const destination = new Writable({ write(chunk: Buffer, _encoding, callback) { output.push(chunk); callback() } })
    destination.on('finish', () => resolve(Buffer.concat(output).toString('utf8')))
    destination.on('error', reject)
    const stream = renderToPipeableStream(createElement(App, { route, toolComponent }), {
      onAllReady() { stream.pipe(destination) },
      onError(error) { reject(error) },
    })
  })
}

async function generate(route: Route, file: string) {
  const body = await render(route)
  const html = template.replace('<html lang="en">', '<html lang="' + route.locale + '" dir="' + (route.locale === 'ar' ? 'rtl' : 'ltr') + '">')
    .replace('<!-- seo -->', () => metadata(route))
    .replace('<!-- app -->', () => body)
  if (html === template || !html.includes('id="main"')) throw new Error('Prerender failed for ' + file)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, html)
}
for (const path of routes) {
  await generate(lookup(path), join(assetRoot, path, 'index.html'))
}
await generate(lookup('/404'), join(assetRoot, '404.html'))
await generate(lookup('/ar/404'), join(assetRoot, 'ar', '404.html'))

const entries = routes.map(path => lookup(path)).filter(route => !route.collection)
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
  entries.map(route => '  <url><loc>' + escape(absolute(href(route.locale, route.path))) + '</loc>' +
    (['en', 'ar', 'x-default'] as const).map(language => '<xhtml:link rel="alternate" hreflang="' + language + '" href="' +
      escape(absolute(href(language === 'ar' ? 'ar' : 'en', route.path))) + '"/>').join('') + '</url>').join('\n') + '\n</urlset>\n'
await writeFile(join(assetRoot, 'sitemap.xml'), sitemap)
await writeFile(join(assetRoot, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: ' + absolute('/sitemap.xml') + '\n')
console.log('Prerendered ' + routes.length + ' pages plus two language-specific 404 pages.')
