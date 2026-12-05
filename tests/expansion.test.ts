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

test('the source catalog has 1500 ideas, and each listed expansion route has one implementation', () => {
  assert.equal(catalog.length, 1500)
  assert.equal(tools.length, 1500)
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

function implementation(id: string) {
  const tool = toolsById.get(id)
  assert(tool && 'number' in tool, id)
  const result = implementations.find((operation) => operation.number === tool.number)
  assert(result, id)
  return result
}

test('new conversion pages handle reference factors, Arabic decimals and invalid inputs', async () => {
  const lux = implementation('foot-candles-to-lux')
  const gravity = implementation('standard-gravity-to-meters-per-second-squared')
  const rpm = implementation('revolutions-per-minute-to-radians-per-second')
  assert.match((await execute(lux, ['١٫٥'])).text ?? '', /^16\.1458656251 lx$/)
  assert.equal((await execute(gravity, ['2'])).text, '19.6133 m/s²')
  assert.equal((await execute(rpm, ['60'])).text, '6.28318530718 rad/s')
  await assert.rejects(execute(gravity, ['Infinity']))
})

test('new probability pages handle distribution support and reject invalid parameters', async () => {
  const cdf = implementation('weibull-cumulative-probability-calculator')
  const quantile = implementation('weibull-quantile-calculator')
  assert.equal((await execute(cdf, ['2', '3', '-5'])).text, '0')
  assert.equal((await execute(quantile, ['2', '3', '0.6321205588285577'])).text, '2')
  await assert.rejects(execute(quantile, ['0', '3', '0.5']))
  await assert.rejects(execute(quantile, ['2', '3', '1']))
})

test('new CSV analytics reject malformed data and neutralize formula-like group labels', async () => {
  const grouped = implementation('csv-grouped-range')
  const rolling = implementation('csv-rolling-range')
  const result = await execute(grouped, ['group,value\n" =2+2",1\n" =2+2",6\nother,10', 'value', 'group'])
  assert.equal(await result.file?.blob.text(), "group,result\n' =2+2,5\nother,0\n")
  await assert.rejects(execute(grouped, ['group,value\nA,2,invalid', 'value', 'group']))
  await assert.rejects(execute(rolling, ['value\n1\n2', 'value', '3']))
})

test('new applied models reject impossible targets and apply stated physical units', async () => {
  const output = implementation('sensible-heating-energy-calculator')
  const target = implementation('revenue-sell-through-target-calculator')
  assert.equal((await execute(output, ['0.5', '4184', '10'])).text, '20920 J')
  await assert.rejects(execute(target, ['1200', '100', '10']))
})
