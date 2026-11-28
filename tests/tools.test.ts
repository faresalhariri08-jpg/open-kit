import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PDFDocument } from 'pdf-lib'
import QRCode from 'qrcode'
import { base64, changeCase, convertUnit, digest, formatJson, generatePassword, gpa, invoiceTotals, ipv4, pageSelection, palette, wordStats } from '../src/tools/logic'
import { decryptFile, encryptFile } from '../src/tools/crypto'
import { processPdf } from '../src/tools/pdf'
import { encodeWav } from '../src/tools/wav'
import { coreTools, href, lookup, popular, routes, tools } from '../src/registry'

test('tool registry has unique IDs and independently routable English and Arabic pages', () => {
  assert.equal(coreTools.length, 20)
  assert.equal(new Set(tools.map(tool => tool.id)).size, tools.length)
  assert.equal(new Set(routes).size, routes.length)
  for (const route of routes) assert(lookup(route).found, route)
  for (const tool of tools) for (const locale of ['en', 'ar'] as const) {
    assert.equal(lookup(href(locale, 'tools/' + tool.id)).tool?.id, tool.id)
  }
  assert(popular.every(id => tools.some(tool => tool.id === id)))
  assert.equal(lookup('/categories/constructor/').found, false)
})

test('JSON validation preserves large integers, escaped strings and repeated keys', () => {
  const input = '{"a": 9007199254740993000, "a": 2, "nested":[true, {}, "hello  world", "\\""]}'
  assert.equal(formatJson(input, false), '{"a":9007199254740993000,"a":2,"nested":[true,{},"hello  world","\\""]}')
  assert.equal(formatJson('{"a":{"b":[]},"x":1e999}', true), '{\n  "a": {\n    "b": []\n  },\n  "x": 1e999\n}')
  assert.throws(() => formatJson('{"a":}', true))
  assert.throws(() => formatJson('['.repeat(200) + '0' + ']'.repeat(200), true))
})

test('Base64 round-trips Unicode and rejects malformed and binary inputs', () => {
  const value = '\uFEFF CommonKit مرحبًا 🔒'
  const encoded = base64(value, false)
  assert.equal(base64(encoded, true), value)
  assert.equal(base64(encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), true), value)
  assert.equal(base64('', true), '')
  for (const invalid of ['%%', 'A', 'a===', 'TR==', '/w==', 'Zg=']) assert.throws(() => base64(invalid, true), invalid)
})

test('password generator respects length, character sets and rejects invalid choices', () => {
  const values = new Set<string>()
  for (let i = 0; i < 30; i++) {
    const password = generatePassword(24, [true, true, true, true])
    assert.equal(password.length, 24)
    for (const regex of [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/]) assert.match(password, regex)
    values.add(password)
  }
  assert.equal(values.size, 30)
  assert.match(generatePassword(8, [false, false, true]), /^\d{8}$/)
  assert.throws(() => generatePassword(8, []))
  assert.throws(() => generatePassword(129, [true]))
})

test('SHA-2 known digest and unsupported algorithm handling', async () => {
  const data = new TextEncoder().encode('abc').buffer
  assert.equal(await digest('SHA-256', data), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assert.equal((await digest('SHA-384', data)).length, 96)
  assert.equal((await digest('SHA-512', data)).length, 128)
  await assert.rejects(() => digest('SHA-1', data))
})

test('IPv4 CIDR includes /0, /31 and /32 and rejects out-of-range values', () => {
  assert.deepEqual(ipv4('192.168.1.42/24'), { network: '192.168.1.0/24', mask: '255.255.255.0', broadcast: '192.168.1.255', first: '192.168.1.1', last: '192.168.1.254', usable: 254 })
  assert.equal(ipv4('255.255.255.255/0').usable, 4294967294)
  assert.equal(ipv4('10.0.0.3/31').first, '10.0.0.2')
  assert.equal(ipv4('10.0.0.3/31').broadcast, null)
  assert.equal(ipv4('10.0.0.3/32').last, '10.0.0.3')
  assert.throws(() => ipv4('256.1.1.1/24'))
  assert.throws(() => ipv4('1.1.1.1/33'))
})

test('PDF merge and extraction preserve requested page order and reject invalid files', async () => {
  const first = await PDFDocument.create()
  first.addPage([100, 100])
  first.addPage([200, 200])
  const second = await PDFDocument.create()
  second.addPage([300, 300])
  const buffers = [(await first.save()).buffer as ArrayBuffer, (await second.save()).buffer as ArrayBuffer]
  const merged = await PDFDocument.load(await processPdf(buffers))
  assert.deepEqual(merged.getPages().map(page => page.getWidth()), [100, 200, 300])
  const extracted = await PDFDocument.load(await processPdf([buffers[0]], '٢،١'))
  assert.deepEqual(extracted.getPages().map(page => page.getWidth()), [200, 100])
  assert.deepEqual(pageSelection('3, 1–3, ۵', 5), [2, 0, 1, 4])
  assert.throws(() => pageSelection('0,9', 5))
  await assert.rejects(() => processPdf([new TextEncoder().encode('invalid').buffer]))
})

test('authenticated encryption round-trips, randomizes salt and IV, rejects tampering and wrong passwords', async () => {
  const data = new TextEncoder().encode('private file: مرحبًا').buffer
  const password = 'a passphrase long enough'
  const encrypted = await encryptFile(data, password)
  const second = await encryptFile(data, password)
  assert.notDeepEqual(new Uint8Array(encrypted), new Uint8Array(second))
  assert.deepEqual(await decryptFile(encrypted, password), data)
  await assert.rejects(() => decryptFile(encrypted, 'wrong passphrase'), /incorrect/)
  new Uint8Array(encrypted)[encrypted.byteLength - 1] ^= 1
  await assert.rejects(() => decryptFile(encrypted, password), /altered/)
  await assert.rejects(() => decryptFile(new ArrayBuffer(6), password), /ckenc/)
  await assert.rejects(() => encryptFile(data, 'short'), /passphrase/)
})

test('WAV export has valid RIFF header, clip duration and channel interleaving', () => {
  const buffer = encodeWav(8000, [Float32Array.of(0, 1, -1), Float32Array.of(1, -1, 1)], 1, 3)
  const view = new DataView(buffer)
  assert.equal(new TextDecoder().decode(buffer.slice(0, 4)), 'RIFF')
  assert.equal(view.getUint32(4, true), 44)
  assert.equal(view.getUint32(24, true), 8000)
  assert.equal(view.getUint16(22, true), 2)
  assert.equal(view.getUint32(40, true), 8)
  assert.deepEqual([44, 46, 48, 50].map(offset => view.getInt16(offset, true)), [32767, -32768, -32768, 32767])
  assert.throws(() => encodeWav(8000, [new Float32Array(1)], 0, 2))
})

test('unit conversions use expected offsets and full precision conversion factors', () => {
  assert.equal(convertUnit('temperature', 212, '°F', '°C'), 100)
  assert.equal(convertUnit('temperature', -459.67, '°F', 'K'), 0)
  assert(Number.isNaN(convertUnit('temperature', -1, 'K', '°C')))
  assert.equal(convertUnit('length', 1, 'in', 'mm'), 25.4)
  assert.equal(convertUnit('volume', 1, 'US gal', 'L'), 3.785411784)
  assert(Number.isNaN(convertUnit('length', 7, 'constructor', 'm')))
})

test('word stats and casing handle Arabic, Unicode code points and punctuation', () => {
  assert.deepEqual(wordStats('Hello, world!\r\nمرحبا 🔒', 'ar'), { words: 3, characters: 22, lines: 2, minutes: 1 })
  assert.equal(wordStats('', 'en').lines, 0)
  assert.equal(changeCase("it's a good DAY", 'title'), "It's A Good Day")
  assert.equal(changeCase('HEY! WHAT NOW?', 'sentence'), 'Hey! What now?')
  assert.equal(changeCase('مرحبا', 'upper'), 'مرحبا')
})

test('GPA weights grades by credits and validates invalid rows', () => {
  assert.equal(gpa([{ points: '4', credits: '3' }, { points: '2', credits: '1' }], 4)?.gpa, 3.5)
  assert.equal(gpa([{ points: '', credits: '' }], 4), null)
  assert.throws(() => gpa([{ points: '5', credits: '1' }], 4))
  assert.throws(() => gpa([{ points: '0', credits: '0' }], 5))
})

test('invoice money rounds each line and tax at cent boundaries', () => {
  assert.deepEqual(invoiceTotals([{ description: 'Work', quantity: '1.005', rate: '1.00' }], '15'), {
    lineAmounts: [101], subtotal: 101, tax: 15, total: 116,
  })
  assert.equal(invoiceTotals([{ description: 'Work', quantity: '1', rate: '0.01' }], '50').total, 2)
  assert.throws(() => invoiceTotals([{ description: '', quantity: '1', rate: '20' }], '0'))
  assert.throws(() => invoiceTotals([], '101'))
})

test('palette keeps the base color and generates valid distinct hex for a chromatic seed', () => {
  for (const mode of ['mono', 'triad', 'complement', 'analogous']) {
    const colors = palette('#82243d', mode)
    assert.equal(colors[2], '#82243D')
    assert.equal(new Set(colors).size, 5)
    for (const color of colors) assert.match(color, /^#[0-9A-F]{6}$/)
  }
})

test('QR encoder produces a PNG from both Arabic and URLs', async () => {
  for (const value of ['https://example.com', 'مرحبا']) {
    const png = await QRCode.toBuffer(value, { errorCorrectionLevel: 'M' })
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert(QRCode.create(value).modules.size >= 21)
  }
})
