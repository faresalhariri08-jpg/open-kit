import type { Operation } from './model'

export const groups = {
  text: () => import('./text'),
  math: () => import('./math'),
  applied: () => import('./applied'),
  data: () => import('./data'),
  web: () => import('./web'),
  developer: () => import('./developer'),
  design: () => import('./design'),
  codes: () => import('./codes'),
  files: () => import('./files'),
  audio: () => import('./audio'),
  video: () => import('./video'),
  image: () => import('./image'),
  privacy: () => import('./privacy'),
  calendar: () => import('./calendar'),
  planning: () => import('./planning'),
} satisfies Record<string, () => Promise<{ operations: Operation[] }>>

export type Group = keyof typeof groups
