import 'reflect-metadata'
import { PublicKey, X509Certificate } from '@peculiar/x509'
import ipaddr from 'ipaddr.js'
import { confusables, rectifyConfusion } from 'unicode-confusables'
import { parse } from 'protobufjs'
import { certificate } from './public-data/certificate'
import ports from './public-data/iana-ports.json'
import {
  asJson,
  between,
  block,
  choice,
  decimal,
  files,
  invalid,
  itemList,
  operation,
  pair,
  text,
  type FieldSpec,
  type Operation,
  type Output,
} from './model'

const p = pair
const f = (a: string, b: string, s: string) => text(p(a, b), s)
const b = (a: string, b: string, s: string, empty = false) => block(p(a, b), s, empty)
const n = (a: string, b: string, s: number) => decimal(p(a, b), s, true)
const info = (
  id: number,
  ar: string,
  category: Operation['category'],
  fields: FieldSpec[],
  run: Parameters<typeof operation>[4],
  expected: Operation['expected'],
  description?: Operation['description'],
) => operation(id, ar, category, fields, run, expected, description)
const pem = b('PEM or Base64 X.509 certificate', 'شهادة X.509 بصيغة PEM أو Base64', certificate)
function certData(raw: string | ArrayBuffer) {
  if (typeof raw === 'string' && raw.length > 50000) invalid()
  const x = new X509Certificate(raw)
  return x
}
async function fingerprint(key: PublicKey) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', key.rawData))]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join(':')
}
const base64 = (bytes: Uint8Array) => btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join(''))
const bytes = (value: string) => Uint8Array.from(atob(value), (x) => x.charCodeAt(0))
function mul(a: number, b: number) {
  let result = 0
  for (let i = 0; i < 8; i++) {
    if (b & 1) result ^= a
    a = (a << 1) ^ (a & 128 ? 0x11b : 0)
    b >>= 1
  }
  return result
}
function inverse(x: number) {
  if (!x) invalid()
  let result = 1
  for (let p = 254; p; p >>= 1) {
    if (p & 1) result = mul(result, x)
    x = mul(x, x)
  }
  return result
}
async function hash(value: Uint8Array<ArrayBuffer>) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', value))]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')
}
async function splitSecret(source: string, k: number, n: number) {
  const data = new TextEncoder().encode(source)
  if (!data.length || data.length > 5000 || k > n) invalid()
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    id = base64(salt)
  // Check reconstruction with a random checksum that is secret-shared along with the input.
  const etag = Uint8Array.from((await hash(new Uint8Array([...salt, ...data]))).match(/../g)!, (x) => parseInt(x, 16))
  const input = new Uint8Array([...etag, ...data])
  const shares = Array.from({ length: n }, () => new Uint8Array(input.length))
  const coefficients = crypto.getRandomValues(new Uint8Array(input.length * (k - 1)))
  for (let pos = 0; pos < input.length; pos++)
    for (let x = 1; x <= n; x++) {
      let y = input[pos],
        power = 1
      for (let j = 0; j < k - 1; j++) {
        power = mul(power, x)
        y ^= mul(power, coefficients[pos * (k - 1) + j])
      }
      shares[x - 1][pos] = y
    }
  return shares.map((part, i) => 'OKSS1:' + k + ':' + (i + 1) + ':' + id + ':' + base64(part)).join('\n')
}
async function joinSecret(source: string) {
  const groups = itemList(source).map((row) => {
    const match = /^OKSS1:(\d{1,2}):(\d{1,2}):([A-Za-z0-9+/=]{24}):([A-Za-z0-9+/=]{40,11000})$/.exec(row)
    if (!match) invalid('Use shares in the Open Kit OKSS1 format.', 'استخدم حصصًا بصيغة OKSS1 من Open Kit.')
    return {
      k: between(Number(match[1]), 2, 12),
      x: between(Number(match[2]), 1, 12),
      id: match[3],
      data: bytes(match[4]),
    }
  })
  const first = groups[0]
  if (
    !first ||
    groups.length < first.k ||
    groups.length > 12 ||
    groups.some((o) => o.id !== first.id || o.k !== first.k || o.data.length !== first.data.length) ||
    new Set(groups.map((o) => o.x)).size !== groups.length
  )
    invalid(
      'Use distinct shares from the same set with the required threshold.',
      'استخدم حصصًا فريدة من المجموعة نفسها مع بلوغ الحد المطلوب.',
    )
  const distinct = groups.slice(0, first.k)
  const polys = distinct.map(({ x }) =>
    distinct.filter((o) => o.x !== x).reduce((q, { x: j }) => mul(q, mul(j, inverse(x ^ j))), 1),
  )
  const reconstructed = new Uint8Array(first.data.length)
  for (let pos = 0; pos < reconstructed.length; pos++)
    for (let i = 0; i < distinct.length; i++) reconstructed[pos] ^= mul(distinct[i].data[pos], polys[i])
  const content = reconstructed.slice(32),
    expected = [...reconstructed.subarray(0, 32)].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (expected !== (await hash(new Uint8Array([...bytes(first.id), ...content]))))
    invalid('The supplied shares failed the integrity check.', 'لم تجتز الحصص المقدمة فحص السلامة.')
  return new TextDecoder('utf-8', { fatal: true }).decode(content)
}
const certificateFiles = files(p('PEM or DER certificate files', 'ملفات شهادة PEM أو DER'), '.pem,.crt,.cer,.der', true)
const name = (v: string) =>
  v === '@' ||
  v === '.' ||
  (/^(?:\*\.)?(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)*[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.?$/i.test(v) &&
    v.length <= 253)
const dnsSample =
  '$ORIGIN example.org.\n$TTL 3600\n@ IN A 192.0.2.42\nwww IN CNAME @\n@ IN MX 10 mail\nmail IN AAAA 2001:db8::2'
function zoneChecks(source: string) {
  const diagnostics: string[] = [],
    lines = source.split(/\r?\n/)
  let record = 0,
    owner = '',
    pending = '',
    first = 0,
    depth = 0
  const canonical = (absolute: string) => absolute.toLowerCase().replace(/\.$/, '')
  let origin = ''
  const resolve = (v: string) =>
    v === '@' ? origin : v.endsWith('.') ? canonical(v) : canonical(origin ? v + '.' + origin : v)
  const byHost = new Map<string, Set<string>>()
  const add = (row: number, msg: string) => diagnostics.push('Line ' + row + ': ' + msg)
  function inspect(value: string, number: number) {
    const tokens = value.trim().match(/"(?:\\.|[^"\\])*"|[^\s]+/g) ?? []
    if (!tokens.length) return
    const type = (tokens[0] || '').toUpperCase()
    if (type === '$ORIGIN' || type === '$TTL') {
      if (
        tokens.length !== 2 ||
        (type === '$ORIGIN' ? !name(tokens[1]) || !tokens[1].endsWith('.') : !/^\d+[smhdw]?$/i.test(tokens[1]))
      )
        add(number, 'Invalid ' + type + ' directive')
      else if (type === '$ORIGIN') origin = canonical(tokens[1])
      return
    }
    if (type.startsWith('$')) {
      add(number, 'Unsupported zone directive')
      return
    }
    if (!/^\s/.test(value)) owner = tokens.shift() ?? ''
    if (!name(owner)) add(number, 'Invalid or missing owner name')
    while (tokens[0] && /^(?:IN|\d+[smhdw]?)$/i.test(tokens[0])) tokens.shift()
    const kind = tokens.shift()?.toUpperCase() ?? ''
    const known = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA', 'SRV', 'PTR', 'DS', 'DNSKEY', 'TLSA', 'SSHFP']
    if (!known.includes(kind)) {
      add(number, 'Unsupported or missing record type')
      return
    }
    if (!tokens.length) {
      add(number, 'Missing record data')
      return
    }
    if (kind === 'A' || kind === 'AAAA') {
      const ip = tokens[0] || ''
      if (tokens.length !== 1 || !ipaddr.isValid(ip) || ipaddr.parse(ip).kind() !== (kind === 'A' ? 'ipv4' : 'ipv6'))
        add(number, 'Invalid ' + kind + ' address')
    } else if (['CNAME', 'NS', 'PTR'].includes(kind) && (tokens.length !== 1 || !name(tokens[0])))
      add(number, 'Invalid target name')
    else if (
      kind === 'MX' &&
      (tokens.length !== 2 || !/^\d+$/.test(tokens[0]) || Number(tokens[0]) > 65535 || !name(tokens[1]))
    )
      add(number, 'Invalid MX preference or target')
    else if (
      kind === 'SRV' &&
      (tokens.length !== 4 || tokens.slice(0, 3).some((v) => !/^\d+$/.test(v) || Number(v) > 65535) || !name(tokens[3]))
    )
      add(number, 'Invalid SRV priority, weight, port or target')
    else if (
      kind === 'SOA' &&
      (tokens.length !== 7 ||
        !name(tokens[0]) ||
        !name(tokens[1]) ||
        tokens.slice(2).some((x) => !/^\d+[smhdw]?$/i.test(x)))
    )
      add(number, 'Invalid SOA fields')
    else if (kind === 'TXT' && tokens.some((v) => !v.startsWith('"') || !v.endsWith('"')))
      add(number, 'TXT values need quotes')
    else if (
      kind === 'CAA' &&
      (tokens.length !== 3 || !/^\d+$/.test(tokens[0]) || Number(tokens[0]) > 255 || !/^[a-z0-9-]+$/i.test(tokens[1]))
    )
      add(number, 'Invalid CAA flags or tag')
    const head = resolve(owner)
    if (!byHost.has(head)) byHost.set(head, new Set())
    const seen = byHost.get(head)!
    if ((kind === 'CNAME' && seen.size) || seen.has('CNAME'))
      add(number, 'CNAME may not coexist with another record at that owner')
    seen.add(kind)
    record++
  }
  for (const [i, line] of lines.entries()) {
    if (i > 3000 || diagnostics.length > 100) break
    const processed: string[] = line.match(/"(?:\\.|[^"\\])*"|[^";]+|;/g) ?? []
    const comment = processed.indexOf(';')
    const data = (comment >= 0 ? processed.slice(0, comment) : processed).join('')
    if (!data.trim()) continue
    const unquoted = data.replace(/"(?:\\.|[^"\\])*"/g, '')
    if (!pending) first = i + 1
    depth += (unquoted.match(/\(/g)?.length ?? 0) - (unquoted.match(/\)/g)?.length ?? 0)
    pending += (pending ? ' ' : '') + data.replace(/"(?:\\.|[^"\\])*"|[()]/g, (m) => (m === '(' || m === ')' ? ' ' : m))
    if (depth < 0) {
      add(i + 1, 'Unmatched parenthesis')
      depth = 0
      pending = ''
    } else if (!depth) {
      inspect(pending, first)
      pending = ''
    }
  }
  if (depth) add(first, 'Unclosed record group')
  return diagnostics.length ? diagnostics.join('\n') : record + ' records · no issues in checked fields'
}
const protocol = choice(p('Transport protocol', 'بروتوكول النقل'), [
  ['both', 'TCP and UDP', 'TCP وUDP'],
  ['tcp', 'TCP', 'TCP'],
  ['udp', 'UDP', 'UDP'],
])
const byPort = ports as [number, number, string, string, string][]
const sampleProto = 'syntax = "proto3";\npackage openkit;\nmessage Sample { string name = 1; int32 count = 2; }'
export const operations: Operation[] = [
  info(
    237,
    'فك ترميز شهادة TLS بصيغة X.509',
    'privacy',
    [pem],
    async ([source]) => {
      const x = certData(source)
      return asJson({
        subject: x.subject,
        issuer: x.issuer,
        serial: x.serialNumber,
        validFrom: x.notBefore.toISOString(),
        validUntil: x.notAfter.toISOString(),
        signature: x.signatureAlgorithm.name,
        publicKeyAlgorithm: x.publicKey.algorithm.name,
        spkiSha256: await fingerprint(x.publicKey),
        extensions: x.extensions.map((e) => ({ oid: e.type, critical: e.critical })),
      })
    },
    /"subject": "CN=Open Kit Fixture"/,
  ),
  {
    number: 238,
    arabic: 'عرض علاقات شهادات TLS من ملفات محلية',
    category: 'privacy',
    fields: [certificateFiles],
    expected: /"subject": "CN=Open Kit Fixture"/,
    prepare: () => [[new File([certificate], 'sample.pem')]],
    run: async ([files]) => {
      if (!Array.isArray(files) || files.length > 15) invalid()
      const pile: X509Certificate[] = []
      for (const file of files) {
        if (file.size > 160000) invalid()
        const buffer = await file.arrayBuffer(),
          text = new TextDecoder().decode(buffer)
        const parts = text.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g)
        if (parts && parts.length > 15) invalid()
        if (parts) pile.push(...parts.map(certData))
        else pile.push(certData(buffer))
      }
      if (pile.length > 25) invalid()
      const rows = await Promise.all(
        pile.map(async (cert, index) => {
          const matches = await Promise.all(
            pile.map(async (parent, ix) => {
              if (cert.issuer !== parent.subject) return null
              try {
                return (await cert.verify({ publicKey: parent.publicKey, signatureOnly: true })) ? ix + 1 : null
              } catch {
                return null
              }
            }),
          )
          return {
            index: index + 1,
            subject: cert.subject,
            issuer: cert.issuer,
            validFrom: cert.notBefore.toISOString(),
            validUntil: cert.notAfter.toISOString(),
            suppliedSignatureMatches: matches.filter((x) => x !== null),
          }
        }),
      )
      return asJson({ certificates: rows, systemTrustChecked: false })
    },
    description: p(
      'Inspect supplied certificates and check parent signatures among them. Trust-store validation and revocation checks are excluded.',
      'افحص الشهادات المقدمة وتوقيعاتها ضمن المجموعة. لا يُفحص مخزن الثقة أو إلغاء الشهادة.',
    ),
  },
  info(
    239,
    'حساب بصمة SHA-256 للمفتاح العام',
    'privacy',
    [b('PEM public key or X.509 certificate', 'مفتاح عام أو شهادة X.509 بصيغة PEM', certificate)],
    async ([value]) => {
      if (value.length > 50000 || value.includes('PRIVATE KEY'))
        invalid('Use a public key or certificate only.', 'استخدم مفتاحًا عامًا أو شهادة فقط.')
      const key = value.includes('BEGIN CERTIFICATE') ? certData(value).publicKey : new PublicKey(value)
      return 'SHA-256 SPKI: ' + (await fingerprint(key))
    },
    /^SHA-256 SPKI: (?:[0-9a-f]{2}:){31}[0-9a-f]{2}$/,
  ),
  {
    ...info(
      250,
      'تقسيم سر إلى حصص وإعادة تجميعه',
      'privacy',
      [
        choice(p('Action', 'الإجراء'), [
          ['split', 'Split secret', 'قسّم السر'],
          ['join', 'Reassemble shares', 'أعد تجميع الحصص'],
        ]),
        b('Secret text or shares, one per line', 'نص السر أو الحصص، حصة لكل سطر', 'Open Kit private example'),
        n('Threshold when splitting', 'الحد الأدنى للحصص عند التقسيم', 2),
        n('Total shares when splitting', 'إجمالي الحصص عند التقسيم', 3),
      ],
      ([mode, source, k, n]) =>
        mode === 'join'
          ? joinSecret(source)
          : splitSecret(source, between(Number(k), 2, 12), between(Number(n), 2, 12)),
      /^OKSS1:2:1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+\nOKSS1:2:2:/,
      p(
        'Split text with a Shamir threshold scheme over GF(256). Use this for your own data and store shares separately.',
        'قسّم النص باستخدام مخطط شامير على GF(256). استخدمه لبياناتك واحفظ الحصص منفصلة.',
      ),
    ),
    verify: async ({ text }) => {
      if ((await joinSecret(text!.split('\n').slice(1).join('\n'))) !== 'Open Kit private example')
        throw new Error('Secret reconstruction was not exact')
    },
  },
  info(
    275,
    'كشف محارف Unicode المتشابهة بصريًا',
    'text',
    [b('Text to inspect', 'النص المراد فحصه', 'pаypal')],
    ([value]) => {
      if (value.length > 35000) invalid()
      const lines = confusables(value).flatMap((item, i) =>
        item.similarTo
          ? [
              i +
                1 +
                '\t' +
                item.point +
                '\tU+' +
                item.point.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0') +
                ' → ' +
                item.similarTo,
            ]
          : [],
      )
      return (
        'Skeleton: ' +
        rectifyConfusion(value) +
        (lines.length ? '\n' + lines.slice(0, 1000).join('\n') : '\nNo lookalike mappings found.')
      )
    },
    /^Skeleton: paypal\n2\tа\tU\+0430 → a/,
  ),
  info(
    350,
    'عرض بنية مخطط Protocol Buffers النصي',
    'developer',
    [b('Protocol Buffers .proto source', 'مصدر Protocol Buffers .proto', sampleProto)],
    ([value]) => {
      if (value.length > 80000) invalid()
      const result = parse(value, { keepCase: true })
      return asJson({
        syntax: /\bsyntax\s*=\s*["']([^"']+)/.exec(value)?.[1],
        package: result.package,
        imports: result.imports ?? [],
        definitions: result.root.toJSON().nested,
      })
    },
    /"type": "string"/,
    p(
      'Parse .proto messages, enums and fields locally. Imports are listed and are never fetched.',
      'حلل رسائل .proto والتعدادات والحقول محليًا. تُعرض الواردات دون جلبها.',
    ),
  ),
  info(
    461,
    'فحص صيغة ملف منطقة DNS',
    'networking',
    [b('DNS zone text', 'نص منطقة DNS', dnsSample)],
    ([value]) => zoneChecks(value),
    '4 records · no issues in checked fields',
    p(
      'Check common BIND zone-file record syntax, address families, and CNAME conflicts from pasted text.',
      'تحقق من صيغة سجلات BIND الشائعة وعائلات العناوين وتعارضات CNAME من النص المدخل.',
    ),
  ),
  info(
    468,
    'مرجع منافذ TCP وUDP المحلي',
    'networking',
    [f('Port number or service name', 'رقم المنفذ أو اسم الخدمة', '443'), protocol],
    ([value, protocol]) => {
      const q = value.trim().toLowerCase()
      if (!/^(?:[0-9]{1,5}|[a-z0-9][a-z0-9_-]{0,34})$/.test(q)) invalid()
      const n = /^\d+$/.test(q) ? between(Number(q), 0, 65535) : null
      const rows = byPort.filter(
        ([from, to, proto, service]) =>
          (protocol === 'both' || proto === protocol) &&
          (n === null ? service.toLowerCase() === q : from <= n && to >= n),
      )
      return (
        rows
          .map(
            ([a, b, proto, s, desc]) =>
              (a === b ? a : a + '–' + b) + '/' + proto + ' · ' + (s || '—') + (desc ? ' · ' + desc : ''),
          )
          .join('\n') || 'No matching IANA assignment in this snapshot.'
      )
    },
    /^443\/tcp · https/i,
    p(
      'Search TCP or UDP assignments in a bundled snapshot of the IANA Service Name and Transport Protocol Port Number Registry.',
      'ابحث في تعيينات TCP وUDP من نسخة محلية لسجل أسماء الخدمات وأرقام المنافذ لدى IANA.',
    ),
  ),
]
