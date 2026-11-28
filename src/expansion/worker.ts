import { groups, type Group } from './groups'
import { execute, type Input } from './model'
import { ToolError } from '../tools/logic'

self.addEventListener('message', async ({ data }: MessageEvent<{ group: Group; number: number; inputs: Input[] }>) => {
  try {
    const implementation = (await groups[data.group]()).operations.find((tool) => tool.number === data.number)
    if (!implementation) throw new Error('Unknown operation')
    self.postMessage({ result: await execute(implementation, data.inputs) })
  } catch (error) {
    self.postMessage({ error: error instanceof ToolError ? [error.english, error.arabic] : null })
  }
})
