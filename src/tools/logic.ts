export class ToolError extends Error {
  constructor(public english: string, public arabic: string) { super(english) }
}

export function formatJson(input: string, pretty: boolean) {
  try { JSON.parse(input) } catch { throw new ToolError('Enter valid JSON.', 'أدخل نص JSON صالحًا.') }
  // Work with the validated tokens to preserve numeric precision, duplicate keys, and string escapes.
  const tokens = input.match(/"(?:[^"\\]|\\[\s\S])*"|[^\s[\]{},:]+|[\[\]{},:]/g) ?? []
  if (!pretty) return tokens.join('')
  let depth = 0
  let result = ''
  const newLine = () => '\n' + '  '.repeat(depth)
  for (const [index, token] of tokens.entries()) {
    const previous = tokens[index - 1]
    const next = tokens[index + 1]
    if (token === '{' || token === '[') {
      result += token
      depth++
      if (next !== '}' && next !== ']') {
        if (depth > 128) throw new ToolError('JSON nesting exceeds 128 levels.', 'يتجاوز تداخل JSON حد 128 مستوى.')
        result += newLine()
      }
    } else if (token === '}' || token === ']') {
      depth--
      if (previous !== '{' && previous !== '[') result += newLine()
      result += token
    } else if (token === ',') result += token + newLine()
    else if (token === ':') result += ': '
    else result += token
    if (result.length > 4_000_000) throw new ToolError('The formatted output is too large.', 'الناتج المنسّق كبير جدًا.')
  }
  return result
}

export function base64(input: string, decode: boolean) {
  if (!decode) {
    const bytes = new TextEncoder().encode(input)
    let binary = ''
    for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
    return btoa(binary)
  }
  const normalized = input.replace(/[\t\n\f\r ]/g, '').replace(/-/g, '+').replace(/_/g, '/')
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || normalized.length % 4 === 1 ||
      (normalized.includes('=') && normalized.length % 4 !== 0)) {
    throw new ToolError('Enter valid Base64.', 'أدخل قيمة Base64 صالحة.')
  }
  try {
    const binary = atob(normalized)
    if (btoa(binary).replace(/=+$/, '') !== normalized.replace(/=+$/, '')) throw new Error()
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(binary, char => char.charCodeAt(0)))
  } catch {
    throw new ToolError('Enter valid Base64 containing UTF-8 text.', 'أدخل Base64 صالحًا يحتوي على نص UTF-8.')
  }
}

export const passwordSets = [
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '!@#$%^&*()-_=+[]{}:,.?',
] as const

function randomBelow(maximum: number) {
  const sample = new Uint32Array(1)
  const limit = 0x100000000 - (0x100000000 % maximum)
  do { crypto.getRandomValues(sample) } while (sample[0] >= limit)
  return sample[0] % maximum
}

export function generatePassword(length: number, enabled: boolean[]) {
  const sets = passwordSets.filter((_, index) => enabled[index])
  if (!sets.length || !Number.isInteger(length) || length < 8 || length > 128) {
    throw new ToolError('Choose at least one character set and a length from 8 to 128.', 'اختر مجموعة محارف واحدة على الأقل وطولًا بين 8 و128.')
  }
  const alphabet = sets.join('')
  for (;;) {
    const password = Array.from({ length }, () => alphabet[randomBelow(alphabet.length)]).join('')
    if (sets.every(set => [...password].some(char => set.includes(char)))) return password
  }
}

export const hashAlgorithms = ['SHA-256', 'SHA-384', 'SHA-512'] as const
export async function digest(algorithm: string, data: ArrayBuffer) {
  if (!hashAlgorithms.some(option => option === algorithm)) throw new ToolError('Unsupported hash algorithm.', 'خوارزمية البصمة غير مدعومة.')
  const hash = await crypto.subtle.digest(algorithm, data)
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
}

export function ipv4(input: string) {
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*\/\s*(\d{1,2})$/.exec(input.trim())
  if (!parts || parts.slice(1, 5).some(value => +value > 255) || +parts[5] > 32) {
    throw new ToolError('Enter an IPv4 address with CIDR, for example 192.168.1.42/24.', 'أدخل عنوان IPv4 مع بادئة CIDR، مثل 192.168.1.42/24.')
  }
  const prefix = +parts[5]
  const address = parts.slice(1, 5).reduce((value, octet) => value * 256 + +octet, 0)
  const size = 2 ** (32 - prefix)
  const network = Math.floor(address / size) * size
  const end = network + size - 1
  const toAddress = (n: number) => [24, 16, 8, 0].map(shift => (n >>> shift) & 255).join('.')
  return {
    network: toAddress(network) + '/' + prefix,
    mask: toAddress(0x100000000 - size),
    broadcast: prefix >= 31 ? null : toAddress(end),
    first: toAddress(network + (prefix >= 31 ? 0 : 1)),
    last: toAddress(end - (prefix >= 31 ? 0 : 1)),
    usable: size - (prefix >= 31 ? 0 : 2),
  }
}

export function pageSelection(input: string, pageCount: number) {
  const selected = new Set<number>()
  for (const part of input.split(/[,،]/)) {
    const normalized = part.replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) % 16))
    const range = /^\s*(\d+)\s*(?:[-–]\s*(\d+)\s*)?$/.exec(normalized)
    const start = Number(range?.[1])
    const end = Number(range?.[2] ?? range?.[1])
    if (!range || start < 1 || end < start || end > pageCount) {
      throw new ToolError('Enter pages or ascending ranges within the document.', 'أدخل أرقام صفحات أو نطاقات تصاعدية ضمن المستند.')
    }
    for (let page = start; page <= end; page++) selected.add(page - 1)
  }
  return Array.from(selected)
}

export const unitGroups = {
  length: { m: 1, km: 1000, cm: .01, mm: .001, in: .0254, ft: .3048, yd: .9144, mi: 1609.344 },
  mass: { kg: 1, g: .001, mg: .000001, lb: .45359237, oz: .028349523125 },
  temperature: { '°C': 1, '°F': 1, K: 1 },
  area: { 'm²': 1, 'km²': 1e6, 'ft²': .09290304, 'ac': 4046.8564224, ha: 10000 },
  volume: { L: 1, mL: .001, 'm³': 1000, 'US gal': 3.785411784, 'US cup': .2365882365, 'US fl oz': .0295735295625 },
  speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: .44704, kn: .5144444444444445 },
} as const
export type UnitGroup = keyof typeof unitGroups

export function convertUnit(group: UnitGroup, value: number, from: string, to: string) {
  const factors: Record<string, number> = unitGroups[group]
  if (!Number.isFinite(value) || !Object.hasOwn(factors, from) || !Object.hasOwn(factors, to)) return NaN
  if (group === 'temperature') {
    const celsius = from === '°F' ? (value - 32) * 5 / 9 : from === 'K' ? value - 273.15 : value
    if (celsius < -273.15 - 1e-10) return NaN
    if (from === to) return value
    if (to === '°F') return celsius * 9 / 5 + 32
    if (to === 'K') return Math.max(0, celsius + 273.15)
    return celsius
  }
  return value * (factors[from] / factors[to])
}

export function wordStats(text: string, locale: string) {
  const words = [...new Intl.Segmenter(locale, { granularity: 'word' }).segment(text)].filter(word => word.isWordLike).length
  return { words, characters: [...text].length, lines: text ? text.split(/\r\n|\n|\r/).length : 0, minutes: Math.ceil(words / 220) }
}

export function changeCase(text: string, mode: string) {
  if (mode === 'upper') return text.toUpperCase()
  if (mode === 'lower') return text.toLowerCase()
  const lower = text.toLowerCase()
  if (mode === 'title') return lower.replace(/(^|[^\p{L}\p{M}\p{N}'’])(\p{L})/gu, (_, prefix: string, letter: string) => prefix + letter.toUpperCase())
  return lower.replace(/(^|[.!?؟。]+\s*|\n\s*)([^\p{L}\n]*)(\p{L})/gu, (_, start: string, punctuation: string, letter: string) => start + punctuation + letter.toUpperCase())
}

export function gpa(rows: { points: string, credits: string }[], scale: number) {
  const filled = rows.filter(row => row.points !== '' || row.credits !== '')
  if (!filled.length) return null
  const totals = { points: 0, credits: 0, courses: filled.length }
  for (const row of filled) {
    const points = Number(row.points)
    const credits = Number(row.credits)
    if (!row.points || !row.credits || !Number.isFinite(points) || !Number.isFinite(credits) ||
        points < 0 || points > scale || credits <= 0 || credits > 100) {
      throw new ToolError('Enter grade points within the chosen scale and credits above 0 and up to 100.', 'أدخل نقاطًا ضمن المقياس المختار وساعات أكبر من صفر وحتى 100.')
    }
    totals.points += points * credits
    totals.credits += credits
  }
  return { ...totals, gpa: totals.points / totals.credits }
}

export type InvoiceItem = { description: string, quantity: string, rate: string }
export function invoiceTotals(items: InvoiceItem[], tax: string) {
  const taxRate = Number(tax)
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(tax) || taxRate < 0 || taxRate > 100) {
    throw new ToolError('Enter a tax rate from 0 to 100 with up to two decimal places.', 'أدخل نسبة ضريبة بين 0 و100 وبحد أقصى منزلتين عشريتين.')
  }
  const lineAmounts = items.map(item => {
    if (!item.description.trim() || !/^\d{1,4}(?:\.\d{1,3})?$/.test(item.quantity) ||
        !/^\d{1,7}(?:\.\d{1,2})?$/.test(item.rate) || +item.quantity <= 0) {
      throw new ToolError('Complete each line with a description, a positive quantity and a valid unit price.', 'أكمل كل بند بالوصف والكمية الموجبة وسعر الوحدة الصحيح.')
    }
    const millis = Math.round(+item.quantity * 1000)
    const cents = Math.round(+item.rate * 100)
    return Number((BigInt(millis) * BigInt(cents) + 500n) / 1000n)
  })
  const subtotal = lineAmounts.reduce((sum, amount) => sum + amount, 0)
  const taxAmount = Number((BigInt(subtotal) * BigInt(Math.round(taxRate * 100)) + 5000n) / 10000n)
  return { lineAmounts, subtotal, tax: taxAmount, total: subtotal + taxAmount }
}

export function palette(hex: string, mode: string) {
  const [r, g, b] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  const lightness = (max + min) / 2
  const saturation = delta ? delta / (1 - Math.abs(2 * lightness - 1)) : 0
  const hue = !delta ? 0 : max === r ? 60 * ((g - b) / delta) : max === g ? 60 * (2 + (b - r) / delta) : 60 * (4 + (r - g) / delta)
  const swatch = (rotation: number, light: number) => {
    const h = ((hue + rotation) % 360 + 360) % 360
    const chroma = (1 - Math.abs(2 * light - 1)) * saturation
    const x = chroma * (1 - Math.abs((h / 60) % 2 - 1))
    const rgb = [[chroma, x, 0], [x, chroma, 0], [0, chroma, x], [0, x, chroma], [x, 0, chroma], [chroma, 0, x]][Math.floor(h / 60)]
    return '#' + rgb.map(channel => Math.round((channel + light - chroma / 2) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()
  }
  if (mode === 'mono') return [swatch(0, .2), swatch(0, .35), hex.toUpperCase(), swatch(0, .68), swatch(0, .85)]
  const offsets = mode === 'complement' ? [0, 0, 0, 180, 180] : mode === 'triad' ? [0, 120, 0, 240, 240] : [-45, -22, 0, 22, 45]
  return offsets.map((offset, i) => i === 2 ? hex.toUpperCase() : swatch(offset, [.26, .43, lightness, .56, .73][i]))
}
