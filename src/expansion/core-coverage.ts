import type { CoreToolId } from '../registry'

// Preserve the established URLs for catalog tools delivered by the original release.
export const coreCoverage: Readonly<Record<number, CoreToolId>> = {
  1: 'merge-pdf',
  3: 'extract-pdf-pages',
  51: 'resize-image',
  102: 'remove-image-metadata',
  152: 'trim-audio',
  226: 'password-generator',
  230: 'file-encryption',
  251: 'word-counter',
  254: 'case-converter',
  326: 'json-formatter',
  401: 'base64',
  406: 'hash-generator',
  452: 'subnet-calculator',
  502: 'color-palette',
  551: 'qr-code',
  676: 'invoice-generator',
  757: 'study-timer',
}
