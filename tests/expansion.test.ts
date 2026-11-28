import assert from 'node:assert/strict'
import { test } from 'node:test'
import catalog from '../src/expansion/catalog.json'
import { coreCoverage } from '../src/expansion/core-coverage'
import { groups } from '../src/expansion/groups'
import { execute } from '../src/expansion/model'
import { expansionTools, tools, toolsById } from '../src/registry'

const implementations = (await Promise.all(Object.values(groups).map((load) => load()))).flatMap(
  (module) => module.operations,
)
const catalogById = new Map(catalog.map((entry) => [entry.id, entry]))

test('the source catalog has 1000 ideas, and each listed expansion route has one implementation', () => {
  assert.equal(catalog.length, 1000)
  assert.equal(toolsById.size, tools.length)
  for (const [number, id] of Object.entries(coreCoverage)) {
    assert(catalogById.has(Number(number)))
    const core = toolsById.get(id)
    assert(core && !('group' in core), id)
    assert(!implementations.some((item) => item.number === Number(number)), 'catalog entry registered twice')
  }
  assert.deepEqual(
    implementations.map((operation) => operation.number).sort((a, b) => a - b),
    expansionTools.map((tool) => tool.number),
  )
})

for (const operation of implementations)
  test('catalog ' + operation.number + ' · ' + catalogById.get(operation.number)?.title, async () => {
    const inputs = await (operation.prepare?.() ?? operation.fields.map((field) => field.sample))
    const result = await execute(operation, inputs)
    if (operation.expected instanceof RegExp) assert.match(result.text ?? '', operation.expected)
    else assert.equal(result.text, operation.expected)
    if (result.file) {
      assert(result.file.blob.size > 0, 'download is empty')
      assert(result.file.name.includes('.'), 'download filename lacks an extension')
    }
    await operation.verify?.(result)
    await assert.rejects(execute(operation, [...inputs, 'extra field']))
  })
