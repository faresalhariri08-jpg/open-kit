import expansion from './expansion/metadata.json'
import type { Group } from './expansion/groups'

export type Locale = 'en' | 'ar'
export type Translation = readonly [string, string]
export const t = (text: Translation, locale: Locale) => text[locale === 'ar' ? 1 : 0]

export const categories = {
  pdf: ['PDF', 'ملفات PDF'],
  image: ['Images', 'الصور'],
  media: ['Video & audio', 'الفيديو والصوت'],
  privacy: ['Privacy', 'الخصوصية'],
  developer: ['Developer', 'المطورون'],
  networking: ['Networking', 'الشبكات'],
  text: ['Text', 'النصوص'],
  business: ['Business', 'الأعمال'],
  education: ['Education', 'التعليم'],
  design: ['Design', 'التصميم'],
  general: ['General', 'أدوات عامة'],
} as const satisfies Record<string, Translation>
export type Category = keyof typeof categories

function tool<const Id extends string>(id: Id, category: Category, icon: string, name: Translation, description: Translation, instructions: Translation, keywords: string) {
  return { id, category, icon, name, description, instructions, keywords }
}

export const coreTools = [
  tool('merge-pdf', 'pdf', 'files', ['Merge PDF', 'دمج PDF'],
    ['Combine multiple PDFs into one document.', 'اجمع عدة ملفات PDF في مستند واحد.'],
    ['Select two or more unencrypted PDFs. Use the reorder buttons to set the document order, then download the merged PDF.', 'اختر ملفين أو أكثر دون تشفير. رتّب الملفات باستخدام الأزرار، ثم نزّل الملف المدمج.'], 'join combine documents دمج'),
  tool('compress-image', 'image', 'image-down', ['Compress Image', 'ضغط الصور'],
    ['Reduce image size and choose a quality level.', 'قلّل حجم الصورة واختر مستوى الجودة.'],
    ['Choose a JPEG, PNG or WebP image, then choose JPEG or WebP and adjust quality. Compare the original and output sizes before downloading.', 'اختر صورة بتنسيق JPEG أو PNG أو WebP، ثم اختر JPEG أو WebP واضبط الجودة. قارن الحجم قبل التنزيل.'], 'jpg jpeg png webp optimize convert ضغط تحويل'),
  tool('qr-code', 'general', 'qr', ['QR Code Generator', 'إنشاء رمز QR'],
    ['Turn a link or text into a downloadable QR code.', 'حوّل رابطًا أو نصًا إلى رمز QR قابل للتنزيل.'],
    ['Enter a URL or plain text. Scan the generated code to verify its contents, then download the PNG.', 'أدخل رابطًا أو نصًا عاديًا. امسح الرمز ضوئيًا للتحقق من محتواه ثم نزّل صورة PNG.'], 'barcode scan link url رمز باركود'),
  tool('json-formatter', 'developer', 'braces', ['JSON Formatter', 'تنسيق JSON'],
    ['Format, validate or minify JSON without changing values.', 'نسّق JSON أو تحقّق من صحته أو صغّر حجمه مع الحفاظ على القيم.'],
    ['Paste valid JSON, choose pretty printing or minification, then copy the result. Whitespace inside strings stays intact.', 'ألصق نص JSON صالحًا واختر التنسيق أو التصغير ثم انسخ الناتج. تبقى المسافات داخل السلاسل النصية كما هي.'], 'prettify validate indent minify code شيفرة'),
  tool('password-generator', 'privacy', 'key', ['Password Generator', 'إنشاء كلمة مرور'],
    ['Generate random passwords with custom character sets.', 'أنشئ كلمات مرور عشوائية بمجموعات محارف تختارها.'],
    ['Choose a length and character sets, then generate and copy a password. Every enabled set appears at least once.', 'اختر الطول ومجموعات المحارف ثم أنشئ كلمة مرور وانسخها. تظهر كل مجموعة مفعّلة مرة واحدة على الأقل.'], 'secure random passphrase كلمات مرور'),
  tool('word-counter', 'text', 'text', ['Word Counter', 'عدّ الكلمات'],
    ['Count words, characters, lines and reading time.', 'احسب الكلمات والمحارف والأسطر ووقت القراءة.'],
    ['Type or paste text for a live count. Reading time is estimated at 220 words per minute.', 'اكتب نصًا أو ألصقه للحصول على إحصاءات فورية. يُقدّر وقت القراءة بمعدل 220 كلمة في الدقيقة.'], 'letter paragraph character count عد حروف'),
  tool('extract-pdf-pages', 'pdf', 'scissors', ['Extract PDF Pages', 'استخراج صفحات PDF'],
    ['Split a PDF by selecting pages and ranges.', 'قسّم ملف PDF بتحديد صفحات أو نطاقات.'],
    ['Choose an unencrypted PDF and enter page numbers or ranges, for example 1, 3–5. The output preserves your selection order.', 'اختر ملف PDF دون تشفير وأدخل أرقام الصفحات أو نطاقاتها، مثل 1, 3–5. يحافظ الناتج على ترتيب اختيارك.'], 'split pages range extract تقسيم'),
  tool('resize-image', 'image', 'scan', ['Resize Image', 'تغيير أبعاد الصورة'],
    ['Set exact pixel dimensions or keep the original ratio.', 'اضبط أبعاد الصورة بالبكسل أو حافظ على نسبتها الأصلية.'],
    ['Choose a JPEG, PNG or WebP image. Set a width and height or lock their ratio. Download the resized result as PNG.', 'اختر صورة JPEG أو PNG أو WebP. اضبط العرض والارتفاع أو ثبّت النسبة بينهما، ثم نزّل الناتج بصيغة PNG.'], 'scale resolution dimensions تكبير تصغير'),
  tool('remove-image-metadata', 'image', 'image-off', ['Remove Image Metadata', 'إزالة بيانات الصورة'],
    ['Re-encode an image without embedded source metadata.', 'أعد ترميز الصورة لإزالة بيانات المصدر المضمّنة.'],
    ['Select a JPEG, PNG or WebP image. Download a freshly encoded PNG without the source EXIF, GPS or camera metadata.', 'اختر صورة JPEG أو PNG أو WebP ونزّل نسخة PNG جديدة دون بيانات EXIF أو الموقع أو الكاميرا الأصلية.'], 'exif gps camera location scrub بيانات موقع'),
  tool('trim-audio', 'media', 'audio', ['Trim Audio', 'قص الصوت'],
    ['Extract a time range and download it as WAV.', 'استخرج مقطعًا زمنيًا ونزّله بصيغة WAV.'],
    ['Choose an audio file your browser can decode. Preview it and specify the start and end in seconds, then export PCM WAV.', 'اختر ملفًا صوتيًا يمكن لمتصفحك فك ترميزه. استمع إليه وحدد البداية والنهاية بالثواني، ثم صدّر المقطع بصيغة PCM WAV.'], 'audio mp3 wav m4a cut convert قص مقطع'),
  tool('file-encryption', 'privacy', 'lock', ['File Encryption', 'تشفير الملفات'],
    ['Encrypt or decrypt a file with a passphrase.', 'شفّر ملفًا أو فك تشفيره باستخدام عبارة مرور.'],
    ['Encrypt a file to .ckenc with a long passphrase and keep it somewhere safe. Reopen the .ckenc file here with the same passphrase to decrypt it.', 'شفّر ملفًا إلى ‎.ckenc باستخدام عبارة مرور طويلة واحفظها بأمان. لفك التشفير افتح الملف هنا باستخدام العبارة نفسها.'], 'AES-GCM encrypt decrypt security تشفير فك'),
  tool('base64', 'developer', 'binary', ['Base64 Converter', 'تحويل Base64'],
    ['Encode Unicode text to Base64 or decode it back.', 'رمّز نص Unicode إلى Base64 أو فك ترميزه.'],
    ['Paste text and choose Encode. To recover UTF-8 text from Base64 or Base64URL, choose Decode.', 'ألصق النص واختر الترميز. لاستعادة نص UTF-8 من Base64 أو Base64URL اختر فك الترميز.'], 'encode decode utf8 base64url ترميز'),
  tool('hash-generator', 'developer', 'hash', ['Hash Generator', 'إنشاء بصمة رقمية'],
    ['Compute SHA-256, SHA-384 or SHA-512 hashes.', 'احسب بصمة SHA-256 أو SHA-384 أو SHA-512.'],
    ['Choose a hash algorithm and enter text or choose a file. The hexadecimal digest can be copied for comparison.', 'اختر خوارزمية وأدخل نصًا أو اختر ملفًا. يمكنك نسخ البصمة الست عشرية للمقارنة.'], 'checksum digest sha256 file hash تجزئة'),
  tool('subnet-calculator', 'networking', 'network', ['Subnet Calculator', 'حاسبة الشبكات الفرعية'],
    ['Get IPv4 network boundaries, mask and host range.', 'احسب حدود شبكة IPv4 وقناعها ونطاق المضيفين.'],
    ['Enter an IPv4 address and a CIDR prefix from 0 to 32, such as 192.168.1.42/24.', 'أدخل عنوان IPv4 وبادئة CIDR بين 0 و32، مثل 192.168.1.42/24.'], 'ipv4 cidr IP netmask broadcast عنوان شبكة'),
  tool('case-converter', 'text', 'case', ['Case Converter', 'تغيير حالة الأحرف'],
    ['Switch text between upper, lower, title and sentence case.', 'حوّل حالة الأحرف إلى كبيرة أو صغيرة أو صيغة عنوان أو جملة.'],
    ['Paste text and select a casing style. Languages without letter case retain their original letters.', 'ألصق النص واختر حالة الأحرف. تبقى أحرف اللغات التي لا تميّز بين الأحرف الكبيرة والصغيرة كما هي.'], 'uppercase lowercase title sentence حروف نص'),
  tool('invoice-generator', 'business', 'receipt', ['Invoice Generator', 'إنشاء فاتورة'],
    ['Build an itemized invoice and print or save it as PDF.', 'أنشئ فاتورة مفصّلة واطبعها أو احفظها بصيغة PDF.'],
    ['Enter seller, client and line-item details. Review the preview, then use your browser’s print dialog to print or save to PDF.', 'أدخل بيانات البائع والعميل والبنود. راجع المعاينة ثم استخدم نافذة الطباعة للطباعة أو الحفظ بصيغة PDF.'], 'business billing vat invoice quotation ضريبة فاتورة'),
  tool('gpa-calculator', 'education', 'cap', ['GPA Calculator', 'حاسبة المعدل التراكمي'],
    ['Calculate a credit-weighted GPA on a 4 or 5 point scale.', 'احسب المعدل المرجّح بالساعات على مقياس 4 أو 5 نقاط.'],
    ['Enter each course’s numeric grade points and credit hours. Choose the scale used by your school.', 'أدخل نقاط كل مقرر وساعاته المعتمدة. اختر المقياس المستخدم في مؤسستك التعليمية.'], 'student academic grades college معدل جامعة'),
  tool('study-timer', 'education', 'timer', ['Study Timer', 'مؤقّت الدراسة'],
    ['Track a study session or a break with a countdown.', 'تابع جلسة دراسة أو استراحة باستخدام عدّ تنازلي.'],
    ['Choose a preset or enter minutes. Start, pause, resume or reset your countdown. Session controls stay on this page.', 'اختر مدة جاهزة أو أدخل عدد الدقائق. يمكنك بدء العد أو إيقافه مؤقتًا أو استئنافه أو تصفيره من هذه الصفحة.'], 'pomodoro focus break countdown مذاكرة'),
  tool('color-palette', 'design', 'palette', ['Color Palette Generator', 'إنشاء لوحة ألوان'],
    ['Create a five-color palette from a base color.', 'أنشئ لوحة من خمسة ألوان انطلاقًا من لون أساسي.'],
    ['Pick a base color and a harmony mode. Copy individual hex values or download the palette as CSS variables.', 'اختر لونًا أساسيًا ونمط تناغم، ثم انسخ قيم HEX أو نزّل اللوحة كمتغيرات CSS.'], 'colour hex hsl theme picker ألوان تناغم'),
  tool('unit-converter', 'general', 'ruler', ['Unit Converter', 'تحويل الوحدات'],
    ['Convert length, mass, temperature, area, volume and speed.', 'حوّل وحدات الطول والكتلة والحرارة والمساحة والحجم والسرعة.'],
    ['Choose a measurement type, value, source unit and target unit. The result updates as you type.', 'اختر نوع القياس والقيمة ووحدة المصدر والهدف. تُحدّث النتيجة أثناء الكتابة.'], 'meter fahrenheit kilogram liters miles temperature conversion وحدات طول حرارة'),
] as const

function translation(values: string[]): Translation {
  return [values[0], values[1]]
}

export const expansionTools = expansion.map(item => ({
  ...item,
  group: item.group as Group,
  category: item.category as Category,
  icon: item.category,
  name: translation(item.name),
  description: translation(item.description),
  instructions: translation(item.instructions),
}))
export type ExpansionTool = typeof expansionTools[number]
export const tools = [...coreTools, ...expansionTools]
export type CoreToolId = typeof coreTools[number]['id']
export type Tool = typeof tools[number]
export type ToolId = Tool['id']
export const toolsById = new Map<ToolId, Tool>(tools.map(item => [item.id, item]))
export const popular: readonly ToolId[] = ['merge-pdf', 'compress-image', 'qr-code', 'json-formatter', 'password-generator', 'word-counter']
export const infoPages = ['about', 'contact', 'privacy', 'terms', 'support'] as const
export type InfoPage = typeof infoPages[number]
export const infoNames: Record<InfoPage, Translation> = {
  about: ['About', 'حول المشروع'], contact: ['Contact', 'التواصل'], privacy: ['Privacy Policy', 'سياسة الخصوصية'],
  terms: ['Terms of Service', 'شروط الاستخدام'], support: ['Support', 'الدعم'],
}

export function href(locale: Locale, path = '') {
  return '/' + [locale === 'ar' ? 'ar' : '', path].filter(Boolean).join('/') + (locale === 'ar' || path ? '/' : '')
}

export function lookup(pathname: string) {
  const parts = pathname.split('/').filter(Boolean)
  const locale: Locale = parts[0] === 'ar' ? 'ar' : 'en'
  if (locale === 'ar') parts.shift()
  const path = parts.join('/')
  const tool = parts[0] === 'tools' && parts.length === 2 ? toolsById.get(parts[1]) : undefined
  const category = parts[0] === 'categories' && parts.length === 2 && Object.hasOwn(categories, parts[1]) ? parts[1] as Category : undefined
  const info = infoPages.find(item => item === path)
  const collection = path === 'favorites' || path === 'recent' ? path : undefined
  const found = Boolean(!path || path === 'tools' || tool || category || info || collection)
  return { locale, path, tool, category, info, collection, found }
}
export type Route = ReturnType<typeof lookup>

export function related(tool: Tool) {
  const candidates = tools.filter(other => other.id !== tool.id)
  return [...candidates.filter(other => other.category === tool.category), ...candidates.filter(other => other.category !== tool.category)].slice(0, 3)
}

export const routes = (['en', 'ar'] as const).flatMap(locale => [
  '', 'tools', 'favorites', 'recent', ...infoPages, ...Object.keys(categories).map(category => 'categories/' + category),
  ...tools.map(tool => 'tools/' + tool.id),
].map(path => href(locale, path)))
