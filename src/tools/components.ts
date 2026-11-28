import type { ComponentType } from 'react'
import { toolsById, type CoreToolId, type ToolId } from '../registry'
import { groups } from '../expansion/groups'
import type { Props } from './ui'

const core: Record<CoreToolId, () => Promise<ComponentType<Props>>> = {
  'merge-pdf': () => import('./file-tools').then(module => module.MergePdfTool),
  'extract-pdf-pages': () => import('./file-tools').then(module => module.ExtractPdfTool),
  'compress-image': () => import('./file-tools').then(module => module.CompressImageTool),
  'resize-image': () => import('./file-tools').then(module => module.ResizeImageTool),
  'remove-image-metadata': () => import('./file-tools').then(module => module.MetadataTool),
  'trim-audio': () => import('./file-tools').then(module => module.AudioTool),
  'file-encryption': () => import('./file-tools').then(module => module.CipherTool),
  'json-formatter': () => import('./text-tools').then(module => module.JsonTool),
  'base64': () => import('./text-tools').then(module => module.Base64Tool),
  'hash-generator': () => import('./text-tools').then(module => module.HashTool),
  'subnet-calculator': () => import('./text-tools').then(module => module.SubnetTool),
  'word-counter': () => import('./text-tools').then(module => module.WordTool),
  'case-converter': () => import('./text-tools').then(module => module.CaseTool),
  'password-generator': () => import('./text-tools').then(module => module.PasswordTool),
  'qr-code': () => import('./everyday-tools').then(module => module.QrTool),
  'unit-converter': () => import('./everyday-tools').then(module => module.UnitTool),
  'gpa-calculator': () => import('./everyday-tools').then(module => module.GpaTool),
  'study-timer': () => import('./everyday-tools').then(module => module.TimerTool),
  'color-palette': () => import('./everyday-tools').then(module => module.PaletteTool),
  'invoice-generator': () => import('./everyday-tools').then(module => module.InvoiceTool),
}

export async function loadTool(id: ToolId): Promise<ComponentType<Props>> {
  const tool = toolsById.get(id)
  if (!tool) throw new Error('Unknown tool')
  if (!('group' in tool)) return core[tool.id]()

  const [{ operations }, { ExpansionWorkspace }, { createElement }] = await Promise.all([
    groups[tool.group](), import('../expansion/workspace'), import('react'),
  ])
  const operation = operations.find(candidate => candidate.number === tool.number)
  if (!operation) throw new Error('Missing implementation for ' + id)
  return props => createElement(ExpansionWorkspace, { ...props, operation, group: tool.group })
}
