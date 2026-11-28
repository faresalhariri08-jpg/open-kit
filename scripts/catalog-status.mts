import catalog from '../src/expansion/catalog.json' with { type: 'json' }
import { coreCoverage } from '../src/expansion/core-coverage'
import { tools, expansionTools } from '../src/registry'

const covered = new Set([...Object.keys(coreCoverage).map(Number), ...expansionTools.map((tool) => tool.number)])
const pending = catalog.filter((item) => !covered.has(item.id))
console.log(
  JSON.stringify(
    {
      listedTools: tools.length,
      catalogTotal: catalog.length,
      catalogCovered: covered.size,
      catalogPending: pending.length,
    },
    null,
    2,
  ),
)
if (process.argv.includes('--list-pending')) {
  for (const item of pending) console.log(item.id + '\t' + item.kind + '\t' + item.title)
}
