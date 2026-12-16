import {
  asJson,
  between,
  block,
  choice,
  date,
  decimal,
  format,
  integer,
  invalid,
  itemList,
  number,
  operation,
  pair,
  text,
  type FieldSpec,
} from './model'

/**
 * Batch 2 expansion (catalog 1601-1700): privacy, developer and networking
 * tools. Every operation is a deterministic local transform or calculator;
 * nothing here makes a network call.
 */
export const catalog = [
  { id: 1601, title: 'Password Character-Class Entropy Calculator', kind: 'Privacy and security' },
  { id: 1602, title: 'Passphrase Wordlist Entropy Calculator', kind: 'Privacy and security' },
  { id: 1603, title: 'Password Crack-Time Estimator from Entropy', kind: 'Privacy and security' },
  { id: 1604, title: 'PIN Space and Guessing Probability Calculator', kind: 'Privacy and security' },
  { id: 1605, title: 'Password Reuse Risk Score Calculator', kind: 'Privacy and security' },
  { id: 1606, title: 'Email Address Masking Previewer', kind: 'Privacy and security' },
  { id: 1607, title: 'Phone Number Masking Previewer', kind: 'Privacy and security' },
  { id: 1608, title: 'Payment Card Masking and Luhn Checker', kind: 'Privacy and security' },
  { id: 1609, title: 'IBAN Masking and Mod-97 Checker', kind: 'Privacy and security' },
  { id: 1610, title: 'Tracking Parameter Stripper for URLs', kind: 'Privacy and security' },
  { id: 1611, title: 'URL Credential and Token Redactor', kind: 'Privacy and security' },
  { id: 1612, title: 'Text Secret Pattern Scanner', kind: 'Privacy and security' },
  { id: 1613, title: 'Log Secret Redactor', kind: 'Privacy and security' },
  { id: 1614, title: 'Cookie Attribute Security Auditor', kind: 'Privacy and security' },
  { id: 1615, title: 'Password Policy Compliance Checker', kind: 'Privacy and security' },
  { id: 1616, title: 'Dice Roll Passphrase Entropy Calculator', kind: 'Privacy and security' },
  { id: 1617, title: 'Random Password Pool Size Calculator', kind: 'Privacy and security' },
  { id: 1618, title: 'One-Time Code Guessing Probability Calculator', kind: 'Privacy and security' },
  { id: 1619, title: 'Account Lockout Guessing Limit Calculator', kind: 'Privacy and security' },
  { id: 1620, title: 'Data Retention Deletion Date Calculator', kind: 'Privacy and security' },
  { id: 1621, title: 'k-Anonymity Average Group Size Calculator', kind: 'Privacy and security' },
  { id: 1622, title: 'Differential Privacy Laplace Noise Calculator', kind: 'Privacy and security' },
  { id: 1623, title: 'Hash Prefix k-Anonymity Bucket Calculator', kind: 'Privacy and security' },
  { id: 1624, title: 'Password Age and Rotation Due Calculator', kind: 'Privacy and security' },
  { id: 1625, title: 'Secure Deletion Overwrite Time Estimator', kind: 'Privacy and security' },
  { id: 1626, title: 'Base64 Padding and Length Checker', kind: 'Programming utilities' },
  { id: 1627, title: 'Base64URL to Standard Base64 Converter', kind: 'Programming utilities' },
  { id: 1628, title: 'Hex String Byte-Length and Validity Checker', kind: 'Programming utilities' },
  { id: 1629, title: 'UTF-8 Byte Length and Code Point Counter', kind: 'Programming utilities' },
  { id: 1630, title: 'Unicode Escape Sequence Encoder', kind: 'Programming utilities' },
  { id: 1631, title: 'Unicode Escape Sequence Decoder', kind: 'Programming utilities' },
  { id: 1632, title: 'JSON String Escaper', kind: 'Programming utilities' },
  { id: 1633, title: 'JSON String Unescaper', kind: 'Programming utilities' },
  { id: 1634, title: 'Form URL-Encoded Body Builder', kind: 'Programming utilities' },
  { id: 1635, title: 'Form URL-Encoded Body Parser', kind: 'Programming utilities' },
  { id: 1636, title: 'HTML Attribute Value Escaper', kind: 'Programming utilities' },
  { id: 1637, title: 'Shell Single-Quote Escaper', kind: 'Programming utilities' },
  { id: 1638, title: 'SQL String Literal Escaper', kind: 'Programming utilities' },
  { id: 1639, title: 'Regex Character Class Builder', kind: 'Programming utilities' },
  { id: 1640, title: 'CSV Cell Quoting Escaper', kind: 'Programming utilities' },
  { id: 1641, title: 'Adler-32 Checksum Calculator', kind: 'Programming utilities' },
  { id: 1642, title: 'CRC-32 Checksum Calculator', kind: 'Programming utilities' },
  { id: 1643, title: 'FNV-1a 32-Bit Hash Calculator', kind: 'Programming utilities' },
  { id: 1644, title: 'FNV-1a 64-Bit Hash Calculator', kind: 'Programming utilities' },
  { id: 1645, title: 'djb2 Hash Calculator', kind: 'Programming utilities' },
  { id: 1646, title: 'sdbm Hash Calculator', kind: 'Programming utilities' },
  { id: 1647, title: 'Luhn Check Digit Generator', kind: 'Programming utilities' },
  { id: 1648, title: 'ISBN-13 Check Digit Calculator', kind: 'Programming utilities' },
  { id: 1649, title: 'ISBN-10 Check Digit Calculator', kind: 'Programming utilities' },
  { id: 1650, title: 'EAN-13 Check Digit Calculator', kind: 'Programming utilities' },
  { id: 1651, title: 'Mod-97 Reference Check Digits Generator', kind: 'Programming utilities' },
  { id: 1652, title: 'XOR Byte Checksum Calculator', kind: 'Programming utilities' },
  { id: 1653, title: 'Sum-of-Bytes Checksum Calculator', kind: 'Programming utilities' },
  { id: 1654, title: 'Fletcher-16 Checksum Calculator', kind: 'Programming utilities' },
  { id: 1655, title: 'UUID Version and Variant Inspector', kind: 'Programming utilities' },
  { id: 1656, title: 'Cron Field Expansion Previewer', kind: 'Programming utilities' },
  { id: 1657, title: 'Cron Runs per Matching Day Calculator', kind: 'Programming utilities' },
  { id: 1658, title: 'Unix Timestamp to ISO 8601 UTC Converter', kind: 'Programming utilities' },
  { id: 1659, title: 'ISO 8601 to Unix Timestamp Converter', kind: 'Programming utilities' },
  { id: 1660, title: 'Unix Timestamp Unit Detector', kind: 'Programming utilities' },
  { id: 1661, title: 'Duration Seconds Breakdown Calculator', kind: 'Programming utilities' },
  { id: 1662, title: 'Day Hour Minute Second to Seconds Calculator', kind: 'Programming utilities' },
  { id: 1663, title: 'Fixed UTC Offset Time Converter', kind: 'Programming utilities' },
  { id: 1664, title: 'Workday Minutes Between Two Times Calculator', kind: 'Programming utilities' },
  { id: 1665, title: 'Leap Year and Days in Month Checker', kind: 'Programming utilities' },
  { id: 1666, title: 'Day of Year Calculator', kind: 'Programming utilities' },
  { id: 1667, title: 'ISO Week Date Calculator', kind: 'Programming utilities' },
  { id: 1668, title: 'Date Difference in Days Calculator', kind: 'Programming utilities' },
  { id: 1669, title: 'Sprint Capacity Points Calculator', kind: 'Programming utilities' },
  { id: 1670, title: 'Story Point Velocity Forecast Calculator', kind: 'Programming utilities' },
  { id: 1671, title: 'API Rate Limit Window Calculator', kind: 'Programming utilities' },
  { id: 1672, title: 'Exponential Backoff Delay Calculator', kind: 'Programming utilities' },
  { id: 1673, title: 'Retry Success Probability Calculator', kind: 'Programming utilities' },
  { id: 1674, title: 'Cache Hit Ratio Calculator', kind: 'Programming utilities' },
  { id: 1675, title: 'Cache TTL Expiry Timestamp Calculator', kind: 'Programming utilities' },
  { id: 1676, title: 'Database Connection Pool Sizing Calculator', kind: 'Programming utilities' },
  { id: 1677, title: 'JSON Record Payload Size Estimator', kind: 'Programming utilities' },
  { id: 1678, title: 'Pagination Offset and Page Count Calculator', kind: 'Programming utilities' },
  { id: 1679, title: 'Semantic Version Comparator', kind: 'Programming utilities' },
  { id: 1680, title: 'Semantic Version Bump Calculator', kind: 'Programming utilities' },
  { id: 1681, title: 'Bitwise Shift and Mask Calculator', kind: 'Programming utilities' },
  { id: 1682, title: "Two's Complement Width Converter", kind: 'Programming utilities' },
  { id: 1683, title: 'Signed Integer Range Calculator', kind: 'Programming utilities' },
  { id: 1684, title: 'Memory Alignment Padding Calculator', kind: 'Programming utilities' },
  { id: 1685, title: 'Unix File Permission Octal Converter', kind: 'Programming utilities' },
  { id: 1686, title: 'IPv4 CIDR Host Count Calculator', kind: 'Networking and URLs' },
  { id: 1687, title: 'IPv4 Wildcard Mask Calculator', kind: 'Networking and URLs' },
  { id: 1688, title: 'IPv4 Class and Private Range Checker', kind: 'Networking and URLs' },
  { id: 1689, title: 'IPv6 Prefix Address Count Calculator', kind: 'Networking and URLs' },
  { id: 1690, title: 'Subnet Split Planner', kind: 'Networking and URLs' },
  { id: 1691, title: 'Bandwidth Transfer Time Calculator', kind: 'Networking and URLs' },
  { id: 1692, title: 'Required Bandwidth Calculator', kind: 'Networking and URLs' },
  { id: 1693, title: 'Bandwidth Data Cap Usage Calculator', kind: 'Networking and URLs' },
  { id: 1694, title: 'Latency Round-Trip Distance Estimator', kind: 'Networking and URLs' },
  { id: 1695, title: 'Jitter and Packet Loss Quality Estimator', kind: 'Networking and URLs' },
  { id: 1696, title: 'TCP Window Throughput Limit Calculator', kind: 'Networking and URLs' },
  { id: 1697, title: 'Bandwidth-Delay Product and In-Flight Data Calculator', kind: 'Networking and URLs' },
  { id: 1698, title: 'Packet Serialization Delay Calculator', kind: 'Networking and URLs' },
  { id: 1699, title: 'MTU Payload and Fragment Count Calculator', kind: 'Networking and URLs' },
  { id: 1700, title: 'DNS TTL Stale Record Window Calculator', kind: 'Networking and URLs' },
]

const p = pair
const f = (en: string, ar: string, sample: string) => text(p(en, ar), sample)
const b = (en: string, ar: string, sample: string) => block(p(en, ar), sample)
const d = (en: string, ar: string, sample: number) => decimal(p(en, ar), sample)
const i = (en: string, ar: string, sample: number) => decimal(p(en, ar), sample, true)
const pw = (en: string, ar: string, sample: string): FieldSpec => ({ label: p(en, ar), kind: 'password', sample })
const dt = (en: string, ar: string, sample: string) => date(p(en, ar), sample)
type Run = Parameters<typeof operation>[4]
const priv = (id: number, ar: string, fields: FieldSpec[], run: Run, expected: string | RegExp) =>
  operation(id, ar, 'privacy', fields, run, expected)
const dev = (id: number, ar: string, fields: FieldSpec[], run: Run, expected: string | RegExp) =>
  operation(id, ar, 'developer', fields, run, expected)
const net = (id: number, ar: string, fields: FieldSpec[], run: Run, expected: string | RegExp) =>
  operation(id, ar, 'networking', fields, run, expected)

const fixed = (value: number, digits = 2) => value.toFixed(digits)
const utf8 = (value: string) => new TextEncoder().encode(value)
const hex = (value: number, width: number) => value.toString(16).toUpperCase().padStart(width, '0')
function positive(value: string, max = Number.MAX_SAFE_INTEGER) {
  const parsed = number(value)
  return parsed > 0 && parsed <= max ? parsed : invalid('Enter a positive value in range.', 'أدخل قيمة موجبة ضمن النطاق.')
}
function whole(value: string, min: number, max: number) {
  return between(integer(value), min, max)
}
function parseDay(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) invalid('Use a date as YYYY-MM-DD.', 'استخدم التاريخ بصيغة YYYY-MM-DD.')
  const [, y, m, day] = match.map(Number) as unknown as [string, number, number, number]
  const ms = Date.UTC(y, m - 1, day)
  const check = new Date(ms)
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== day)
    invalid('That calendar date does not exist.', 'هذا التاريخ غير موجود في التقويم.')
  return ms
}
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)
function parseUrl(value: string) {
  try {
    const url = new URL(value.trim())
    if (!['http:', 'https:'].includes(url.protocol)) invalid()
    return url
  } catch {
    return invalid('Enter a valid HTTP(S) URL.', 'أدخل رابط HTTP أو HTTPS صالحًا.')
  }
}
function luhnValid(digits: string) {
  let sum = 0
  for (let index = 0; index < digits.length; index++) {
    let digit = Number(digits[digits.length - 1 - index])
    if (index % 2 === 1) digit = digit * 2 > 9 ? digit * 2 - 9 : digit * 2
    sum += digit
  }
  return digits.length > 0 && sum % 10 === 0
}
const secretPatterns: readonly (readonly [string, RegExp])[] = [
  ['email', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g],
  ['bearer-token', /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi],
  ['aws-access-key-id', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
  ['private-key-header', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
  ['jwt-like', /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g],
  ['password-assignment', /\b(?:password|passwd|secret|api[_-]?key)\s*[:=]\s*\S+/gi],
]
function cronField(expression: string, min: number, max: number) {
  const values = new Set<number>()
  for (const part of expression.split(',')) {
    const match = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/.exec(part.trim())
    if (!match) invalid('Use *, a number, a range, a list, or a step such as */15.', 'استخدم * أو رقمًا أو نطاقًا أو قائمة أو خطوة مثل */15.')
    const step = match[2] ? Number(match[2]) : 1
    if (step < 1) invalid()
    let start = min
    let end = max
    if (match[1] !== '*') {
      const bounds = match[1].split('-').map(Number)
      start = bounds[0]
      end = bounds[1] ?? bounds[0]
    }
    if (start < min || end > max || start > end)
      invalid(`Values must stay within ${min} to ${max}.`, `يجب أن تبقى القيم بين ${min} و${max}.`)
    for (let value = start; value <= end; value += step) values.add(value)
  }
  return [...values].sort((a, z) => a - z)
}
function ipv4(value: string) {
  const parts = value.trim().split('.')
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255))
    invalid('Enter a valid IPv4 address.', 'أدخل عنوان IPv4 صالحًا.')
  return parts.map(Number)
}
const maskFor = (prefix: number) =>
  [0, 1, 2, 3].map((octet) => {
    const bits = Math.min(8, Math.max(0, prefix - octet * 8))
    return bits === 0 ? 0 : 256 - 2 ** (8 - bits)
  })

export const operations = [
  // ---- Privacy (1601-1625) ----
  priv(1601, 'حاسبة إنتروبيا كلمة المرور حسب فئات المحارف', [pw('Password (stays local)', 'كلمة المرور (تبقى محليًا)', 'Correct-Horse9!')], ([value]) => {
    const classes: [string, number, RegExp][] = [
      ['lowercase', 26, /[a-z]/],
      ['uppercase', 26, /[A-Z]/],
      ['digits', 10, /[0-9]/],
      ['symbols', 32, /[^A-Za-z0-9\s]/],
      ['space', 1, /\s/],
    ]
    const present = classes.filter(([, , pattern]) => pattern.test(value))
    const pool = present.reduce((sum, [, size]) => sum + size, 0)
    if (!pool || !value.length) invalid()
    const entropy = value.length * Math.log2(pool)
    return [
      `Length: ${value.length}`,
      `Classes present: ${present.map(([name]) => name).join(', ')}`,
      `Character pool: ${pool}`,
      `Entropy: ${fixed(entropy)} bits`,
      `Combinations: 10^${fixed(entropy * Math.log10(2))}`,
      'Assumes each character was chosen uniformly at random from the pool.',
    ].join('\n')
  }, /Entropy: 98\.32 bits/),
  priv(1602, 'حاسبة إنتروبيا عبارة المرور حسب قائمة الكلمات', [i('Number of words', 'عدد الكلمات', 6), i('Wordlist size', 'حجم قائمة الكلمات', 7776)], ([words, list]) => {
    const count = whole(words, 1, 100)
    const size = whole(list, 2, 10_000_000)
    const perWord = Math.log2(size)
    return `Bits per word: ${fixed(perWord)}\nTotal entropy: ${fixed(count * perWord)} bits\nCombinations: 10^${fixed(count * Math.log10(size))}`
  }, /Total entropy: 77\.55 bits/),
  priv(1603, 'تقدير زمن كسر كلمة المرور من الإنتروبيا', [d('Entropy (bits)', 'الإنتروبيا (بت)', 80), d('Guesses per second', 'التخمينات في الثانية', 10000000000)], ([bits, rate]) => {
    const entropy = positive(bits, 1000)
    const guesses = positive(rate)
    const averageSeconds = 2 ** (entropy - 1) / guesses
    const years = averageSeconds / (365.25 * 24 * 3600)
    return [
      `Average guesses needed: 10^${fixed((entropy - 1) * Math.log10(2))}`,
      `Average time: ${format(averageSeconds)} seconds`,
      `Average time: ${format(years)} years`,
      'Average case is half the full search space; hardware rates vary widely.',
    ].join('\n')
  }, /Average time: 1915/),
  priv(1604, 'حاسبة فضاء الرقم السري واحتمال التخمين', [i('PIN digits', 'عدد أرقام الرقم السري', 6), i('Allowed attempts', 'المحاولات المسموحة', 3)], ([digits, attempts]) => {
    const length = whole(digits, 1, 20)
    const tries = whole(attempts, 1, 1_000_000)
    const space = 10 ** length
    return `PIN space: ${format(space)}\nSuccess probability: ${format(Math.min(1, tries / space) * 100)}%\nExpected guesses to hit: ${format((space + 1) / 2)}`
  }, /Success probability: 0\.0003%/),
  priv(1605, 'حاسبة درجة خطر إعادة استخدام كلمة المرور', [
    i('Total accounts', 'إجمالي الحسابات', 20),
    i('Accounts sharing one password', 'حسابات تتشارك كلمة مرور واحدة', 5),
    choice(p('Two-factor authentication', 'المصادقة الثنائية'), [['no', 'Not enabled', 'غير مفعّلة'], ['yes', 'Enabled', 'مفعّلة']]),
  ], ([total, sharing, twoFactor]) => {
    const accounts = whole(total, 1, 100_000)
    const shared = whole(sharing, 0, accounts)
    let score = (shared / accounts) * 70 + (Math.min(shared, 10) / 10) * 30
    if (twoFactor === 'yes') score = Math.max(0, score - 15)
    const band = score < 20 ? 'low' : score < 45 ? 'moderate' : score < 70 ? 'high' : 'severe'
    return `Reuse risk score: ${fixed(score, 1)} / 100 (${band})\nFormula: 70 × shared share + 30 × min(shared,10)/10, minus 15 with two-factor authentication.`
  }, /Reuse risk score: 32\.5 \/ 100 \(moderate\)/),
  priv(1606, 'معاينة إخفاء عنوان البريد الإلكتروني', [f('Email address', 'عنوان البريد الإلكتروني', 'fares.example+tag@mail.example.com')], ([value]) => {
    const match = /^([^@\s]+)@([^@\s]+\.[^@\s]+)$/.exec(value.trim())
    if (!match) invalid('Enter a valid email address.', 'أدخل عنوان بريد إلكتروني صالحًا.')
    const local = match[1]
    const masked = local.length <= 2 ? `${local[0]}***` : `${local[0]}***${local[local.length - 1]}`
    return `Masked: ${masked}@${match[2]}\nDomain kept visible: ${match[2]}`
  }, 'Masked: f***g@mail.example.com\nDomain kept visible: mail.example.com'),
  priv(1607, 'معاينة إخفاء رقم الهاتف', [f('Phone number', 'رقم الهاتف', '+966 55 123 4567')], ([value]) => {
    const digits = value.replace(/\D/g, '')
    if (digits.length < 5 || digits.length > 15) invalid('Enter a phone number with 5 to 15 digits.', 'أدخل رقم هاتف من ٥ إلى ١٥ رقمًا.')
    let seen = 0
    const masked = value.replace(/\d/g, (digit) => (++seen > digits.length - 2 ? digit : '*'))
    return `Masked: ${masked}\nOnly the last 2 of ${digits.length} digits stay visible.`
  }, /Masked: \+\*\*\* \*\* \*\*\* \*\*67/),
  priv(1608, 'إخفاء بطاقة الدفع وفحص لون', [f('Card number (test locally)', 'رقم البطاقة (يُفحص محليًا)', '4242 4242 4242 4242')], ([value]) => {
    const digits = value.replace(/[\s-]/g, '')
    if (!/^\d{12,19}$/.test(digits)) invalid('Enter 12 to 19 card digits.', 'أدخل من ١٢ إلى ١٩ رقمًا من أرقام البطاقة.')
    const brand = digits.startsWith('4') ? 'Visa' : /^(5[1-5]|2[2-7])/.test(digits) ? 'Mastercard' : /^3[47]/.test(digits) ? 'American Express' : 'Unknown'
    return `Masked: **** **** **** ${digits.slice(-4)}\nLuhn check: ${luhnValid(digits) ? 'valid' : 'invalid'}\nBrand by prefix: ${brand}`
  }, /Luhn check: valid\nBrand by prefix: Visa/),
  priv(1609, 'إخفاء الآيبان وفحص Mod-97', [f('IBAN', 'الآيبان', 'DE89370400440532013000')], ([value]) => {
    const iban = value.replace(/\s/g, '').toUpperCase()
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || iban.length > 34) invalid('Enter a valid IBAN.', 'أدخل آيبان صالحًا.')
    const rearranged = iban.slice(4) + iban.slice(0, 4)
    let remainder = 0
    for (const char of rearranged) {
      const chunk = /\d/.test(char) ? char : String(char.charCodeAt(0) - 55)
      for (const digit of chunk) remainder = (remainder * 10 + Number(digit)) % 97
    }
    const masked = `${iban.slice(0, 4)} ${'*'.repeat(Math.max(0, iban.length - 8))} ${iban.slice(-4)}`
    return `Masked: ${masked}\nCountry: ${iban.slice(0, 2)}\nLength: ${iban.length}\nMod-97 remainder: ${remainder} (${remainder === 1 ? 'valid' : 'invalid'})`
  }, /Mod-97 remainder: 1 \(valid\)/),
  priv(1610, 'إزالة معلمات التتبع من الروابط', [f('URL', 'الرابط', 'https://example.com/page?utm_source=news&id=42&fbclid=abc123')], ([value]) => {
    const url = parseUrl(value)
    const trackers = /^(utm_|fbclid$|gclid$|dclid$|msclkid$|mc_cid$|mc_eid$|igshid$|yclid$|_ga$|ref_src$)/i
    const removed = [...url.searchParams.keys()].filter((key) => trackers.test(key))
    removed.forEach((key) => url.searchParams.delete(key))
    return `Clean URL: ${url.toString()}\nRemoved parameters: ${removed.length ? removed.join(', ') : 'none'}`
  }, 'Clean URL: https://example.com/page?id=42\nRemoved parameters: utm_source, fbclid'),
  priv(1611, 'تنقيح بيانات الاعتماد والرموز في الروابط', [f('URL', 'الرابط', 'https://user:secret@example.com/path?token=abc123&next=/home')], ([value]) => {
    const url = parseUrl(value)
    const hadCredentials = Boolean(url.username || url.password)
    url.username = ''
    url.password = ''
    const sensitive = /^(token|access_token|api[_-]?key|password|secret|auth|session|key)$/i
    const redacted: string[] = []
    for (const key of [...url.searchParams.keys()])
      if (sensitive.test(key)) {
        url.searchParams.set(key, 'REDACTED')
        redacted.push(key)
      }
    return `Redacted URL: ${url.toString()}\nEmbedded credentials removed: ${hadCredentials ? 'yes' : 'no'}\nRedacted parameters: ${redacted.length ? redacted.join(', ') : 'none'}`
  }, /Redacted URL: https:\/\/example\.com\/path\?token=REDACTED&next=%2Fhome/),
  priv(1612, 'مسح النص بحثًا عن أنماط الأسرار', [b('Text to scan', 'النص المراد مسحه', 'Contact a@example.com\nAuthorization: Bearer abcdefgh12345678\nkey AKIAIOSFODNN7EXAMPLE')], ([value]) => {
    const lines = secretPatterns.map(([name, pattern]) => `${name}: ${(value.match(pattern) ?? []).length}`)
    const total = secretPatterns.reduce((sum, [, pattern]) => sum + (value.match(pattern) ?? []).length, 0)
    return [...lines, `Total matches: ${total}`, 'Counts only; matched values are not echoed.'].join('\n')
  }, /Total matches: 3/),
  priv(1613, 'تنقيح الأسرار من السجلات', [b('Log text', 'نص السجل', 'login ok password=hunter2 from a@example.com')], ([value]) => {
    let output = value
    let count = 0
    for (const [name, pattern] of secretPatterns)
      output = output.replace(pattern, () => {
        count++
        return `[REDACTED:${name}]`
      })
    return `${output}\nRedactions: ${count}`
  }, 'login ok [REDACTED:password-assignment] from [REDACTED:email]\nRedactions: 2'),
  priv(1614, 'تدقيق أمان سمات ملفات تعريف الارتباط', [f('Set-Cookie header value', 'قيمة ترويسة Set-Cookie', 'session=abc; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600')], ([value]) => {
    const parts = value.split(';').map((part) => part.trim())
    if (!/^[^=;\s]+=[^;]*$/.test(parts[0] ?? '')) invalid('Start with name=value.', 'ابدأ بصيغة name=value.')
    const attrs = new Map(parts.slice(1).map((part) => {
      const eq = part.indexOf('=')
      return [part.slice(0, eq < 0 ? undefined : eq).toLowerCase(), eq < 0 ? '' : part.slice(eq + 1)] as const
    }))
    const maxAge = attrs.has('max-age') ? Number(attrs.get('max-age')) : NaN
    const checks: [string, boolean][] = [
      ['HttpOnly', attrs.has('httponly')],
      ['Secure', attrs.has('secure')],
      ['SameSite set', attrs.has('samesite')],
      ['Max-Age within one day', Number.isFinite(maxAge) && maxAge >= 0 && maxAge <= 86400],
    ]
    const score = checks.filter(([, ok]) => ok).length * 25
    return [...checks.map(([name, ok]) => `${name}: ${ok ? 'yes' : 'no'}`), `Score: ${score} / 100`].join('\n')
  }, /Score: 100 \/ 100/),
  priv(1615, 'فحص الامتثال لسياسة كلمة المرور', [
    pw('Password (stays local)', 'كلمة المرور (تبقى محليًا)', 'Correct-Horse9!'),
    i('Minimum length', 'الحد الأدنى للطول', 12),
    i('Minimum character classes', 'الحد الأدنى لفئات المحارف', 3),
  ], ([value, minLength, minClasses]) => {
    const lengthRule = whole(minLength, 1, 256)
    const classRule = whole(minClasses, 1, 4)
    const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(value)).length
    const lengthOk = value.length >= lengthRule
    const classesOk = classes >= classRule
    return [
      `Length: ${value.length} (${lengthOk ? 'pass' : 'fail'}, needs ${lengthRule})`,
      `Character classes: ${classes} (${classesOk ? 'pass' : 'fail'}, needs ${classRule})`,
      `Policy result: ${lengthOk && classesOk ? 'compliant' : 'not compliant'}`,
    ].join('\n')
  }, /Policy result: compliant/),
  priv(1616, 'حاسبة إنتروبيا عبارة المرور برمي النرد', [i('Number of words', 'عدد الكلمات', 5), i('Dice per word', 'عدد النرد لكل كلمة', 5), i('Sides per die', 'أوجه النرد', 6)], ([words, dice, sides]) => {
    const count = whole(words, 1, 100)
    const rolls = whole(dice, 1, 20)
    const faces = whole(sides, 2, 1000)
    const perWord = rolls * Math.log2(faces)
    return `Outcomes per word: ${format(faces ** rolls)}\nBits per word: ${fixed(perWord)}\nTotal entropy: ${fixed(count * perWord)} bits`
  }, /Total entropy: 64\.62 bits/),
  priv(1617, 'حاسبة حجم مجموعة كلمة المرور العشوائية', [
    i('Password length', 'طول كلمة المرور', 16),
    i('Lowercase letters available', 'الأحرف الصغيرة المتاحة', 26),
    i('Uppercase letters available', 'الأحرف الكبيرة المتاحة', 26),
    i('Digits available', 'الأرقام المتاحة', 10),
    i('Symbols available', 'الرموز المتاحة', 32),
  ], ([length, lower, upper, digits, symbols]) => {
    const size = whole(length, 1, 1024)
    const pool = [lower, upper, digits, symbols].reduce((sum, value) => sum + whole(value, 0, 10000), 0)
    if (pool < 2) invalid('The character pool needs at least 2 characters.', 'تحتاج مجموعة المحارف إلى محرفين على الأقل.')
    return `Character pool: ${pool}\nEntropy: ${fixed(size * Math.log2(pool))} bits\nCombinations: 10^${fixed(size * Math.log10(pool))}`
  }, /Entropy: 104\.87 bits/),
  priv(1618, 'حاسبة احتمال تخمين رمز التحقق لمرة واحدة', [i('Code digits', 'عدد أرقام الرمز', 6), i('Allowed attempts', 'المحاولات المسموحة', 5), i('Simultaneously valid codes', 'الرموز الصالحة في الوقت نفسه', 2)], ([digits, attempts, windows]) => {
    const length = whole(digits, 1, 20)
    const tries = whole(attempts, 1, 1_000_000)
    const valid = whole(windows, 1, 100)
    const probability = Math.min(1, (tries * valid) / 10 ** length)
    return `Code space: ${format(10 ** length)}\nSuccess probability: ${format(probability * 100)}%\nAbout 1 in ${format(probability ? 1 / probability : Infinity)}`
  }, /Success probability: 0\.001%/),
  priv(1619, 'حاسبة حد التخمين مع قفل الحساب', [i('Attempts before lockout', 'المحاولات قبل القفل', 5), d('Lockout minutes', 'دقائق القفل', 15), d('Attack period (hours)', 'مدة الهجوم (ساعات)', 24)], ([attempts, lockout, hours]) => {
    const tries = whole(attempts, 1, 100000)
    const lockMinutes = positive(lockout)
    const period = positive(hours)
    const cycles = Math.floor((period * 60) / lockMinutes)
    return `Lockout cycles in period: ${cycles}\nMaximum guesses (approx.): ${format(cycles * tries)}\nAssumes each cycle allows the full attempt count before locking again.`
  }, /Maximum guesses \(approx\.\): 480/),
  priv(1620, 'حاسبة تاريخ حذف البيانات بعد الاحتفاظ', [dt('Collection date', 'تاريخ الجمع', '2026-01-15'), i('Retention days', 'أيام الاحتفاظ', 365)], ([start, days]) => {
    const retention = whole(days, 0, 36500)
    const due = parseDay(start) + retention * 86400000
    return `Delete on or before: ${isoDay(due)}\nRetention: ${retention} days`
  }, 'Delete on or before: 2027-01-15\nRetention: 365 days'),
  priv(1621, 'حاسبة متوسط حجم مجموعة k-إخفاء الهوية', [i('Records in dataset', 'السجلات في مجموعة البيانات', 100000), i('Distinct quasi-identifier combinations', 'تركيبات المعرّفات شبه المباشرة المميزة', 5000)], ([records, combinations]) => {
    const total = whole(records, 1, Number.MAX_SAFE_INTEGER)
    const groups = whole(combinations, 1, total)
    const average = total / groups
    return `Average group size (k, on average): ${fixed(average)}\nAssessment: ${average >= 5 ? 'average meets k ≥ 5; smallest groups still need checking' : 'average below k = 5; re-identification risk is high'}`
  }, /Average group size \(k, on average\): 20\.00/),
  priv(1622, 'حاسبة ضوضاء لابلاس للخصوصية التفاضلية', [d('Sensitivity', 'الحساسية', 1), d('Epsilon (privacy budget)', 'إبسيلون (ميزانية الخصوصية)', 0.5)], ([sensitivity, epsilon]) => {
    const delta = positive(sensitivity)
    const eps = positive(epsilon)
    const scale = delta / eps
    return [
      `Laplace scale b: ${format(scale)}`,
      `Noise variance: ${format(2 * scale * scale)}`,
      `Noise standard deviation: ${fixed(Math.SQRT2 * scale, 4)}`,
      `95% of noise falls within ±${fixed(scale * Math.log(20), 4)}`,
    ].join('\n')
  }, /Laplace scale b: 2\nNoise variance: 8/),
  priv(1623, 'حاسبة مجموعة بادئة البصمة لإخفاء الهوية', [f('Hex hash', 'البصمة الست عشرية', '5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8'), i('Shared prefix characters', 'محارف البادئة المشتركة', 5), i('Hashes in database', 'البصمات في قاعدة البيانات', 1000000000)], ([hash, prefix, population]) => {
    const clean = hash.trim().toUpperCase()
    if (!/^[0-9A-F]{8,128}$/.test(clean)) invalid('Enter a hexadecimal hash.', 'أدخل بصمة ست عشرية.')
    const shared = whole(prefix, 1, clean.length)
    const total = whole(population, 1, Number.MAX_SAFE_INTEGER)
    return [
      `Shared prefix: ${clean.slice(0, shared)}`,
      `Possible prefixes: ${format(16 ** shared)}`,
      `Expected hashes sharing the prefix: ${fixed(total / 16 ** shared)}`,
      'Only the prefix leaves the device in this k-anonymity pattern.',
    ].join('\n')
  }, /Expected hashes sharing the prefix: 953\.67/),
  priv(1624, 'حاسبة عمر كلمة المرور وموعد تدويرها', [dt('Last changed', 'آخر تغيير', '2026-01-01'), i('Rotation interval days', 'أيام فترة التدوير', 90), dt('Today', 'اليوم', '2026-04-15')], ([changed, interval, today]) => {
    const days = whole(interval, 1, 36500)
    const start = parseDay(changed)
    const now = parseDay(today)
    if (now < start) invalid('Today cannot be before the change date.', 'لا يمكن أن يسبق اليوم تاريخ التغيير.')
    const due = start + days * 86400000
    const overdue = Math.round((now - due) / 86400000)
    return `Password age: ${Math.round((now - start) / 86400000)} days\nRotation due: ${isoDay(due)}\nStatus: ${overdue > 0 ? `overdue by ${overdue} days` : overdue === 0 ? 'due today' : `due in ${-overdue} days`}`
  }, /Status: overdue by 14 days/),
  priv(1625, 'تقدير زمن الكتابة فوق البيانات لحذف آمن', [d('Data size (GB)', 'حجم البيانات (غيغابايت)', 100), d('Write speed (MB/s)', 'سرعة الكتابة (ميغابايت/ثانية)', 200), i('Overwrite passes', 'مرات الكتابة فوق البيانات', 3)], ([size, speed, passes]) => {
    const gigabytes = positive(size)
    const rate = positive(speed)
    const count = whole(passes, 1, 100)
    const seconds = (gigabytes * 1000 * count) / rate
    return [
      `Total overwrite time: ${format(seconds)} seconds (${fixed(seconds / 60)} minutes)`,
      'Decimal GB/MB. On SSDs, wear leveling and TRIM mean overwriting may not reach every cell; cryptographic erase is preferred.',
    ].join('\n')
  }, /Total overwrite time: 1500 seconds \(25\.00 minutes\)/),
  // ---- Developer: encoding checks and transforms (1626-1640) ----
  dev(1626, 'فحص حشو Base64 وطولها', [f('Base64 text', 'نص Base64', 'T3BlbiBLaXQ=')], ([value]) => {
    const clean = value.trim()
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0)
      invalid('Use standard Base64 whose length is a multiple of 4.', 'استخدم Base64 قياسية بطول من مضاعفات ٤.')
    const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0
    let decoded: string
    try {
      decoded = atob(clean)
    } catch {
      return invalid('That Base64 cannot be decoded.', 'تعذّر فك ترميز Base64 هذا.')
    }
    if (btoa(decoded) !== clean) invalid('Non-canonical Base64 padding bits.', 'بتات حشو Base64 غير قياسية.')
    return `Valid standard Base64: yes\nEncoded length: ${clean.length}\nPadding characters: ${padding}\nDecoded bytes: ${decoded.length}`
  }, 'Valid standard Base64: yes\nEncoded length: 12\nPadding characters: 1\nDecoded bytes: 8'),
  dev(1627, 'تحويل Base64URL إلى Base64 القياسية', [f('Base64URL text', 'نص Base64URL', 'T3Blbi1LaXQ')], ([value]) => {
    const clean = value.trim().replace(/=+$/, '')
    if (!/^[A-Za-z0-9_-]+$/.test(clean) || clean.length % 4 === 1)
      invalid('Use valid Base64URL characters.', 'استخدم محارف Base64URL صالحة.')
    const standard = clean.replace(/-/g, '+').replace(/_/g, '/')
    const padded = standard + '='.repeat((4 - (standard.length % 4)) % 4)
    try {
      atob(padded)
    } catch {
      return invalid('That Base64URL cannot be decoded.', 'تعذّر فك ترميز Base64URL هذا.')
    }
    return `Standard Base64: ${padded}\nDecoded bytes: ${atob(padded).length}`
  }, /Standard Base64: T3Blbi1LaXQ=/),
  dev(1628, 'فحص طول السلسلة الست عشرية وصلاحيتها', [f('Hex string', 'السلسلة الست عشرية', '0xDEADBEEF')], ([value]) => {
    const clean = value.trim().replace(/^0x/i, '').replace(/[\s:_-]/g, '')
    if (!/^[0-9A-Fa-f]+$/.test(clean)) invalid('Use hexadecimal digits only.', 'استخدم أرقامًا ست عشرية فقط.')
    const even = clean.length % 2 === 0
    return [
      `Valid hex digits: yes`,
      `Digits: ${clean.length}`,
      `Whole bytes: ${even ? clean.length / 2 : 'no — odd digit count needs a leading zero'}`,
      `Normalized: ${clean.toUpperCase()}`,
    ].join('\n')
  }, /Whole bytes: 4\nNormalized: DEADBEEF/),
  dev(1629, 'عدّ بايتات UTF-8 ونقاط الترميز', [b('Text', 'النص', 'Open Kit — أدوات')], ([value]) => {
    const points = [...value]
    const bytes = utf8(value).length
    return [
      `UTF-8 bytes: ${bytes}`,
      `Code points: ${points.length}`,
      `UTF-16 code units: ${value.length}`,
      `Average bytes per code point: ${fixed(bytes / Math.max(1, points.length), 3)}`,
    ].join('\n')
  }, 'UTF-8 bytes: 23\nCode points: 16\nUTF-16 code units: 16\nAverage bytes per code point: 1.438'),
  dev(1630, 'ترميز تسلسلات هروب يونيكود', [f('Text', 'النص', 'café')], ([value]) => {
    const escaped = [...value]
      .map((char) => {
        const code = char.codePointAt(0)!
        return code >= 0x20 && code < 0x7f
          ? char
          : code <= 0xffff
            ? `\\u${hex(code, 4).toLowerCase()}`
            : `\\u{${code.toString(16)}}`
      })
      .join('')
    return `Escaped: ${escaped}\nCode points: ${[...value].length}`
  }, 'Escaped: caf\\u00e9\nCode points: 4'),
  dev(1631, 'فك ترميز تسلسلات هروب يونيكود', [f('Escaped text', 'النص المهرّب', 'caf\\u00e9 \\u{1F600}')], ([value]) => {
    let count = 0
    const decoded = value.replace(/\\u\{([0-9A-Fa-f]{1,6})\}|\\u([0-9A-Fa-f]{4})/g, (_match, braced: string, plain: string) => {
      const code = parseInt(braced ?? plain, 16)
      if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) invalid('Escape is outside the Unicode scalar range.', 'الهروب خارج نطاق قيم يونيكود الصالحة.')
      count++
      return String.fromCodePoint(code)
    })
    if (/\\u/.test(decoded)) invalid('A \\u escape is malformed.', 'أحد هروبات \\u غير سليم.')
    return `Decoded: ${decoded}\nEscapes decoded: ${count}`
  }, /Escapes decoded: 2/),
  dev(1632, 'تهريب سلسلة JSON', [b('Raw text', 'النص الخام', 'Say "hi"\nthen go')], ([value]) => {
    const escaped = JSON.stringify(value)
    return `JSON string: ${escaped}\nEscaped length: ${escaped.length}`
  }, /JSON string: "Say \\"hi\\"\\nthen go"/),
  dev(1633, 'فك تهريب سلسلة JSON', [f('JSON string literal', 'سلسلة JSON الحرفية', '"Say \\"hi\\"\\nthen go"')], ([value]) => {
    let parsed: unknown
    try {
      parsed = JSON.parse(value.trim())
    } catch {
      return invalid('Enter one valid JSON string literal, including its quotes.', 'أدخل سلسلة JSON صالحة واحدة مع علامتي الاقتباس.')
    }
    if (typeof parsed !== 'string') invalid('The JSON value is not a string.', 'قيمة JSON ليست سلسلة نصية.')
    return `Decoded text:\n${parsed}\nCharacters: ${parsed.length}`
  }, /Characters: 16/),
  dev(1634, 'بناء جسم نموذج مرمّز كرابط', [b('Key=value lines', 'أسطر مفتاح=قيمة', 'name=Fares Alhariri\ncity=Riyadh & beyond')], ([value]) => {
    const params = new URLSearchParams()
    for (const line of itemList(value)) {
      const eq = line.indexOf('=')
      if (eq < 1) invalid('Use one key=value pair per line.', 'استخدم زوج مفتاح=قيمة واحدًا في كل سطر.')
      params.append(line.slice(0, eq).trim(), line.slice(eq + 1).trim())
    }
    if (![...params.keys()].length) invalid()
    return `Encoded body: ${params.toString()}\nPairs: ${[...params.keys()].length}`
  }, /Encoded body: name=Fares\+Alhariri&city=Riyadh\+%26\+beyond/),
  dev(1635, 'تحليل جسم نموذج مرمّز كرابط', [f('Encoded body', 'الجسم المرمّز', 'name=Fares+Alhariri&city=Riyadh+%26+beyond')], ([value]) => {
    const params = new URLSearchParams(value.trim().replace(/^\?/, ''))
    const entries = [...params.entries()]
    if (!entries.length) invalid('Enter at least one key=value pair.', 'أدخل زوج مفتاح=قيمة واحدًا على الأقل.')
    return asJson(Object.fromEntries(entries)) + `\nPairs: ${entries.length}`
  }, /"city": "Riyadh & beyond"/),
  dev(1636, 'تهريب قيمة سمة HTML', [f('Attribute value', 'قيمة السمة', 'a "quoted" <value> & more')], ([value]) => {
    const escaped = value
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
    return `Escaped: ${escaped}\nSafe inside a double-quoted attribute value.`
  }, 'Escaped: a &quot;quoted&quot; &lt;value&gt; &amp; more\nSafe inside a double-quoted attribute value.'),
  dev(1637, 'تهريب علامة الاقتباس المفردة في الصدفة', [f('Shell argument', 'وسيط الصدفة', "it's a test")], ([value]) =>
    `Quoted: '${value.replace(/'/g, `'\\''`)}'\nPOSIX shell single-quote form; the argument is passed literally.`,
  /Quoted: 'it'\\''s a test'/),
  dev(1638, 'تهريب سلسلة SQL الحرفية', [f('SQL string value', 'قيمة سلسلة SQL', "O'Brien")], ([value]) =>
    `Literal: '${value.replace(/'/g, "''")}'\nQuotes are doubled per standard SQL. Prefer parameterized queries in real code.`,
  /Literal: 'O''Brien'/),
  dev(1639, 'بناء فئة محارف للتعبير النمطي', [f('Characters to include', 'المحارف المراد تضمينها', 'a-z0-9._-')], ([value]) => {
    if (!value) invalid()
    // Preserve order and hyphens so ranges such as a-z and 0-9 survive;
    // escape only the characters that are special inside a class.
    const body = [...value]
      .map((char, index) => ('\\].'.includes(char) || (char === '^' && index === 0) ? `\\${char}` : char))
      .join('')
    const pattern = `[${body}]`
    try {
      new RegExp(pattern)
    } catch {
      return invalid('Those characters cannot form a character class.', 'لا يمكن تكوين فئة محارف من هذه المحارف.')
    }
    return `Character class: ${pattern}\nDistinct characters listed: ${new Set(value).size}`
  }, /Character class: \[a-z0-9\\._-\]/),
  dev(1640, 'تهريب اقتباس خلية CSV', [f('Cell value', 'قيمة الخلية', 'Smith, "Jr."')], ([value]) => {
    const needsQuotes = /[",\r\n]/.test(value)
    const cell = needsQuotes ? `"${value.replace(/"/g, '""')}"` : value
    return `CSV cell: ${cell}\nQuoting required: ${needsQuotes ? 'yes' : 'no'} (RFC 4180 rules)`
  }, 'CSV cell: "Smith, ""Jr."""\nQuoting required: yes (RFC 4180 rules)'),

  // ---- Developer: simple checksums and identifiers (1641-1655) ----
  dev(1641, 'حاسبة المجموع الاختباري Adler-32', [b('Text (UTF-8)', 'النص (UTF-8)', 'Wikipedia')], ([value]) => {
    let a = 1
    let sum = 0
    for (const byte of utf8(value)) {
      a = (a + byte) % 65521
      sum = (sum + a) % 65521
    }
    const result = ((sum << 16) | a) >>> 0
    return `Adler-32: ${hex(result, 8)}\nDecimal: ${result}`
  }, 'Adler-32: 11E60398\nDecimal: 300286872'),
  dev(1642, 'حاسبة المجموع الاختباري CRC-32', [b('Text (UTF-8)', 'النص (UTF-8)', '123456789')], ([value]) => {
    let crc = 0xffffffff
    for (const byte of utf8(value)) {
      crc ^= byte
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
    }
    const result = (crc ^ 0xffffffff) >>> 0
    return `CRC-32 (IEEE): ${hex(result, 8)}\nDecimal: ${result}`
  }, 'CRC-32 (IEEE): CBF43926\nDecimal: 3421780262'),
  dev(1643, 'حاسبة بصمة FNV-1a ‏٣٢ بت', [b('Text (UTF-8)', 'النص (UTF-8)', 'hello')], ([value]) => {
    let hash = 0x811c9dc5
    for (const byte of utf8(value)) {
      hash ^= byte
      hash = Math.imul(hash, 0x01000193)
    }
    const result = hash >>> 0
    return `FNV-1a 32-bit: ${hex(result, 8)}\nDecimal: ${result}`
  }, 'FNV-1a 32-bit: 4F9F2CAB\nDecimal: 1335831723'),
  dev(1644, 'حاسبة بصمة FNV-1a ‏٦٤ بت', [b('Text (UTF-8)', 'النص (UTF-8)', 'hello')], ([value]) => {
    let hash = 0xcbf29ce484222325n
    const prime = 0x100000001b3n
    const mask = (1n << 64n) - 1n
    for (const byte of utf8(value)) {
      hash ^= BigInt(byte)
      hash = (hash * prime) & mask
    }
    return `FNV-1a 64-bit: ${hash.toString(16).toUpperCase().padStart(16, '0')}\nDecimal: ${hash.toString()}`
  }, 'FNV-1a 64-bit: A430D84680AABD0B\nDecimal: 11831194018420276491'),
  dev(1645, 'حاسبة بصمة djb2', [b('Text (UTF-8)', 'النص (UTF-8)', 'hello')], ([value]) => {
    let hash = 5381
    for (const byte of utf8(value)) hash = (Math.imul(hash, 33) + byte) >>> 0
    return `djb2 (32-bit): ${hex(hash, 8)}\nDecimal: ${hash}`
  }, 'djb2 (32-bit): 0F923099\nDecimal: 261238937'),
  dev(1646, 'حاسبة بصمة sdbm', [b('Text (UTF-8)', 'النص (UTF-8)', 'hello')], ([value]) => {
    let hash = 0
    for (const byte of utf8(value)) hash = (byte + Math.imul(hash, 65599)) >>> 0
    return `sdbm (32-bit): ${hex(hash, 8)}\nDecimal: ${hash}`
  }, 'sdbm (32-bit): 28D19932\nDecimal: 684824882'),
  dev(1647, 'إنشاء رقم تحقق لون', [f('Digits without check digit', 'الأرقام دون رقم التحقق', '424242424242424')], ([value]) => {
    const digits = value.replace(/[\s-]/g, '')
    if (!/^\d+$/.test(digits)) invalid('Enter digits only.', 'أدخل أرقامًا فقط.')
    for (let candidate = 0; candidate <= 9; candidate++)
      if (luhnValid(digits + candidate))
        return `Check digit: ${candidate}\nComplete number: ${digits}${candidate}`
    return invalid()
  }, 'Check digit: 2\nComplete number: 4242424242424242'),
  dev(1648, 'حاسبة رقم تحقق ISBN-13', [f('First 12 digits', 'الأرقام الاثنا عشر الأولى', '978013468599')], ([value]) => {
    const digits = value.replace(/[\s-]/g, '')
    if (!/^\d{12}$/.test(digits)) invalid('Enter exactly 12 digits.', 'أدخل ١٢ رقمًا بالضبط.')
    const sum = [...digits].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0)
    const check = (10 - (sum % 10)) % 10
    return `Check digit: ${check}\nComplete ISBN-13: ${digits}${check}`
  }, 'Check digit: 1\nComplete ISBN-13: 9780134685991'),
  dev(1649, 'حاسبة رقم تحقق ISBN-10', [f('First 9 digits', 'الأرقام التسعة الأولى', '013468599')], ([value]) => {
    const digits = value.replace(/[\s-]/g, '')
    if (!/^\d{9}$/.test(digits)) invalid('Enter exactly 9 digits.', 'أدخل ٩ أرقام بالضبط.')
    const sum = [...digits].reduce((total, digit, index) => total + Number(digit) * (10 - index), 0)
    const check = (11 - (sum % 11)) % 11
    const symbol = check === 10 ? 'X' : String(check)
    return `Check digit: ${symbol}\nComplete ISBN-10: ${digits}${symbol}`
  }, 'Check digit: 7\nComplete ISBN-10: 0134685997'),
  dev(1650, 'حاسبة رقم تحقق EAN-13', [f('First 12 digits', 'الأرقام الاثنا عشر الأولى', '590123412345')], ([value]) => {
    const digits = value.replace(/[\s-]/g, '')
    if (!/^\d{12}$/.test(digits)) invalid('Enter exactly 12 digits.', 'أدخل ١٢ رقمًا بالضبط.')
    const sum = [...digits].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0)
    const check = (10 - (sum % 10)) % 10
    return `Check digit: ${check}\nComplete EAN-13: ${digits}${check}`
  }, 'Check digit: 7\nComplete EAN-13: 5901234123457'),
  dev(1651, 'إنشاء أرقام تحقق مرجعية Mod-97', [f('Numeric reference', 'المرجع الرقمي', '123456789')], ([value]) => {
    const digits = value.replace(/[\s-]/g, '')
    if (!/^\d{1,30}$/.test(digits)) invalid('Enter 1 to 30 digits.', 'أدخل من رقم واحد إلى ٣٠ رقمًا.')
    let remainder = 0
    for (const digit of digits + '00') remainder = (remainder * 10 + Number(digit)) % 97
    const check = String(98 - remainder).padStart(2, '0')
    return `Check digits: ${check}\nComplete reference: ${digits}${check}\nVerification: complete value mod 97 = 1`
  }, /Verification: complete value mod 97 = 1/),
  dev(1652, 'حاسبة المجموع الاختباري XOR للبايتات', [f('Hex bytes', 'بايتات ست عشرية', '01 02 03 FF')], ([value]) => {
    const clean = value.replace(/[\s:_-]/g, '').replace(/^0x/i, '')
    if (!/^([0-9A-Fa-f]{2})+$/.test(clean)) invalid('Enter whole hex bytes, for example 01 02 FF.', 'أدخل بايتات ست عشرية كاملة، مثل 01 02 FF.')
    let result = 0
    for (let index = 0; index < clean.length; index += 2) result ^= parseInt(clean.slice(index, index + 2), 16)
    return `XOR checksum: ${hex(result, 2)}\nDecimal: ${result}\nBytes: ${clean.length / 2}`
  }, 'XOR checksum: FF\nDecimal: 255\nBytes: 4'),
  dev(1653, 'حاسبة مجموع البايتات الاختباري', [f('Hex bytes', 'بايتات ست عشرية', '01 02 03 FF')], ([value]) => {
    const clean = value.replace(/[\s:_-]/g, '').replace(/^0x/i, '')
    if (!/^([0-9A-Fa-f]{2})+$/.test(clean)) invalid('Enter whole hex bytes, for example 01 02 FF.', 'أدخل بايتات ست عشرية كاملة، مثل 01 02 FF.')
    let sum = 0
    for (let index = 0; index < clean.length; index += 2) sum += parseInt(clean.slice(index, index + 2), 16)
    return `Sum of bytes: ${sum}\nChecksum (mod 256): ${hex(sum % 256, 2)} (${sum % 256})\nTwo's-complement check byte: ${hex((256 - (sum % 256)) % 256, 2)}`
  }, /Sum of bytes: 261\nChecksum \(mod 256\): 05 \(5\)/),
  dev(1654, 'حاسبة المجموع الاختباري Fletcher-16', [b('Text (UTF-8)', 'النص (UTF-8)', 'abcde')], ([value]) => {
    let sum1 = 0
    let sum2 = 0
    for (const byte of utf8(value)) {
      sum1 = (sum1 + byte) % 255
      sum2 = (sum2 + sum1) % 255
    }
    const result = (sum2 << 8) | sum1
    return `Fletcher-16: ${hex(result, 4)}\nDecimal: ${result}`
  }, 'Fletcher-16: C8F0\nDecimal: 51440'),
  dev(1655, 'فحص إصدار UUID ومتغيره', [f('UUID', 'المعرّف UUID', '550e8400-e29b-41d4-a716-446655440000')], ([value]) => {
    const match = /^([0-9A-Fa-f]{8})-([0-9A-Fa-f]{4})-([0-9A-Fa-f]{4})-([0-9A-Fa-f]{4})-([0-9A-Fa-f]{12})$/.exec(value.trim())
    if (!match) invalid('Enter a hyphenated UUID.', 'أدخل UUID بشرطات.')
    const version = parseInt(match[3][0], 16)
    const variantBits = parseInt(match[4][0], 16)
    const variant = variantBits < 8 ? 'NCS (reserved)' : variantBits < 12 ? 'RFC 9562' : variantBits < 14 ? 'Microsoft (reserved)' : 'future (reserved)'
    const nil = /^0+$/.test(match.slice(1).join(''))
    return [
      `Version: ${nil ? 'nil UUID' : version}`,
      `Variant: ${variant}`,
      `Canonical form: ${value.trim().toLowerCase()}`,
    ].join('\n')
  }, /Version: 4\nVariant: RFC 9562/),

  // ---- Developer: cron, time and estimation (1656-1685) ----
  dev(1656, 'معاينة توسيع حقل Cron', [f('Cron field expression', 'تعبير حقل Cron', '*/15'), i('Field minimum', 'الحد الأدنى للحقل', 0), i('Field maximum', 'الحد الأقصى للحقل', 59)], ([expression, min, max]) => {
    const low = whole(min, 0, 100000)
    const high = whole(max, low, 100000)
    const values = cronField(expression.trim(), low, high)
    return `Values: ${values.join(', ')}\nCount: ${values.length}`
  }, 'Values: 0, 15, 30, 45\nCount: 4'),
  dev(1657, 'حاسبة مرات تشغيل Cron في اليوم المطابق', [f('Cron expression (5 fields)', 'تعبير Cron (٥ حقول)', '*/15 9-17 * * 1-5')], ([value]) => {
    const fields = value.trim().split(/\s+/)
    if (fields.length !== 5) invalid('Enter a standard 5-field cron expression.', 'أدخل تعبير Cron قياسيًا من ٥ حقول.')
    const minutes = cronField(fields[0], 0, 59)
    const hours = cronField(fields[1], 0, 23)
    cronField(fields[2], 1, 31)
    cronField(fields[3], 1, 12)
    cronField(fields[4], 0, 7)
    return `Minute values: ${minutes.length}\nHour values: ${hours.length}\nRuns per matching day: ${minutes.length * hours.length}\nDay, month and weekday fields decide which days match.`
  }, /Runs per matching day: 36/),
  dev(1658, 'تحويل الطابع الزمني Unix إلى ISO 8601 UTC', [d('Unix timestamp (seconds)', 'الطابع الزمني Unix (ثوانٍ)', 1700000000)], ([value]) => {
    const seconds = number(value)
    const when = new Date(seconds * 1000)
    if (Number.isNaN(when.getTime())) invalid('Timestamp is out of range.', 'الطابع الزمني خارج النطاق.')
    return `ISO 8601 UTC: ${when.toISOString()}\nUTC date: ${when.toISOString().slice(0, 10)}`
  }, 'ISO 8601 UTC: 2023-11-14T22:13:20.000Z\nUTC date: 2023-11-14'),
  dev(1659, 'تحويل ISO 8601 إلى طابع زمني Unix', [f('ISO 8601 date-time', 'التاريخ والوقت بصيغة ISO 8601', '2023-11-14T22:13:20Z')], ([value]) => {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(value.trim()))
      invalid('Use ISO 8601 with a timezone, for example 2023-11-14T22:13:20Z.', 'استخدم ISO 8601 مع منطقة زمنية، مثل 2023-11-14T22:13:20Z.')
    const ms = Date.parse(value.trim())
    if (Number.isNaN(ms)) invalid('That date-time does not exist.', 'هذا التاريخ والوقت غير موجود.')
    return `Unix seconds: ${format(ms / 1000)}\nUnix milliseconds: ${ms}`
  }, 'Unix seconds: 1700000000\nUnix milliseconds: 1700000000000'),
  dev(1660, 'كشف وحدة الطابع الزمني Unix', [d('Unix timestamp value', 'قيمة الطابع الزمني Unix', 1700000000000)], ([value]) => {
    const raw = number(value)
    const magnitude = Math.abs(raw)
    const unit = magnitude >= 1e17 ? 'nanoseconds' : magnitude >= 1e14 ? 'microseconds' : magnitude >= 1e11 ? 'milliseconds' : 'seconds'
    const divisor = unit === 'nanoseconds' ? 1e9 : unit === 'microseconds' ? 1e6 : unit === 'milliseconds' ? 1e3 : 1
    const when = new Date((raw / divisor) * 1000)
    if (Number.isNaN(when.getTime())) invalid('Timestamp is out of range.', 'الطابع الزمني خارج النطاق.')
    return `Detected unit: ${unit}\nISO 8601 UTC: ${when.toISOString()}\nDetection is by magnitude; dates near 1970 or far future can be ambiguous.`
  }, /Detected unit: milliseconds\nISO 8601 UTC: 2023-11-14T22:13:20\.000Z/),
  dev(1661, 'تفصيل مدة بالثواني', [i('Total seconds', 'إجمالي الثواني', 90061)], ([value]) => {
    const total = whole(value, 0, Number.MAX_SAFE_INTEGER)
    const days = Math.floor(total / 86400)
    const hours = Math.floor((total % 86400) / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const seconds = total % 60
    return `${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds\nTotal hours: ${fixed(total / 3600, 4)}`
  }, '1 days, 1 hours, 1 minutes, 1 seconds\nTotal hours: 25.0169'),
  dev(1662, 'تحويل الأيام والساعات والدقائق والثواني إلى ثوانٍ', [i('Days', 'الأيام', 1), i('Hours', 'الساعات', 2), i('Minutes', 'الدقائق', 3), i('Seconds', 'الثواني', 4)], ([days, hours, minutes, seconds]) => {
    const total =
      whole(days, 0, 1000000) * 86400 + whole(hours, 0, 1000000) * 3600 + whole(minutes, 0, 1000000) * 60 + whole(seconds, 0, 1000000)
    return `Total seconds: ${total}\nTotal minutes: ${fixed(total / 60, 4)}`
  }, 'Total seconds: 93784\nTotal minutes: 1563.0667'),
  dev(1663, 'تحويل وقت UTC بإزاحة ثابتة', [f('UTC time (HH:MM)', 'وقت UTC (HH:MM)', '23:30'), d('UTC offset (hours)', 'إزاحة UTC (ساعات)', 3)], ([time, offset]) => {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim())
    if (!match) invalid('Use a 24-hour time as HH:MM.', 'استخدم وقتًا بنظام ٢٤ ساعة بصيغة HH:MM.')
    const shift = between(number(offset), -14, 14)
    if (!Number.isInteger(shift * 4)) invalid('Use an offset in quarter hours.', 'استخدم إزاحة بأرباع الساعة.')
    const total = Number(match[1]) * 60 + Number(match[2]) + shift * 60
    const dayShift = Math.floor(total / 1440)
    const local = ((total % 1440) + 1440) % 1440
    const label = `${String(Math.floor(local / 60)).padStart(2, '0')}:${String(local % 60).padStart(2, '0')}`
    return `Local time: ${label}\nDay shift: ${dayShift > 0 ? `+${dayShift} day` : dayShift < 0 ? `${dayShift} day` : 'same day'}`
  }, 'Local time: 02:30\nDay shift: +1 day'),
  dev(1664, 'حاسبة دقائق يوم العمل بين وقتين', [f('Start time (HH:MM)', 'وقت البدء (HH:MM)', '09:00'), f('End time (HH:MM)', 'وقت الانتهاء (HH:MM)', '17:30'), i('Break minutes', 'دقائق الاستراحة', 45)], ([start, end, breakMinutes]) => {
    const parse = (value: string) => {
      const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim())
      if (!match) invalid('Use 24-hour times as HH:MM.', 'استخدم أوقاتًا بنظام ٢٤ ساعة بصيغة HH:MM.')
      return Number(match[1]) * 60 + Number(match[2])
    }
    const span = parse(end) - parse(start)
    const rest = whole(breakMinutes, 0, 1440)
    if (span <= rest) invalid('End must be after start by more than the break.', 'يجب أن يتجاوز وقت الانتهاء وقت البدء بأكثر من الاستراحة.')
    return `Gross span: ${span} minutes\nNet work time: ${span - rest} minutes (${fixed((span - rest) / 60)} hours)`
  }, 'Gross span: 510 minutes\nNet work time: 465 minutes (7.75 hours)'),
  dev(1665, 'فحص السنة الكبيسة وأيام الشهر', [i('Year', 'السنة', 2024), i('Month (1-12)', 'الشهر (١-١٢)', 2)], ([year, month]) => {
    const y = whole(year, 1, 9999)
    const m = whole(month, 1, 12)
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
    return `Leap year: ${leap ? 'yes' : 'no'}\nDays in month ${m} of ${y}: ${days}`
  }, 'Leap year: yes\nDays in month 2 of 2024: 29'),
  dev(1666, 'حاسبة رقم اليوم في السنة', [dt('Date', 'التاريخ', '2026-12-16')], ([value]) => {
    const ms = parseDay(value)
    const year = new Date(ms).getUTCFullYear()
    const day = Math.round((ms - Date.UTC(year, 0, 1)) / 86400000) + 1
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
    return `Day of year: ${day}\nDays remaining after this date: ${(leap ? 366 : 365) - day}`
  }, 'Day of year: 350\nDays remaining after this date: 15'),
  dev(1667, 'حاسبة تاريخ الأسبوع ISO', [dt('Date', 'التاريخ', '2026-12-16')], ([value]) => {
    const ms = parseDay(value)
    const date = new Date(ms)
    const weekday = ((date.getUTCDay() + 6) % 7) + 1
    const thursday = new Date(ms + (4 - weekday) * 86400000)
    const isoYear = thursday.getUTCFullYear()
    const week = Math.ceil(((thursday.getTime() - Date.UTC(isoYear, 0, 1)) / 86400000 + 1) / 7)
    return `ISO week date: ${isoYear}-W${String(week).padStart(2, '0')}-${weekday}\nISO year: ${isoYear}\nWeek: ${week}\nWeekday (Mon=1): ${weekday}`
  }, /ISO week date: 2026-W51-3/),
  dev(1668, 'حاسبة الفرق بين تاريخين بالأيام', [dt('Start date', 'تاريخ البدء', '2026-01-01'), dt('End date', 'تاريخ الانتهاء', '2026-12-16')], ([start, end]) => {
    const diff = Math.round((parseDay(end) - parseDay(start)) / 86400000)
    return `Difference: ${diff} days\nAbsolute difference: ${Math.abs(diff)} days\nWhole weeks: ${fixed(Math.abs(diff) / 7, 4)}`
  }, 'Difference: 349 days\nAbsolute difference: 349 days\nWhole weeks: 49.8571'),
  dev(1669, 'حاسبة نقاط سعة السبرنت', [i('Developers', 'المطورون', 5), i('Working days', 'أيام العمل', 10), d('Focus factor (%)', 'عامل التركيز (%)', 80), d('Points per developer-day', 'النقاط لكل مطور في اليوم', 0.8)], ([devs, days, focus, rate]) => {
    const team = whole(devs, 1, 10000)
    const workdays = whole(days, 1, 366)
    const focusFactor = between(number(focus), 1, 100) / 100
    const points = positive(rate)
    const capacity = team * workdays * focusFactor * points
    return `Effective developer-days: ${fixed(team * workdays * focusFactor, 1)}\nSprint capacity: ${fixed(capacity, 1)} points`
  }, 'Effective developer-days: 40.0\nSprint capacity: 32.0 points'),
  dev(1670, 'توقع إنجاز نقاط القصص حسب السرعة', [d('Backlog (points)', 'الأعمال المتبقية (نقاط)', 120), d('Velocity (points per sprint)', 'السرعة (نقاط لكل سبرنت)', 24), d('Sprint length (weeks)', 'طول السبرنت (أسابيع)', 2)], ([backlog, velocity, weeks]) => {
    const points = positive(backlog)
    const rate = positive(velocity)
    const length = positive(weeks)
    const sprints = Math.ceil(points / rate)
    return `Sprints needed: ${sprints}\nCalendar time: ${fixed(sprints * length, 1)} weeks\nExact sprint fraction: ${fixed(points / rate, 4)}`
  }, 'Sprints needed: 5\nCalendar time: 10.0 weeks\nExact sprint fraction: 5.0000'),
  dev(1671, 'حاسبة نافذة حد معدل API', [i('Request limit', 'حد الطلبات', 600), d('Window (seconds)', 'النافذة (ثوانٍ)', 60)], ([limit, window]) => {
    const requests = whole(limit, 1, Number.MAX_SAFE_INTEGER)
    const seconds = positive(window)
    const perSecond = requests / seconds
    return `Average rate: ${format(perSecond)} requests/second\nPer minute: ${format(perSecond * 60)}\nPer hour: ${format(perSecond * 3600)}\nMinimum spacing if evenly spread: ${fixed(1000 / perSecond, 3)} ms`
  }, /Average rate: 10 requests\/second\nPer minute: 600\nPer hour: 36000/),
  dev(1672, 'حاسبة تأخير التراجع الأسي', [d('Base delay (ms)', 'التأخير الأساسي (مللي ثانية)', 200), i('Retry attempt (starting at 1)', 'محاولة الإعادة (تبدأ من ١)', 4), d('Multiplier', 'المضاعف', 2), d('Maximum delay cap (ms)', 'الحد الأقصى للتأخير (مللي ثانية)', 5000), d('Jitter (%)', 'الاهتزاز العشوائي (%)', 20)], ([base, attempt, multiplier, cap, jitter]) => {
    const start = positive(base)
    const tries = whole(attempt, 1, 1000)
    const factor = positive(multiplier)
    const maximum = positive(cap)
    const jitterPercent = between(number(jitter), 0, 100)
    const nominal = Math.min(maximum, start * factor ** (tries - 1))
    return `Nominal delay: ${format(nominal)} ms\nWith ±${format(jitterPercent)}% jitter: ${format(nominal * (1 - jitterPercent / 100))} to ${format(nominal * (1 + jitterPercent / 100))} ms`
  }, 'Nominal delay: 1600 ms\nWith ±20% jitter: 1280 to 1920 ms'),
  dev(1673, 'حاسبة احتمال نجاح الإعادة', [d('Failure probability per attempt (%)', 'احتمال الفشل لكل محاولة (%)', 20), i('Retries after first attempt', 'الإعادات بعد المحاولة الأولى', 3)], ([failure, retries]) => {
    const fail = between(number(failure), 0, 100) / 100
    const extra = whole(retries, 0, 10000)
    const success = 1 - fail ** (extra + 1)
    return `Total attempts: ${extra + 1}\nSuccess probability: ${fixed(success * 100, 4)}%\nAll attempts fail: ${fixed((1 - success) * 100, 4)}%\nAssumes independent attempts.`
  }, /Success probability: 99\.8400%/),
  dev(1674, 'حاسبة نسبة إصابة الذاكرة المؤقتة', [i('Cache hits', 'إصابات الذاكرة المؤقتة', 950), i('Cache misses', 'إخفاقات الذاكرة المؤقتة', 50)], ([hits, misses]) => {
    const hit = whole(hits, 0, Number.MAX_SAFE_INTEGER)
    const miss = whole(misses, 0, Number.MAX_SAFE_INTEGER)
    if (hit + miss === 0) invalid('Enter at least one lookup.', 'أدخل عملية بحث واحدة على الأقل.')
    return `Lookups: ${hit + miss}\nHit ratio: ${fixed((hit / (hit + miss)) * 100)}%\nMiss ratio: ${fixed((miss / (hit + miss)) * 100)}%`
  }, 'Lookups: 1000\nHit ratio: 95.00%\nMiss ratio: 5.00%'),
  dev(1675, 'حاسبة طابع انتهاء TTL للذاكرة المؤقتة', [d('Stored at (Unix seconds)', 'وقت التخزين (ثواني Unix)', 1700000000), d('TTL (seconds)', 'مدة الصلاحية TTL (ثوانٍ)', 3600)], ([stored, ttl]) => {
    const start = number(stored)
    const lifetime = positive(ttl)
    const expiry = start + lifetime
    const when = new Date(expiry * 1000)
    if (Number.isNaN(when.getTime())) invalid('Timestamp is out of range.', 'الطابع الزمني خارج النطاق.')
    return `Expires at (Unix seconds): ${format(expiry)}\nExpires at (UTC): ${when.toISOString()}`
  }, 'Expires at (Unix seconds): 1700003600\nExpires at (UTC): 2023-11-14T23:13:20.000Z'),
  dev(1676, 'حاسبة حجم تجمع اتصالات قاعدة البيانات', [i('Application instances', 'نسخ التطبيق', 4), i('Pool size per instance', 'حجم التجمع لكل نسخة', 20), i('Database max connections', 'الحد الأقصى لاتصالات قاعدة البيانات', 100)], ([instances, pool, maximum]) => {
    const apps = whole(instances, 1, 100000)
    const perInstance = whole(pool, 1, 100000)
    const limit = whole(maximum, 1, Number.MAX_SAFE_INTEGER)
    const total = apps * perInstance
    return [
      `Total pooled connections: ${total}`,
      `Share of database limit: ${fixed((total / limit) * 100, 1)}%`,
      total <= limit ? `Headroom: ${limit - total} connections` : `Over limit by: ${total - limit} connections`,
    ].join('\n')
  }, /Total pooled connections: 80\nShare of database limit: 80\.0%\nHeadroom: 20 connections/),
  dev(1677, 'تقدير حجم حمولة سجلات JSON', [d('Average bytes per record', 'متوسط البايتات لكل سجل', 850), i('Record count', 'عدد السجلات', 100000), d('Overhead (%)', 'النفقات الإضافية (%)', 15)], ([bytes, records, overhead]) => {
    const perRecord = positive(bytes)
    const count = whole(records, 1, Number.MAX_SAFE_INTEGER)
    const extra = between(number(overhead), 0, 10000)
    const total = perRecord * count * (1 + extra / 100)
    return `Total payload: ${format(total)} bytes\nDecimal MB: ${fixed(total / 1e6)}\nMiB: ${fixed(total / 1024 ** 2)}`
  }, 'Total payload: 97750000 bytes\nDecimal MB: 97.75\nMiB: 93.22'),
  dev(1678, 'حاسبة إزاحة التصفح وعدد الصفحات', [i('Total items', 'إجمالي العناصر', 237), i('Page size', 'حجم الصفحة', 25), i('Page number (from 1)', 'رقم الصفحة (من ١)', 3)], ([total, size, page]) => {
    const items = whole(total, 0, Number.MAX_SAFE_INTEGER)
    const pageSize = whole(size, 1, 1000000)
    const pages = Math.max(1, Math.ceil(items / pageSize))
    const current = whole(page, 1, pages)
    const offset = (current - 1) * pageSize
    const onPage = Math.max(0, Math.min(pageSize, items - offset))
    return `Total pages: ${pages}\nOffset: ${offset}\nItems on page ${current}: ${onPage}${onPage ? `\nItem range: ${offset + 1} to ${offset + onPage}` : ''}`
  }, 'Total pages: 10\nOffset: 50\nItems on page 3: 25\nItem range: 51 to 75'),
  dev(1679, 'مقارنة الإصدارات الدلالية', [f('First version', 'الإصدار الأول', '1.10.0'), f('Second version', 'الإصدار الثاني', '1.2.0')], ([first, second]) => {
    const parse = (value: string) => {
      const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value.trim())
      if (!match) invalid('Use semantic versions such as 1.2.3 or 1.2.3-beta.1.', 'استخدم إصدارات دلالية مثل 1.2.3 أو 1.2.3-beta.1.')
      return { core: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4]?.split('.') ?? [] }
    }
    const a = parse(first)
    const bVersion = parse(second)
    let result = 0
    for (let index = 0; index < 3 && !result; index++) result = Math.sign(a.core[index] - bVersion.core[index])
    if (!result) {
      if (!a.pre.length && bVersion.pre.length) result = 1
      else if (a.pre.length && !bVersion.pre.length) result = -1
      else
        for (let index = 0; index < Math.max(a.pre.length, bVersion.pre.length) && !result; index++) {
          const left = a.pre[index]
          const right = bVersion.pre[index]
          if (left === undefined) result = -1
          else if (right === undefined) result = 1
          else if (/^\d+$/.test(left) && /^\d+$/.test(right)) result = Math.sign(Number(left) - Number(right))
          else if (/^\d+$/.test(left)) result = -1
          else if (/^\d+$/.test(right)) result = 1
          else result = Math.sign(left.localeCompare(right))
        }
    }
    return `Comparison: ${first.trim()} ${result > 0 ? '>' : result < 0 ? '<' : '='} ${second.trim()}\nNewer version: ${result > 0 ? first.trim() : result < 0 ? second.trim() : 'equal precedence'}`
  }, 'Comparison: 1.10.0 > 1.2.0\nNewer version: 1.10.0'),
  dev(1680, 'حاسبة رفع الإصدار الدلالي', [
    f('Current version', 'الإصدار الحالي', '1.2.3'),
    choice(p('Bump', 'نوع الرفع'), [['major', 'Major', 'رئيسي'], ['minor', 'Minor', 'فرعي'], ['patch', 'Patch', 'تصحيح']], 'minor'),
  ], ([version, bump]) => {
    const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(version.trim())
    if (!match) invalid('Use a semantic version such as 1.2.3.', 'استخدم إصدارًا دلاليًا مثل 1.2.3.')
    let [major, minor, patch] = [Number(match[1]), Number(match[2]), Number(match[3])]
    if (bump === 'major') [major, minor, patch] = [major + 1, 0, 0]
    else if (bump === 'minor') [minor, patch] = [minor + 1, 0]
    else patch++
    return `Next version: ${major}.${minor}.${patch}\nBump applied: ${bump}`
  }, 'Next version: 1.3.0\nBump applied: minor'),
  dev(1681, 'حاسبة الإزاحة الثنائية والقناع', [i('Value', 'القيمة', 12), i('Shift amount', 'مقدار الإزاحة', 2), i('Mask (decimal)', 'القناع (عشري)', 240)], ([value, shift, mask]) => {
    const input = whole(value, 0, 2 ** 31 - 1)
    const amount = whole(shift, 0, 30)
    const maskValue = whole(mask, 0, 2 ** 32 - 1)
    const left = (input << amount) >>> 0
    const right = input >>> amount
    return [
      `Left shift: ${left} (binary ${left.toString(2)})`,
      `Right shift: ${right} (binary ${right.toString(2)})`,
      `Masked left-shift result: ${(left & maskValue) >>> 0}`,
    ].join('\n')
  }, /Left shift: 48 \(binary 110000\)\nRight shift: 3/),
  dev(1682, 'تحويل المتمم الثنائي حسب العرض', [i('Signed value', 'القيمة ذات الإشارة', -5), i('Bit width', 'عرض البتات', 8)], ([value, width]) => {
    const bits = whole(width, 2, 53)
    const signed = integer(value)
    const min = -(2 ** (bits - 1))
    const max = 2 ** (bits - 1) - 1
    if (signed < min || signed > max) invalid(`Value must fit in ${bits} signed bits (${min} to ${max}).`, `يجب أن تتسع القيمة في ${bits} بتات ذات إشارة.`)
    const unsigned = signed < 0 ? signed + 2 ** bits : signed
    return `Unsigned value: ${format(unsigned)}\nHex: 0x${unsigned.toString(16).toUpperCase().padStart(Math.ceil(bits / 4), '0')}\nBinary: ${unsigned.toString(2).padStart(bits, '0')}`
  }, 'Unsigned value: 251\nHex: 0xFB\nBinary: 11111011'),
  dev(1683, 'حاسبة نطاق الأعداد الصحيحة ذات الإشارة', [i('Bit width', 'عرض البتات', 16)], ([width]) => {
    const bits = whole(width, 2, 64)
    const signedMax = 2n ** BigInt(bits - 1) - 1n
    const signedMin = -(2n ** BigInt(bits - 1))
    const unsignedMax = 2n ** BigInt(bits) - 1n
    return `Signed range: ${signedMin} to ${signedMax}\nUnsigned range: 0 to ${unsignedMax}\nDistinct values: ${unsignedMax + 1n}`
  }, 'Signed range: -32768 to 32767\nUnsigned range: 0 to 65535\nDistinct values: 65536'),
  dev(1684, 'حاسبة حشو محاذاة الذاكرة', [i('Current offset (bytes)', 'الإزاحة الحالية (بايتات)', 13), i('Alignment (bytes, power of two)', 'المحاذاة (بايتات، قوة للعدد ٢)', 8)], ([offset, alignment]) => {
    const current = whole(offset, 0, Number.MAX_SAFE_INTEGER)
    const align = whole(alignment, 1, 2 ** 30)
    if ((align & (align - 1)) !== 0) invalid('Alignment must be a power of two.', 'يجب أن تكون المحاذاة قوة للعدد ٢.')
    const padded = Math.ceil(current / align) * align
    return `Aligned offset: ${padded}\nPadding bytes: ${padded - current}`
  }, 'Aligned offset: 16\nPadding bytes: 3'),
  dev(1685, 'تحويل صلاحيات ملفات Unix الثمانية', [f('Octal permission', 'الصلاحية الثمانية', '755')], ([value]) => {
    const clean = value.trim()
    if (!/^[0-7]{3,4}$/.test(clean)) invalid('Use 3 or 4 octal digits, for example 755 or 0644.', 'استخدم ٣ أو ٤ أرقام ثمانية، مثل 755 أو 0644.')
    const digits = clean.slice(-3)
    const symbolic = [...digits]
      .map((digit) => {
        const bits = Number(digit)
        return `${bits & 4 ? 'r' : '-'}${bits & 2 ? 'w' : '-'}${bits & 1 ? 'x' : '-'}`
      })
      .join('')
    const special = clean.length === 4 ? Number(clean[0]) : 0
    const notes = [special & 4 ? 'setuid' : '', special & 2 ? 'setgid' : '', special & 1 ? 'sticky' : ''].filter(Boolean)
    return `Symbolic: ${symbolic}\nOwner/group/others: ${[...digits].join(' / ')}\nSpecial bits: ${notes.length ? notes.join(', ') : 'none'}`
  }, 'Symbolic: rwxr-xr-x\nOwner/group/others: 7 / 5 / 5\nSpecial bits: none'),

  // ---- Networking (1686-1700) ----
  net(1686, 'حاسبة عدد مضيفي CIDR في IPv4', [i('CIDR prefix length', 'طول بادئة CIDR', 24)], ([prefix]) => {
    const length = whole(prefix, 0, 32)
    const total = 2 ** (32 - length)
    const usable = length >= 31 ? total : total - 2
    return [
      `Subnet mask: ${maskFor(length).join('.')}`,
      `Total addresses: ${format(total)}`,
      `Usable host addresses: ${format(usable)}${length === 31 ? ' (point-to-point link, RFC 3021)' : length === 32 ? ' (single host route)' : ''}`,
    ].join('\n')
  }, 'Subnet mask: 255.255.255.0\nTotal addresses: 256\nUsable host addresses: 254'),
  net(1687, 'حاسبة قناع البدل في IPv4', [i('CIDR prefix length', 'طول بادئة CIDR', 24)], ([prefix]) => {
    const length = whole(prefix, 0, 32)
    const mask = maskFor(length)
    const wildcard = mask.map((octet) => 255 - octet)
    return `Subnet mask: ${mask.join('.')}\nWildcard mask: ${wildcard.join('.')}\nHost bits: ${32 - length}`
  }, 'Subnet mask: 255.255.255.0\nWildcard mask: 0.0.0.255\nHost bits: 8'),
  net(1688, 'فحص فئة IPv4 ونطاقه الخاص', [f('IPv4 address', 'عنوان IPv4', '192.168.1.10')], ([value]) => {
    const [a, bOctet] = ipv4(value)
    const legacyClass = a < 128 ? 'A' : a < 192 ? 'B' : a < 224 ? 'C' : a < 240 ? 'D (multicast)' : 'E (reserved)'
    const scope =
      a === 10 || (a === 172 && bOctet >= 16 && bOctet <= 31) || (a === 192 && bOctet === 168)
        ? 'private (RFC 1918)'
        : a === 127
          ? 'loopback'
          : a === 169 && bOctet === 254
            ? 'link-local'
            : a >= 224 && a < 240
              ? 'multicast'
              : 'public / global unicast range'
    return `Legacy class: ${legacyClass}\nScope: ${scope}\nFirst octet: ${a}`
  }, 'Legacy class: C\nScope: private (RFC 1918)\nFirst octet: 192'),
  net(1689, 'حاسبة عدد عناوين بادئة IPv6', [i('IPv6 prefix length', 'طول بادئة IPv6', 64)], ([prefix]) => {
    const length = whole(prefix, 0, 128)
    const hostBits = 128 - length
    const count = 2n ** BigInt(hostBits)
    return [
      `Host bits: ${hostBits}`,
      `Addresses in prefix: 2^${hostBits}`,
      hostBits <= 64 ? `Exact count: ${count.toString()}` : `Approximate count: 10^${fixed(hostBits * Math.log10(2))}`,
      `Equivalent /64 subnets: ${length <= 64 ? format(2 ** (64 - length)) : 'less than one'}`,
    ].join('\n')
  }, /Addresses in prefix: 2\^64\nExact count: 18446744073709551616/),
  net(1690, 'مخطط تقسيم الشبكات الفرعية', [i('Parent prefix length', 'طول بادئة الشبكة الأصلية', 16), i('New subnet prefix length', 'طول بادئة الشبكة الفرعية الجديدة', 24)], ([parent, child]) => {
    const parentLength = whole(parent, 0, 32)
    const childLength = whole(child, parentLength, 32)
    const subnets = 2 ** (childLength - parentLength)
    const addresses = 2 ** (32 - childLength)
    const usable = childLength >= 31 ? addresses : addresses - 2
    return [
      `Subnets created: ${format(subnets)}`,
      `Addresses per subnet: ${format(addresses)}`,
      `Usable hosts per subnet: ${format(usable)}`,
      `New subnet mask: ${maskFor(childLength).join('.')}`,
    ].join('\n')
  }, /Subnets created: 256\nAddresses per subnet: 256\nUsable hosts per subnet: 254/),
  net(1691, 'حاسبة زمن نقل النطاق الترددي', [d('Data size (MB)', 'حجم البيانات (ميغابايت)', 500), d('Link rate (Mbps)', 'معدل الرابط (ميغابت/ثانية)', 100)], ([size, rate]) => {
    const megabytes = positive(size)
    const megabits = positive(rate)
    const seconds = (megabytes * 8) / megabits
    return `Transfer time: ${format(seconds)} seconds (${fixed(seconds / 60)} minutes)\nDecimal MB; ignores protocol overhead and congestion.`
  }, /Transfer time: 40 seconds \(0\.67 minutes\)/),
  net(1692, 'حاسبة النطاق الترددي المطلوب', [d('Data size (MB)', 'حجم البيانات (ميغابايت)', 500), d('Target time (seconds)', 'الزمن المستهدف (ثوانٍ)', 40)], ([size, time]) => {
    const megabytes = positive(size)
    const seconds = positive(time)
    const rate = (megabytes * 8) / seconds
    return `Required rate: ${format(rate)} Mbps\nRequired rate: ${fixed(rate / 8)} MB/s\nAdd headroom for protocol overhead in practice.`
  }, 'Required rate: 100 Mbps\nRequired rate: 12.50 MB/s\nAdd headroom for protocol overhead in practice.'),
  net(1693, 'حاسبة استهلاك حد البيانات من النطاق الترددي', [d('Average rate (Mbps)', 'المعدل المتوسط (ميغابت/ثانية)', 50), d('Hours per day', 'ساعات اليوم', 4), i('Days', 'الأيام', 30)], ([rate, hours, days]) => {
    const megabits = positive(rate)
    const dailyHours = between(number(hours), 0.01, 24)
    const period = whole(days, 1, 3660)
    const gigabytes = (megabits * 1e6 * dailyHours * 3600 * period) / 8 / 1e9
    return `Data transferred: ${fixed(gigabytes)} GB\nPer day: ${fixed(gigabytes / period)} GB\nDecimal GB at a constant average rate.`
  }, /Data transferred: 2700\.00 GB\nPer day: 90\.00 GB/),
  net(1694, 'تقدير مسافة زمن الذهاب والعودة من الكمون', [d('Round-trip time (ms)', 'زمن الذهاب والعودة (مللي ثانية)', 80), d('Signal speed factor (× light speed)', 'عامل سرعة الإشارة (× سرعة الضوء)', 0.67)], ([rtt, factor]) => {
    const milliseconds = positive(rtt)
    const speedFactor = between(number(factor), 0.01, 1)
    const distanceKm = (299792.458 * speedFactor * (milliseconds / 1000)) / 2
    return [
      `Maximum one-way path length: ${fixed(distanceKm, 0)} km`,
      'Propagation only: queuing, processing and indirect routing make real paths shorter than this bound.',
    ].join('\n')
  }, /Maximum one-way path length: 8034 km/),
  net(1695, 'تقدير جودة الاهتزاز وفقدان الحزم', [d('Jitter (ms)', 'الاهتزاز (مللي ثانية)', 15), d('Packet loss (%)', 'فقدان الحزم (%)', 1)], ([jitter, loss]) => {
    const jitterMs = between(number(jitter), 0, 10000)
    const lossPercent = between(number(loss), 0, 100)
    const score = Math.max(0, 100 - Math.min(40, jitterMs) - Math.min(60, lossPercent * 10))
    const band = score >= 85 ? 'good' : score >= 65 ? 'fair' : score >= 40 ? 'poor' : 'bad'
    return [
      `Quality score: ${fixed(score, 1)} / 100 (${band})`,
      'Scoring: 100 minus jitter in ms (capped at 40) minus 10 per percent of packet loss (capped at 60). A rough guide for real-time traffic.',
    ].join('\n')
  }, /Quality score: 75\.0 \/ 100 \(fair\)/),
  net(1696, 'حاسبة حد إنتاجية نافذة TCP', [d('TCP window (KB)', 'نافذة TCP (كيلوبايت)', 64), d('Round-trip time (ms)', 'زمن الذهاب والعودة (مللي ثانية)', 50)], ([window, rtt]) => {
    const kilobytes = positive(window)
    const milliseconds = positive(rtt)
    const megabits = (kilobytes * 1024 * 8) / (milliseconds / 1000) / 1e6
    return `Maximum throughput: ${fixed(megabits, 4)} Mbps\nOne window of ${format(kilobytes * 1024)} bytes can be in flight per round trip.`
  }, /Maximum throughput: 10\.4858 Mbps/),
  net(1697, 'حاسبة حاصل النطاق الترددي في التأخير', [d('Link rate (Mbps)', 'معدل الرابط (ميغابت/ثانية)', 100), d('Round-trip time (ms)', 'زمن الذهاب والعودة (مللي ثانية)', 50)], ([rate, rtt]) => {
    const megabits = positive(rate)
    const milliseconds = positive(rtt)
    const bytes = (megabits * 1e6 * (milliseconds / 1000)) / 8
    return `Bandwidth-delay product: ${format(bytes)} bytes\nDecimal KB: ${fixed(bytes / 1000)}\nKiB: ${fixed(bytes / 1024)}\nThis much data must be in flight to fill the link.`
  }, /Bandwidth-delay product: 625000 bytes\nDecimal KB: 625\.00\nKiB: 610\.35/),
  net(1698, 'حاسبة تأخير تسلسل الحزم', [i('Packet size (bytes)', 'حجم الحزمة (بايتات)', 1500), d('Link rate (Mbps)', 'معدل الرابط (ميغابت/ثانية)', 1000)], ([size, rate]) => {
    const bytes = whole(size, 1, 10000000)
    const megabits = positive(rate)
    const microseconds = (bytes * 8) / megabits
    return `Serialization delay: ${fixed(microseconds, 3)} microseconds\nIn milliseconds: ${fixed(microseconds / 1000, 6)} ms`
  }, 'Serialization delay: 12.000 microseconds\nIn milliseconds: 0.012000 ms'),
  net(1699, 'حاسبة حمولة MTU وعدد الأجزاء', [i('Data size (bytes)', 'حجم البيانات (بايتات)', 10000), i('MTU (bytes)', 'وحدة النقل القصوى MTU (بايتات)', 1500), i('Header per fragment (bytes)', 'ترويسة كل جزء (بايتات)', 40)], ([data, mtu, header]) => {
    const payload = whole(data, 1, Number.MAX_SAFE_INTEGER)
    const limit = whole(mtu, 68, 1000000)
    const overhead = whole(header, 0, limit - 1)
    const perFragment = limit - overhead
    const fragments = Math.ceil(payload / perFragment)
    const total = payload + fragments * overhead
    return [
      `Payload per fragment: ${perFragment} bytes`,
      `Fragments: ${fragments}`,
      `Header overhead: ${fragments * overhead} bytes`,
      `Efficiency: ${fixed((payload / total) * 100)}%`,
    ].join('\n')
  }, /Fragments: 7\nHeader overhead: 280 bytes\nEfficiency: 97\.28%/),
  net(1700, 'حاسبة نافذة سجل DNS القديم حسب TTL', [d('Old record TTL (seconds)', 'مدة صلاحية السجل القديم TTL (ثوانٍ)', 3600), d('Change time (Unix seconds)', 'وقت التغيير (ثواني Unix)', 1700000000)], ([ttl, changed]) => {
    const lifetime = positive(ttl)
    const start = number(changed)
    const expiry = start + lifetime
    const when = new Date(expiry * 1000)
    if (Number.isNaN(when.getTime())) invalid('Timestamp is out of range.', 'الطابع الزمني خارج النطاق.')
    return [
      `Stale answers can persist until: ${when.toISOString()}`,
      `Maximum stale window: ${format(lifetime)} seconds (${fixed(lifetime / 3600, 4)} hours)`,
      'Resolvers that cached the old record just before the change hold it for the full TTL.',
    ].join('\n')
  }, /Stale answers can persist until: 2023-11-14T23:13:20\.000Z/),
]
