import QR from 'qrcode'
import { decryptFile, encryptFile } from '../tools/crypto'
import {
  allLines,
  asJson,
  between,
  block,
  choice,
  decimal,
  files,
  integer,
  invalid,
  itemList,
  operation,
  outputFile,
  pair,
  text,
  type FieldSpec,
  type Operation,
} from './model'

const p = pair
const f = (en: string, ar: string, sample: string, empty = false) => text(p(en, ar), sample, { empty })
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const n = (en: string, ar: string, sample: number) => decimal(p(en, ar), sample, true)
const secret = (en: string, ar: string, sample: string) => ({ label: p(en, ar), kind: 'password' as const, sample })
const privacy = (
  id: number,
  ar: string,
  fields: FieldSpec[],
  work: Parameters<typeof operation>[4],
  expected: string | RegExp,
) => operation(id, ar, 'privacy', fields, work, expected)
const utf8 = new TextEncoder()
const decodeText = new TextDecoder('utf-8', { fatal: true })
const keyParams = { name: 'ECDSA', namedCurve: 'P-256' }
const signParams = { name: 'ECDSA', hash: 'SHA-256' }
const singleFile = files(p('Local file', 'الملف المحلي'), '')
const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function encode64(data: ArrayBuffer) {
  const view = new Uint8Array(data)
  let binary = ''
  for (let i = 0; i < view.length; i += 16384) binary += String.fromCharCode(...view.subarray(i, i + 16384))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function decode64(value: string) {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) invalid('Use valid Base64URL characters.', 'استخدم محارف Base64URL صالحة.')
  const out = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0))
  if (encode64(out.buffer) !== value) invalid()
  return out
}
function secret32(value: string) {
  const raw = value.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '')
  if (!/^[A-Z2-7]{16,160}$/.test(raw) || [1, 3, 6].includes(raw.length % 8))
    invalid(
      'Use a valid Base32 TOTP secret of at least 16 characters.',
      'أدخل سر TOTP صالحًا بترميز Base32 لا يقل عن ١٦ محرفًا.',
    )
  let accumulator = 0,
    bits = 0
  const out = []
  for (const char of raw) {
    accumulator = (accumulator << 5) | base32Chars.indexOf(char)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((accumulator >>> bits) & 255)
    }
  }
  if (bits && accumulator & (2 ** bits - 1))
    invalid('The Base32 tail bits are invalid.', 'بتات نهاية Base32 غير صالحة.')
  return { normalized: raw, buffer: Uint8Array.from(out) }
}
async function newPair() {
  const keys = await crypto.subtle.generateKey(keyParams, true, ['sign', 'verify'])
  return {
    publicKey: await crypto.subtle.exportKey('jwk', keys.publicKey),
    privateKey: await crypto.subtle.exportKey('jwk', keys.privateKey),
  }
}
async function signingKey(input: string, use: 'sign' | 'verify') {
  const value = JSON.parse(input) as JsonWebKey
  if (
    !value ||
    value.kty !== 'EC' ||
    value.crv !== 'P-256' ||
    (use === 'verify' && value.d) ||
    (use === 'sign' && !value.d)
  ) {
    invalid(
      use === 'verify' ? 'Use a P-256 public JWK.' : 'Use a P-256 private JWK.',
      use === 'verify' ? 'استخدم مفتاح JWK عامًا من نوع P-256.' : 'استخدم مفتاح JWK خاصًا من نوع P-256.',
    )
  }
  return crypto.subtle.importKey('jwk', value, keyParams, false, [use])
}
const fakeFile = () => new File(['Open Kit signature fixture'], 'example.txt', { type: 'text/plain' })
async function signatureOf(key: CryptoKey, file: File) {
  return crypto.subtle.sign(signParams, key, await file.arrayBuffer())
}
function cookie(name: string) {
  return /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)
}
async function authQr(payload: string) {
  const png = await QR.toDataURL(payload, { errorCorrectionLevel: 'M', width: 420, margin: 4 })
  return {
    text: 'TOTP setup QR generated',
    file: {
      name: 'totp-setup.png',
      blob: new Blob([Uint8Array.from(atob(png.split(',')[1]), (char) => char.charCodeAt(0))], { type: 'image/png' }),
    },
    preview: true,
  }
}

export const operations: Operation[] = [
  privacy(
    227,
    'إنشاء عبارات مرور عشوائية',
    [
      n('Number of words', 'عدد الكلمات', 10),
      choice(p('Delimiter', 'الفاصل'), [
        ['-', 'Dash', 'شرطة'],
        [' ', 'Space', 'مسافة'],
        ['.', 'Dot', 'نقطة'],
      ]),
    ],
    async ([number, joiner]) => {
      const count = between(integer(number), 8, 24)
      const { wordlist } = await import('@scure/bip39/wordlists/english.js')
      const random = crypto.getRandomValues(new Uint16Array(count))
      return Array.from(random, (value) => wordlist[value & 2047]).join(joiner)
    },
    /^[a-z]+(?:-[a-z]+){9}$/,
  ),
  privacy(
    228,
    'فحص قوة كلمة المرور محليًا',
    [secret('Password (stays in this browser)', 'كلمة المرور (تبقى في هذا المتصفح)', 'password')],
    async ([value]) => {
      if (value.length > 256) invalid('Enter up to 256 characters.', 'أدخل حتى ٢٥٦ محرفًا.')
      const [core, common, en] = await Promise.all([
        import('@zxcvbn-ts/core'),
        import('@zxcvbn-ts/language-common'),
        import('@zxcvbn-ts/language-en'),
      ])
      const estimator = new core.ZxcvbnFactory({
        dictionary: { ...common.dictionary, ...en.dictionary },
        graphs: common.adjacencyGraphs,
        translations: en.translations,
      })
      const result = estimator.check(value)
      return (
        'Estimated score: ' +
        result.score +
        ' / 4\n' +
        [result.feedback.warning, ...result.feedback.suggestions].filter(Boolean).join('\n')
      )
    },
    /^Estimated score: 0 \/ 4\n/,
  ),
  privacy(
    229,
    'عدّ كلمات المرور المكررة دون عرضها',
    [b('One password per line', 'كلمة مرور في كل سطر', 'demo123\nexample\ndemo123')],
    ([value]) => {
      const totals = new Map<string, number>(),
        rows = allLines(value).filter((password) => password.length > 0)
      for (const key of rows) totals.set(key, (totals.get(key) ?? 0) + 1)
      return (
        'Entries: ' + rows.length + '\nDistinct: ' + totals.size + '\nRepeated entries: ' + (rows.length - totals.size)
      )
    },
    'Entries: 3\nDistinct: 2\nRepeated entries: 1',
  ),
  {
    ...privacy(
      231,
      'تشفير نص وفك تشفيره بكلمة مرور',
      [
        choice(p('Mode', 'الوضع'), [
          ['encrypt', 'Encrypt', 'تشفير'],
          ['decrypt', 'Decrypt', 'فك التشفير'],
        ]),
        b('Message or encrypted token', 'الرسالة أو الرمز المشفر', 'A private demo message'),
        secret(
          'Passphrase (at least 12 characters to encrypt)',
          'عبارة المرور (١٢ محرفًا للتشفير)',
          'not-a-secret-demo',
        ),
      ],
      async ([mode, value, key]) => {
        if (value.length > 100000) invalid('Use at most 100,000 characters.', 'استخدم حتى ١٠٠ ألف محرف.')
        if (mode === 'encrypt') return 'OK1.' + encode64(await encryptFile(utf8.encode(value).buffer, key))
        if (!value.startsWith('OK1.'))
          invalid('Paste an Open Kit message beginning with OK1.', 'ألصق رسالة Open Kit تبدأ بـ OK1.')
        return decodeText.decode(await decryptFile(decode64(value.slice(4)).buffer, key))
      },
      'A private demo message',
    ),
    prepare: async () => [
      'decrypt',
      'OK1.' + encode64(await encryptFile(utf8.encode('A private demo message').buffer, 'not-a-secret-demo')),
      'not-a-secret-demo',
    ],
  },
  {
    ...privacy(
      232,
      'إنشاء زوج مفاتيح توقيع ECDSA',
      [],
      async () => {
        const keys = await newPair()
        return outputFile(asJson(keys), 'p256-keypair.json', 'application/json')
      },
      /"publicKey":[\s\S]+"privateKey":[\s\S]+"d":/,
    ),
    verify: async (out) => {
      const result = JSON.parse(out.text!) as { publicKey: JsonWebKey; privateKey: JsonWebKey }
      const a = await signingKey(JSON.stringify(result.privateKey), 'sign'),
        b = await signingKey(JSON.stringify(result.publicKey), 'verify')
      const signature = await crypto.subtle.sign(signParams, a, utf8.encode('fixture'))
      if (!(await crypto.subtle.verify(signParams, b, signature, utf8.encode('fixture'))))
        throw new Error('Generated key pair failed a signature round trip')
    },
  },
  {
    number: 233,
    arabic: 'إنشاء توقيع منفصل لملف بمفتاح P-256',
    category: 'privacy',
    fields: [singleFile, b('Private EC P-256 key (JWK)', 'مفتاح EC P-256 الخاص (JWK)', '')],
    expected: /^[A-Za-z0-9_-]{86}$/,
    prepare: async () => [[fakeFile()], JSON.stringify((await newPair()).privateKey)],
    run: async ([input, key]) => {
      if (!Array.isArray(input) || typeof key !== 'string') invalid()
      const bytes = await signatureOf(await signingKey(key, 'sign'), input[0])
      return outputFile(encode64(bytes), 'signature.txt', 'text/plain')
    },
  },
  {
    number: 234,
    arabic: 'التحقق من توقيع P-256 منفصل لملف',
    category: 'privacy',
    fields: [
      singleFile,
      b('Public EC P-256 key (JWK)', 'مفتاح EC P-256 العام (JWK)', ''),
      f('Base64URL signature', 'توقيع Base64URL', ''),
    ],
    expected: 'Valid signature',
    prepare: async () => {
      const keys = await newPair(),
        file = fakeFile()
      const signature = await signatureOf(await signingKey(JSON.stringify(keys.privateKey), 'sign'), file)
      return [[file], JSON.stringify(keys.publicKey), encode64(signature)]
    },
    run: async ([input, key, signature]) => {
      if (!Array.isArray(input) || typeof key !== 'string' || typeof signature !== 'string') invalid()
      const expected = decode64(signature.trim())
      if (expected.length !== 64)
        invalid('An ECDSA P-256 raw signature is 64 bytes.', 'توقيع ECDSA ‏P-256 الخام طوله ٦٤ بايت.')
      const usable = await signingKey(key, 'verify')
      return (await crypto.subtle.verify(signParams, usable, expected, await input[0].arrayBuffer()))
        ? 'Valid signature'
        : 'Invalid signature'
    },
  },
  privacy(
    235,
    'إنشاء رمز TOTP محليًا',
    [
      secret('Base32 secret', 'سر Base32', 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'),
      f('Unix time in seconds (blank for now)', 'وقت يونكس بالثواني (فارغ للوقت الحالي)', '59', true),
      choice(p('Code length', 'طول الرمز'), [
        ['8', '8 digits', '٨ أرقام'],
        ['6', '6 digits', '٦ أرقام'],
      ]),
    ],
    async ([input, stamp, length]) => {
      const seconds = stamp ? between(integer(stamp), 0, Number.MAX_SAFE_INTEGER) : Math.floor(Date.now() / 1000)
      const counter = new ArrayBuffer(8)
      new DataView(counter).setBigUint64(0, BigInt(Math.floor(seconds / 30)))
      const key = await crypto.subtle.importKey('raw', secret32(input).buffer, { name: 'HMAC', hash: 'SHA-1' }, false, [
        'sign',
      ])
      const hash = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter))
      const offset = hash[hash.length - 1] & 15
      const value = new DataView(hash.buffer).getUint32(offset) & 0x7fffffff
      return String(value % 10 ** Number(length)).padStart(Number(length), '0')
    },
    '94287082',
  ),
  privacy(
    236,
    'إنشاء رمز QR لإعداد حساب TOTP',
    [
      secret('Base32 secret', 'سر Base32', 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'),
      f('Issuer', 'جهة الإصدار', 'Open Kit'),
      f('Account label', 'اسم الحساب', 'demo@example.com'),
    ],
    ([raw, issuer, label]) => {
      if (
        !issuer.trim() ||
        !label.trim() ||
        issuer.length > 150 ||
        label.length > 150 ||
        issuer.includes(':') ||
        label.includes(':')
      )
        invalid()
      return authQr(
        'otpauth://totp/' +
          encodeURIComponent(issuer) +
          ':' +
          encodeURIComponent(label) +
          '?secret=' +
          secret32(raw).normalized +
          '&issuer=' +
          encodeURIComponent(issuer) +
          '&algorithm=SHA1&digits=6&period=30',
      )
    },
    'TOTP setup QR generated',
  ),
  privacy(
    240,
    'حساب بصمة JWK من الحقول القياسية',
    [b('Public JSON Web Key', 'مفتاح JWK العام', '{"kty":"oct","k":"YWJj"}')],
    async ([raw]) => {
      const value = JSON.parse(raw) as Record<string, unknown>
      const templates: Record<string, string[]> = {
        RSA: ['e', 'kty', 'n'],
        EC: ['crv', 'kty', 'x', 'y'],
        OKP: ['crv', 'kty', 'x'],
        oct: ['k', 'kty'],
      }
      const kind = String(value?.kty)
      if (!Object.hasOwn(templates, kind)) invalid()
      const fields = templates[kind]
      if (fields.some((key) => !Object.hasOwn(value, key) || typeof value[key] !== 'string' || !value[key])) invalid()
      const normalized = JSON.stringify(Object.fromEntries(fields.map((key) => [key, value[key]])))
      return encode64(await crypto.subtle.digest('SHA-256', utf8.encode(normalized)))
    },
    '6YLx9zSSCEOHq-WyjPqw9-NYUjTdrcHRd6YCClVDDeI',
  ),
  privacy(
    241,
    'تمييز أنماط معلومات حساسة في النص',
    [b('Text (processed locally)', 'النص (يُعالج محليًا)', 'Contact ada@example.com')],
    ([value]) => {
      const findings = [...value.matchAll(/[\w.!#$%&'*+\/=?^_`{|}~-]+@[\w-]+(?:\.[\w-]+)+/g)].map((match) => ({
        index: match.index,
        kind: 'Email',
        value: match[0],
      }))
      for (const match of value.matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)) {
        if (match[0].split('.').every((octet) => Number(octet) <= 255))
          findings.push({ index: match.index, kind: 'IPv4', value: match[0] })
      }
      return (
        findings
          .sort((a, b) => a.index - b.index)
          .map((row) => row.kind + ' at ' + (row.index + 1) + ': ' + row.value)
          .join('\n') || 'No email or IPv4 patterns found'
      )
    },
    'Email at 9: ada@example.com',
  ),
  privacy(
    242,
    'حجب نص حساس بقواعد حرفية مخصصة',
    [
      b('Original text', 'النص الأصلي', 'Contact ada@example.com'),
      b('Exact values to mask, one per line', 'القيم المطلوب حجبها حرفيًا، قيمة لكل سطر', 'ada@example.com'),
    ],
    ([input, values]) => {
      const words = itemList(values).sort((a, b) => b.length - a.length)
      if (words.length > 1000) invalid()
      return words.reduce((text, term) => text.replaceAll(term, '[REDACTED]'), input)
    },
    'Contact [REDACTED]',
  ),
  privacy(
    243,
    'استبدال القيم بمعرّفات مستعارة متسقة',
    [b('One value per line', 'قيمة في كل سطر', 'Ada\nLin\nAda'), f('ID prefix', 'بادئة المعرّف', 'P-')],
    ([input, prefix]) => {
      if (!/^[\w-]{1,32}$/.test(prefix)) invalid()
      const id = new Map<string, string>()
      return itemList(input)
        .map((value) => {
          if (!id.has(value)) id.set(value, prefix + String(id.size + 1).padStart(3, '0'))
          return id.get(value)
        })
        .join('\n')
    },
    'P-001\nP-002\nP-001',
  ),
  privacy(
    244,
    'تنقية حقول بطاقة اتصال vCard',
    [
      b('vCard text', 'نص بطاقة vCard', 'BEGIN:VCARD\nVERSION:3.0\nFN:Ada\nTEL:+15555550101\nEND:VCARD'),
      f('Property names to remove, separated by commas', 'أسماء الحقول المراد حذفها مفصولة بفواصل', 'TEL,ADR'),
    ],
    ([input, keys]) => {
      const values = new Set(
        keys
          .toUpperCase()
          .split(',')
          .map((x) => x.trim()),
      )
      if ([...values].some((key) => !/^[-A-Z0-9]+$/.test(key) || ['BEGIN', 'END', 'VERSION'].includes(key))) invalid()
      const normalized = input.replace(/\r?\n[ \t]/g, '')
      if (!/^BEGIN:VCARD\r?\n[\s\S]+\r?\nEND:VCARD\s*$/i.test(normalized.trim())) invalid()
      const code = allLines(normalized)
        .filter((row) => !values.has(row.split(/[;:]/)[0].split('.').at(-1)!.toUpperCase()))
        .join('\r\n')
      return outputFile(code, 'clean-contact.vcf', 'text/vcard')
    },
    'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ada\r\nEND:VCARD',
  ),
  privacy(
    246,
    'تحليل رأس Set-Cookie',
    [f('One Set-Cookie header value', 'قيمة رأس Set-Cookie واحد', 'prefs=dark; Path=/; Secure; HttpOnly')],
    ([input]) => {
      const [first, ...pieces] = input
        .replace(/^Set-Cookie:\s*/i, '')
        .split(';')
        .map((x) => x.trim())
      const index = first.indexOf('=')
      if (index < 1 || !cookie(first.slice(0, index))) invalid()
      const attributes = pieces.filter(Boolean).map((piece) => {
        const where = piece.indexOf('='),
          name = where < 0 ? piece : piece.slice(0, where)
        if (!cookie(name)) invalid()
        return name + ': ' + (where < 0 ? 'Yes' : piece.slice(where + 1))
      })
      return ['Name: ' + first.slice(0, index), 'Value: ' + first.slice(index + 1), ...attributes].join('\n')
    },
    'Name: prefs\nValue: dark\nPath: /\nSecure: Yes\nHttpOnly: Yes',
  ),
  privacy(
    247,
    'فحص الصياغة الأساسية لسياسة أمان المحتوى',
    [b('Content-Security-Policy value', 'قيمة Content-Security-Policy', "default-src 'self'; object-src 'none'")],
    ([input]) => {
      const used = new Set<string>(),
        issues: string[] = []
      for (const declaration of input
        .replace(/^Content-Security-Policy:\s*/i, '')
        .split(';')
        .map((x) => x.trim())
        .filter(Boolean)) {
        const [name, ...values] = declaration.split(/\s+/)
        const safe = name.toLowerCase()
        if (!/^[A-Za-z][A-Za-z0-9-]*$/.test(name)) issues.push('Invalid directive name: ' + name)
        if (used.has(safe)) issues.push('Duplicate: ' + safe)
        used.add(safe)
        if (values.includes("'none'") && values.length > 1)
          issues.push(safe + ": 'none' is combined with other sources")
      }
      if (!used.size) invalid()
      return issues.join('\n') || 'No duplicate directives or invalid names found'
    },
    'No duplicate directives or invalid names found',
  ),
  privacy(
    248,
    'إنشاء سياسة أمان محتوى محصورة بالمصدر نفسه',
    [
      choice(p('Framing policy', 'سياسة التأطير'), [
        ['none', 'Block framing', 'احظر التأطير'],
        ['self', 'Same origin only', 'المصدر نفسه فقط'],
      ]),
      choice(p('Image sources', 'مصادر الصور'), [
        ['self', 'Same origin only', 'المصدر نفسه فقط'],
        ['data', 'Same origin and data images', 'المصدر نفسه وصور data'],
      ]),
    ],
    ([frame, images]) =>
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'" +
      (images === 'data' ? ' data:' : '') +
      "; object-src 'none'; base-uri 'none'; frame-ancestors '" +
      frame +
      "';",
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none';",
  ),
  {
    number: 249,
    arabic: 'إنشاء وسم سلامة الموارد الفرعية من ملف',
    category: 'privacy',
    fields: [
      singleFile,
      choice(p('Digest', 'البصمة'), [
        ['SHA-384', 'SHA-384', 'SHA-384'],
        ['SHA-256', 'SHA-256', 'SHA-256'],
        ['SHA-512', 'SHA-512', 'SHA-512'],
      ]),
    ],
    expected: 'sha384-ywB1P0WjXou1oD1pmsZQBycsMqsO3tFjGotgWkP/W+2AhgcroefMI1i67KE0yCWn',
    prepare: () => [[new File(['abc'], 'sample.js')], 'SHA-384'],
    run: async ([source, algorithm]) => {
      if (!Array.isArray(source) || typeof algorithm !== 'string') invalid()
      const hash = new Uint8Array(await crypto.subtle.digest(algorithm, await source[0].arrayBuffer()))
      return algorithm.toLowerCase().replace('-', '') + '-' + btoa(String.fromCharCode(...hash))
    },
  },
  {
    number: 410,
    arabic: 'توليد بايتات عشوائية تشفيريًا',
    category: 'developer',
    fields: [n('Number of bytes', 'عدد البايتات', 16)],
    expected: /^[a-f\d]{32}$/,
    run: ([count]) => {
      if (typeof count !== 'string') invalid()
      const len = between(integer(count), 1, 4096)
      return Array.from(crypto.getRandomValues(new Uint8Array(len)), (value) =>
        value.toString(16).padStart(2, '0'),
      ).join('')
    },
  },
]
