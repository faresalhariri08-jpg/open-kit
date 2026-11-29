import { type Element, XMLSerializer } from '@xmldom/xmldom'
import exifr from 'exifr'
import { day, dayMs, absolute, distance, longitudes } from './calendar'
import { direct, safeXml } from './publishing'
import {
  asJson,
  between,
  block,
  date,
  decimal,
  escapeMarkup,
  files,
  format,
  integer,
  invalid,
  itemList,
  number,
  operation,
  outputFile,
  pair,
  svg,
  text,
  type Operation,
} from './model'

const p = pair
const f = (a: string, b: string, s: string) => text(p(a, b), s)
const b = (a: string, b: string, s: string) => block(p(a, b), s)
const n = (a: string, b: string, s: number, whole = false) => decimal(p(a, b), s, whole)
const gpxExample =
  '<gpx version="1.1" creator="Open Kit" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Route</name><trkseg><trkpt lat="24.7" lon="46.7"><ele>540</ele><time>2026-01-01T09:00:00Z</time></trkpt><trkpt lat="24.71" lon="46.71"><ele>550</ele><time>2026-01-01T09:10:00Z</time></trkpt><trkpt lat="24.72" lon="46.72"><ele>545</ele><time>2026-01-01T09:20:00Z</time></trkpt></trkseg></trk></gpx>'
const gpxField = b('GPX XML source', 'مصدر GPX XML', gpxExample)
const sampleGeo = '{"type":"LineString","coordinates":[[46.7,24.7],[46.71,24.72],[46.73,24.71]]}'
type Pos = [number, number]
type Draw = { kind: 'point' | 'line' | 'polygon'; points: Pos[] }
function position(value: unknown): Pos {
  if (!Array.isArray(value) || value.length < 2 || typeof value[0] !== 'number' || typeof value[1] !== 'number')
    invalid()
  return [between(value[0], -180, 180), between(value[1], -90, 90)]
}
function finiteList(value: unknown): unknown[] {
  if (!Array.isArray(value) || !value.length || value.length > 10000) invalid()
  return value
}
function geoShapes(value: unknown) {
  const output: Draw[] = []
  let count = 0
  function add(kind: Draw['kind'], coords: unknown[]) {
    count += coords.length
    if (count > 14000 || coords.length < (kind === 'point' ? 1 : kind === 'line' ? 2 : 4))
      invalid('Use valid geometry and up to 14,000 positions.', 'استخدم أشكالاً هندسية صالحة وحتى ١٤ ألف موضع.')
    output.push({ kind, points: coords.map(position) })
  }
  function parse(value: unknown, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 16) invalid()
    const { type, coordinates, features, geometry, geometries } = value as Record<string, unknown>
    if (type === 'Feature') {
      if (geometry) parse(geometry, depth + 1)
      return
    }
    if (type === 'FeatureCollection' || type === 'GeometryCollection') {
      finiteList(type === 'FeatureCollection' ? features : geometries).forEach((g) => parse(g, depth + 1))
      return
    }
    if (type === 'Point') add('point', [coordinates])
    else if (type === 'MultiPoint') add('point', finiteList(coordinates))
    else if (type === 'LineString') add('line', finiteList(coordinates))
    else if (type === 'MultiLineString') finiteList(coordinates).forEach((g) => add('line', finiteList(g)))
    else if (type === 'Polygon') finiteList(coordinates).forEach((g) => add('polygon', finiteList(g)))
    else if (type === 'MultiPolygon')
      finiteList(coordinates).forEach((poly) => finiteList(poly).forEach((g) => add('polygon', finiteList(g))))
    else invalid('Use a GeoJSON geometry or feature collection.', 'استخدم شكلاً أو مجموعة معالم GeoJSON.')
  }
  parse(value)
  if (!output.length) invalid()
  return { output, count }
}
function mapPreview(layers: Draw[], name: string, label: string) {
  const vectors = layers.flatMap((l) => l.points)
  if (!vectors.length) invalid()
  const left = Math.min(...vectors.map((p) => p[0])),
    right = Math.max(...vectors.map((p) => p[0]))
  const top = Math.max(...vectors.map((p) => p[1])),
    bottom = Math.min(...vectors.map((p) => p[1]))
  const w = 780,
    h = 460,
    padding = 38,
    c = Math.max(0.02, Math.cos(((top + bottom) * Math.PI) / 360))
  const scale = Math.min(
    (w - padding * 2) / Math.max(1e-6, (right - left) * c),
    (h - padding * 2) / Math.max(1e-6, top - bottom),
  )
  const project = ([a, b]: Pos) => [
    w / 2 + (a - (left + right) / 2) * c * scale,
    h / 2 - (b - (top + bottom) / 2) * scale,
  ]
  const line = layers
    .map((l) => {
      const points = l.points.map(project)
      if (l.kind === 'point')
        return points
          .map(([x, y]) => '<circle cx="' + format(x, 7) + '" cy="' + format(y, 7) + '" r="3" fill="#e6a0be"/>')
          .join('')
      const path = points.map(([x, y]) => format(x, 7) + ',' + format(y, 7)).join(' ')
      return (
        '<' +
        (l.kind === 'line' ? 'polyline' : 'polygon') +
        ' points="' +
        path +
        '" fill="' +
        (l.kind === 'line' ? 'none' : '#6a3b56') +
        '" stroke="#d49bb7" stroke-width="2"/>'
      )
    })
    .join('')
  const details =
    'N ↑  ·  ' +
    format(left, 7) +
    '° to ' +
    format(right, 7) +
    '° lon  ·  ' +
    format(bottom, 7) +
    '° to ' +
    format(top, 7) +
    '° lat'
  const desc =
    '<rect width="100%" height="100%" fill="#251f2b"/><rect x="20" y="20" width="740" height="414" fill="none" stroke="#55475b"/>' +
    '<text x="22" y="451" fill="#e1cbd7" font-size="12">' +
    escapeMarkup(details) +
    '</text>'
  return { ...svg(desc + line, w, h, name + '.svg'), text: label }
}
type Point = { xy: Pos; ele?: number; time?: number; node: Element }
function childText(el: Element, name: string) {
  return direct(el, name)[0]?.textContent?.trim() || ''
}
function routeData(value: string) {
  const doc = safeXml(value),
    root = doc.documentElement!
  if (root.localName !== 'gpx') invalid('Use a GPX XML document.', 'استخدم مستند GPX XML.')
  const serialize = new XMLSerializer()
  const found = [
    ...direct(root, 'trk').flatMap((t) => direct(t, 'trkseg').map((s) => direct(s, 'trkpt'))),
    ...direct(root, 'rte').map((r) => direct(r, 'rtept')),
  ]
  if (!found.length || found.length > 250 || found.reduce((size, row) => size + row.length, 0) > 14000)
    invalid('Use a GPX file with up to 14,000 track or route points.', 'استخدم ملف GPX حتى ١٤ ألف نقطة مسار.')
  const points = found
    .filter((row) => row.length)
    .map((row) =>
      row.map((node): Point => {
        const lat = node.getAttribute('lat'),
          lon = node.getAttribute('lon')
        if (!lat || !lon) invalid()
        const [a, b] = longitudes([number(lat), number(lon)])
        const height = childText(node, 'ele'),
          time = childText(node, 'time')
        return { xy: [b, a], ele: height ? number(height) : undefined, time: time ? absolute(time) : undefined, node }
      }),
    )
  return { points, serialize }
}
const toLat = ([lon, lat]: Pos) => [lat, lon]
function dist(a: Point, b: Point) {
  return distance(toLat(a.xy), toLat(b.xy))
}
function zone(value: string, input: number) {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: value,
      dateStyle: 'short',
      timeStyle: 'short',
      hourCycle: 'h23',
    }).format(input)
  } catch {
    return invalid('Choose to use valid IANA zone IDs like Asia/Riyadh.', 'استخدم معرّفات مناطق IANA مثل Asia/Riyadh.')
  }
}
function zoneOffset(time: number, value: string) {
  const result =
    new Intl.DateTimeFormat('en-US', { timeZone: value, timeZoneName: 'longOffset' })
      .formatToParts(time)
      .find((p) => p.type === 'timeZoneName')?.value ?? ''
  if (result === 'GMT') return 0
  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(result)
  if (!match) invalid()
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]))
}
const rad = Math.PI / 180
function sun(input: string, a: string, b: string) {
  const utc = day(input),
    ny = new Date(utc).getUTCFullYear(),
    yearLength = (Date.UTC(ny + 1, 0, 1) - Date.UTC(ny, 0, 1)) / dayMs
  const index = (utc - Date.UTC(ny, 0, 1)) / dayMs
  // NOAA General Solar Position Calculations, fractional year evaluated near noon.
  const g = (2 * Math.PI * index) / yearLength
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g))
  const dec =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g)
  const lat = between(number(a), -89.999, 89.999) * rad,
    lon = between(number(b), -180, 180)
  const cosine = Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)
  if (cosine < -1) return 'Sun above the horizon all day.'
  if (cosine > 1) return 'Sun below the horizon all day.'
  const direction = Math.acos(cosine) / rad,
    noon = 720 - 4 * lon - equation
  const formatTime = (mins: number) =>
    new Date(utc + Math.round(mins) * 60_000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
  return (
    'Sunrise: ' +
    formatTime(noon - 4 * direction) +
    '\nSolar noon: ' +
    formatTime(noon) +
    '\nSunset: ' +
    formatTime(noon + 4 * direction)
  )
}
const kml =
  '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Office</name><Point><coordinates>46.7,24.7,540</coordinates></Point></Placemark></Document></kml>'
function kmlFeatures(source: string) {
  const doc = safeXml(source).documentElement!
  if (doc.localName !== 'kml') invalid()
  const places = Array.from(doc.getElementsByTagNameNS('*', 'Placemark'))
  if (!places.length || places.length > 250) invalid()
  const coords = (node: Element) =>
    itemList(childText(node, 'coordinates').replace(/\s+/g, '\n')).map((row) => {
      const values = row.split(',').map(number)
      const check = position(values)
      return values.length === 3 ? [...check, values[2]] : check
    })
  function shape(node: Element): { type: string; coordinates?: unknown; geometries?: unknown[] } | null {
    if (node.localName === 'Point') {
      const values = coords(node)
      if (values.length !== 1) invalid()
      return { type: 'Point', coordinates: values[0] }
    } else if (node.localName === 'LineString') {
      const values = coords(node)
      if (values.length < 2) invalid()
      return { type: 'LineString', coordinates: values }
    } else if (node.localName === 'Polygon') {
      const rings = [...direct(node, 'outerBoundaryIs'), ...direct(node, 'innerBoundaryIs')]
        .map((r) => direct(r, 'LinearRing')[0])
        .filter(Boolean)
        .map(coords)
      if (!rings.length || rings.some((v) => v.length < 4 || v[0][0] !== v.at(-1)![0] || v[0][1] !== v.at(-1)![1]))
        invalid()
      return { type: 'Polygon', coordinates: rings }
    } else if (node.localName === 'MultiGeometry') {
      const geometries = Array.from(node.childNodes)
        .filter((n): n is Element => n.nodeType === 1)
        .map(shape)
        .filter(Boolean)
      if (geometries.length) return { type: 'GeometryCollection', geometries }
    }
    return null
  }
  return places.flatMap((place) => {
    const geo = Array.from(place.childNodes)
      .filter((n): n is Element => n.nodeType === 1)
      .map(shape)
      .find(Boolean)
    return geo
      ? [
          {
            type: 'Feature',
            properties: { name: childText(place, 'name'), description: childText(place, 'description') },
            geometry: geo,
          },
        ]
      : []
  })
}
const jpg = files(p('JPEG photos with capture times', 'صور JPEG بطوابع وقت التصوير'), '.jpg,.jpeg', true)
export const operations: Operation[] = [
  operation(
    830,
    'معاينة خريطة GeoJSON الموردة',
    'general',
    [b('GeoJSON', 'بيانات GeoJSON', sampleGeo)],
    ([value]) => {
      const data = geoShapes(JSON.parse(value))
      return mapPreview(data.output, 'geojson-map', data.count + ' positions')
    },
    '3 positions',
    p(
      'Draw supplied GeoJSON shapes on a local coordinate plot without external map tiles. Large areas and antimeridian paths may be distorted.',
      'ارسم أشكال GeoJSON على مخطط إحداثيات محلي دون خرائط خارجية. قد تتشوه المساحات الكبيرة وخطوط عبور خط التاريخ.',
    ),
  ),
  operation(
    831,
    'عرض مسار GPX كخريطة محلية',
    'general',
    [gpxField],
    ([value]) => {
      const { points } = routeData(value)
      const layers = points.map((segment) => ({
        kind: segment.length === 1 ? ('point' as const) : ('line' as const),
        points: segment.map((p) => p.xy),
      }))
      return mapPreview(layers, 'gpx-route', points.reduce((total, list) => total + list.length, 0) + ' route points')
    },
    '3 route points',
  ),
  operation(
    832,
    'تلخيص مسافة مسار GPX وارتفاعه',
    'general',
    [gpxField],
    ([value]) => {
      const { points } = routeData(value)
      let length = 0,
        up = 0,
        down = 0,
        time = 0
      for (const route of points)
        for (let i = 1; i < route.length; i++) {
          const left = route[i - 1],
            right = route[i]
          length += dist(left, right)
          if (left.ele !== undefined && right.ele !== undefined) {
            up += Math.max(0, right.ele - left.ele)
            down += Math.max(0, left.ele - right.ele)
          }
          if (left.time !== undefined && right.time !== undefined) time += Math.max(0, right.time - left.time)
        }
      return (
        'Distance: ' +
        format(length, 7) +
        ' km\nAscent: ' +
        format(up) +
        ' m\nDescent: ' +
        format(down) +
        ' m\nTimed segments: ' +
        format(time / 60000) +
        ' min'
      )
    },
    /^Distance: 3\.\d+ km\nAscent: 10 m\nDescent: 5 m\nTimed segments: 20 min$/,
  ),
  operation(
    833,
    'تقسيم ملف GPX إلى أجزاء متتابعة',
    'general',
    [gpxField, n('Maximum track points per file', 'أقصى عدد نقاط مسار في الملف', 2, true)],
    ([value, max]) => {
      const { points, serialize } = routeData(value),
        chunk = between(integer(max), 2, 10000)
      const parts = points.flatMap((segment) =>
        Array.from({ length: Math.ceil(segment.length / chunk) }, (_, i) => segment.slice(i * chunk, (i + 1) * chunk)),
      )
      if (parts.length > 60) invalid()
      const downloads = parts.map((part, i) => {
        const contents = part
          .map((p) => {
            const el = p.node.cloneNode(true) as Element
            if (el.localName === 'trkpt') return serialize.serializeToString(el)
            const attrs = ' lat="' + escapeMarkup(String(p.xy[1])) + '" lon="' + escapeMarkup(String(p.xy[0])) + '"'
            return (
              '<trkpt' +
              attrs +
              '>' +
              Array.from(el.childNodes)
                .map((node) => serialize.serializeToString(node))
                .join('') +
              '</trkpt>'
            )
          })
          .join('')
        return {
          blob: new Blob(
            [
              '<?xml version="1.0"?><gpx version="1.1" creator="Open Kit" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>' +
                contents +
                '</trkseg></trk></gpx>',
            ],
            { type: 'application/gpx+xml' },
          ),
          name: 'track-part-' + (i + 1) + '.gpx',
        }
      })
      return { text: parts.length + ' GPX files', downloads }
    },
    '2 GPX files',
  ),
  operation(
    835,
    'تحويل أماكن KML إلى GeoJSON',
    'general',
    [b('KML XML source', 'مصدر KML XML', kml)],
    ([value]) => {
      const data = { type: 'FeatureCollection', features: kmlFeatures(value) }
      geoShapes(data)
      return outputFile(asJson(data), 'converted.geojson', 'application/geo+json')
    },
    /"name": "Office"/,
  ),
  operation(
    839,
    'تقدير الشروق والغروب دون اتصال',
    'general',
    [
      date(p('Date at the location', 'تاريخ الموقع'), '2026-06-21'),
      n('Latitude', 'خط العرض', 24.7),
      n('Longitude east', 'خط الطول شرقًا', 46.7),
    ],
    ([d, a, b]) => sun(d, a, b),
    /^Sunrise: 2026-06-21 02:\d\d UTC\nSolar noon: 2026-06-21 08:\d\d UTC\nSunset: 2026-06-21 15:\d\d UTC$/,
    p(
      'Estimate sunrise, solar noon and sunset in UTC using NOAA’s approximate equations. The result excludes terrain and local weather.',
      'قدّر الشروق والظهر الشمسي والغروب بتوقيت UTC وفق معادلات NOAA التقريبية دون تأثير التضاريس والطقس.',
    ),
  ),
  operation(
    847,
    'حساب أثر تغير المنطقة الزمنية ووقت الوصول',
    'general',
    [
      f('Departure time with UTC offset', 'وقت المغادرة مع فرق UTC', '2026-06-10T09:00:00+03:00'),
      f('Departure time zone', 'منطقة توقيت المغادرة', 'Asia/Riyadh'),
      f('Arrival time zone', 'منطقة توقيت الوصول', 'Europe/London'),
      n('Flight duration in hours', 'مدة الرحلة بالساعات', 7),
    ],
    ([depart, a, b, d]) => {
      const start = absolute(depart),
        end = start + between(number(d), 0.1, 72) * 3600000
      const departTime = zone(a, start),
        arriveTime = zone(b, end)
      return (
        'Departure: ' +
        departTime +
        '\nArrival: ' +
        arriveTime +
        '\nArrival clock shift: ' +
        format((zoneOffset(end, b) - zoneOffset(end, a)) / 60) +
        ' h'
      )
    },
    'Departure: 2026-06-10 09:00\nArrival: 2026-06-10 14:00\nArrival clock shift: -2 h',
  ),
  {
    number: 850,
    arabic: 'مطابقة الصور مع مسار GPX وفق وقت التصوير',
    category: 'general',
    fields: [
      jpg,
      gpxField,
      f('Camera UTC offset, e.g. +03:00', 'إزاحة توقيت الكاميرا مثل ‎+03:00', '+03:00'),
      n('Maximum difference (seconds)', 'أقصى فرق بالثواني', 400, true),
    ],
    expected: /camera\.jpg,2026-01-01T09:07:00.000Z,24\.71,46\.71,180/,
    prepare: async () => {
      const { encode } = await import('jpeg-js'),
        { default: piexif } = await import('piexifjs')
      const raw = Uint8Array.from(encode({ width: 4, height: 4, data: new Uint8Array(64).fill(200) }, 90).data)
      const meta = piexif.dump({ Exif: { [piexif.ExifIFD.DateTimeOriginal]: '2026:01:01 12:07:00' } })
      const jpg = piexif.insert(meta, 'data:image/jpeg;base64,' + btoa(String.fromCharCode(...raw)))
      return [
        [new File([Uint8Array.from(atob(jpg.split(',')[1]), (x) => x.charCodeAt(0))], 'camera.jpg')],
        gpxExample,
        '+03:00',
        '400',
      ]
    },
    run: async ([files, source, offset, limit]) => {
      if (
        !Array.isArray(files) ||
        files.length > 30 ||
        typeof source !== 'string' ||
        typeof offset !== 'string' ||
        typeof limit !== 'string' ||
        !/^[+-](?:0\d|1[0-4]):[0-5]\d$/.test(offset)
      )
        invalid()
      const max = between(integer(limit), 1, 86400) * 1000
      const points = routeData(source)
        .points.flat()
        .filter((p) => p.time !== undefined)
      if (!points.length) invalid('The GPX track needs timestamps.', 'يحتاج مسار GPX إلى طوابع زمنية.')
      const rows = []
      for (const file of files) {
        const tags = await exifr.parse(new Uint8Array(await file.arrayBuffer()), {
          exif: true,
          reviveValues: false,
          pick: ['DateTimeOriginal'],
        })
        const raw = tags?.DateTimeOriginal
        if (typeof raw !== 'string' || !/^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(raw)) {
          rows.push([file.name, '', '', '', 'No capture time'])
          continue
        }
        const utc = absolute(raw.slice(0, 10).replaceAll(':', '-') + 'T' + raw.slice(11) + offset)
        const match = points.reduce(
          (best, p) => (Math.abs(p.time! - utc) < Math.abs(best.time! - utc) ? p : best),
          points[0],
        )
        const diff = Math.abs(match.time! - utc)
        rows.push([
          file.name,
          new Date(utc).toISOString(),
          ...(diff <= max
            ? [String(match.xy[1]), String(match.xy[0]), String(diff / 1000)]
            : ['', '', 'No nearby track point']),
        ])
      }
      const { csvString } = await import('./data')
      return outputFile(
        csvString([
          ['file', 'captured_utc', 'latitude', 'longitude', 'delta_seconds'],
          ...rows.map((row) =>
            row.map((cell) => (/^[=+@-]/.test(cell) && !/^-\d+(\.\d+)?$/.test(cell) ? "'" + cell : cell)),
          ),
        ]),
        'photo-track.csv',
        'text/csv',
      )
    },
    description: p(
      'Match JPEG capture times to the closest time-stamped GPX point. The camera timezone is entered explicitly.',
      'طابق أوقات التقاط JPEG بأقرب نقطة GPX ذات وقت معروف. أدخل منطقة توقيت الكاميرا صراحةً.',
    ),
  },
]
