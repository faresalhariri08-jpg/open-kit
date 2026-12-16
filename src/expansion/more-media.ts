import {
  calculation,
  decimal,
  invalid,
  number,
  operation,
  pair,
  text,
  type Operation,
} from './model'

type Field = readonly [string, string, number]
const L =
  (en: string, ar: string) =>
  (sample: number): Field =>
    [en, ar, sample]

const F = {
  pages: L('Pages', 'الصفحات'),
  signaturePages: L('Pages per signature', 'الصفحات في الملزمة'),
  copies: L('Copies', 'النسخ'),
  rows: L('Rows', 'الصفوف'),
  columns: L('Columns', 'الأعمدة'),
  widthMm: L('Width (mm)', 'العرض (مم)'),
  heightMm: L('Height (mm)', 'الارتفاع (مم)'),
  tileWidthMm: L('Tile width (mm)', 'عرض الجزء (مم)'),
  tileHeightMm: L('Tile height (mm)', 'ارتفاع الجزء (مم)'),
  pageWidthMm: L('Page width (mm)', 'عرض الصفحة (مم)'),
  pageHeightMm: L('Page height (mm)', 'ارتفاع الصفحة (مم)'),
  leftMarginMm: L('Left margin (mm)', 'الهامش الأيسر (مم)'),
  rightMarginMm: L('Right margin (mm)', 'الهامش الأيمن (مم)'),
  topMarginMm: L('Top margin (mm)', 'الهامش العلوي (مم)'),
  bottomMarginMm: L('Bottom margin (mm)', 'الهامش السفلي (مم)'),
  contentWidthMm: L('Content width (mm)', 'عرض المحتوى (مم)'),
  contentHeightMm: L('Content height (mm)', 'ارتفاع المحتوى (مم)'),
  gutterMm: L('Gutter width (mm)', 'عرض الفاصل (مم)'),
  lineHeightMm: L('Line height (mm)', 'ارتفاع السطر (مم)'),
  contentHeightPt: L('Content height (pt)', 'ارتفاع المحتوى (نقطة)'),
  fontSizePt: L('Font size (pt)', 'حجم الخط (نقطة)'),
  leadingFactor: L('Leading factor', 'معامل تباعد الأسطر'),
  wordsPerPage: L('Words per page', 'الكلمات في الصفحة'),
  wordsPerMinute: L('Reading speed (words/min)', 'سرعة القراءة (كلمة/دقيقة)'),
  totalWords: L('Total words', 'إجمالي الكلمات'),
  fileSizeMb: L('File size (MB)', 'حجم الملف (ميغابايت)'),
  originalMb: L('Original size (MB)', 'الحجم الأصلي (ميغابايت)'),
  compressedMb: L('Compressed size (MB)', 'الحجم بعد الضغط (ميغابايت)'),
  widthIn: L('Width (inches)', 'العرض (بوصة)'),
  heightIn: L('Height (inches)', 'الارتفاع (بوصة)'),
  dpi: L('Resolution (DPI)', 'الدقة (نقطة/بوصة)'),
  trimWidthMm: L('Trim width (mm)', 'عرض القص (مم)'),
  trimHeightMm: L('Trim height (mm)', 'ارتفاع القص (مم)'),
  bleedMm: L('Bleed (mm)', 'الهامش الزائد للقص (مم)'),
  gapMm: L('Gap beyond bleed (mm)', 'الفجوة بعد هامش القص (مم)'),
  sheetArea: L('Sheet area', 'مساحة الورقة'),
  usedArea: L('Used area', 'المساحة المستخدمة'),
  gsm: L('Paper weight (g/m²)', 'وزن الورق (غ/م²)'),
  sheetThicknessMm: L('Thickness per sheet (mm)', 'سماكة الورقة (مم)'),
  widthPx: L('Width (px)', 'العرض (بكسل)'),
  heightPx: L('Height (px)', 'الارتفاع (بكسل)'),
  ratioWidth: L('Ratio width', 'عرض النسبة'),
  ratioHeight: L('Ratio height', 'ارتفاع النسبة'),
  originalWidthPx: L('Original width (px)', 'العرض الأصلي (بكسل)'),
  newWidthPx: L('New width (px)', 'العرض الجديد (بكسل)'),
  cropWidthPx: L('Crop width (px)', 'عرض القص (بكسل)'),
  cropHeightPx: L('Crop height (px)', 'ارتفاع القص (بكسل)'),
  borderPx: L('Border on each side (px)', 'الإطار في كل جانب (بكسل)'),
  frameCount: L('Frame count', 'عدد الإطارات'),
  frameWidthPx: L('Frame width (px)', 'عرض الإطار (بكسل)'),
  frameHeightPx: L('Frame height (px)', 'ارتفاع الإطار (بكسل)'),
  gapPx: L('Gap between frames (px)', 'الفجوة بين الإطارات (بكسل)'),
  canvasWidthPx: L('Canvas width (px)', 'عرض اللوحة (بكسل)'),
  canvasHeightPx: L('Canvas height (px)', 'ارتفاع اللوحة (بكسل)'),
  tileWidthPx: L('Tile width (px)', 'عرض البلاطة (بكسل)'),
  tileHeightPx: L('Tile height (px)', 'ارتفاع البلاطة (بكسل)'),
  channelValue: L('Channel value (0–255)', 'قيمة القناة (0–255)'),
  red: L('Red (0–255)', 'الأحمر (0–255)'),
  green: L('Green (0–255)', 'الأخضر (0–255)'),
  blue: L('Blue (0–255)', 'الأزرق (0–255)'),
  red2: L('Second red (0–255)', 'الأحمر الثاني (0–255)'),
  green2: L('Second green (0–255)', 'الأخضر الثاني (0–255)'),
  blue2: L('Second blue (0–255)', 'الأزرق الثاني (0–255)'),
  luminance1: L('First relative luminance (0–1)', 'الإضاءة النسبية الأولى (0–1)'),
  luminance2: L('Second relative luminance (0–1)', 'الإضاءة النسبية الثانية (0–1)'),
  stops: L('Exposure change (stops)', 'تغيّر التعريض (وقفات)'),
  sensorWidthMm: L('Sensor width (mm)', 'عرض المستشعر (مم)'),
  sensorHeightMm: L('Sensor height (mm)', 'ارتفاع المستشعر (مم)'),
  focalMm: L('Focal length (mm)', 'البعد البؤري (مم)'),
  cropFactor: L('Crop factor', 'معامل القص'),
  aperture: L('Aperture (f-number)', 'فتحة العدسة (رقم f)'),
  circleMm: L('Circle of confusion (mm)', 'دائرة الارتباك (مم)'),
  widthCm: L('Width (cm)', 'العرض (سم)'),
  heightCm: L('Height (cm)', 'الارتفاع (سم)'),
  coveragePct: L('Ink coverage (%)', 'تغطية الحبر (%)'),
  megapixels: L('Megapixels', 'الميغابكسل'),
  cssWidthPx: L('CSS width (px)', 'عرض CSS (بكسل)'),
  scale: L('Device pixel scale', 'معامل بكسل الجهاز'),
  safePct: L('Safe margin (% of width)', 'هامش الأمان (% من العرض)'),
  bitsPerChannel: L('Bits per channel', 'البتات لكل قناة'),
  channels: L('Channels', 'القنوات'),
  bitrateMbps: L('Bitrate (Mbps)', 'معدل البت (ميغابت/ثانية)'),
  bitrateKbps: L('Bitrate (kbps)', 'معدل البت (كيلوبت/ثانية)'),
  videoMbps: L('Video bitrate (Mbps)', 'معدل بت الفيديو (ميغابت/ثانية)'),
  audioKbps: L('Audio bitrate (kbps)', 'معدل بت الصوت (كيلوبت/ثانية)'),
  minutes: L('Duration (minutes)', 'المدة (دقائق)'),
  seconds: L('Duration (seconds)', 'المدة (ثوانٍ)'),
  downloadMbps: L('Download speed (Mbps)', 'سرعة التنزيل (ميغابت/ثانية)'),
  fps: L('Frame rate (fps)', 'معدل الإطارات (إطار/ثانية)'),
  frames: L('Frames', 'الإطارات'),
  speed: L('Playback speed (×)', 'سرعة التشغيل (×)'),
  originalMinutes: L('Original duration (minutes)', 'المدة الأصلية (دقائق)'),
  targetMinutes: L('Target duration (minutes)', 'المدة المستهدفة (دقائق)'),
  sampleRate: L('Sample rate (Hz)', 'معدل العيّنات (هرتز)'),
  samples: L('Samples', 'العيّنات'),
  bitDepth: L('Bit depth', 'عمق البت'),
  decibels: L('Change (dB)', 'التغيّر (ديسيبل)'),
  amplitudeRatio: L('Amplitude ratio', 'نسبة السعة'),
  peakDb: L('Peak level (dBFS)', 'مستوى الذروة (dBFS)'),
  ceilingDb: L('Ceiling (dBFS)', 'السقف (dBFS)'),
  bpm: L('Tempo (BPM)', 'الإيقاع (نبضة/دقيقة)'),
  beatsPerBar: L('Beats per bar', 'النبضات في المازورة'),
  oldBpm: L('Original tempo (BPM)', 'الإيقاع الأصلي (نبضة/دقيقة)'),
  newBpm: L('New tempo (BPM)', 'الإيقاع الجديد (نبضة/دقيقة)'),
  bytesPerPixel: L('Bytes per pixel', 'البايتات لكل بكسل'),
  characters: L('Characters', 'المحارف'),
  maxCps: L('Maximum characters per second', 'الحد الأقصى للمحارف في الثانية'),
  distanceM: L('Distance (m)', 'المسافة (م)'),
  soundSpeed: L('Speed of sound (m/s)', 'سرعة الصوت (م/ثانية)'),
  gopFrames: L('GOP length (frames)', 'طول GOP (إطارات)'),
  intervalSeconds: L('Keyframe interval (seconds)', 'فاصل الإطارات المفتاحية (ثوانٍ)'),
  hours: L('Recording time (hours)', 'وقت التسجيل (ساعات)'),
  cardGb: L('Card capacity (GB)', 'سعة البطاقة (غيغابايت)'),
  crestDb: L('Crest factor (dB)', 'معامل القمة (ديسيبل)'),
  length: L('Password length', 'طول كلمة المرور'),
  charsetSize: L('Character set size', 'حجم مجموعة المحارف'),
  wordCount: L('Words in passphrase', 'الكلمات في عبارة المرور'),
  wordListSize: L('Word list size', 'حجم قائمة الكلمات'),
  digits: L('PIN digits', 'أرقام رمز PIN'),
  entropyBits: L('Entropy (bits)', 'العشوائية (بت)'),
  guessesPerSecond: L('Guesses per second', 'التخمينات في الثانية'),
  targetBits: L('Target entropy (bits)', 'العشوائية المستهدفة (بت)'),
  bitsPerCharacter: L('Bits per character', 'البتات لكل محرف'),
}

function pos(...values: number[]) {
  if (values.some((value) => !(value > 0))) invalid('Enter values greater than zero.', 'أدخل قيمًا أكبر من الصفر.')
}
function nonneg(...values: number[]) {
  if (values.some((value) => !(value >= 0))) invalid('Enter zero or positive values.', 'أدخل صفرًا أو قيمًا موجبة.')
}
function whole(...values: number[]) {
  if (values.some((value) => !Number.isSafeInteger(value))) invalid('Enter whole numbers.', 'أدخل أعدادًا صحيحة.')
}
function within(value: number, min: number, max: number) {
  if (!(value >= min && value <= max)) invalid(`Enter a value from ${min} to ${max}.`, `أدخل قيمة من ${min} إلى ${max}.`)
}

const K = {
  pdf: 'PDF page and layout math',
  image: 'Image dimension, color, and print math',
  media: 'Media bitrate, timecode, and audio math',
  privacy: 'Privacy and entropy math',
} as const

type Tool = { title: string; kind: string; op: Operation }
const tool = (title: string, kind: string, op: Operation): Tool => ({ title, kind, op })

const tools: Tool[] = [
  // PDF (1501–1525)
  tool('PDF Booklet Sheet Count Calculator', K.pdf, calculation(1501, 'حاسبة عدد أوراق كتيّب PDF', 'pdf', [F.pages(120)], (p) => { pos(p); whole(p); return Math.ceil(p / 4) }, 30, ' sheets')),
  tool('PDF Blank Pages to Complete a Signature Calculator', K.pdf, calculation(1502, 'حاسبة الصفحات الفارغة لإكمال ملزمة PDF', 'pdf', [F.pages(120), F.signaturePages(16)], (p, s) => { pos(p, s); whole(p, s); return (s - (p % s)) % s }, 8, ' blank pages')),
  tool('PDF Duplex Sheet Count Calculator', K.pdf, calculation(1503, 'حاسبة أوراق الطباعة على الوجهين لملف PDF', 'pdf', [F.pages(121), F.copies(3)], (p, c) => { pos(p, c); whole(p, c); return Math.ceil(p / 2) * c }, 183, ' sheets')),
  tool('PDF N-Up Sheet Count Calculator', K.pdf, calculation(1504, 'حاسبة أوراق ترتيب صفحات PDF المتعددة', 'pdf', [F.pages(100), F.rows(2), F.columns(2)], (p, r, c) => { pos(p, r, c); whole(p, r, c); return Math.ceil(p / (r * c)) }, 25, ' sheets')),
  tool('PDF Poster Tile Count Calculator', K.pdf, calculation(1505, 'حاسبة عدد أجزاء ملصق PDF', 'pdf', [F.widthMm(420), F.heightMm(297), F.tileWidthMm(210), F.tileHeightMm(297)], (w, h, tw, th) => { pos(w, h, tw, th); return Math.ceil(w / tw) * Math.ceil(h / th) }, 2, ' tiles')),
  tool('PDF Page Area in Square Centimeters Calculator', K.pdf, calculation(1506, 'حاسبة مساحة صفحة PDF بالسنتيمتر المربع', 'pdf', [F.widthMm(210), F.heightMm(297)], (w, h) => { pos(w, h); return (w * h) / 100 }, 623.7, ' cm²')),
  tool('PDF Page Diagonal Length Calculator', K.pdf, calculation(1507, 'حاسبة طول قطر صفحة PDF', 'pdf', [F.widthMm(300), F.heightMm(400)], (w, h) => { pos(w, h); return Math.hypot(w, h) }, 500, ' mm')),
  tool('PDF Margin Content Width Calculator', K.pdf, calculation(1508, 'حاسبة عرض محتوى PDF بعد الهوامش', 'pdf', [F.pageWidthMm(210), F.leftMarginMm(20), F.rightMarginMm(15)], (w, l, r) => { pos(w); nonneg(l, r); const v = w - l - r; pos(v); return v }, 175, ' mm')),
  tool('PDF Margin Content Height Calculator', K.pdf, calculation(1509, 'حاسبة ارتفاع محتوى PDF بعد الهوامش', 'pdf', [F.pageHeightMm(297), F.topMarginMm(25), F.bottomMarginMm(20)], (h, t, b) => { pos(h); nonneg(t, b); const v = h - t - b; pos(v); return v }, 252, ' mm')),
  tool('PDF Column Width with Gutter Calculator', K.pdf, calculation(1510, 'حاسبة عرض عمود PDF مع الفاصل', 'pdf', [F.contentWidthMm(180), F.columns(3), F.gutterMm(6)], (w, c, g) => { pos(w, c); whole(c); nonneg(g); const v = (w - (c - 1) * g) / c; pos(v); return v }, 56, ' mm')),
  tool('PDF Baseline Grid Line Count Calculator', K.pdf, calculation(1511, 'حاسبة عدد أسطر شبكة خط الأساس في PDF', 'pdf', [F.contentHeightMm(252), F.lineHeightMm(14)], (h, lh) => { pos(h, lh); return Math.floor(h / lh) }, 18, ' lines')),
  tool('PDF Lines per Page from Font Size Calculator', K.pdf, calculation(1512, 'حاسبة أسطر صفحة PDF من حجم الخط', 'pdf', [F.contentHeightPt(720), F.fontSizePt(12), F.leadingFactor(1.5)], (h, fs, lead) => { pos(h, fs, lead); return Math.floor(h / (fs * lead)) }, 40, ' lines')),
  tool('PDF Reading Time from Page Count Calculator', K.pdf, calculation(1513, 'حاسبة وقت قراءة PDF من عدد الصفحات', 'pdf', [F.pages(200), F.wordsPerPage(300), F.wordsPerMinute(200)], (p, wpp, wpm) => { pos(p, wpp, wpm); return (p * wpp) / wpm }, 300, ' minutes')),
  tool('PDF Words per Page from Total Words Calculator', K.pdf, calculation(1514, 'حاسبة كلمات صفحة PDF من إجمالي الكلمات', 'pdf', [F.totalWords(60000), F.pages(200)], (w, p) => { pos(w, p); return w / p }, 300, ' words per page')),
  tool('PDF File Size per Page Calculator', K.pdf, calculation(1515, 'حاسبة حجم ملف PDF لكل صفحة', 'pdf', [F.fileSizeMb(48), F.pages(120)], (mb, p) => { pos(mb, p); return (mb * 1024) / p }, 409.6, ' KB per page')),
  tool('PDF Compression Ratio Calculator', K.pdf, calculation(1516, 'حاسبة نسبة ضغط PDF', 'pdf', [F.originalMb(80), F.compressedMb(20)], (o, c) => { pos(o, c); return o / c }, 4, ' to 1')),
  tool('PDF Scan Pixel Width Calculator', K.pdf, calculation(1517, 'حاسبة عرض مسح PDF بالبكسل', 'pdf', [F.widthIn(8.5), F.dpi(300)], (w, dpi) => { pos(w, dpi); return Math.round(w * dpi) }, 2550, ' px')),
  tool('PDF Scan Pixel Height Calculator', K.pdf, calculation(1518, 'حاسبة ارتفاع مسح PDF بالبكسل', 'pdf', [F.heightIn(11), F.dpi(300)], (h, dpi) => { pos(h, dpi); return Math.round(h * dpi) }, 3300, ' px')),
  tool('PDF Print Bleed Page Width Calculator', K.pdf, calculation(1519, 'حاسبة عرض صفحة PDF مع هامش القص', 'pdf', [F.trimWidthMm(210), F.bleedMm(3)], (w, b) => { pos(w); nonneg(b); return w + 2 * b }, 216, ' mm')),
  tool('PDF Print Bleed Page Height Calculator', K.pdf, calculation(1520, 'حاسبة ارتفاع صفحة PDF مع هامش القص', 'pdf', [F.trimHeightMm(297), F.bleedMm(3)], (h, b) => { pos(h); nonneg(b); return h + 2 * b }, 303, ' mm')),
  tool('PDF Crop Mark Distance from Trim Calculator', K.pdf, calculation(1521, 'حاسبة مسافة علامة قص PDF من حافة القص', 'pdf', [F.bleedMm(3), F.gapMm(5)], (b, g) => { nonneg(b, g); return b + g }, 8, ' mm')),
  tool('PDF Imposition Waste Percentage Calculator', K.pdf, calculation(1522, 'حاسبة نسبة هدر فرض صفحات PDF', 'pdf', [F.sheetArea(1000), F.usedArea(850)], (s, u) => { pos(s); nonneg(u); if (u > s) invalid('Used area cannot exceed sheet area.', 'لا يمكن أن تتجاوز المساحة المستخدمة مساحة الورقة.'); return ((s - u) / s) * 100 }, 15, '%')),
  tool('PDF Paper Weight per Copy Calculator', K.pdf, calculation(1523, 'حاسبة وزن ورق نسخة PDF', 'pdf', [F.pages(200), F.gsm(80), F.widthMm(210), F.heightMm(297)], (p, gsm, w, h) => { pos(p, gsm, w, h); whole(p); return Math.ceil(p / 2) * ((w / 1000) * (h / 1000)) * gsm }, 498.96, ' g')),
  tool('PDF Spine Width from Page Count Calculator', K.pdf, calculation(1524, 'حاسبة عرض كعب PDF من عدد الصفحات', 'pdf', [F.pages(200), F.sheetThicknessMm(0.1)], (p, t) => { pos(p, t); whole(p); return Math.ceil(p / 2) * t }, 10, ' mm')),
  tool('PDF Page Range Count Calculator', K.pdf, operation(1525, 'حاسبة عدد صفحات نطاق PDF', 'pdf',
    [text(pair('Page ranges (e.g. 1-5, 8, 10-12)', 'نطاقات الصفحات (مثال: 1-5، 8، 10-12)'), '1-5, 8, 10-12')],
    ([input]) => {
      let total = 0
      for (const part of input.split(/[,،]/).map((s) => s.trim()).filter(Boolean)) {
        const m = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(part)
        if (!m) invalid('Use page numbers and ranges like 1-5, 8, 10-12.', 'استخدم أرقام صفحات ونطاقات مثل 1-5، 8، 10-12.')
        const start = Number(m[1]); const end = m[2] ? Number(m[2]) : start
        if (start < 1 || end < start || end > 1_000_000) invalid('Each range must start at 1 or higher and end at or after its start.', 'يجب أن يبدأ كل نطاق من 1 أو أكثر وأن ينتهي عند بدايته أو بعدها.')
        total += end - start + 1
      }
      if (total === 0) invalid('Enter at least one page or range.', 'أدخل صفحة أو نطاقًا واحدًا على الأقل.')
      return `${total} pages`
    }, '9 pages')),

  // Image (1526–1560)
  tool('Image Megapixels Calculator', K.image, calculation(1526, 'حاسبة ميغابكسل الصورة', 'image', [F.widthPx(4000), F.heightPx(3000)], (w, h) => { pos(w, h); return (w * h) / 1e6 }, 12, ' MP')),
  tool('Image Aspect Ratio Decimal Calculator', K.image, calculation(1527, 'حاسبة نسبة أبعاد الصورة العشرية', 'image', [F.widthPx(1920), F.heightPx(1080)], (w, h) => { pos(w, h); return w / h }, 1.77777777778, '')),
  tool('Image Height from Width and Aspect Ratio Calculator', K.image, calculation(1528, 'حاسبة ارتفاع الصورة من العرض ونسبة الأبعاد', 'image', [F.widthPx(1920), F.ratioWidth(16), F.ratioHeight(9)], (w, rw, rh) => { pos(w, rw, rh); return (w * rh) / rw }, 1080, ' px')),
  tool('Image Width from Height and Aspect Ratio Calculator', K.image, calculation(1529, 'حاسبة عرض الصورة من الارتفاع ونسبة الأبعاد', 'image', [F.heightPx(1080), F.ratioWidth(16), F.ratioHeight(9)], (h, rw, rh) => { pos(h, rw, rh); return (h * rw) / rh }, 1920, ' px')),
  tool('Image Print Width at DPI Calculator', K.image, calculation(1530, 'حاسبة عرض طباعة الصورة عند دقة معينة', 'image', [F.widthPx(3000), F.dpi(300)], (w, dpi) => { pos(w, dpi); return w / dpi }, 10, ' inches')),
  tool('Image Print Height at DPI Calculator', K.image, calculation(1531, 'حاسبة ارتفاع طباعة الصورة عند دقة معينة', 'image', [F.heightPx(2400), F.dpi(300)], (h, dpi) => { pos(h, dpi); return h / dpi }, 8, ' inches')),
  tool('Image Required Pixel Width for Print Calculator', K.image, calculation(1532, 'حاسبة عرض البكسل المطلوب لطباعة الصورة', 'image', [F.widthIn(10), F.dpi(300)], (w, dpi) => { pos(w, dpi); return Math.round(w * dpi) }, 3000, ' px')),
  tool('Image Required Pixel Height for Print Calculator', K.image, calculation(1533, 'حاسبة ارتفاع البكسل المطلوب لطباعة الصورة', 'image', [F.heightIn(8), F.dpi(300)], (h, dpi) => { pos(h, dpi); return Math.round(h * dpi) }, 2400, ' px')),
  tool('Image Diagonal Pixel Count Calculator', K.image, calculation(1534, 'حاسبة قطر الصورة بالبكسل', 'image', [F.widthPx(3000), F.heightPx(4000)], (w, h) => { pos(w, h); return Math.hypot(w, h) }, 5000, ' px')),
  tool('Image Uncompressed RGB Size Calculator', K.image, calculation(1535, 'حاسبة حجم صورة RGB غير المضغوطة', 'image', [F.widthPx(1000), F.heightPx(1000)], (w, h) => { pos(w, h); return (w * h * 3) / 1048576 }, 2.86102294922, ' MiB')),
  tool('Image Uncompressed RGBA Size Calculator', K.image, calculation(1536, 'حاسبة حجم صورة RGBA غير المضغوطة', 'image', [F.widthPx(1000), F.heightPx(1000)], (w, h) => { pos(w, h); return (w * h * 4) / 1048576 }, 3.81469726563, ' MiB')),
  tool('Image Grayscale Raw Size Calculator', K.image, calculation(1537, 'حاسبة الحجم الخام لصورة التدرج الرمادي', 'image', [F.widthPx(1000), F.heightPx(1000)], (w, h) => { pos(w, h); return (w * h) / 1048576 }, 0.953674316406, ' MiB')),
  tool('Image Bit Depth Color Count Calculator', K.image, calculation(1538, 'حاسبة عدد ألوان عمق بت الصورة', 'image', [F.bitsPerChannel(8), F.channels(3)], (bits, ch) => { pos(bits, ch); whole(bits, ch); return 2 ** (bits * ch) }, 16777216, ' colors')),
  tool('Image Resize Scale Percentage Calculator', K.image, calculation(1539, 'حاسبة نسبة تغيير حجم الصورة', 'image', [F.originalWidthPx(800), F.newWidthPx(1200)], (o, n) => { pos(o, n); return (n / o) * 100 }, 150, '%')),
  tool('Image Cropped Area Percentage Calculator', K.image, calculation(1540, 'حاسبة نسبة مساحة قص الصورة', 'image', [F.widthPx(4000), F.heightPx(3000), F.cropWidthPx(2000), F.cropHeightPx(1500)], (w, h, cw, ch) => { pos(w, h, cw, ch); if (cw > w || ch > h) invalid('Crop cannot exceed the image size.', 'لا يمكن أن يتجاوز القص حجم الصورة.'); return ((cw * ch) / (w * h)) * 100 }, 25, '%')),
  tool('Image Bordered Canvas Width Calculator', K.image, calculation(1541, 'حاسبة عرض لوحة الصورة مع الإطار', 'image', [F.widthPx(1920), F.borderPx(24)], (w, b) => { pos(w); nonneg(b); return w + 2 * b }, 1968, ' px')),
  tool('Image Bordered Canvas Height Calculator', K.image, calculation(1542, 'حاسبة ارتفاع لوحة الصورة مع الإطار', 'image', [F.heightPx(1080), F.borderPx(24)], (h, b) => { pos(h); nonneg(b); return h + 2 * b }, 1128, ' px')),
  tool('Image Sprite Sheet Column Count Calculator', K.image, calculation(1543, 'حاسبة عدد أعمدة ورقة صور Sprite', 'image', [F.frameCount(50), F.rows(5)], (n, r) => { pos(n, r); whole(n, r); return Math.ceil(n / r) }, 10, ' columns')),
  tool('Image Sprite Sheet Pixel Width Calculator', K.image, calculation(1544, 'حاسبة عرض ورقة صور Sprite بالبكسل', 'image', [F.columns(8), F.frameWidthPx(64), F.gapPx(4)], (c, fw, g) => { pos(c, fw); whole(c); nonneg(g); return c * fw + (c - 1) * g }, 540, ' px')),
  tool('Image Sprite Sheet Pixel Height Calculator', K.image, calculation(1545, 'حاسبة ارتفاع ورقة صور Sprite بالبكسل', 'image', [F.rows(4), F.frameHeightPx(64), F.gapPx(4)], (r, fh, g) => { pos(r, fh); whole(r); nonneg(g); return r * fh + (r - 1) * g }, 268, ' px')),
  tool('Image Seamless Pattern Tile Count Calculator', K.image, calculation(1546, 'حاسبة عدد بلاطات نمط الصورة المتكرر', 'image', [F.canvasWidthPx(1920), F.canvasHeightPx(1080), F.tileWidthPx(256), F.tileHeightPx(256)], (w, h, tw, th) => { pos(w, h, tw, th); return Math.ceil(w / tw) * Math.ceil(h / th) }, 40, ' tiles')),
  tool('Image Color Channel Percentage Calculator', K.image, calculation(1547, 'حاسبة نسبة قناة لون الصورة', 'image', [F.channelValue(191)], (v) => { within(v, 0, 255); return (v / 255) * 100 }, 74.9019607843, '%')),
  tool('RGB to Grayscale Luminance Calculator', K.image, calculation(1548, 'حاسبة إضاءة التدرج الرمادي من RGB', 'image', [F.red(255), F.green(0), F.blue(0)], (r, g, b) => { within(r, 0, 255); within(g, 0, 255); within(b, 0, 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b }, 54.213, '')),
  tool('RGB Hex Color Generator', K.image, calculation(1549, 'مولّد لون RGB بصيغة Hex', 'image', [F.red(122), F.green(31), F.blue(43)], (r, g, b) => { whole(r, g, b); within(r, 0, 255); within(g, 0, 255); within(b, 0, 255); return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0').toUpperCase()).join('') }, '#7A1F2B')),
  tool('Hex Color to RGB Converter', K.image, operation(1550, 'محول لون Hex إلى RGB', 'image',
    [text(pair('Hex color (e.g. #7A1F2B)', 'لون Hex (مثال: #7A1F2B)'), '#7A1F2B')],
    ([input]) => {
      const m = /^#?([0-9a-fA-F]{6})$/.exec(input.trim())
      if (!m) invalid('Enter a six-digit hex color like #7A1F2B.', 'أدخل لون Hex من ستة أرقام مثل #7A1F2B.')
      const n = parseInt(m[1], 16)
      return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
    }, 'rgb(122, 31, 43)')),
  tool('RGB Color Distance Calculator', K.image, calculation(1551, 'حاسبة مسافة لوني RGB', 'image', [F.red(10), F.green(20), F.blue(30), F.red2(40), F.green2(60), F.blue2(30)], (r1, g1, b1, r2, g2, b2) => { [r1, g1, b1, r2, g2, b2].forEach((v) => within(v, 0, 255)); return Math.hypot(r2 - r1, g2 - g1, b2 - b1) }, 50, '')),
  tool('Image Contrast Ratio from Luminance Calculator', K.image, calculation(1552, 'حاسبة نسبة تباين الصورة من الإضاءة', 'image', [F.luminance1(1), F.luminance2(0)], (a, b) => { within(a, 0, 1); within(b, 0, 1); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) }, 21, ':1')),
  tool('Image Brightness Multiplier from Exposure Stops Calculator', K.image, calculation(1553, 'حاسبة مضاعف سطوع الصورة من وقفات التعريض', 'image', [F.stops(2)], (s) => 2 ** s, 4, '×')),
  tool('Image Focal Length Crop Factor Calculator', K.image, calculation(1554, 'حاسبة معامل قص البعد البؤري للصورة', 'image', [F.sensorWidthMm(23.5), F.sensorHeightMm(15.6)], (w, h) => { pos(w, h); return 43.27 / Math.hypot(w, h) }, 1.53404033442, '×')),
  tool('Image Effective Focal Length Calculator', K.image, calculation(1555, 'حاسبة البعد البؤري الفعّال للصورة', 'image', [F.focalMm(50), F.cropFactor(1.5)], (f, c) => { pos(f, c); return f * c }, 75, ' mm')),
  tool('Image Hyperfocal Distance Calculator', K.image, calculation(1556, 'حاسبة مسافة التركيز الفائق للصورة', 'image', [F.focalMm(50), F.aperture(8), F.circleMm(0.029)], (f, n, c) => { pos(f, n, c); return (f * f / (n * c) + f) / 1000 }, 10.825862069, ' m')),
  tool('Image Print Ink Coverage Area Calculator', K.image, calculation(1557, 'حاسبة مساحة تغطية حبر طباعة الصورة', 'image', [F.widthCm(20), F.heightCm(30), F.coveragePct(40)], (w, h, pct) => { pos(w, h); within(pct, 0, 100); return w * h * (pct / 100) }, 240, ' cm²')),
  tool('Image File Size per Megapixel Calculator', K.image, calculation(1558, 'حاسبة حجم ملف الصورة لكل ميغابكسل', 'image', [F.fileSizeMb(6), F.megapixels(12)], (mb, mp) => { pos(mb, mp); return mb / mp }, 0.5, ' MB per MP')),
  tool('Image Retina Display Pixel Width Calculator', K.image, calculation(1559, 'حاسبة عرض بكسل شاشة Retina للصورة', 'image', [F.cssWidthPx(800), F.scale(2)], (w, s) => { pos(w, s); return w * s }, 1600, ' device px')),
  tool('Image Safe Area Margin Calculator', K.image, calculation(1560, 'حاسبة هامش منطقة أمان الصورة', 'image', [F.widthPx(1920), F.safePct(5)], (w, pct) => { pos(w); within(pct, 0, 50); return w * (pct / 100) }, 96, ' px')),

  // Media (1561–1595)
  tool('Video File Size from Bitrate Calculator', K.media, calculation(1561, 'حاسبة حجم ملف الفيديو من معدل البت', 'media', [F.bitrateMbps(10), F.minutes(60)], (mbps, min) => { pos(mbps, min); return (mbps * min * 60) / 8 }, 4500, ' MB')),
  tool('Audio File Size from Bitrate Calculator', K.media, calculation(1562, 'حاسبة حجم ملف الصوت من معدل البت', 'media', [F.bitrateKbps(320), F.minutes(5)], (kbps, min) => { pos(kbps, min); return (kbps * min * 60) / 8000 }, 12, ' MB')),
  tool('Video Bitrate for Target File Size Calculator', K.media, calculation(1563, 'حاسبة معدل بت الفيديو لحجم ملف مستهدف', 'media', [F.fileSizeMb(4500), F.minutes(60)], (mb, min) => { pos(mb, min); return (mb * 8) / (min * 60) }, 10, ' Mbps')),
  tool('Audio Bitrate for Target File Size Calculator', K.media, calculation(1564, 'حاسبة معدل بت الصوت لحجم ملف مستهدف', 'media', [F.fileSizeMb(12), F.minutes(5)], (mb, min) => { pos(mb, min); return (mb * 8000) / (min * 60) }, 320, ' kbps')),
  tool('Total Media Bitrate Calculator', K.media, calculation(1565, 'حاسبة إجمالي معدل بت الوسائط', 'media', [F.videoMbps(10), F.audioKbps(320)], (v, a) => { pos(v); nonneg(a); return v + a / 1000 }, 10.32, ' Mbps')),
  tool('Streaming Data per Hour Calculator', K.media, calculation(1566, 'حاسبة بيانات البث في الساعة', 'media', [F.bitrateMbps(10)], (mbps) => { pos(mbps); return (mbps * 3600) / 8000 }, 4.5, ' GB per hour')),
  tool('Download Time for Media File Calculator', K.media, calculation(1567, 'حاسبة وقت تنزيل ملف الوسائط', 'media', [F.fileSizeMb(4500), F.downloadMbps(100)], (mb, mbps) => { pos(mb, mbps); return (mb * 8) / mbps }, 360, ' seconds')),
  tool('Frame Count from Duration Calculator', K.media, calculation(1568, 'حاسبة عدد الإطارات من المدة', 'media', [F.seconds(60), F.fps(30)], (s, fps) => { pos(s, fps); return Math.round(s * fps) }, 1800, ' frames')),
  tool('Duration from Frame Count Calculator', K.media, calculation(1569, 'حاسبة المدة من عدد الإطارات', 'media', [F.frames(1800), F.fps(30)], (fr, fps) => { pos(fr, fps); return fr / fps }, 60, ' seconds')),
  tool('Timecode to Total Frames Calculator', K.media, operation(1570, 'حاسبة تحويل الرمز الزمني إلى إطارات', 'media',
    [text(pair('Timecode (HH:MM:SS:FF)', 'الرمز الزمني (HH:MM:SS:FF)'), '00:01:30:15'), decimal(pair('Frame rate (fps)', 'معدل الإطارات (إطار/ثانية)'), 30, true)],
    ([tc, fpsInput]) => {
      const fps = number(fpsInput)
      if (!Number.isSafeInteger(fps) || fps <= 0) invalid('Enter a positive whole frame rate.', 'أدخل معدل إطارات صحيحًا موجبًا.')
      const m = /^(\d+):([0-5]\d):([0-5]\d):(\d+)$/.exec(tc.trim())
      if (!m || Number(m[4]) >= fps) invalid('Use HH:MM:SS:FF with frames below the frame rate.', 'استخدم HH:MM:SS:FF مع إطارات أقل من معدل الإطارات.')
      const total = ((Number(m[1]) * 60 + Number(m[2])) * 60 + Number(m[3])) * fps + Number(m[4])
      return `${total} frames`
    }, '2715 frames')),
  tool('Frames to Timecode Converter', K.media, calculation(1571, 'محول الإطارات إلى رمز زمني', 'media', [F.frames(2715), F.fps(30)], (fr, fps) => {
    pos(fps); nonneg(fr); whole(fr, fps)
    const f = fr % fps; const totalSeconds = Math.floor(fr / fps)
    const s = totalSeconds % 60; const min = Math.floor(totalSeconds / 60) % 60; const h = Math.floor(totalSeconds / 3600)
    const pad = (v: number) => String(v).padStart(2, '0')
    return `${pad(h)}:${pad(min)}:${pad(s)}:${pad(f)}`
  }, '00:01:30:15')),
  tool('Playback Duration at Speed Calculator', K.media, calculation(1572, 'حاسبة مدة التشغيل عند سرعة معينة', 'media', [F.minutes(120), F.speed(1.5)], (min, s) => { pos(min, s); return min / s }, 80, ' minutes')),
  tool('Speed Factor for Target Duration Calculator', K.media, calculation(1573, 'حاسبة معامل السرعة لمدة مستهدفة', 'media', [F.originalMinutes(120), F.targetMinutes(90)], (o, t) => { pos(o, t); return o / t }, 1.33333333333, '×')),
  tool('Audio Sample Count Calculator', K.media, calculation(1574, 'حاسبة عدد عيّنات الصوت', 'media', [F.seconds(10), F.sampleRate(48000)], (s, sr) => { pos(s, sr); return Math.round(s * sr) }, 480000, ' samples')),
  tool('Audio Duration from Sample Count Calculator', K.media, calculation(1575, 'حاسبة مدة الصوت من عدد العيّنات', 'media', [F.samples(480000), F.sampleRate(48000)], (n, sr) => { pos(n, sr); return n / sr }, 10, ' seconds')),
  tool('PCM Audio Bitrate Calculator', K.media, calculation(1576, 'حاسبة معدل بت صوت PCM', 'media', [F.sampleRate(48000), F.bitDepth(16), F.channels(2)], (sr, bd, ch) => { pos(sr, bd, ch); return (sr * bd * ch) / 1000 }, 1536, ' kbps')),
  tool('PCM Audio File Size Calculator', K.media, calculation(1577, 'حاسبة حجم ملف صوت PCM', 'media', [F.sampleRate(48000), F.bitDepth(16), F.channels(2), F.seconds(60)], (sr, bd, ch, s) => { pos(sr, bd, ch, s); return (sr * (bd / 8) * ch * s) / 1e6 }, 11.52, ' MB')),
  tool('Decibel Change to Amplitude Ratio Calculator', K.media, calculation(1578, 'حاسبة تحويل تغيّر الديسيبل إلى نسبة سعة', 'media', [F.decibels(6)], (db) => 10 ** (db / 20), 1.99526231497, '×')),
  tool('Amplitude Ratio to Decibel Calculator', K.media, calculation(1579, 'حاسبة تحويل نسبة السعة إلى ديسيبل', 'media', [F.amplitudeRatio(2)], (r) => { pos(r); return 20 * Math.log10(r) }, 6.02059991328, ' dB')),
  tool('Audio Peak Headroom Calculator', K.media, calculation(1580, 'حاسبة هامش ذروة الصوت', 'media', [F.peakDb(-3), F.ceilingDb(-1)], (peak, ceiling) => { if (ceiling < peak) invalid('Ceiling must be at or above the peak.', 'يجب أن يكون السقف عند الذروة أو أعلى منها.'); return ceiling - peak }, 2, ' dB')),
  tool('BPM Beat Duration Calculator', K.media, calculation(1581, 'حاسبة مدة نبضة BPM', 'media', [F.bpm(120)], (bpm) => { pos(bpm); return 60 / bpm }, 0.5, ' seconds per beat')),
  tool('BPM Bar Duration Calculator', K.media, calculation(1582, 'حاسبة مدة مازورة BPM', 'media', [F.bpm(120), F.beatsPerBar(4)], (bpm, beats) => { pos(bpm, beats); return (60 / bpm) * beats }, 2, ' seconds per bar')),
  tool('Tempo Change Percentage Calculator', K.media, calculation(1583, 'حاسبة نسبة تغيّر الإيقاع', 'media', [F.oldBpm(120), F.newBpm(132)], (o, n) => { pos(o, n); return ((n - o) / o) * 100 }, 10, '%')),
  tool('Video Pixel Rate Calculator', K.media, calculation(1584, 'حاسبة معدل بكسل الفيديو', 'media', [F.widthPx(1920), F.heightPx(1080), F.fps(30)], (w, h, fps) => { pos(w, h, fps); return (w * h * fps) / 1e6 }, 62.208, ' megapixels per second')),
  tool('Raw Video Frame Size Calculator', K.media, calculation(1585, 'حاسبة حجم إطار الفيديو الخام', 'media', [F.widthPx(1920), F.heightPx(1080), F.bytesPerPixel(3)], (w, h, bpp) => { pos(w, h, bpp); return (w * h * bpp) / 1048576 }, 5.9326171875, ' MiB')),
  tool('Raw Video Bitrate Calculator', K.media, calculation(1586, 'حاسبة معدل بت الفيديو الخام', 'media', [F.widthPx(1920), F.heightPx(1080), F.fps(30), F.bytesPerPixel(3)], (w, h, fps, bpp) => { pos(w, h, fps, bpp); return (w * h * fps * bpp * 8) / 1e6 }, 1492.992, ' Mbps')),
  tool('Letterbox Bar Height Calculator', K.media, calculation(1587, 'حاسبة ارتفاع شريط Letterbox', 'media', [F.canvasWidthPx(1920), F.canvasHeightPx(1200), F.ratioWidth(16), F.ratioHeight(9)], (w, h, rw, rh) => { pos(w, h, rw, rh); const shown = (w * rh) / rw; if (shown > h) invalid('Video is taller than the canvas; no letterbox bars fit.', 'الفيديو أطول من اللوحة؛ لا تتسع أشرطة Letterbox.'); return (h - shown) / 2 }, 60, ' px per bar')),
  tool('Pillarbox Bar Width Calculator', K.media, calculation(1588, 'حاسبة عرض شريط Pillarbox', 'media', [F.canvasWidthPx(1920), F.canvasHeightPx(1080), F.ratioWidth(4), F.ratioHeight(3)], (w, h, rw, rh) => { pos(w, h, rw, rh); const shown = (h * rw) / rh; if (shown > w) invalid('Video is wider than the canvas; no pillarbox bars fit.', 'الفيديو أعرض من اللوحة؛ لا تتسع أشرطة Pillarbox.'); return (w - shown) / 2 }, 240, ' px per bar')),
  tool('Subtitle Characters per Second Calculator', K.media, calculation(1589, 'حاسبة محارف الترجمة في الثانية', 'media', [F.characters(84), F.seconds(4)], (chars, s) => { pos(chars, s); return chars / s }, 21, ' characters per second')),
  tool('Subtitle Minimum Display Duration Calculator', K.media, calculation(1590, 'حاسبة الحد الأدنى لمدة عرض الترجمة', 'media', [F.characters(84), F.maxCps(21)], (chars, cps) => { pos(chars, cps); return chars / cps }, 4, ' seconds')),
  tool('Audio Delay from Distance Calculator', K.media, calculation(1591, 'حاسبة تأخير الصوت من المسافة', 'media', [F.distanceM(34.3), F.soundSpeed(343)], (d, v) => { pos(v); nonneg(d); return (d / v) * 1000 }, 100, ' ms')),
  tool('Video GOP Duration Calculator', K.media, calculation(1592, 'حاسبة مدة GOP للفيديو', 'media', [F.gopFrames(60), F.fps(30)], (gop, fps) => { pos(gop, fps); return gop / fps }, 2, ' seconds')),
  tool('Keyframe Count Estimate Calculator', K.media, calculation(1593, 'حاسبة تقدير عدد الإطارات المفتاحية', 'media', [F.seconds(600), F.intervalSeconds(10)], (s, interval) => { pos(s, interval); return Math.floor(s / interval) + 1 }, 61, ' keyframes')),
  tool('Camera Card Count for Recording Calculator', K.media, calculation(1594, 'حاسبة عدد بطاقات الكاميرا للتسجيل', 'media', [F.bitrateMbps(100), F.hours(2), F.cardGb(64)], (mbps, h, card) => { pos(mbps, h, card); return Math.ceil(((mbps * h * 3600) / 8000) / card) }, 2, ' cards')),
  tool('Audio RMS Level from Peak and Crest Factor Calculator', K.media, calculation(1595, 'حاسبة مستوى RMS للصوت من الذروة ومعامل القمة', 'media', [F.peakDb(-1), F.crestDb(12)], (peak, crest) => { nonneg(crest); return peak - crest }, -13, ' dB')),

  // Privacy (1596–1600)
  tool('Password Entropy from Character Set Calculator', K.privacy, calculation(1596, 'حاسبة عشوائية كلمة المرور من مجموعة المحارف', 'privacy', [F.length(16), F.charsetSize(62)], (len, size) => { pos(len); whole(len); if (size < 2) invalid('Character set size must be at least 2.', 'يجب أن يكون حجم مجموعة المحارف 2 على الأقل.'); return len * Math.log2(size) }, 95.2671409662, ' bits')),
  tool('Passphrase Entropy from Word List Calculator', K.privacy, calculation(1597, 'حاسبة عشوائية عبارة المرور من قائمة الكلمات', 'privacy', [F.wordCount(6), F.wordListSize(7776)], (words, size) => { pos(words); whole(words); if (size < 2) invalid('Word list size must be at least 2.', 'يجب أن يكون حجم قائمة الكلمات 2 على الأقل.'); return words * Math.log2(size) }, 77.5488750216, ' bits')),
  tool('PIN Combination Count Calculator', K.privacy, calculation(1598, 'حاسبة عدد تركيبات رمز PIN', 'privacy', [F.digits(6)], (d) => { pos(d); whole(d); return 10 ** d }, 1000000, ' combinations')),
  tool('Brute Force Time Estimate in Hours Calculator', K.privacy, calculation(1599, 'حاسبة تقدير وقت الهجوم الشامل بالساعات', 'privacy', [F.entropyBits(40), F.guessesPerSecond(1000000000)], (bits, rate) => { pos(bits, rate); return 2 ** bits / rate / 3600 }, 0.305419896604, ' hours')),
  tool('Token Characters for Target Entropy Calculator', K.privacy, calculation(1600, 'حاسبة محارف الرمز لعشوائية مستهدفة', 'privacy', [F.targetBits(128), F.bitsPerCharacter(6)], (bits, perChar) => { pos(bits, perChar); return Math.ceil(bits / perChar) }, 22, ' characters')),
]

export const operations: Operation[] = tools.map((entry) => entry.op)
export const catalog = tools.map((entry) => ({ id: entry.op.number, title: entry.title, kind: entry.kind }))
