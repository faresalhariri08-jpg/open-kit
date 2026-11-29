import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { test } from 'node:test'
import { join } from 'node:path'
import { lookup, routes } from '../src/registry.ts'

async function htmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.map(entry => entry.isDirectory() ? htmlFiles(join(directory, entry.name)) :
    entry.name === 'index.html' ? [join(directory, entry.name)] : []))
  return files.flat()
}

test('all static routes include localized metadata, page content, working internal links and matching assets', async () => {
  const files = await htmlFiles('dist')
  assert.equal(files.length, routes.length)
  const paths = new Set(files.map(file => (file.slice(4, -10) || '/')))
  const titles = new Set()
  const assetFiles = await readdir('dist/assets')
  for (const file of files) {
    const html = await readFile(file, 'utf8')
    assert.match(html, /<html lang="(?:en" dir="ltr|ar" dir="rtl)"/, file)
    assert.match(html, /<h1(?:\s[^>]*)?>/, file)
    assert.match(html, /name="description"/, file)
    assert.match(html, /Content-Security-Policy/, file)
    assert.match(html, /script-src 'self' 'wasm-unsafe-eval';/, file)
    assert(!html.includes('<!-- app -->') && !html.includes('renderToString') && !html.includes('<!--$?-->'), file)
    const title = /<title>(.*?)<\/title>/.exec(html)?.[1]
    assert(title && !titles.has(title), file + ' ' + title)
    titles.add(title)
    if (!/\/((favorites)|(recent))\//.test(file)) {
      assert.match(html, /hreflang="en"/, file)
      assert.match(html, /hreflang="ar"/, file)
      assert.match(html, /rel="canonical"/, file)
    }
    if (/\/tools\/[^/]+\/index/.test(file)) {
      assert.match(html, /"@type":"WebApplication"/, file)
      assert.match(html, /class="workspace"/, file)
      assert.match(html, /<fieldset class="tool-gate" disabled="">/, file)
    }
    for (const match of html.matchAll(/href="(\/(?!\/)[^"#]+)"/g)) {
      const path = match[1]
      if (path.startsWith('/assets/')) assert(assetFiles.includes(path.slice(8)), file + ' ' + path)
      else if (!path.endsWith('.svg')) assert(paths.has(path), file + ' ' + path)
    }
  }
})

test('sitemap, robots and both 404s are present with appropriate indexing directives', async () => {
  const sitemap = await readFile('dist/sitemap.xml', 'utf8')
  const robots = await readFile('dist/robots.txt', 'utf8')
  const indexable = routes.filter(path => !lookup(path).collection).length
  assert.equal([...sitemap.matchAll(/<loc>/g)].length, indexable)
  assert.equal([...sitemap.matchAll(/hreflang="ar"/g)].length, indexable)
  assert.match(robots, /Sitemap: https:\/\/.+\/sitemap\.xml/)
  assert(!sitemap.includes('/favorites/') && !sitemap.includes('/recent/'))
  for (const file of ['dist/404.html', 'dist/ar/404.html']) assert.match(await readFile(file, 'utf8'), /noindex,follow/)
})

test('static host policy prohibits external uploads, forbids native form posts and scopes Workers', async () => {
  const headers = await readFile('dist/_headers', 'utf8')
  assert.match(headers, /script-src 'self' 'wasm-unsafe-eval';/)
  assert.match(headers, /connect-src 'self';/)
  assert.match(headers, /worker-src 'self';/)
  assert.match(headers, /form-action 'none'/)
  assert.match(headers, /X-Content-Type-Options: nosniff/)
  assert.match(headers, /Referrer-Policy: no-referrer/)
})

test('deployment assets fit the Cloudflare Pages free plan and ship one compressed FFmpeg core', async () => {
  const files = (await readdir('dist', { recursive: true, withFileTypes: true })).filter(entry => entry.isFile())
  assert(files.length <= 20_000)
  for (const file of files) {
    assert((await stat(join(file.parentPath, file.name))).size <= 25 * 1024 ** 2, file.name)
  }
  assert.equal(files.filter(file => /^ffmpeg-core\.wasm-.*\.gz$/.test(file.name)).length, 1)
  assert(!files.some(file => /^ffmpeg-core-.*\.wasm$/.test(file.name)))
})
