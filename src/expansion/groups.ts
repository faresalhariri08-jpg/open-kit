import type { Operation } from './model'

export const groups = {
  text: () => import('./text'),
  math: () => import('./math'),
  applied: () => import('./applied'),
  data: () => import('./data'),
  web: () => import('./web'),
  design: () => import('./design'),
  files: () => import('./files'),
  audio: () => import('./audio'),
  video: () => import('./video'),
  image: () => import('./image'),
  privacy: () => import('./privacy'),
  calendar: () => import('./calendar'),
} satisfies Record<string, () => Promise<{ operations: Operation[] }>>

export type Group = keyof typeof groups
