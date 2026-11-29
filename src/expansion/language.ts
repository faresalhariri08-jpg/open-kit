import { unicodeName } from 'unicode-name'
import {
  block,
  choice,
  decimal,
  escapeMarkup,
  invalid,
  itemList,
  operation,
  outputFile,
  pair,
  svg,
  text,
} from './model'

const p = pair
const f = (en: string, ar: string, value: string) => text(p(en, ar), value)
const b = (en: string, ar: string, value: string) => block(p(en, ar), value)
const textInput = (sample: string) => b('Text', 'النص', sample)
const codePoint = (character: string) => 'U+' + character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')
const clichés = [
  'a dime a dozen',
  'as a rule of thumb',
  'at the end of the day',
  'back to the drawing board',
  'beat around the bush',
  'bend over backwards',
  'better late than never',
  'bite the bullet',
  'bite off more than you can chew',
  'break the ice',
  'by the book',
  'call it a day',
  'cost an arm and a leg',
  'cut to the chase',
  'easier said than done',
  'elephant in the room',
  'every cloud has a silver lining',
  'get the ball rolling',
  'give it a shot',
  'go the extra mile',
  'hit the nail on the head',
  'in a nutshell',
  'kill two birds with one stone',
  'last but not least',
  'leave no stone unturned',
  'let the cat out of the bag',
  'let your hair down',
  'like a fish out of water',
  'miss the boat',
  'on the same page',
  'once in a blue moon',
  'out of the blue',
  'piece of cake',
  'pull yourself together',
  'put all your eggs in one basket',
  'rain check',
  'right as rain',
  'rock the boat',
  'save for a rainy day',
  'speak of the devil',
  'take it with a grain of salt',
  'the ball is in your court',
  'the best of both worlds',
  'through thick and thin',
  'throw in the towel',
  'time flies',
  'tip of the iceberg',
  'under the weather',
  'up in the air',
  'walk on eggshells',
  'water under the bridge',
  'when it rains it pours',
  'wild goose chase',
  'you can say that again',
]
const spellingPairs: [string, string][] = [
  ['aluminium', 'aluminum'],
  ['analyse', 'analyze'],
  ['apologise', 'apologize'],
  ['behaviour', 'behavior'],
  ['cancelled', 'canceled'],
  ['catalogue', 'catalog'],
  ['centre', 'center'],
  ['cheque', 'check'],
  ['colour', 'color'],
  ['defence', 'defense'],
  ['favour', 'favor'],
  ['favourite', 'favorite'],
  ['fibre', 'fiber'],
  ['flavour', 'flavor'],
  ['harbour', 'harbor'],
  ['honour', 'honor'],
  ['humour', 'humor'],
  ['jewellery', 'jewelry'],
  ['labour', 'labor'],
  ['litre', 'liter'],
  ['manoeuvre', 'maneuver'],
  ['metre', 'meter'],
  ['neighbour', 'neighbor'],
  ['organisation', 'organization'],
  ['organise', 'organize'],
  ['paralyse', 'paralyze'],
  ['plough', 'plow'],
  ['programme', 'program'],
  ['realise', 'realize'],
  ['recognise', 'recognize'],
  ['rumour', 'rumor'],
  ['savour', 'savor'],
  ['theatre', 'theater'],
  ['travelling', 'traveling'],
  ['tyre', 'tire'],
]
const passive =
  /\b(?:am|is|are|was|were|be|been|being|get|gets|got|gotten)\s+(?:[\p{L}]+ly\s+)?(?:[\p{L}]{2,}(?:ed|en)|built|bought|brought|caught|dealt|done|felt|found|given|had|heard|held|known|left|lost|made|meant|met|paid|put|read|said|seen|sent|shown|sold|spent|taught|taken|told|understood|won|worn|written)\b/giu
const layouts = {
  qwerty: "qwertyuiop[]asdfghjkl;'zxcvbnm,./",
  azerty: 'azertyuiop^$qsdfghjklmùwxcvbn,;:!',
  russian: 'йцукенгшщзхъфывапролджэячсмитьбю.',
  arabic: 'ضصثقفغعهخحجدشسيبلاتنمكئءؤرلاىةوزظ',
}
const arabicKeyboard = [
  'ض',
  'ص',
  'ث',
  'ق',
  'ف',
  'غ',
  'ع',
  'ه',
  'خ',
  'ح',
  'ج',
  'د',
  'ش',
  'س',
  'ي',
  'ب',
  'ل',
  'ا',
  'ت',
  'ن',
  'م',
  'ك',
  'ط',
  'ئ',
  'ء',
  'ؤ',
  'ر',
  'لا',
  'ى',
  'ة',
  'و',
  'ز',
  'ظ',
]
const layout = (name: keyof typeof layouts) => (name === 'arabic' ? arabicKeyboard : Array.from(layouts[name]))
const layoutChoices = [
  ['qwerty', 'US QWERTY', 'QWERTY أمريكي'],
  ['azerty', 'French AZERTY', 'AZERTY فرنسي'],
  ['russian', 'Russian', 'روسي'],
  ['arabic', 'Arabic', 'عربي'],
] as const
const scripts = [
  'Arabic',
  'Armenian',
  'Bengali',
  'Common',
  'Coptic',
  'Cyrillic',
  'Devanagari',
  'Ethiopic',
  'Georgian',
  'Greek',
  'Gujarati',
  'Gurmukhi',
  'Han',
  'Hangul',
  'Hebrew',
  'Hiragana',
  'Inherited',
  'Kannada',
  'Katakana',
  'Khmer',
  'Lao',
  'Latin',
  'Malayalam',
  'Myanmar',
  'Oriya',
  'Sinhala',
  'Tamil',
  'Telugu',
  'Thai',
  'Tibetan',
]
const scriptPatterns = scripts.map((name) => [name, new RegExp('^\\p{Script=' + name + '}$', 'u')] as const)
const blocks = [
  [0, 127, 'Basic Latin'],
  [128, 255, 'Latin-1 Supplement'],
  [256, 383, 'Latin Extended-A'],
  [384, 591, 'Latin Extended-B'],
  [592, 687, 'IPA Extensions'],
  [768, 879, 'Combining Diacritical Marks'],
  [880, 1023, 'Greek and Coptic'],
  [1024, 1279, 'Cyrillic'],
  [1424, 1535, 'Hebrew'],
  [1536, 1791, 'Arabic'],
  [1872, 1919, 'Arabic Supplement'],
  [2208, 2303, 'Arabic Extended-A'],
  [2304, 2431, 'Devanagari'],
  [3584, 3711, 'Thai'],
  [8192, 8303, 'General Punctuation'],
  [8352, 8399, 'Currency Symbols'],
  [12288, 12351, 'CJK Symbols and Punctuation'],
  [12352, 12447, 'Hiragana'],
  [12448, 12543, 'Katakana'],
  [19968, 40959, 'CJK Unified Ideographs'],
  [44032, 55215, 'Hangul Syllables'],
  [65280, 65519, 'Halfwidth and Fullwidth Forms'],
  [127744, 128511, 'Miscellaneous Symbols and Pictographs'],
  [128512, 128591, 'Emoticons'],
  [129280, 129535, 'Supplemental Symbols and Pictographs'],
] as const
const poSample = 'msgid ""\nmsgstr ""\n"Language: fr\\n"\n\nmsgid "Hello"\nmsgstr "Bonjour"\n'
const rtlSample = 'مرحبًا بالعالم 123'
const escapePath = (str: string) => str.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&')

function wrap(value: string, max: number, locale: string) {
  const segmenter = new Intl.Segmenter(locale || undefined, { granularity: 'grapheme' })
  const breaks = new Intl.Segmenter(locale || undefined, { granularity: 'word' })
  const result: string[] = []
  for (const line of value.split(/\r\n?|\n/)) {
    let current = '',
      count = 0
    for (const { segment } of breaks.segment(line)) {
      const chars = Array.from(segmenter.segment(segment), (value) => value.segment)
      if (count + chars.length > max && count > 0 && segment.trim()) {
        result.push(current.trimEnd())
        current = ''
        count = 0
      }
      for (const char of chars) {
        if (count === max) {
          result.push(current.trimEnd())
          current = ''
          count = 0
        }
        if (count || char.trim()) {
          current += char
          count++
        }
      }
    }
    result.push(current.trimEnd())
  }
  return result
}

export const operations = [
  operation(
    220,
    'نقل أسماء الملفات إلى أحرف لاتينية',
    'general',
    [b('One filename per line', 'اسم ملف واحد في كل سطر', 'résumé.pdf\nMünchen.txt')],
    ([value]) => {
      const names = itemList(value)
      if (names.length > 1000 || names.some((name) => /[\\/\u0000-\u001f]/.test(name))) invalid()
      return names
        .map((name) =>
          name
            .normalize('NFKD')
            .replace(/\p{M}/gu, '')
            .replace(
              /[ßæœøłđþð]/gi,
              (ch) =>
                (({ ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', þ: 'th', ð: 'd' }) as Record<string, string>)[
                  ch.toLowerCase()
                ],
            )
            .replace(/[^\x20-\x7e]/gu, (char) => '_' + char.codePointAt(0)!.toString(16) + '_'),
        )
        .join('\n')
    },
    'resume.pdf\nMunchen.txt',
    p(
      'Normalize European Latin letters in filenames and escape remaining non-ASCII code points.',
      'بسّط الحروف اللاتينية الأوروبية في أسماء الملفات ورمّز المحارف الأخرى.',
    ),
  ),
  operation(
    284,
    'تمييز عبارات المبني للمجهول بالإنجليزية',
    'text',
    [textInput('The files were carefully edited. We released the update.')],
    ([value]) => [...value.matchAll(passive)].map((match) => match.index + 1 + '\t' + match[0]).join('\n') || '—',
    '11\twere carefully edited',
    p(
      'Flag common passive voice patterns in English for manual review.',
      'ميّز أنماط المبني للمجهول الشائعة بالإنجليزية لمراجعتها يدويًا.',
    ),
  ),
  operation(
    286,
    'تمييز العبارات الإنجليزية المبتذلة',
    'text',
    [textInput('At the end of the day, it was a piece of cake.')],
    ([value]) =>
      [...value.matchAll(new RegExp('\\b(?:' + clichés.map(escapePath).join('|') + ')\\b', 'gi'))]
        .map((match) => match.index + 1 + '\t' + match[0])
        .join('\n') || '—',
    '1\tAt the end of the day\n33\tpiece of cake',
  ),
  operation(
    287,
    'مدقق الإملاء البريطاني والأمريكي',
    'text',
    [
      textInput('The colour of the theater was blue.'),
      choice(p('Preferred spelling', 'الإملاء المفضل'), [
        ['us', 'American', 'أمريكي'],
        ['uk', 'British', 'بريطاني'],
      ]),
    ],
    ([value, direction]) => {
      const map = new Map(direction === 'us' ? spellingPairs : spellingPairs.map(([uk, us]) => [us, uk]))
      return (
        [...value.matchAll(/\b[a-z]+\b/gi)]
          .filter((match) => map.has(match[0].toLowerCase()))
          .map((match) => match.index + 1 + '\t' + match[0] + ' → ' + map.get(match[0].toLowerCase()))
          .join('\n') || '—'
      )
    },
    '5\tcolour → color',
    p(
      'Review common US and UK spelling variants. Check context before applying suggestions.',
      'راجع الفروق الإملائية الأمريكية والبريطانية الشائعة وتحقق من السياق قبل التعديل.',
    ),
  ),
  operation(
    293,
    'فحص اتساق أسماء الشخصيات',
    'text',
    [
      textInput('Mariam met Maryam. Then Mariam left.'),
      b(
        'One character per line, preferred name followed by variants separated by |',
        'شخصية لكل سطر، الاسم المعتمد ثم البدائل مفصولة بعلامة |',
        'Mariam | Maryam | Mariem',
      ),
    ],
    ([source, value]) => {
      const names = itemList(value).map((row) =>
        row
          .split('|')
          .map((name) => name.trim())
          .filter(Boolean),
      )
      if (
        names.length > 100 ||
        !names.length ||
        names.some((row) => row.length < 2 || row.length > 15 || row.some((alias) => alias.length > 80))
      )
        invalid()
      return (
        names
          .flatMap(([main, ...variants]) => {
            const pattern = new RegExp(
              '(?<![\\p{L}\\p{N}_])(?:' +
                variants
                  .sort((a, b) => b.length - a.length)
                  .map(escapePath)
                  .join('|') +
                ')(?![\\p{L}\\p{N}_])',
              'giu',
            )
            return [...source.matchAll(pattern)].map((match) => match.index + 1 + '\t' + match[0] + ' → ' + main)
          })
          .join('\n') || '—'
      )
    },
    '12\tMaryam → Mariam',
  ),
  operation(
    305,
    'معاينة اتجاه النص العربي من اليمين لليسار',
    'text',
    [
      textInput(rtlSample),
      choice(p('Paragraph direction', 'اتجاه الفقرة'), [
        ['rtl', 'Right to left', 'من اليمين لليسار'],
        ['ltr', 'Left to right', 'من اليسار لليمين'],
        ['auto', 'Automatic per line', 'تلقائي لكل سطر'],
      ]),
    ],
    ([input, mode]) => {
      const lines = input.split(/\r\n?|\n/)
      if (lines.length > 25 || lines.some((line) => [...line].length > 90))
        invalid('Use up to 25 lines, 90 characters each.', 'استخدم حتى ٢٥ سطرًا و٩٠ محرفًا لكل سطر.')
      const height = 28 + lines.length * 29
      const chart =
        '<rect width="930" height="' +
        height +
        '" fill="#17171c"/>' +
        lines
          .map((line, i) => {
            const dir =
              mode === 'auto' ? (/^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(line) ? 'rtl' : 'ltr') : mode
            return (
              '<text x="' +
              (dir === 'rtl' ? 906 : 24) +
              '" direction="' +
              dir +
              '" text-anchor="start" unicode-bidi="embed" y="' +
              (28 + i * 29) +
              '" fill="#fff" font-size="20">' +
              escapeMarkup(line) +
              '</text>'
            )
          })
          .join('')
      return { ...svg(chart, 930, height, 'rtl-preview.svg'), text: input }
    },
    rtlSample,
  ),
  operation(
    307,
    'العثور على اسم محرف Unicode ونقطة ترميزه',
    'text',
    [textInput('Aé😀')],
    ([value]) => {
      const result = [...value]
      if (result.length > 1000) invalid()
      return result.map((ch) => codePoint(ch) + '\t' + (unicodeName(ch) ?? 'Unassigned')).join('\n')
    },
    'U+0041\tLATIN CAPITAL LETTER A\nU+00E9\tLATIN SMALL LETTER E WITH ACUTE\nU+1F600\tGRINNING FACE',
  ),
  operation(
    308,
    'تحليل كتل ومحارف Unicode بحسب نظام الكتابة',
    'text',
    [textInput('Aض')],
    ([value]) => {
      const chars = [...value]
      if (chars.length > 1000) invalid()
      return chars
        .map((ch) => {
          const value = ch.codePointAt(0)!
          const block = blocks.find(([start, end]) => value >= start && value <= end)?.[2] ?? 'Block not indexed'
          const script = scriptPatterns.find(([, pattern]) => pattern.test(ch))?.[0] ?? 'Other script'
          return codePoint(ch) + '\t' + block + '\t' + script
        })
        .join('\n')
    },
    'U+0041\tBasic Latin\tLatin\nU+0636\tArabic\tArabic',
    p(
      'Identify common Unicode blocks and scripts for each code point.',
      'حدّد كتل وأنظمة كتابة Unicode الشائعة لكل نقطة ترميز.',
    ),
  ),
  operation(
    309,
    'تحويل النص بين تخطيطات لوحات المفاتيح',
    'text',
    [
      textInput('ghbdtn'),
      choice(p('Typed layout', 'التخطيط المدخل'), layoutChoices),
      { ...choice(p('Intended layout', 'التخطيط المقصود'), layoutChoices), sample: 'russian' },
    ],
    ([value, from, to]) => {
      const source = layout(from as keyof typeof layouts),
        dest = layout(to as keyof typeof layouts)
      const tokens = from === 'arabic' ? value.split(/(لا|[\s\S])/).filter(Boolean) : [...value]
      return tokens
        .map((char) => {
          const translated = dest[source.indexOf(char.toLowerCase())]
          return translated === undefined
            ? char
            : char.toUpperCase() === char && char.toLowerCase() !== char
              ? translated.toUpperCase()
              : translated
        })
        .join('')
    },
    'привет',
    p(
      'Map unshifted keys by position for US, French, Russian and Arabic layouts. Shared punctuation passes through.',
      'حوّل المفاتيح وفق مواضعها بين التخطيطات الأمريكية والفرنسية والروسية والعربية.',
    ),
  ),
  operation(
    319,
    'محرر ترجمات Gettext PO',
    'developer',
    [
      b('Gettext PO document', 'مستند Gettext PO', poSample),
      f('Exact message ID', 'معرّف الرسالة المطابق', 'Hello'),
      f('New translation', 'الترجمة الجديدة', 'Salut'),
    ],
    ([source, id, translation]) => {
      const newline = source.includes('\r\n') ? '\r\n' : '\n'
      const lines = source.split(/\r\n|\n/)
      let edited = -1,
        end = -1
      for (let row = 0; row < lines.length; row++) {
        const match = /^msgid\s+(".*")$/.exec(lines[row])
        if (!match) continue
        let message = JSON.parse(match[1]) as string
        let next = row + 1
        while (/^".*"$/.test(lines[next] ?? '')) message += JSON.parse(lines[next++]) as string
        if (message !== id) continue
        if (edited >= 0 || !/^msgstr\s+".*"$/.test(lines[next] ?? ''))
          invalid('Enter a unique singular message ID.', 'أدخل معرّف رسالة مفردًا وفريدًا.')
        edited = next
        while (/^".*"$/.test(lines[++next] ?? '')) {
          /* Keep the end of the original translation block. */
        }
        end = next
      }
      if (edited < 0 || /[\u0000-\u0007\u000b\u000e-\u001f]/.test(translation)) invalid()
      lines.splice(edited, end - edited, 'msgstr ' + JSON.stringify(translation))
      return outputFile(lines.join(newline), 'messages.po', 'text/plain')
    },
    /msgid "Hello"\nmsgstr "Salut"/,
  ),
  operation(
    325,
    'معاينة فرص التفاف الأسطر في Unicode',
    'text',
    [
      textInput('Open Kit works locally.'),
      decimal(p('Maximum graphemes per line', 'أقصى عدد محارف مركبة في السطر'), 10, true),
      f('Segmentation language', 'لغة التجزئة', 'en'),
    ],
    ([value, width, locale]) => {
      const cap = Number(width)
      if (cap < 4 || cap > 200 || value.length > 50000 || !/^[a-zA-Z0-9-]{2,30}$/.test(locale)) invalid()
      try {
        return wrap(value, cap, locale).join('\n')
      } catch {
        return invalid()
      }
    },
    'Open Kit\nworks\nlocally.',
    p(
      'Preview grapheme-aware line wrapping with locale-aware word segmentation.',
      'عاين التفاف الأسطر حسب المحارف المركبة مع تجزئة الكلمات وفق اللغة.',
    ),
  ),
  operation(
    550,
    'معاينة التفاف النص بعرض محدد',
    'design',
    [
      textInput('Open Kit works locally.'),
      decimal(p('Column width in graphemes', 'عرض العمود بالمحارف المركبة'), 10, true),
      choice(p('Alignment', 'المحاذاة'), [
        ['start', 'Start', 'البداية'],
        ['middle', 'Center', 'الوسط'],
        ['end', 'End', 'النهاية'],
      ]),
    ],
    ([value, width, alignment]) => {
      const cap = Number(width)
      if (cap < 4 || cap > 120 || value.length > 8000) invalid()
      const lines = wrap(value, cap, 'en')
      if (lines.length > 100) invalid()
      const px = cap * 11 + 32,
        height = 22 * lines.length + 32
      return {
        ...svg(
          '<rect width="' +
            px +
            '" height="' +
            height +
            '" fill="#17171c"/>' +
            lines
              .map(
                (line, i) =>
                  '<text x="' +
                  (alignment === 'start' ? 16 : alignment === 'end' ? px - 16 : px / 2) +
                  '" text-anchor="' +
                  alignment +
                  '" y="' +
                  (28 + 22 * i) +
                  '" fill="#fff" font-family="monospace" font-size="16">' +
                  escapeMarkup(line) +
                  '</text>',
              )
              .join(''),
          px,
          height,
          'wrapped-text.svg',
        ),
        text: lines.join('\n'),
      }
    },
    'Open Kit\nworks\nlocally.',
  ),
]
