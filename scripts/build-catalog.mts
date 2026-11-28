import { readFile, writeFile } from 'node:fs/promises'
import catalog from '../src/expansion/catalog.json' with { type: 'json' }
import { groups, type Group } from '../src/expansion/groups'

const index = new Map(catalog.map((item) => [item.id, item]))
if (index.size !== 1000 || catalog.some((item, i) => item.id !== i + 1)) throw new Error('Invalid catalog sequence')
const registered = new Set<number>()
const slugs = new Set<string>()
const output = []
for (const [group, load] of Object.entries(groups)) {
  for (const operation of (await load()).operations) {
    const item = index.get(operation.number)
    if (!item || registered.has(item.id) || !operation.arabic || !operation.expected) {
      throw new Error('Missing or duplicate definition for catalog entry ' + operation.number)
    }
    registered.add(item.id)
    const id = item.title
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    if (slugs.has(id)) throw new Error('Duplicate generated slug ' + id)
    slugs.add(id)
    const labels = (style: 'en' | 'ar') =>
      new Intl.ListFormat(style).format(
        operation.fields.slice(0, 4).map((field) => field.label[style === 'en' ? 0 : 1]),
      )
    const description = operation.description ?? [
      item.title + '. Work locally with your own inputs.',
      operation.arabic + '. استخدم مدخلاتك محليًا.',
    ]
    const instructions = [
      operation.fields.length
        ? 'Provide ' +
          labels('en') +
          (operation.fields.length > 4 ? ' and the remaining fields' : '') +
          ', then run the tool.'
        : 'Run the tool to generate a result.',
      operation.fields.length
        ? 'أدخل ' + labels('ar') + (operation.fields.length > 4 ? ' والحقول المتبقية' : '') + '، ثم شغّل الأداة.'
        : 'شغّل الأداة لإنشاء النتيجة.',
    ]
    output.push({
      number: item.id,
      id,
      group: group as Group,
      category: operation.category,
      name: [item.title, operation.arabic],
      description,
      instructions,
      keywords: item.kind,
    })
  }
}
output.sort((left, right) => left.number - right.number)
const target = new URL('../src/expansion/metadata.json', import.meta.url)
const content = JSON.stringify(output, null, 2) + '\n'
if (process.argv.includes('--check')) {
  if ((await readFile(target, 'utf8')) !== content)
    throw new Error('Regenerate tool metadata with npm run catalog:generate.')
} else {
  await writeFile(target, content)
}
console.log(output.length + ' expansion tools registered.')
