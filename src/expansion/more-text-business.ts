import {
  allLines,
  between,
  block,
  choice,
  decimal,
  format,
  integer,
  invalid,
  itemList,
  number,
  numbers,
  operation,
  pair,
  text,
  type FieldSpec,
} from './model'

type Category = 'networking' | 'text' | 'business'
type Entry = {
  catalog: { id: number; title: string; kind: string }
  op: ReturnType<typeof operation>
}
const entries: Entry[] = []
function def(
  id: number,
  title: string,
  arabic: string,
  category: Category,
  kind: string,
  fields: FieldSpec[],
  run: (inputs: string[]) => string,
  expected: string,
) {
  entries.push({
    catalog: { id, title, kind: category + ' ' + kind },
    op: operation(id, arabic, category, fields, run, expected),
  })
}

const N = (en: string, ar: string, sample: number) => decimal(pair(en, ar), sample)
const I = (en: string, ar: string, sample: number) => decimal(pair(en, ar), sample, true)
const T = (en: string, ar: string, sample: string, empty = false) =>
  text(pair(en, ar), sample, { empty })
const B = (en: string, ar: string, sample: string, empty = false) => block(pair(en, ar), sample, empty)
const C = (en: string, ar: string, values: readonly (readonly [string, string, string])[], sample?: string) =>
  choice(pair(en, ar), values, sample)

const pos = (value: string) => {
  const x = number(value)
  return x > 0 ? x : invalid('Enter a value greater than zero.', 'أدخل قيمة أكبر من الصفر.')
}
const nn = (value: string) => {
  const x = number(value)
  return x >= 0 ? x : invalid('Enter zero or a positive value.', 'أدخل صفرًا أو قيمة موجبة.')
}
const pct = (value: string, max = 100) => between(number(value), 0, max)
const intR = (value: string, min: number, max: number) => between(integer(value), min, max)
const f = (x: number) => format(x, 10)
const money = (x: number) => {
  if (!Number.isFinite(x)) return invalid('The calculation is out of range.', 'الحساب خارج النطاق.')
  const rounded = Math.round(x * 100) / 100
  return (rounded === 0 ? 0 : rounded).toFixed(2)
}
const pc = (x: number) => f(x) + '%'
const lines = (rows: string[]) => rows.join('\n') || '—'
const wordsOf = (value: string) =>
  value.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []
const graphemes = (value: string) =>
  Array.from(new Intl.Segmenter().segment(value), (entry) => entry.segment)

// ---------- Networking helpers ----------
function parseIpv4(value: string): number {
  const parts = value.trim().split('.')
  if (parts.length !== 4) return invalid('Enter a valid IPv4 address.', 'أدخل عنوان IPv4 صالحًا.')
  let result = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part) || (part.length > 1 && part.startsWith('0')))
      return invalid('Enter a valid IPv4 address.', 'أدخل عنوان IPv4 صالحًا.')
    const octet = Number(part)
    if (octet > 255) return invalid('Each IPv4 octet must be 0–255.', 'يجب أن يكون كل مقطع بين 0 و255.')
    result = result * 256 + octet
  }
  return result
}
const fmtIpv4 = (value: number) =>
  [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join('.')
const maskFor = (prefix: number) => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0)

function parseIpv6(value: string): bigint {
  const input = value.trim().toLowerCase()
  if (!input || input.includes('.') || input.includes('%'))
    return invalid('Enter a valid IPv6 address.', 'أدخل عنوان IPv6 صالحًا.')
  const halves = input.split('::')
  if (halves.length > 2) return invalid('Enter a valid IPv6 address.', 'أدخل عنوان IPv6 صالحًا.')
  const parseSide = (side: string) =>
    side === ''
      ? []
      : side.split(':').map((group) => {
          if (!/^[0-9a-f]{1,4}$/.test(group))
            return invalid('Enter a valid IPv6 address.', 'أدخل عنوان IPv6 صالحًا.')
          return parseInt(group, 16)
        })
  const left = parseSide(halves[0])
  const right = halves.length === 2 ? parseSide(halves[1]) : []
  const missing = 8 - left.length - right.length
  if (halves.length === 1 ? missing !== 0 : missing < 1)
    return invalid('Enter a valid IPv6 address.', 'أدخل عنوان IPv6 صالحًا.')
  const groups = [...left, ...Array<number>(Math.max(0, missing)).fill(0), ...right]
  return groups.reduce((acc, group) => (acc << 16n) | BigInt(group), 0n)
}
function fmtIpv6(value: bigint): string {
  const groups = Array.from({ length: 8 }, (_, i) =>
    Number((value >> BigInt((7 - i) * 16)) & 0xffffn),
  )
  let bestStart = -1
  let bestLength = 0
  for (let i = 0; i < 8; ) {
    if (groups[i] !== 0) {
      i++
      continue
    }
    let j = i
    while (j < 8 && groups[j] === 0) j++
    if (j - i > bestLength) {
      bestStart = i
      bestLength = j - i
    }
    i = j
  }
  const hex = groups.map((group) => group.toString(16))
  if (bestLength < 2) return hex.join(':')
  return hex.slice(0, bestStart).join(':') + '::' + hex.slice(bestStart + bestLength).join(':')
}

// ---------- Networking (1701–1715) ----------
def(
  1701, 'IPv4 equal subnet splitter', 'تقسيم شبكة IPv4 إلى شبكات فرعية متساوية', 'networking', 'subnetting',
  [T('Network in CIDR notation', 'الشبكة بصيغة CIDR', '192.168.1.0/24'), I('Extra subnet bits', 'بتات إضافية للتقسيم', 2)],
  ([cidr, extraText]) => {
    const match = /^(.+)\/(\d{1,2})$/.exec(cidr.trim())
    if (!match) return invalid('Use CIDR notation such as 192.168.1.0/24.', 'استخدم صيغة CIDR مثل 192.168.1.0/24.')
    const address = parseIpv4(match[1])
    const prefix = intR(match[2], 0, 32)
    const extra = intR(extraText, 0, Math.min(8, 32 - prefix))
    const base = (address & maskFor(prefix)) >>> 0
    const newPrefix = prefix + extra
    const size = 2 ** (32 - newPrefix)
    return lines(
      Array.from({ length: 2 ** extra }, (_, i) => fmtIpv4(base + i * size) + '/' + newPrefix),
    )
  },
  '192.168.1.0/26\n192.168.1.64/26\n192.168.1.128/26\n192.168.1.192/26',
)
def(
  1702, 'IPv4 address range to CIDR blocks summarizer', 'تلخيص نطاق عناوين IPv4 إلى كتل CIDR', 'networking', 'subnetting',
  [T('First address', 'العنوان الأول', '192.168.1.10'), T('Last address', 'العنوان الأخير', '192.168.1.20')],
  ([first, last]) => {
    let start = parseIpv4(first)
    const end = parseIpv4(last)
    if (start > end)
      return invalid('The first address must not exceed the last.', 'يجب ألا يتجاوز العنوان الأول العنوان الأخير.')
    const blocks: string[] = []
    while (start <= end) {
      let size = start === 0 ? 2 ** 32 : start & -start
      while (start + size - 1 > end) size /= 2
      blocks.push(fmtIpv4(start) + '/' + (32 - Math.log2(size)))
      start += size
    }
    return lines(blocks)
  },
  '192.168.1.10/31\n192.168.1.12/30\n192.168.1.16/30\n192.168.1.20/32',
)
def(
  1703, 'IPv6 address type classifier', 'تصنيف نوع عنوان IPv6', 'networking', 'ipv6',
  [T('IPv6 address', 'عنوان IPv6', 'fe80::1')],
  ([value]) => {
    const address = parseIpv6(value)
    const top = (bits: number) => address >> BigInt(128 - bits)
    let type: string
    let scope: string
    if (address === 0n) [type, scope] = ['unspecified', 'none']
    else if (address === 1n) [type, scope] = ['loopback', 'host']
    else if (top(8) === 0xffn) [type, scope] = ['multicast', 'group']
    else if (top(10) === 0x3fan) [type, scope] = ['link-local', 'link']
    else if (top(7) === 0x7en) [type, scope] = ['unique local (ULA)', 'private']
    else if (top(32) === 0x20010db8n) [type, scope] = ['documentation', 'example only']
    else if (top(3) === 1n) [type, scope] = ['global unicast', 'global']
    else [type, scope] = ['reserved / special', 'special']
    const expanded = Array.from({ length: 8 }, (_, i) =>
      Number((address >> BigInt((7 - i) * 16)) & 0xffffn).toString(16).padStart(4, '0'),
    ).join(':')
    return `Type: ${type}\nScope: ${scope}\nExpanded: ${expanded}`
  },
  'Type: link-local\nScope: link\nExpanded: fe80:0000:0000:0000:0000:0000:0000:0001',
)
def(
  1704, 'IPv6 prefix network range calculator', 'حاسبة نطاق شبكة بادئة IPv6', 'networking', 'ipv6',
  [T('IPv6 address', 'عنوان IPv6', '2001:db8::1'), I('Prefix length', 'طول البادئة', 64)],
  ([value, prefixText]) => {
    const address = parseIpv6(value)
    const prefix = intR(prefixText, 0, 128)
    const hostBits = BigInt(128 - prefix)
    const network = prefix === 0 ? 0n : (address >> hostBits) << hostBits
    const last = network | ((1n << hostBits) - 1n)
    return `Network: ${fmtIpv6(network)}/${prefix}\nLast address: ${fmtIpv6(last)}\nAddresses: ${(1n << hostBits).toString()}`
  },
  'Network: 2001:db8::/64\nLast address: 2001:db8::ffff:ffff:ffff:ffff\nAddresses: 18446744073709551616',
)
def(
  1705, 'MAC address analyzer', 'تحليل عنوان MAC', 'networking', 'mac address',
  [T('MAC address', 'عنوان MAC', '01:00:5e:00:00:01')],
  ([value]) => {
    const hex = value.trim().replace(/[:\-.]/g, '')
    if (!/^[0-9a-fA-F]{12}$/.test(hex))
      return invalid('Enter a 48-bit MAC address.', 'أدخل عنوان MAC من 48 بت.')
    const bytes = hex.toUpperCase().match(/../g)!
    const first = parseInt(bytes[0], 16)
    return [
      'Normalized: ' + bytes.join(':'),
      'OUI (vendor prefix): ' + bytes.slice(0, 3).join(':'),
      'Cast: ' + (first & 1 ? 'multicast' : 'unicast'),
      'Administration: ' + (first & 2 ? 'locally administered' : 'globally administered'),
    ].join('\n')
  },
  'Normalized: 01:00:5E:00:00:01\nOUI (vendor prefix): 01:00:5E\nCast: multicast\nAdministration: globally administered',
)
def(
  1706, 'File transfer time estimator', 'تقدير زمن نقل ملف', 'networking', 'bandwidth',
  [
    N('File size', 'حجم الملف', 800),
    C('Size unit', 'وحدة الحجم', [['KB', 'KB', 'كيلوبايت'], ['MB', 'MB', 'ميغابايت'], ['GB', 'GB', 'غيغابايت'], ['TB', 'TB', 'تيرابايت']], 'MB'),
    N('Link speed (Mbps)', 'سرعة الرابط (Mbps)', 100),
    N('Efficiency (%)', 'الكفاءة (%)', 100),
  ],
  ([size, unit, speed, efficiency]) => {
    const scale: Record<string, number> = { KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 }
    const eff = pct(efficiency)
    if (eff === 0) return invalid('Efficiency must be above zero.', 'يجب أن تكون الكفاءة أكبر من صفر.')
    const seconds = (pos(size) * scale[unit] * 8) / (pos(speed) * 1e6 * (eff / 100))
    const whole = Math.round(seconds)
    const human = `${Math.floor(whole / 3600)}h ${Math.floor((whole % 3600) / 60)}m ${whole % 60}s`
    return `Transfer time: ${f(seconds)} seconds\nApproximately: ${human}`
  },
  'Transfer time: 64 seconds\nApproximately: 0h 1m 4s',
)
def(
  1707, 'Bandwidth-delay product calculator', 'حاسبة حاصل ضرب النطاق في التأخير', 'networking', 'bandwidth',
  [N('Bandwidth (Mbps)', 'النطاق الترددي (Mbps)', 100), N('Round-trip time (ms)', 'زمن الذهاب والعودة (ms)', 50)],
  ([bandwidth, rtt]) => {
    const bytes = (pos(bandwidth) * 1e6 * (pos(rtt) / 1000)) / 8
    return `Bandwidth-delay product: ${f(bytes)} bytes\n${f(bytes / 1024)} KiB\n${f(bytes / 1024 ** 2)} MiB`
  },
  'Bandwidth-delay product: 625000 bytes\n610.3515625 KiB\n0.5960464478 MiB',
)
def(
  1708, 'Packet loss and goodput estimator', 'تقدير فقدان الحزم والإنتاجية الفعلية', 'networking', 'packet loss',
  [I('Packets sent', 'الحزم المرسلة', 1000), I('Packets lost', 'الحزم المفقودة', 25), N('Nominal rate (Mbps)', 'المعدل الاسمي (Mbps)', 200)],
  ([sentText, lostText, rate]) => {
    const sent = intR(sentText, 1, 1e12)
    const lost = intR(lostText, 0, sent)
    const lossRate = (lost / sent) * 100
    return `Loss rate: ${pc(lossRate)}\nDelivered: ${sent - lost} packets\nGoodput: ${f(pos(rate) * (1 - lost / sent))} Mbps`
  },
  'Loss rate: 2.5%\nDelivered: 975 packets\nGoodput: 195 Mbps',
)
def(
  1709, 'DNS TTL duration converter', 'تحويل مدة TTL في DNS', 'networking', 'dns',
  [I('TTL (seconds)', 'TTL (ثوانٍ)', 172800)],
  ([ttlText]) => {
    const ttl = intR(ttlText, 0, 2147483647)
    if (ttl === 0) return 'Duration: 0s (no caching)\nRefreshes per day: every query'
    const d = Math.floor(ttl / 86400)
    const h = Math.floor((ttl % 86400) / 3600)
    const m = Math.floor((ttl % 3600) / 60)
    const s = ttl % 60
    return `Duration: ${d}d ${h}h ${m}m ${s}s\nRefreshes per day: ${f(86400 / ttl)}`
  },
  'Duration: 2d 0h 0m 0s\nRefreshes per day: 0.5',
)
def(
  1710, 'Firewall port range splitter', 'تقسيم نطاق منافذ جدار الحماية', 'networking', 'ports',
  [I('First port', 'المنفذ الأول', 8000), I('Last port', 'المنفذ الأخير', 8010), I('Ports per rule', 'المنافذ في كل قاعدة', 4)],
  ([firstText, lastText, chunkText]) => {
    const first = intR(firstText, 0, 65535)
    const last = intR(lastText, 0, 65535)
    const chunk = intR(chunkText, 1, 65536)
    if (first > last)
      return invalid('The first port must not exceed the last.', 'يجب ألا يتجاوز المنفذ الأول المنفذ الأخير.')
    if (Math.ceil((last - first + 1) / chunk) > 1000)
      return invalid('That would create more than 1,000 ranges.', 'سينتج عن ذلك أكثر من 1000 نطاق.')
    const ranges: string[] = []
    for (let start = first; start <= last; start += chunk)
      ranges.push(`${start}-${Math.min(last, start + chunk - 1)}`)
    return lines(ranges)
  },
  '8000-8003\n8004-8007\n8008-8010',
)
def(
  1711, 'IPv4 host capacity planner', 'مخطط سعة مضيفي IPv4', 'networking', 'subnetting',
  [I('Usable hosts required', 'المضيفون القابلون للاستخدام المطلوبون', 50)],
  ([hostsText]) => {
    const hosts = intR(hostsText, 1, 4294967294)
    let prefix: number
    let usable: number
    if (hosts === 1) [prefix, usable] = [32, 1]
    else if (hosts === 2) [prefix, usable] = [31, 2]
    else {
      const bits = Math.ceil(Math.log2(hosts + 2))
      prefix = 32 - bits
      usable = 2 ** bits - 2
    }
    return `Smallest prefix: /${prefix}\nUsable hosts: ${usable}\nTotal addresses: ${2 ** (32 - prefix)}\nUnused usable hosts: ${usable - hosts}`
  },
  'Smallest prefix: /26\nUsable hosts: 62\nTotal addresses: 64\nUnused usable hosts: 12',
)
def(
  1712, 'IPv4 netmask to wildcard mask converter', 'تحويل قناع شبكة IPv4 إلى قناع بري', 'networking', 'subnetting',
  [T('Netmask', 'قناع الشبكة', '255.255.255.192')],
  ([value]) => {
    const mask = parseIpv4(value)
    const inverted = (~mask) >>> 0
    if ((inverted & (inverted + 1)) !== 0)
      return invalid('The netmask bits must be contiguous.', 'يجب أن تكون بتات قناع الشبكة متصلة.')
    const prefix = mask.toString(2).split('1').length - 1
    return `Prefix: /${prefix}\nWildcard mask: ${fmtIpv4(inverted)}\nAddresses: ${2 ** (32 - prefix)}`
  },
  'Prefix: /26\nWildcard mask: 0.0.0.63\nAddresses: 64',
)
def(
  1713, 'IPv4 address notation converter', 'تحويل صيغ كتابة عنوان IPv4', 'networking', 'ipv4',
  [T('IPv4 address', 'عنوان IPv4', '192.168.1.1')],
  ([value]) => {
    const address = parseIpv4(value)
    const octets = [24, 16, 8, 0].map((shift) => Math.floor(address / 2 ** shift) % 256)
    return [
      'Binary: ' + octets.map((o) => o.toString(2).padStart(8, '0')).join('.'),
      'Hexadecimal: ' + octets.map((o) => o.toString(16).toUpperCase().padStart(2, '0')).join('.'),
      'Integer: ' + address,
    ].join('\n')
  },
  'Binary: 11000000.10101000.00000001.00000001\nHexadecimal: C0.A8.01.01\nInteger: 3232235777',
)
def(
  1714, 'MTU fragmentation calculator', 'حاسبة تجزئة الحزم حسب MTU', 'networking', 'mtu',
  [I('Packet size (bytes)', 'حجم الحزمة (بايت)', 4000), I('MTU (bytes)', 'MTU (بايت)', 1500), I('Header per fragment (bytes)', 'ترويسة كل جزء (بايت)', 20)],
  ([packetText, mtuText, headerText]) => {
    const packet = intR(packetText, 1, 1e9)
    const mtu = intR(mtuText, 68, 100000)
    const header = intR(headerText, 0, mtu - 1)
    if (packet <= header)
      return invalid('Packet size must exceed the header size.', 'يجب أن يتجاوز حجم الحزمة حجم الترويسة.')
    const data = packet - header
    // IPv4 fragment payloads (except the last) are multiples of 8 bytes.
    const perFragment = Math.max(8, Math.floor((mtu - header) / 8) * 8)
    const fragments = packet <= mtu ? 1 : Math.ceil(data / perFragment)
    const lastPayload = data - (fragments - 1) * perFragment
    const onWire = data + fragments * header
    return [
      `Fragments: ${fragments}`,
      `Payload per full fragment: ${perFragment} bytes`,
      `Last fragment payload: ${lastPayload} bytes`,
      `Total on wire: ${onWire} bytes`,
      `Extra header overhead: ${onWire - packet} bytes`,
    ].join('\n')
  },
  'Fragments: 3\nPayload per full fragment: 1480 bytes\nLast fragment payload: 1020 bytes\nTotal on wire: 4040 bytes\nExtra header overhead: 40 bytes',
)
def(
  1715, 'Wi-Fi channel overlap checker', 'فحص تداخل قنوات الواي فاي', 'networking', 'wifi',
  [
    C('Band', 'النطاق', [['2.4', '2.4 GHz', '2.4 غيغاهرتز'], ['5', '5 GHz', '5 غيغاهرتز']]),
    I('Channel A', 'القناة أ', 1),
    I('Channel B', 'القناة ب', 6),
  ],
  ([band, aText, bText]) => {
    const a = integer(aText)
    const b = integer(bText)
    let separation: number
    if (band === '2.4') {
      between(a, 1, 13)
      between(b, 1, 13)
      separation = Math.abs(a - b) * 5
    } else {
      const valid = new Set([36, 40, 44, 48, 52, 56, 60, 64, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144, 149, 153, 157, 161, 165])
      if (!valid.has(a) || !valid.has(b))
        return invalid('Enter standard 5 GHz channel numbers.', 'أدخل أرقام قنوات 5 غيغاهرتز القياسية.')
      separation = Math.abs(a - b) * 5
    }
    const verdict =
      a === b ? 'same channel (full overlap)' : separation < 20 ? 'overlapping (20 MHz width)' : 'non-overlapping (20 MHz width)'
    return `Overlap: ${verdict}\nCenter separation: ${separation} MHz`
  },
  'Overlap: non-overlapping (20 MHz width)\nCenter separation: 25 MHz',
)

// ---------- Text (1716–1755) ----------
const bodyField = (sample: string) => B('Text', 'النص', sample)
const listField = (sample: string) => B('Lines', 'الأسطر', sample)

def(
  1716, 'Reverse each word in place', 'عكس كل كلمة في مكانها', 'text', 'transform',
  [bodyField('hello brave world')],
  ([value]) =>
    value.replace(/[\p{L}\p{N}]+/gu, (word) => graphemes(word).reverse().join('')),
  'olleh evarb dlrow',
)
def(
  1717, 'Reverse word order in each line', 'عكس ترتيب الكلمات في كل سطر', 'text', 'transform',
  [listField('one two three\nfour five')],
  ([value]) =>
    lines(allLines(value).map((line) => line.trim().split(/\s+/).filter(Boolean).reverse().join(' '))),
  'three two one\nfive four',
)
def(
  1718, 'Email address extractor from text', 'استخراج عناوين البريد الإلكتروني من النص', 'text', 'extraction',
  [bodyField('Mail fares@example.com or support@open-kit.dev, not fares@example.com again.')],
  ([value]) => {
    const found = value.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? []
    return lines([...new Set(found.map((item) => item.toLowerCase()))])
  },
  'fares@example.com\nsupport@open-kit.dev',
)
def(
  1719, 'Web URL extractor from text', 'استخراج روابط الويب من النص', 'text', 'extraction',
  [bodyField('See https://open-kit.pages.dev/tools/ and (https://example.com/a).')],
  ([value]) => {
    const found = value.match(/https?:\/\/[^\s<>"']+/g) ?? []
    return lines([...new Set(found.map((url) => url.replace(/[.,;:!?)\]}]+$/, '')))])
  },
  'https://open-kit.pages.dev/tools/\nhttps://example.com/a',
)
def(
  1720, 'Hashtag and mention extractor', 'استخراج الوسوم والإشارات', 'text', 'extraction',
  [bodyField('#OpenKit by @fares for #tools and #OpenKit fans')],
  ([value]) => {
    const unique = (items: string[]) => {
      const seen = new Map<string, string>()
      items.forEach((item) => {
        if (!seen.has(item.toLowerCase())) seen.set(item.toLowerCase(), item)
      })
      return [...seen.values()]
    }
    const tags = unique(value.match(/#[\p{L}\p{N}_]+/gu) ?? [])
    const mentions = unique(value.match(/@[\p{L}\p{N}_]+/gu) ?? [])
    return `Hashtags: ${tags.join(', ') || '—'}\nMentions: ${mentions.join(', ') || '—'}`
  },
  'Hashtags: #OpenKit, #tools\nMentions: @fares',
)
def(
  1721, 'Number extractor and summarizer from text', 'استخراج الأرقام من النص وتلخيصها', 'text', 'analysis',
  [bodyField('a 10 b 20 c -5 d 2.5')],
  ([value]) => {
    const found = (value.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    if (!found.length) return invalid('No numbers were found in the text.', 'لم يتم العثور على أرقام في النص.')
    const sum = found.reduce((acc, x) => acc + x, 0)
    return [
      `Count: ${found.length}`,
      `Sum: ${f(sum)}`,
      `Average: ${f(sum / found.length)}`,
      `Minimum: ${f(Math.min(...found))}`,
      `Maximum: ${f(Math.max(...found))}`,
    ].join('\n')
  },
  'Count: 4\nSum: 27.5\nAverage: 6.875\nMinimum: -5\nMaximum: 20',
)
def(
  1722, 'Email and URL redactor', 'حجب البريد الإلكتروني والروابط', 'text', 'privacy',
  [bodyField('Contact fares@example.com via https://example.com/help today')],
  ([value]) =>
    value
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
      .replace(/https?:\/\/[^\s<>"']+/g, '[url]'),
  'Contact [email] via [url] today',
)
def(
  1723, 'Digit sequence masker', 'إخفاء سلاسل الأرقام', 'text', 'privacy',
  [bodyField('Card 1234 5678, PIN 42')],
  ([value]) => value.replace(/\p{Nd}/gu, '•'),
  'Card •••• ••••, PIN ••',
)
def(
  1724, 'Headline title case formatter', 'تنسيق عناوين بصيغة العنوان', 'text', 'case',
  [T('Headline', 'العنوان', 'the lord of the rings and the return of the king')],
  ([value]) => {
    const minor = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'at', 'by', 'in', 'into', 'of', 'off', 'on', 'onto', 'to', 'up', 'via', 'with', 'as', 'per'])
    const words = value.trim().split(/\s+/).filter(Boolean)
    if (!words.length) return invalid('Enter a headline.', 'أدخل عنوانًا.')
    return words
      .map((word, index) => {
        const lower = word.toLocaleLowerCase()
        if (index > 0 && index < words.length - 1 && minor.has(lower)) return lower
        return lower.charAt(0).toLocaleUpperCase() + lower.slice(1)
      })
      .join(' ')
  },
  'The Lord of the Rings and the Return of the King',
)
def(
  1725, 'Identifier style converter', 'تحويل نمط المعرفات', 'text', 'case',
  [
    T('Identifier or phrase', 'المعرف أو العبارة', 'userProfileName'),
    C('Target style', 'النمط المستهدف', [
      ['camel', 'camelCase', 'camelCase'],
      ['pascal', 'PascalCase', 'PascalCase'],
      ['snake', 'snake_case', 'snake_case'],
      ['kebab', 'kebab-case', 'kebab-case'],
      ['constant', 'CONSTANT_CASE', 'CONSTANT_CASE'],
    ], 'snake'),
  ],
  ([value, style]) => {
    const parts = value
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .split(/[^A-Za-z0-9]+/)
      .filter(Boolean)
      .map((part) => part.toLowerCase())
    if (!parts.length) return invalid('Enter an identifier with letters or digits.', 'أدخل معرفًا يحتوي على أحرف أو أرقام.')
    const cap = (part: string) => part.charAt(0).toUpperCase() + part.slice(1)
    switch (style) {
      case 'camel': return parts[0] + parts.slice(1).map(cap).join('')
      case 'pascal': return parts.map(cap).join('')
      case 'kebab': return parts.join('-')
      case 'constant': return parts.join('_').toUpperCase()
      default: return parts.join('_')
    }
  },
  'user_profile_name',
)
def(
  1726, 'Repeated consecutive word finder', 'البحث عن الكلمات المتكررة المتتالية', 'text', 'analysis',
  [bodyField('the the cat sat sat down')],
  ([value]) => {
    const words = wordsOf(value)
    const found: string[] = []
    for (let i = 0; i < words.length; ) {
      let j = i + 1
      while (j < words.length && words[j].toLocaleLowerCase() === words[i].toLocaleLowerCase()) j++
      if (j - i > 1) found.push(`${words[i].toLocaleLowerCase()} (${j - i} in a row at word ${i + 1})`)
      i = j
    }
    return lines(found)
  },
  'the (2 in a row at word 1)\nsat (2 in a row at word 4)',
)
def(
  1727, 'Word length distribution analyzer', 'تحليل توزيع أطوال الكلمات', 'text', 'analysis',
  [bodyField('go cat dogs bird')],
  ([value]) => {
    const words = wordsOf(value)
    if (!words.length) return invalid('Enter text containing words.', 'أدخل نصًا يحتوي على كلمات.')
    const counts = new Map<number, number>()
    words.forEach((word) => {
      const length = graphemes(word).length
      counts.set(length, (counts.get(length) ?? 0) + 1)
    })
    return lines([...counts].sort((a, b) => a[0] - b[0]).map(([length, count]) => `${length} letters: ${count}`))
  },
  '2 letters: 1\n3 letters: 1\n4 letters: 2',
)
def(
  1728, 'Lexical diversity analyzer', 'تحليل التنوع المعجمي', 'text', 'analysis',
  [bodyField('the cat the dog the bird')],
  ([value]) => {
    const words = wordsOf(value).map((word) => word.toLocaleLowerCase())
    if (!words.length) return invalid('Enter text containing words.', 'أدخل نصًا يحتوي على كلمات.')
    const counts = new Map<string, number>()
    words.forEach((word) => counts.set(word, (counts.get(word) ?? 0) + 1))
    const hapax = [...counts.values()].filter((count) => count === 1).length
    return [
      `Words: ${words.length}`,
      `Unique words: ${counts.size}`,
      `Type-token ratio: ${pc((counts.size / words.length) * 100)}`,
      `Words used once: ${hapax}`,
    ].join('\n')
  },
  'Words: 6\nUnique words: 4\nType-token ratio: 66.66666667%\nWords used once: 3',
)
def(
  1729, 'Vowel and consonant analyzer', 'تحليل الحروف المتحركة والساكنة', 'text', 'analysis',
  [bodyField('Open Kit')],
  ([value]) => {
    const letters = value.match(/\p{L}/gu) ?? []
    if (!letters.length) return invalid('Enter text containing letters.', 'أدخل نصًا يحتوي على أحرف.')
    const isVowel = (letter: string) =>
      'aeiou'.includes(letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase())
    const vowels = letters.filter(isVowel).length
    return [
      `Letters: ${letters.length}`,
      `Vowels (a e i o u): ${vowels}`,
      `Other letters: ${letters.length - vowels}`,
      `Vowel share: ${pc((vowels / letters.length) * 100)}`,
    ].join('\n')
  },
  'Letters: 7\nVowels (a e i o u): 3\nOther letters: 4\nVowel share: 42.85714286%',
)
def(
  1730, 'Palindrome line checker', 'فحص الأسطر المتناظرة', 'text', 'analysis',
  [listField('Racecar\nhello\nA man a plan a canal Panama')],
  ([value]) =>
    lines(
      itemList(value).map((line) => {
        const normalized = (line.match(/[\p{L}\p{N}]/gu) ?? []).join('').toLocaleLowerCase()
        const reversed = graphemes(normalized).reverse().join('')
        return `${line}: ${normalized && normalized === reversed ? 'palindrome' : 'not palindrome'}`
      }),
    ),
  'Racecar: palindrome\nhello: not palindrome\nA man a plan a canal Panama: palindrome',
)
def(
  1731, 'Anagram checker for two phrases', 'فحص الجناس التام بين عبارتين', 'text', 'analysis',
  [T('First phrase', 'العبارة الأولى', 'listen'), T('Second phrase', 'العبارة الثانية', 'silent')],
  ([first, second]) => {
    const normalize = (value: string) =>
      (value.match(/\p{L}/gu) ?? []).map((letter) => letter.toLocaleLowerCase()).sort().join('')
    const a = normalize(first)
    const b = normalize(second)
    if (!a || !b) return invalid('Enter phrases containing letters.', 'أدخل عبارتين تحتويان على أحرف.')
    return `Anagram: ${a === b ? 'yes' : 'no'}\nLetters compared: ${a.length} and ${b.length}`
  },
  'Anagram: yes\nLetters compared: 6 and 6',
)
def(
  1732, 'Pangram checker with missing letters', 'فحص الجملة الشاملة للأحرف', 'text', 'analysis',
  [bodyField('The quick brown fox jumps over the lazy dog')],
  ([value]) => {
    const present = new Set(value.toLowerCase().match(/[a-z]/g) ?? [])
    const missing = 'abcdefghijklmnopqrstuvwxyz'.split('').filter((letter) => !present.has(letter))
    return `Pangram: ${missing.length ? 'no' : 'yes'}\nMissing letters: ${missing.join(' ') || 'none'}`
  },
  'Pangram: yes\nMissing letters: none',
)
def(
  1733, 'Caesar cipher encoder and decoder', 'تشفير قيصر وفك تشفيره', 'text', 'cipher',
  [
    bodyField('Hello, World!'),
    I('Shift', 'الإزاحة', 3),
    C('Mode', 'الوضع', [['encode', 'Encode', 'تشفير'], ['decode', 'Decode', 'فك التشفير']]),
  ],
  ([value, shiftText, mode]) => {
    const shift = ((integer(shiftText) % 26) + 26) % 26
    const delta = mode === 'encode' ? shift : 26 - shift
    return value.replace(/[A-Za-z]/g, (letter) => {
      const base = letter <= 'Z' ? 65 : 97
      return String.fromCharCode(base + ((letter.charCodeAt(0) - base + delta) % 26))
    })
  },
  'Khoor, Zruog!',
)
def(
  1734, 'Atbash cipher converter', 'محول تشفير أتباش', 'text', 'cipher',
  [bodyField('Hello, Open Kit!')],
  ([value]) =>
    value.replace(/[A-Za-z]/g, (letter) => {
      const base = letter <= 'Z' ? 65 : 97
      return String.fromCharCode(base + (25 - (letter.charCodeAt(0) - base)))
    }),
  'Svool, Lkvm Prg!',
)
def(
  1735, 'Vigenère cipher encoder and decoder', 'تشفير فيجنير وفك تشفيره', 'text', 'cipher',
  [
    bodyField('ATTACKATDAWN'),
    T('Keyword', 'الكلمة المفتاحية', 'LEMON'),
    C('Mode', 'الوضع', [['encode', 'Encode', 'تشفير'], ['decode', 'Decode', 'فك التشفير']]),
  ],
  ([value, keyword, mode]) => {
    const key = keyword.toUpperCase().match(/[A-Z]/g)
    if (!key?.length) return invalid('The keyword must contain letters A–Z.', 'يجب أن تحتوي الكلمة المفتاحية على أحرف لاتينية.')
    let index = 0
    return value.replace(/[A-Za-z]/g, (letter) => {
      const base = letter <= 'Z' ? 65 : 97
      const shift = key[index++ % key.length].charCodeAt(0) - 65
      const delta = mode === 'encode' ? shift : 26 - shift
      return String.fromCharCode(base + ((letter.charCodeAt(0) - base + delta) % 26))
    })
  },
  'LXFOPVEFRNHR',
)
const morseMap: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
  J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.', '.': '.-.-.-', ',': '--..--',
  '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '-': '-....-',
}
def(
  1736, 'Morse code encoder and decoder', 'ترميز مورس وفك ترميزه', 'text', 'cipher',
  [
    bodyField('SOS help'),
    C('Mode', 'الوضع', [['encode', 'Text to Morse', 'نص إلى مورس'], ['decode', 'Morse to text', 'مورس إلى نص']]),
  ],
  ([value, mode]) => {
    if (mode === 'encode') {
      return value
        .trim()
        .split(/\s+/)
        .map((word) =>
          [...word.toUpperCase()].map((char) => {
            const code = morseMap[char]
            if (!code) return invalid(`No Morse code for "${char}".`, 'لا يوجد رمز مورس لهذا المحرف.')
            return code
          }).join(' '),
        )
        .join(' / ')
    }
    const reverse = new Map(Object.entries(morseMap).map(([char, code]) => [code, char]))
    return value
      .trim()
      .split(/\s*\/\s*/)
      .map((word) =>
        word.split(/\s+/).filter(Boolean).map((code) => {
          const char = reverse.get(code)
          if (!char) return invalid(`Unknown Morse code "${code}".`, 'رمز مورس غير معروف.')
          return char
        }).join(''),
      )
      .join(' ')
  },
  '... --- ... / .... . .-.. .--.',
)
def(
  1737, 'Leetspeak text converter', 'محول نص ليت سبيك', 'text', 'transform',
  [bodyField('Open Kit tools')],
  ([value]) => {
    const map: Record<string, string> = { a: '4', b: '8', e: '3', g: '6', i: '1', l: '1', o: '0', s: '5', t: '7', z: '2' }
    return value.replace(/[abegilostz]/gi, (letter) => map[letter.toLowerCase()])
  },
  '0p3n K17 70015',
)
def(
  1738, 'Strikethrough and underline text styler', 'تنسيق النص بخط شطب أو تسطير', 'text', 'transform',
  [
    T('Text', 'النص', 'Open'),
    C('Style', 'النمط', [
      ['strike', 'Strikethrough', 'خط شطب'],
      ['underline', 'Underline', 'تسطير'],
      ['overline', 'Overline', 'خط علوي'],
    ]),
  ],
  ([value, style]) => {
    const mark = style === 'strike' ? '\u0336' : style === 'underline' ? '\u0332' : '\u0305'
    return graphemes(value).map((char) => (char === '\n' ? char : char + mark)).join('')
  },
  'O\u0336p\u0336e\u0336n\u0336',
)
def(
  1739, 'Fullwidth text converter', 'محول النص إلى عرض كامل', 'text', 'transform',
  [T('Text', 'النص', 'Open Kit 123')],
  ([value]) =>
    [...value].map((char) => {
      const code = char.codePointAt(0)!
      if (code === 32) return '\u3000'
      return code >= 33 && code <= 126 ? String.fromCodePoint(code + 0xfee0) : char
    }).join(''),
  'Ｏｐｅｎ　Ｋｉｔ　１２３',
)
def(
  1740, 'Small caps text converter', 'محول النص إلى أحرف صغيرة الشكل', 'text', 'transform',
  [T('Text', 'النص', 'Open Kit')],
  ([value]) => {
    const map: Record<string, string> = {
      a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ',
      k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ꞯ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ',
      u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'ꭓ', y: 'ʏ', z: 'ᴢ',
    }
    return value.replace(/[A-Za-z]/g, (letter) => map[letter.toLowerCase()])
  },
  'ᴏᴘᴇɴ ᴋɪᴛ',
)
def(
  1741, 'Upside-down text converter', 'محول النص المقلوب', 'text', 'transform',
  [T('Text', 'النص', 'Open Kit')],
  ([value]) => {
    const map: Record<string, string> = {
      a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ',
      k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ',
      u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
      A: '∀', B: '𐐒', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: 'Ɔ', H: 'H', I: 'I', J: 'ſ',
      K: 'ʞ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '⊥',
      U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z',
      '0': '0', '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ᔭ', '5': 'ϛ', '6': '9', '7': 'ㄥ',
      '8': '8', '9': '6', '.': '˙', ',': "'", '?': '¿', '!': '¡', "'": ',', '"': '„',
      '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<',
    }
    return graphemes(value).reverse().map((char) => map[char] ?? char).join('')
  },
  'ʇᴉʞ uǝdO',
)
def(
  1742, 'Center align lines to a width', 'توسيط الأسطر ضمن عرض محدد', 'text', 'layout',
  [listField('Open\nKit tools'), I('Width (characters)', 'العرض (محارف)', 11)],
  ([value, widthText]) => {
    const width = intR(widthText, 1, 500)
    return lines(
      allLines(value).map((line) => {
        const trimmed = line.trim()
        const pad = Math.max(0, Math.floor((width - graphemes(trimmed).length) / 2))
        return ' '.repeat(pad) + trimmed
      }),
    )
  },
  '   Open\n Kit tools',
)
function wrapWords(value: string, width: number): string[][] {
  const rows: string[][] = []
  for (const paragraph of allLines(value)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean)
    if (!words.length) {
      rows.push([])
      continue
    }
    let current: string[] = []
    let length = 0
    for (const word of words) {
      const wordLength = graphemes(word).length
      if (wordLength > width)
        invalid('A word is longer than the chosen width.', 'توجد كلمة أطول من العرض المختار.')
      if (current.length && length + 1 + wordLength > width) {
        rows.push(current)
        current = []
        length = 0
      }
      length += (current.length ? 1 : 0) + wordLength
      current.push(word)
    }
    if (current.length) rows.push(current)
  }
  return rows
}
def(
  1743, 'Full justify text to a width', 'ضبط النص بالكامل ضمن عرض محدد', 'text', 'layout',
  [bodyField('Open Kit gives free tools for everyone'), I('Width (characters)', 'العرض (محارف)', 16)],
  ([value, widthText]) => {
    const width = intR(widthText, 5, 500)
    const rows = wrapWords(value, width)
    return lines(
      rows.map((row, index) => {
        if (!row.length) return ''
        const natural = row.join(' ')
        if (index === rows.length - 1 || row.length === 1) return natural
        const extra = width - graphemes(natural).length
        const gaps = row.length - 1
        return row
          .map((word, i) =>
            i === row.length - 1
              ? word
              : word + ' '.repeat(1 + Math.floor(extra / gaps) + (i < extra % gaps ? 1 : 0)),
          )
          .join('')
      }),
    )
  },
  'Open  Kit  gives\nfree  tools  for\neveryone',
)
def(
  1744, 'Hanging indent paragraph formatter', 'تنسيق فقرات بمسافة بادئة معلقة', 'text', 'layout',
  [
    bodyField('Open Kit gives free local tools'),
    I('Width (characters)', 'العرض (محارف)', 16),
    I('Indent (spaces)', 'المسافة البادئة (مسافات)', 4),
  ],
  ([value, widthText, indentText]) => {
    const width = intR(widthText, 5, 500)
    const indent = intR(indentText, 0, width - 1)
    const output: string[] = []
    for (const paragraph of allLines(value)) {
      if (!paragraph.trim()) {
        output.push('')
        continue
      }
      const words = paragraph.trim().split(/\s+/)
      let current = ''
      let first = true
      for (const word of words) {
        const available = width - (first ? 0 : indent)
        if (graphemes(word).length > available)
          return invalid('A word is longer than the available width.', 'توجد كلمة أطول من العرض المتاح.')
        if (current && graphemes(current).length + 1 + graphemes(word).length > available) {
          output.push((first ? '' : ' '.repeat(indent)) + current)
          first = false
          current = word
        } else {
          current += (current ? ' ' : '') + word
        }
      }
      if (current) output.push((first ? '' : ' '.repeat(indent)) + current)
    }
    return lines(output)
  },
  'Open Kit gives\n    free local\n    tools',
)
def(
  1745, 'Delimited lines to Markdown table converter', 'تحويل أسطر مفصولة إلى جدول Markdown', 'text', 'table',
  [
    listField('Name,Role\nOpen,Tools\nKit,Text'),
    C('Delimiter', 'الفاصل', [[',', 'Comma', 'فاصلة'], ['\t', 'Tab', 'جدولة'], ['|', 'Pipe', 'خط عمودي'], [';', 'Semicolon', 'فاصلة منقوطة']]),
  ],
  ([value, delimiter]) => {
    const rows = itemList(value).map((line) => line.split(delimiter).map((cell) => cell.trim()))
    if (rows.length < 2) return invalid('Enter a header row and at least one data row.', 'أدخل سطر ترويسة وسطر بيانات واحدًا على الأقل.')
    const columns = Math.max(...rows.map((row) => row.length))
    if (columns < 1) return invalid('Enter at least one column.', 'أدخل عمودًا واحدًا على الأقل.')
    const render = (row: string[]) =>
      '| ' + Array.from({ length: columns }, (_, i) => (row[i] ?? '').replace(/\|/g, '\\|')).join(' | ') + ' |'
    return lines([render(rows[0]), '| ' + Array(columns).fill('---').join(' | ') + ' |', ...rows.slice(1).map(render)])
  },
  '| Name | Role |\n| --- | --- |\n| Open | Tools |\n| Kit | Text |',
)
def(
  1746, 'List style converter', 'محول نمط القوائم', 'text', 'list',
  [
    listField('- Plan\n- Build\n- Ship'),
    C('Target style', 'النمط المستهدف', [
      ['numbered', 'Numbered', 'مرقمة'],
      ['bullets', 'Bullets', 'نقاط'],
      ['checklist', 'Checklist', 'قائمة مهام'],
    ]),
  ],
  ([value, style]) => {
    const items = itemList(value).map((line) =>
      line.replace(/^\s*(?:[-*•]|\d+[.)]|\[[ xX]\])\s+/, '').trim(),
    )
    if (!items.length) return invalid('Enter at least one list item.', 'أدخل عنصرًا واحدًا على الأقل.')
    return lines(
      items.map((item, index) =>
        style === 'numbered' ? `${index + 1}. ${item}` : style === 'checklist' ? `- [ ] ${item}` : `- ${item}`,
      ),
    )
  },
  '1. Plan\n2. Build\n3. Ship',
)
def(
  1747, 'Consecutive blank line limiter', 'الحد من الأسطر الفارغة المتتالية', 'text', 'cleanup',
  [B('Text', 'النص', 'a\n\n\n\nb\n\nc', true), I('Maximum blank lines in a row', 'الحد الأقصى للأسطر الفارغة المتتالية', 1)],
  ([value, maxText]) => {
    const max = intR(maxText, 0, 10)
    const output: string[] = []
    let blanks = 0
    for (const line of allLines(value)) {
      if (line.trim() === '') {
        blanks++
        if (blanks <= max) output.push('')
      } else {
        blanks = 0
        output.push(line)
      }
    }
    return output.join('\n')
  },
  'a\n\nb\n\nc',
)
def(
  1748, 'Keyword line filter', 'تصفية الأسطر بكلمة مفتاحية', 'text', 'filter',
  [
    listField('apple\nbanana\navocado'),
    T('Keyword', 'الكلمة المفتاحية', 'an'),
    C('Mode', 'الوضع', [['contains', 'Keep matching lines', 'الاحتفاظ بالمطابقة'], ['excludes', 'Remove matching lines', 'إزالة المطابقة']]),
    C('Case sensitivity', 'حساسية حالة الأحرف', [['insensitive', 'Ignore case', 'تجاهل الحالة'], ['sensitive', 'Match case', 'مطابقة الحالة']]),
  ],
  ([value, keyword, mode, caseMode]) => {
    if (!keyword) return invalid('Enter a keyword.', 'أدخل كلمة مفتاحية.')
    const needle = caseMode === 'sensitive' ? keyword : keyword.toLocaleLowerCase()
    return lines(
      allLines(value).filter((line) => {
        const haystack = caseMode === 'sensitive' ? line : line.toLocaleLowerCase()
        return mode === 'contains' ? haystack.includes(needle) : !haystack.includes(needle)
      }),
    )
  },
  'banana',
)
def(
  1749, 'Regular expression line filter', 'تصفية الأسطر بتعبير نمطي', 'text', 'filter',
  [
    listField('cat123\ndog\nbird45'),
    T('Regular expression', 'التعبير النمطي', '\\d+$'),
    C('Mode', 'الوضع', [['contains', 'Keep matching lines', 'الاحتفاظ بالمطابقة'], ['excludes', 'Remove matching lines', 'إزالة المطابقة']]),
  ],
  ([value, pattern, mode]) => {
    if (pattern.length > 500)
      return invalid('Keep the pattern under 500 characters.', 'اجعل النمط أقل من 500 محرف.')
    let regex: RegExp
    try {
      regex = new RegExp(pattern, 'u')
    } catch {
      return invalid('Enter a valid regular expression.', 'أدخل تعبيرًا نمطيًا صالحًا.')
    }
    return lines(allLines(value).filter((line) => regex.test(line) === (mode === 'contains')))
  },
  'cat123\nbird45',
)
def(
  1750, 'Common lines finder for two lists', 'البحث عن الأسطر المشتركة بين قائمتين', 'text', 'list comparison',
  [B('First list', 'القائمة الأولى', 'apple\nbanana\ncherry'), B('Second list', 'القائمة الثانية', 'banana\ncherry\ndate')],
  ([first, second]) => {
    const secondSet = new Set(itemList(second))
    return lines([...new Set(itemList(first))].filter((line) => secondSet.has(line)))
  },
  'banana\ncherry',
)
def(
  1751, 'Lines only in the first list finder', 'البحث عن الأسطر الموجودة في القائمة الأولى فقط', 'text', 'list comparison',
  [B('First list', 'القائمة الأولى', 'apple\nbanana\ncherry'), B('Second list', 'القائمة الثانية', 'banana\ncherry\ndate')],
  ([first, second]) => {
    const secondSet = new Set(itemList(second))
    return lines([...new Set(itemList(first))].filter((line) => !secondSet.has(line)))
  },
  'apple',
)
def(
  1752, 'Interleave two lists line by line', 'دمج قائمتين بالتناوب سطرًا بسطر', 'text', 'list',
  [B('First list', 'القائمة الأولى', 'a1\na2'), B('Second list', 'القائمة الثانية', 'b1\nb2\nb3')],
  ([first, second]) => {
    const a = itemList(first)
    const b = itemList(second)
    const output: string[] = []
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (i < a.length) output.push(a[i])
      if (i < b.length) output.push(b[i])
    }
    return lines(output)
  },
  'a1\nb1\na2\nb2\nb3',
)
def(
  1753, 'Pair lines from two lists with a separator', 'إقران أسطر قائمتين بفاصل', 'text', 'list',
  [
    B('First list', 'القائمة الأولى', 'width\nheight'),
    B('Second list', 'القائمة الثانية', '10\n20'),
    T('Separator', 'الفاصل', ' = ', true),
  ],
  ([first, second, separator]) => {
    const a = itemList(first)
    const b = itemList(second)
    if (a.length !== b.length)
      return invalid('Both lists must have the same number of lines.', 'يجب أن تحتوي القائمتان على العدد نفسه من الأسطر.')
    return lines(a.map((line, index) => line + separator + b[index]))
  },
  'width = 10\nheight = 20',
)
def(
  1754, 'Character frequency table builder', 'جدول تكرار المحارف', 'text', 'analysis',
  [bodyField('banana')],
  ([value]) => {
    const counts = new Map<string, number>()
    graphemes(value)
      .filter((char) => !/\s/u.test(char))
      .forEach((char) => counts.set(char, (counts.get(char) ?? 0) + 1))
    if (!counts.size) return invalid('Enter text with non-space characters.', 'أدخل نصًا فيه محارف غير المسافات.')
    return lines(
      [...counts]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([char, count]) => `${char}\t${count}`),
    )
  },
  'a\t3\nn\t2\nb\t1',
)
def(
  1755, 'Substring occurrence counter', 'عدّ مرات ظهور سلسلة فرعية', 'text', 'analysis',
  [
    bodyField('aaaa'),
    T('Substring to count', 'السلسلة الفرعية للعدّ', 'aa'),
    C('Counting', 'طريقة العدّ', [['overlapping', 'Count overlaps', 'عدّ التداخلات'], ['separate', 'Non-overlapping only', 'دون تداخل']]),
    C('Case sensitivity', 'حساسية حالة الأحرف', [['sensitive', 'Match case', 'مطابقة الحالة'], ['insensitive', 'Ignore case', 'تجاهل الحالة']]),
  ],
  ([value, needleText, mode, caseMode]) => {
    if (!needleText) return invalid('Enter a substring to count.', 'أدخل سلسلة فرعية للعدّ.')
    const haystack = caseMode === 'sensitive' ? value : value.toLocaleLowerCase()
    const needle = caseMode === 'sensitive' ? needleText : needleText.toLocaleLowerCase()
    let count = 0
    let index = haystack.indexOf(needle)
    while (index !== -1) {
      count++
      index = haystack.indexOf(needle, index + (mode === 'overlapping' ? 1 : needle.length))
    }
    return `Occurrences: ${count}`
  },
  'Occurrences: 3',
)

// ---------- Business (1756–1800) ----------
const revenue = (sample: number) => N('Revenue', 'الإيرادات', sample)

def(
  1756, 'Net profit after expenses and tax calculator', 'حاسبة صافي الربح بعد المصروفات والضريبة', 'business', 'profitability',
  [revenue(100000), N('Cost of goods sold', 'تكلفة البضاعة المباعة', 40000), N('Operating expenses', 'المصروفات التشغيلية', 25000), N('Tax rate (%)', 'معدل الضريبة (%)', 20)],
  ([rev, cogs, opex, taxRate]) => {
    const r = pos(rev)
    const gross = r - nn(cogs)
    const preTax = gross - nn(opex)
    const tax = preTax > 0 ? preTax * (pct(taxRate) / 100) : 0
    const net = preTax - tax
    return [
      `Gross profit: ${money(gross)}`,
      `Profit before tax: ${money(preTax)}`,
      `Tax: ${money(tax)}`,
      `Net profit: ${money(net)}`,
      `Net profit margin: ${pc((net / r) * 100)}`,
    ].join('\n')
  },
  'Gross profit: 60000.00\nProfit before tax: 35000.00\nTax: 7000.00\nNet profit: 28000.00\nNet profit margin: 28%',
)
def(
  1757, 'EBITDA calculator from net income', 'حاسبة الأرباح قبل الفوائد والضرائب والإهلاك', 'business', 'profitability',
  [N('Net income', 'صافي الدخل', 28000), N('Interest expense', 'مصروف الفائدة', 2000), N('Tax expense', 'مصروف الضريبة', 7000), N('Depreciation and amortization', 'الإهلاك والاستهلاك', 3000)],
  ([net, interest, tax, depreciation]) => {
    const ebitda = number(net) + nn(interest) + nn(tax) + nn(depreciation)
    return `EBITDA: ${money(ebitda)}`
  },
  'EBITDA: 40000.00',
)
def(
  1758, 'Operating margin and EBIT calculator', 'حاسبة هامش التشغيل والربح التشغيلي', 'business', 'profitability',
  [revenue(100000), N('Cost of goods sold', 'تكلفة البضاعة المباعة', 40000), N('Operating expenses', 'المصروفات التشغيلية', 25000), N('Depreciation and amortization', 'الإهلاك والاستهلاك', 3000)],
  ([rev, cogs, opex, depreciation]) => {
    const r = pos(rev)
    const ebit = r - nn(cogs) - nn(opex) - nn(depreciation)
    return `EBIT: ${money(ebit)}\nOperating margin: ${pc((ebit / r) * 100)}`
  },
  'EBIT: 32000.00\nOperating margin: 32%',
)
def(
  1759, 'Return on investment with annualized return calculator', 'حاسبة العائد على الاستثمار والعائد السنوي', 'business', 'investment',
  [N('Initial investment', 'الاستثمار الأولي', 10000), N('Final value', 'القيمة النهائية', 12100), N('Years held', 'سنوات الاحتفاظ', 2)],
  ([initial, final, years]) => {
    const start = pos(initial)
    const end = nn(final)
    const period = pos(years)
    const gain = end - start
    const roi = (gain / start) * 100
    const annualized = end === 0 ? -100 : ((end / start) ** (1 / period) - 1) * 100
    return `Gain: ${money(gain)}\nROI: ${pc(roi)}\nAnnualized return: ${pc(annualized)}`
  },
  'Gain: 2100.00\nROI: 21%\nAnnualized return: 10%',
)
def(
  1760, 'Return on equity and return on assets calculator', 'حاسبة العائد على حقوق الملكية والأصول', 'business', 'profitability',
  [N('Net income', 'صافي الدخل', 28000), N('Average equity', 'متوسط حقوق الملكية', 140000), N('Average total assets', 'متوسط إجمالي الأصول', 350000)],
  ([net, equity, assets]) => {
    const income = number(net)
    return `Return on equity: ${pc((income / pos(equity)) * 100)}\nReturn on assets: ${pc((income / pos(assets)) * 100)}`
  },
  'Return on equity: 20%\nReturn on assets: 8%',
)
def(
  1761, 'DuPont return on equity decomposition calculator', 'حاسبة تحليل دوبونت للعائد على حقوق الملكية', 'business', 'profitability',
  [N('Net profit margin (%)', 'هامش صافي الربح (%)', 10), N('Asset turnover (×)', 'دوران الأصول (×)', 1.5), N('Equity multiplier (×)', 'مضاعف حقوق الملكية (×)', 2)],
  ([margin, turnover, multiplier]) => {
    const roe = (number(margin) / 100) * pos(turnover) * pos(multiplier) * 100
    return `Return on equity: ${pc(roe)}`
  },
  'Return on equity: 30%',
)
def(
  1762, 'Current ratio and quick ratio calculator', 'حاسبة نسبة التداول والنسبة السريعة', 'business', 'liquidity',
  [N('Current assets', 'الأصول المتداولة', 80000), N('Inventory', 'المخزون', 30000), N('Current liabilities', 'الخصوم المتداولة', 40000)],
  ([assets, inventory, liabilities]) => {
    const ca = nn(assets)
    const inv = nn(inventory)
    const cl = pos(liabilities)
    if (inv > ca) return invalid('Inventory cannot exceed current assets.', 'لا يمكن أن يتجاوز المخزون الأصول المتداولة.')
    return [
      `Current ratio: ${f(ca / cl)}`,
      `Quick ratio: ${f((ca - inv) / cl)}`,
      `Working capital: ${money(ca - cl)}`,
    ].join('\n')
  },
  'Current ratio: 2\nQuick ratio: 1.25\nWorking capital: 40000.00',
)
def(
  1763, 'Debt to equity and debt ratio calculator', 'حاسبة نسبة الدين إلى حقوق الملكية ونسبة الدين', 'business', 'leverage',
  [N('Total liabilities', 'إجمالي الخصوم', 60000), N('Total equity', 'إجمالي حقوق الملكية', 40000), N('Total assets', 'إجمالي الأصول', 100000)],
  ([liabilities, equity, assets]) => {
    const l = nn(liabilities)
    const e = pos(equity)
    const a = pos(assets)
    if (Math.abs(l + e - a) > Math.max(0.01, a * 0.001))
      return invalid('Liabilities plus equity must equal total assets.', 'يجب أن يساوي مجموع الخصوم وحقوق الملكية إجمالي الأصول.')
    return [
      `Debt-to-equity ratio: ${f(l / e)}`,
      `Debt ratio: ${pc((l / a) * 100)}`,
      `Equity ratio: ${pc((e / a) * 100)}`,
    ].join('\n')
  },
  'Debt-to-equity ratio: 1.5\nDebt ratio: 60%\nEquity ratio: 40%',
)
def(
  1764, 'Interest coverage ratio calculator', 'حاسبة نسبة تغطية الفائدة', 'business', 'leverage',
  [N('EBIT', 'الربح التشغيلي قبل الفائدة والضريبة', 32000), N('Interest expense', 'مصروف الفائدة', 4000)],
  ([ebitText, interest]) => {
    const ebit = number(ebitText)
    const cost = pos(interest)
    return `Interest coverage: ${f(ebit / cost)}×\nEBIT after interest: ${money(ebit - cost)}`
  },
  'Interest coverage: 8×\nEBIT after interest: 28000.00',
)
def(
  1765, 'Cash conversion cycle calculator', 'حاسبة دورة تحويل النقد', 'business', 'working capital',
  [N('Days inventory outstanding', 'أيام بقاء المخزون', 60), N('Days sales outstanding', 'أيام تحصيل المبيعات', 45), N('Days payable outstanding', 'أيام سداد المستحقات', 30)],
  ([dio, dso, dpo]) => `Cash conversion cycle: ${f(nn(dio) + nn(dso) - nn(dpo))} days`,
  'Cash conversion cycle: 75 days',
)
def(
  1766, 'Days sales outstanding calculator', 'حاسبة أيام تحصيل المبيعات', 'business', 'working capital',
  [N('Accounts receivable', 'الحسابات المدينة', 45000), N('Credit revenue for the period', 'إيرادات الائتمان للفترة', 365000), I('Days in period', 'أيام الفترة', 365)],
  ([receivable, rev, days]) =>
    `Days sales outstanding: ${f((nn(receivable) / pos(rev)) * intR(days, 1, 3660))} days`,
  'Days sales outstanding: 45 days',
)
def(
  1767, 'Days inventory outstanding calculator', 'حاسبة أيام بقاء المخزون', 'business', 'working capital',
  [N('Average inventory', 'متوسط المخزون', 40000), N('Cost of goods sold for the period', 'تكلفة البضاعة المباعة للفترة', 292000), I('Days in period', 'أيام الفترة', 365)],
  ([inventory, cogs, days]) =>
    `Days inventory outstanding: ${f((nn(inventory) / pos(cogs)) * intR(days, 1, 3660))} days`,
  'Days inventory outstanding: 50 days',
)
def(
  1768, 'Days payable outstanding calculator', 'حاسبة أيام سداد المستحقات', 'business', 'working capital',
  [N('Accounts payable', 'الحسابات الدائنة', 30000), N('Cost of goods sold for the period', 'تكلفة البضاعة المباعة للفترة', 292000), I('Days in period', 'أيام الفترة', 365)],
  ([payable, cogs, days]) =>
    `Days payable outstanding: ${f((nn(payable) / pos(cogs)) * intR(days, 1, 3660))} days`,
  'Days payable outstanding: 37.5 days',
)
def(
  1769, 'Contribution margin calculator', 'حاسبة هامش المساهمة', 'business', 'pricing',
  [N('Selling price per unit', 'سعر بيع الوحدة', 50), N('Variable cost per unit', 'التكلفة المتغيرة للوحدة', 30), N('Units sold', 'الوحدات المباعة', 1000)],
  ([price, variable, units]) => {
    const p = pos(price)
    const cm = p - nn(variable)
    return [
      `Contribution margin per unit: ${money(cm)}`,
      `Contribution margin ratio: ${pc((cm / p) * 100)}`,
      `Total contribution margin: ${money(cm * nn(units))}`,
    ].join('\n')
  },
  'Contribution margin per unit: 20.00\nContribution margin ratio: 40%\nTotal contribution margin: 20000.00',
)
def(
  1770, 'Target profit sales volume calculator', 'حاسبة حجم مبيعات الربح المستهدف', 'business', 'pricing',
  [N('Fixed costs', 'التكاليف الثابتة', 30000), N('Selling price per unit', 'سعر بيع الوحدة', 50), N('Variable cost per unit', 'التكلفة المتغيرة للوحدة', 30), N('Target profit', 'الربح المستهدف', 10000)],
  ([fixed, price, variable, target]) => {
    const p = pos(price)
    const cm = p - nn(variable)
    if (cm <= 0)
      return invalid('Price must exceed variable cost per unit.', 'يجب أن يتجاوز السعر التكلفة المتغيرة للوحدة.')
    const units = (nn(fixed) + nn(target)) / cm
    return `Units required: ${f(units)}\nRevenue required: ${money(units * p)}`
  },
  'Units required: 2000\nRevenue required: 100000.00',
)
def(
  1771, 'Margin of safety calculator', 'حاسبة هامش الأمان', 'business', 'pricing',
  [N('Actual units sold', 'الوحدات المباعة فعليًا', 2500), N('Break-even units', 'وحدات التعادل', 2000), N('Selling price per unit', 'سعر بيع الوحدة', 50)],
  ([actual, breakEven, price]) => {
    const a = nn(actual)
    const be = pos(breakEven)
    const margin = a - be
    return [
      `Margin of safety: ${f(margin)} units`,
      `Margin of safety ratio: ${a === 0 ? '—' : pc((margin / a) * 100)}`,
      `Margin of safety revenue: ${money(margin * pos(price))}`,
    ].join('\n')
  },
  'Margin of safety: 500 units\nMargin of safety ratio: 20%\nMargin of safety revenue: 25000.00',
)
def(
  1772, 'Degree of operating leverage calculator', 'حاسبة درجة الرافعة التشغيلية', 'business', 'leverage',
  [N('Total contribution margin', 'إجمالي هامش المساهمة', 20000), N('EBIT', 'الربح التشغيلي', 10000)],
  ([contribution, ebitText]) => {
    const ebit = number(ebitText)
    if (ebit === 0) return invalid('EBIT must not be zero.', 'يجب ألا يكون الربح التشغيلي صفرًا.')
    const dol = number(contribution) / ebit
    return `Degree of operating leverage: ${f(dol)}\nA 1% sales change implies about a ${pc(dol)} EBIT change`
  },
  'Degree of operating leverage: 2\nA 1% sales change implies about a 2% EBIT change',
)
def(
  1773, 'Arc price elasticity of demand calculator', 'حاسبة مرونة الطلب السعرية القوسية', 'business', 'pricing',
  [N('Initial price', 'السعر الأولي', 10), N('Initial quantity demanded', 'الكمية المطلوبة الأولية', 100), N('New price', 'السعر الجديد', 12), N('New quantity demanded', 'الكمية المطلوبة الجديدة', 80)],
  ([p1Text, q1Text, p2Text, q2Text]) => {
    const p1 = pos(p1Text)
    const q1 = pos(q1Text)
    const p2 = pos(p2Text)
    const q2 = nn(q2Text)
    if (p1 === p2) return invalid('The two prices must differ.', 'يجب أن يختلف السعران.')
    const elasticity = ((q2 - q1) / ((q1 + q2) / 2)) / ((p2 - p1) / ((p1 + p2) / 2))
    const kind = Math.abs(elasticity) > 1 ? 'elastic' : Math.abs(elasticity) < 1 ? 'inelastic' : 'unit elastic'
    return `Price elasticity of demand: ${f(elasticity)}\nDemand is: ${kind}`
  },
  'Price elasticity of demand: -1.222222222\nDemand is: elastic',
)
def(
  1774, 'Required selling price for a target margin calculator', 'حاسبة سعر البيع اللازم لهامش مستهدف', 'business', 'pricing',
  [N('Unit cost', 'تكلفة الوحدة', 60), N('Target gross margin (%)', 'هامش الربح الإجمالي المستهدف (%)', 40)],
  ([cost, margin]) => {
    const c = nn(cost)
    const m = pct(margin)
    if (m >= 100) return invalid('Target margin must be below 100%.', 'يجب أن يكون الهامش المستهدف أقل من 100%.')
    const price = c / (1 - m / 100)
    return `Required selling price: ${money(price)}\nProfit per unit: ${money(price - c)}`
  },
  'Required selling price: 100.00\nProfit per unit: 40.00',
)
def(
  1775, 'Original price before discount calculator', 'حاسبة السعر الأصلي قبل الخصم', 'business', 'pricing',
  [N('Discounted price paid', 'السعر المدفوع بعد الخصم', 80), N('Discount (%)', 'الخصم (%)', 20)],
  ([paid, discount]) => {
    const d = pct(discount)
    if (d >= 100) return invalid('Discount must be below 100%.', 'يجب أن يكون الخصم أقل من 100%.')
    const original = nn(paid) / (1 - d / 100)
    return `Original price: ${money(original)}\nAmount saved: ${money(original - nn(paid))}`
  },
  'Original price: 100.00\nAmount saved: 20.00',
)
def(
  1776, 'Annual salary hourly equivalent calculator', 'حاسبة المكافئ بالساعة للراتب السنوي', 'business', 'payroll',
  [N('Annual salary', 'الراتب السنوي', 62400), N('Hours per week', 'ساعات الأسبوع', 40), N('Weeks per year', 'أسابيع السنة', 52)],
  ([salary, hours, weeks]) => {
    const annual = nn(salary)
    const weeklyHours = between(number(hours), 0.01, 168)
    const weeksPerYear = between(number(weeks), 0.01, 53)
    return [
      `Hourly equivalent: ${money(annual / (weeklyHours * weeksPerYear))}`,
      `Weekly pay: ${money(annual / weeksPerYear)}`,
      `Monthly pay: ${money(annual / 12)}`,
    ].join('\n')
  },
  'Hourly equivalent: 30.00\nWeekly pay: 1200.00\nMonthly pay: 5200.00',
)
def(
  1777, 'Overtime pay calculator', 'حاسبة أجر العمل الإضافي', 'business', 'payroll',
  [N('Hours worked', 'ساعات العمل', 45), N('Hourly rate', 'أجر الساعة', 20), N('Regular hours threshold', 'حد الساعات العادية', 40), N('Overtime multiplier (×)', 'مضاعف العمل الإضافي (×)', 1.5)],
  ([hoursText, rateText, thresholdText, multiplierText]) => {
    const hours = nn(hoursText)
    const rate = nn(rateText)
    const threshold = nn(thresholdText)
    const multiplier = pos(multiplierText)
    const regularHours = Math.min(hours, threshold)
    const overtimeHours = Math.max(0, hours - threshold)
    const regularPay = regularHours * rate
    const overtimePay = overtimeHours * rate * multiplier
    return [
      `Regular pay: ${money(regularPay)}`,
      `Overtime pay: ${money(overtimePay)}`,
      `Total pay: ${money(regularPay + overtimePay)}`,
    ].join('\n')
  },
  'Regular pay: 800.00\nOvertime pay: 150.00\nTotal pay: 950.00',
)
def(
  1778, 'Total employee cost calculator', 'حاسبة التكلفة الإجمالية للموظف', 'business', 'payroll',
  [N('Annual salary', 'الراتب السنوي', 60000), N('Benefits (% of salary)', 'المزايا (% من الراتب)', 20), N('Payroll taxes (% of salary)', 'ضرائب الرواتب (% من الراتب)', 10), N('Fixed annual costs', 'التكاليف السنوية الثابتة', 3000)],
  ([salary, benefits, taxes, fixed]) => {
    const base = pos(salary)
    const benefitCost = base * (pct(benefits, 1000) / 100)
    const taxCost = base * (pct(taxes, 1000) / 100)
    const total = base + benefitCost + taxCost + nn(fixed)
    return [
      `Benefits cost: ${money(benefitCost)}`,
      `Payroll taxes: ${money(taxCost)}`,
      `Total employee cost: ${money(total)}`,
      `Overhead above salary: ${pc(((total - base) / base) * 100)}`,
    ].join('\n')
  },
  'Benefits cost: 12000.00\nPayroll taxes: 6000.00\nTotal employee cost: 81000.00\nOverhead above salary: 35%',
)
def(
  1779, 'Employee turnover rate and cost calculator', 'حاسبة معدل دوران الموظفين وتكلفته', 'business', 'people operations',
  [I('Employees who left', 'الموظفون المغادرون', 12), N('Average headcount', 'متوسط عدد الموظفين', 100), N('Replacement cost per departure', 'تكلفة استبدال كل مغادر', 5000)],
  ([left, headcount, cost]) => {
    const separations = intR(left, 0, 1e9)
    return `Turnover rate: ${pc((separations / pos(headcount)) * 100)}\nTotal turnover cost: ${money(separations * nn(cost))}`
  },
  'Turnover rate: 12%\nTotal turnover cost: 60000.00',
)
def(
  1780, 'Absenteeism rate calculator', 'حاسبة معدل الغياب', 'business', 'people operations',
  [N('Absent days', 'أيام الغياب', 45), I('Employees', 'الموظفون', 20), N('Scheduled workdays per employee', 'أيام العمل المجدولة لكل موظف', 225)],
  ([absent, employees, workdays]) => {
    const scheduled = intR(employees, 1, 1e9) * pos(workdays)
    const absentDays = nn(absent)
    if (absentDays > scheduled)
      return invalid('Absent days cannot exceed scheduled days.', 'لا يمكن أن تتجاوز أيام الغياب الأيام المجدولة.')
    return `Scheduled days: ${f(scheduled)}\nAbsenteeism rate: ${pc((absentDays / scheduled) * 100)}`
  },
  'Scheduled days: 4500\nAbsenteeism rate: 1%',
)
def(
  1781, 'Revenue per employee and labor efficiency calculator', 'حاسبة الإيرادات لكل موظف وكفاءة العمالة', 'business', 'people operations',
  [revenue(1200000), I('Employees', 'الموظفون', 10), N('Total labor cost', 'إجمالي تكلفة العمالة', 600000)],
  ([rev, employees, labor]) => {
    const r = nn(rev)
    return [
      `Revenue per employee: ${money(r / intR(employees, 1, 1e9))}`,
      `Revenue per unit of labor cost: ${f(r / pos(labor))}`,
      `Labor cost share of revenue: ${r === 0 ? '—' : pc((nn(labor) / r) * 100)}`,
    ].join('\n')
  },
  'Revenue per employee: 120000.00\nRevenue per unit of labor cost: 2\nLabor cost share of revenue: 50%',
)
def(
  1782, 'Customer acquisition cost and LTV ratio calculator', 'حاسبة تكلفة اكتساب العميل ونسبة القيمة الدائمة', 'business', 'marketing',
  [N('Sales and marketing spend', 'إنفاق المبيعات والتسويق', 50000), I('New customers acquired', 'العملاء الجدد المكتسبون', 500), N('Customer lifetime value', 'القيمة الدائمة للعميل', 300)],
  ([spend, customers, ltv]) => {
    const cac = nn(spend) / intR(customers, 1, 1e12)
    if (cac === 0) return invalid('Spend must be above zero for a ratio.', 'يجب أن يكون الإنفاق أكبر من صفر لحساب النسبة.')
    return `Customer acquisition cost: ${money(cac)}\nLTV to CAC ratio: ${f(nn(ltv) / cac)}`
  },
  'Customer acquisition cost: 100.00\nLTV to CAC ratio: 3',
)
def(
  1783, 'CAC payback period calculator', 'حاسبة فترة استرداد تكلفة اكتساب العميل', 'business', 'marketing',
  [N('Customer acquisition cost', 'تكلفة اكتساب العميل', 100), N('Monthly gross profit per customer', 'الربح الإجمالي الشهري لكل عميل', 25)],
  ([cac, profit]) => `CAC payback period: ${f(nn(cac) / pos(profit))} months`,
  'CAC payback period: 4 months',
)
def(
  1784, 'MRR and ARR calculator', 'حاسبة الإيرادات الشهرية والسنوية المتكررة', 'business', 'saas',
  [I('Paying subscribers', 'المشتركون الدافعون', 200), N('Monthly price per subscriber', 'السعر الشهري لكل مشترك', 25)],
  ([subscribers, price]) => {
    const mrr = intR(subscribers, 0, 1e12) * nn(price)
    return `MRR: ${money(mrr)}\nARR: ${money(mrr * 12)}\nAnnual revenue per subscriber: ${money(nn(price) * 12)}`
  },
  'MRR: 5000.00\nARR: 60000.00\nAnnual revenue per subscriber: 300.00',
)
def(
  1785, 'Net and gross revenue retention calculator', 'حاسبة الاحتفاظ الصافي والإجمالي بالإيرادات', 'business', 'saas',
  [N('Starting recurring revenue', 'الإيرادات المتكررة في البداية', 10000), N('Expansion revenue', 'إيرادات التوسع', 1500), N('Contraction revenue', 'إيرادات الانكماش', 500), N('Churned revenue', 'الإيرادات المفقودة', 1000)],
  ([start, expansion, contraction, churn]) => {
    const base = pos(start)
    const ending = base + nn(expansion) - nn(contraction) - nn(churn)
    if (ending < 0)
      return invalid('Contraction plus churn cannot exceed starting plus expansion revenue.', 'لا يمكن أن يتجاوز الانكماش والفقدان مجموع إيرادات البداية والتوسع.')
    return [
      `Ending recurring revenue: ${money(ending)}`,
      `Net revenue retention: ${pc((ending / base) * 100)}`,
      `Gross revenue retention: ${pc(((base - nn(contraction) - nn(churn)) / base) * 100)}`,
    ].join('\n')
  },
  'Ending recurring revenue: 10000.00\nNet revenue retention: 100%\nGross revenue retention: 85%',
)
def(
  1786, 'Subscriber projection with monthly churn calculator', 'حاسبة توقع المشتركين مع الفقدان الشهري', 'business', 'saas',
  [N('Starting subscribers', 'المشتركون في البداية', 1000), N('New subscribers per month', 'المشتركون الجدد شهريًا', 100), N('Monthly churn (%)', 'الفقدان الشهري (%)', 5), I('Months to project', 'أشهر التوقع', 3)],
  ([start, additions, churn, monthsText]) => {
    let subscribers = nn(start)
    const monthlyNew = nn(additions)
    const churnRate = pct(churn) / 100
    const months = intR(monthsText, 1, 120)
    for (let month = 0; month < months; month++)
      subscribers = subscribers * (1 - churnRate) + monthlyNew
    return [
      `Projected subscribers after ${months} months: ${f(subscribers)}`,
      `Net change: ${f(subscribers - nn(start))}`,
    ].join('\n')
  },
  'Projected subscribers after 3 months: 1142.625\nNet change: 142.625',
)
def(
  1787, 'Rule of 40 score calculator', 'حاسبة نتيجة قاعدة الأربعين', 'business', 'saas',
  [N('Revenue growth (%)', 'نمو الإيرادات (%)', 25), N('Profit margin (%)', 'هامش الربح (%)', 20)],
  ([growth, margin]) => {
    const g = between(number(growth), -100, 10000)
    const m = between(number(margin), -1000, 100)
    const score = g + m
    return `Rule of 40 score: ${f(score)}\nMeets the Rule of 40: ${score >= 40 ? 'yes' : 'no'}`
  },
  'Rule of 40 score: 45\nMeets the Rule of 40: yes',
)
def(
  1788, 'Business cash runway calculator', 'حاسبة مدة كفاية النقد للأعمال', 'business', 'cash flow',
  [N('Cash on hand', 'النقد المتاح', 120000), N('Monthly revenue', 'الإيرادات الشهرية', 20000), N('Monthly expenses', 'المصروفات الشهرية', 35000)],
  ([cash, rev, expenses]) => {
    const balance = nn(cash)
    const burn = nn(expenses) - nn(rev)
    if (burn <= 0) return 'Net monthly burn: 0.00\nCash runway: unlimited at current cash flow'
    return `Net monthly burn: ${money(burn)}\nCash runway: ${f(balance / burn)} months`
  },
  'Net monthly burn: 15000.00\nCash runway: 8 months',
)
def(
  1789, 'Free cash flow calculator', 'حاسبة التدفق النقدي الحر', 'business', 'cash flow',
  [N('Operating cash flow', 'التدفق النقدي التشغيلي', 80000), N('Capital expenditure', 'النفقات الرأسمالية', 30000), revenue(400000)],
  ([operating, capex, rev]) => {
    const fcf = number(operating) - nn(capex)
    const r = pos(rev)
    return `Free cash flow: ${money(fcf)}\nFree cash flow margin: ${pc((fcf / r) * 100)}`
  },
  'Free cash flow: 50000.00\nFree cash flow margin: 12.5%',
)
def(
  1790, 'Net present value of equal annual cash flows calculator', 'حاسبة صافي القيمة الحالية لتدفقات سنوية متساوية', 'business', 'investment',
  [N('Initial investment', 'الاستثمار الأولي', 100000), N('Annual cash flow', 'التدفق النقدي السنوي', 30000), N('Discount rate (%)', 'معدل الخصم (%)', 10), I('Years', 'السنوات', 5)],
  ([initial, annual, rate, yearsText]) => {
    const years = intR(yearsText, 1, 100)
    const r = between(number(rate), -99.99, 1000) / 100
    const flow = number(annual)
    const presentValue = r === 0 ? flow * years : flow * ((1 - (1 + r) ** -years) / r)
    return [
      `Present value of cash flows: ${money(presentValue)}`,
      `Net present value: ${money(presentValue - nn(initial))}`,
    ].join('\n')
  },
  'Present value of cash flows: 113723.60\nNet present value: 13723.60',
)
def(
  1791, 'Internal rate of return from cash flows calculator', 'حاسبة معدل العائد الداخلي من التدفقات النقدية', 'business', 'investment',
  [T('Cash flows by period, comma separated', 'التدفقات النقدية حسب الفترة، مفصولة بفواصل', '-1000, 600, 600')],
  ([value]) => {
    const flows = numbers(value)
    if (flows.length < 2 || flows.length > 100)
      return invalid('Enter 2 to 100 cash flows.', 'أدخل من تدفقين إلى 100 تدفق.')
    if (!flows.some((flow) => flow > 0) || !flows.some((flow) => flow < 0))
      return invalid('Cash flows must include both positive and negative values.', 'يجب أن تتضمن التدفقات قيمًا موجبة وسالبة.')
    const npv = (rate: number) =>
      flows.reduce((acc, flow, period) => acc + flow / (1 + rate) ** period, 0)
    let low = -0.9999
    let high = 10
    if (npv(low) * npv(high) > 0)
      return invalid('No internal rate of return was found in range.', 'لم يتم العثور على معدل عائد داخلي ضمن النطاق.')
    for (let i = 0; i < 200; i++) {
      const mid = (low + high) / 2
      if (npv(low) * npv(mid) <= 0) high = mid
      else low = mid
    }
    return `Internal rate of return: ${pc(((low + high) / 2) * 100)} per period`
  },
  'Internal rate of return: 13.06623863% per period',
)
def(
  1792, 'Future value of monthly savings calculator', 'حاسبة القيمة المستقبلية للادخار الشهري', 'business', 'investment',
  [N('Monthly deposit', 'الإيداع الشهري', 500), N('Annual interest rate (%)', 'معدل الفائدة السنوي (%)', 12), I('Years', 'السنوات', 1)],
  ([deposit, rate, yearsText]) => {
    const monthly = nn(deposit)
    const months = intR(yearsText, 1, 100) * 12
    const r = between(number(rate), -99, 1000) / 100 / 12
    const future = r === 0 ? monthly * months : monthly * (((1 + r) ** months - 1) / r)
    return [
      `Future value: ${money(future)}`,
      `Total deposits: ${money(monthly * months)}`,
      `Interest earned: ${money(future - monthly * months)}`,
    ].join('\n')
  },
  'Future value: 6341.25\nTotal deposits: 6000.00\nInterest earned: 341.25',
)
def(
  1793, 'Present value of a future amount calculator', 'حاسبة القيمة الحالية لمبلغ مستقبلي', 'business', 'investment',
  [N('Future amount', 'المبلغ المستقبلي', 12100), N('Annual discount rate (%)', 'معدل الخصم السنوي (%)', 10), N('Years until received', 'السنوات حتى الاستلام', 2)],
  ([future, rate, years]) => {
    const amount = nn(future)
    const r = between(number(rate), -99.99, 1000) / 100
    const present = amount / (1 + r) ** nn(years)
    return `Present value: ${money(present)}\nDiscount: ${money(amount - present)}`
  },
  'Present value: 10000.00\nDiscount: 2100.00',
)
def(
  1794, 'Sinking fund monthly payment calculator', 'حاسبة الدفعة الشهرية لصندوق الادخار', 'business', 'investment',
  [N('Savings goal', 'هدف الادخار', 10000), N('Annual interest rate (%)', 'معدل الفائدة السنوي (%)', 12), I('Months', 'الأشهر', 12)],
  ([goal, rate, monthsText]) => {
    const target = pos(goal)
    const months = intR(monthsText, 1, 1200)
    const r = between(number(rate), -99, 1000) / 100 / 12
    const payment = r === 0 ? target / months : (target * r) / ((1 + r) ** months - 1)
    return [
      `Monthly payment: ${money(payment)}`,
      `Total deposits: ${money(payment * months)}`,
      `Interest earned: ${money(target - payment * months)}`,
    ].join('\n')
  },
  'Monthly payment: 788.49\nTotal deposits: 9461.85\nInterest earned: 538.15',
)
def(
  1795, 'Straight-line depreciation calculator', 'حاسبة الإهلاك بطريقة القسط الثابت', 'business', 'accounting',
  [N('Asset cost', 'تكلفة الأصل', 50000), N('Salvage value', 'قيمة الخردة', 5000), I('Useful life (years)', 'العمر الإنتاجي (سنوات)', 5), I('Years elapsed', 'السنوات المنقضية', 2)],
  ([cost, salvage, lifeText, elapsedText]) => {
    const assetCost = pos(cost)
    const residual = nn(salvage)
    if (residual > assetCost)
      return invalid('Salvage value cannot exceed asset cost.', 'لا يمكن أن تتجاوز قيمة الخردة تكلفة الأصل.')
    const life = intR(lifeText, 1, 200)
    const elapsed = intR(elapsedText, 0, life)
    const annual = (assetCost - residual) / life
    return [
      `Annual depreciation: ${money(annual)}`,
      `Accumulated depreciation: ${money(annual * elapsed)}`,
      `Book value: ${money(assetCost - annual * elapsed)}`,
    ].join('\n')
  },
  'Annual depreciation: 9000.00\nAccumulated depreciation: 18000.00\nBook value: 32000.00',
)
def(
  1796, 'Double-declining balance depreciation calculator', 'حاسبة الإهلاك بطريقة الرصيد المتناقص المضاعف', 'business', 'accounting',
  [N('Asset cost', 'تكلفة الأصل', 50000), N('Salvage value', 'قيمة الخردة', 5000), I('Useful life (years)', 'العمر الإنتاجي (سنوات)', 5), I('Years elapsed', 'السنوات المنقضية', 2)],
  ([cost, salvage, lifeText, elapsedText]) => {
    const assetCost = pos(cost)
    const residual = nn(salvage)
    if (residual > assetCost)
      return invalid('Salvage value cannot exceed asset cost.', 'لا يمكن أن تتجاوز قيمة الخردة تكلفة الأصل.')
    const life = intR(lifeText, 1, 200)
    const elapsed = intR(elapsedText, 0, life)
    let book = assetCost
    for (let year = 0; year < elapsed; year++)
      book = Math.max(residual, book - book * (2 / life))
    return [
      `Depreciation rate: ${pc((2 / life) * 100)}`,
      `Accumulated depreciation: ${money(assetCost - book)}`,
      `Book value: ${money(book)}`,
    ].join('\n')
  },
  'Depreciation rate: 40%\nAccumulated depreciation: 32000.00\nBook value: 18000.00',
)
def(
  1797, 'Units-of-production depreciation calculator', 'حاسبة الإهلاك بطريقة وحدات الإنتاج', 'business', 'accounting',
  [N('Asset cost', 'تكلفة الأصل', 50000), N('Salvage value', 'قيمة الخردة', 5000), N('Total expected units', 'إجمالي الوحدات المتوقعة', 90000), N('Units produced so far', 'الوحدات المنتجة حتى الآن', 18000)],
  ([cost, salvage, totalUnits, produced]) => {
    const assetCost = pos(cost)
    const residual = nn(salvage)
    if (residual > assetCost)
      return invalid('Salvage value cannot exceed asset cost.', 'لا يمكن أن تتجاوز قيمة الخردة تكلفة الأصل.')
    const total = pos(totalUnits)
    const done = nn(produced)
    if (done > total)
      return invalid('Units produced cannot exceed total expected units.', 'لا يمكن أن تتجاوز الوحدات المنتجة إجمالي الوحدات المتوقعة.')
    const perUnit = (assetCost - residual) / total
    return [
      `Depreciation per unit: ${money(perUnit)}`,
      `Accumulated depreciation: ${money(perUnit * done)}`,
      `Book value: ${money(assetCost - perUnit * done)}`,
    ].join('\n')
  },
  'Depreciation per unit: 0.50\nAccumulated depreciation: 9000.00\nBook value: 41000.00',
)
def(
  1798, 'Economic order quantity calculator', 'حاسبة كمية الطلب الاقتصادية', 'business', 'inventory',
  [N('Annual demand (units)', 'الطلب السنوي (وحدات)', 10000), N('Cost per order', 'تكلفة كل طلب', 50), N('Holding cost per unit per year', 'تكلفة الاحتفاظ بالوحدة سنويًا', 2)],
  ([demand, orderCost, holding]) => {
    const annualDemand = pos(demand)
    const eoq = Math.sqrt((2 * annualDemand * pos(orderCost)) / pos(holding))
    const orderingCost = (annualDemand / eoq) * pos(orderCost)
    const holdingCost = (eoq / 2) * pos(holding)
    return [
      `Economic order quantity: ${f(eoq)} units`,
      `Orders per year: ${f(annualDemand / eoq)}`,
      `Annual ordering plus holding cost: ${money(orderingCost + holdingCost)}`,
    ].join('\n')
  },
  'Economic order quantity: 707.1067812 units\nOrders per year: 14.14213562\nAnnual ordering plus holding cost: 1414.21',
)
def(
  1799, 'Safety stock calculator', 'حاسبة مخزون الأمان', 'business', 'inventory',
  [N('Service-level Z score', 'درجة Z لمستوى الخدمة', 1.65), N('Standard deviation of daily demand', 'الانحراف المعياري للطلب اليومي', 10), N('Lead time (days)', 'مهلة التوريد (أيام)', 9)],
  ([z, sigma, leadTime]) => {
    const safety = nn(z) * nn(sigma) * Math.sqrt(pos(leadTime))
    return `Safety stock: ${f(safety)} units\nRounded up: ${Math.ceil(safety)} units`
  },
  'Safety stock: 49.5 units\nRounded up: 50 units',
)
def(
  1800, 'Earned value project performance calculator', 'حاسبة أداء المشروع بالقيمة المكتسبة', 'business', 'project management',
  [N('Planned value (PV)', 'القيمة المخططة (PV)', 40000), N('Earned value (EV)', 'القيمة المكتسبة (EV)', 45000), N('Actual cost (AC)', 'التكلفة الفعلية (AC)', 50000), N('Budget at completion (BAC)', 'الميزانية عند الإتمام (BAC)', 100000)],
  ([pvText, evText, acText, bacText]) => {
    const pv = pos(pvText)
    const ev = nn(evText)
    const ac = pos(acText)
    const bac = pos(bacText)
    const cpi = ev / ac
    if (cpi === 0) return invalid('Earned value must be above zero to forecast cost.', 'يجب أن تكون القيمة المكتسبة أكبر من صفر للتنبؤ بالتكلفة.')
    const eac = bac / cpi
    return [
      `Cost variance: ${money(ev - ac)}`,
      `Schedule variance: ${money(ev - pv)}`,
      `Cost performance index: ${f(cpi)}`,
      `Schedule performance index: ${f(ev / pv)}`,
      `Estimate at completion: ${money(eac)}`,
      `Estimate to complete: ${money(eac - ac)}`,
      `Variance at completion: ${money(bac - eac)}`,
    ].join('\n')
  },
  'Cost variance: -5000.00\nSchedule variance: 5000.00\nCost performance index: 0.9\nSchedule performance index: 1.125\nEstimate at completion: 111111.11\nEstimate to complete: 61111.11\nVariance at completion: -11111.11',
)

export const catalog = entries.map((entry) => entry.catalog)
export const operations = entries.map((entry) => entry.op)
