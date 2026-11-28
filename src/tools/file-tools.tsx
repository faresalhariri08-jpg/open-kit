import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { ToolError } from './logic'
import { encodeWav } from './wav'
import { Action, Busy, DownloadLink, ErrorLine, Field, FilePicker, byteLabel, explain, fileLimit, say, stem, useJob, useObjectUrl, workerJob, type Props } from './ui'

export function PdfTool({ locale, merge }: Props & { merge: boolean }) {
  const [files, setFiles] = useState<File[]>([])
  const [range, setRange] = useState('')
  const job = useJob<Blob>(locale)
  const url = useObjectUrl(job.value)
  function move(index: number, direction: number) {
    const list = [...files]
    const next = index + direction
    const moved = list[index]
    list[index] = list[next]
    list[next] = moved
    setFiles(list)
    job.clear()
  }
  return <div className="tool-fields">
    <FilePicker locale={locale} disabled={job.busy} accept=".pdf,application/pdf" multiple={merge} help={merge ? say(locale, 'Up to 20 PDFs · 64 MiB total', 'حتى 20 ملف PDF · إجمالي 64 ميبيبايت') : 'PDF · 64 MiB'}
      onFiles={selected => { setFiles(merge ? [...files, ...selected] : selected); job.clear() }} />
    {files.length > 0 && <ol className="file-list">{files.map((file, index) => <li key={file.name + index}>
      <span><bdi>{file.name}</bdi><small>{byteLabel(file.size, locale)}</small></span>
      <div className="row-actions">
        {merge && <>
          <button type="button" disabled={job.busy || !index} onClick={() => move(index, -1)} aria-label={say(locale, 'Move up', 'حرّك لأعلى') + ' ' + file.name}><ChevronUp size={16} /></button>
          <button type="button" disabled={job.busy || index === files.length - 1} onClick={() => move(index, 1)} aria-label={say(locale, 'Move down', 'حرّك لأسفل') + ' ' + file.name}><ChevronDown size={16} /></button>
        </>}
        <button type="button" disabled={job.busy} onClick={() => { setFiles(files.filter((_, i) => i !== index)); job.clear() }}
          aria-label={say(locale, 'Remove', 'إزالة') + ' ' + file.name}><X size={16} /></button>
      </div>
    </li>)}</ol>}
    {!merge && <Field label={say(locale, 'Pages and ranges', 'الصفحات والنطاقات')}>
      <input dir="ltr" placeholder="1, 3–5" maxLength={1024} value={range} disabled={job.busy} onChange={event => { setRange(event.target.value); job.clear() }} />
    </Field>}
    <div className="toolbar">
      <Action disabled={job.busy || files.length < (merge ? 2 : 1) || (!merge && !range.trim())} onClick={() => job.run(async () => {
        fileLimit(files, 64, merge ? 20 : 1)
        const buffers = await Promise.all(files.map(file => file.arrayBuffer()))
        const data = await workerJob<ArrayBuffer>({ type: 'pdf', buffers, range: merge ? undefined : range }, buffers)
        return new Blob([data], { type: 'application/pdf' })
      })}>{merge ? say(locale, 'Merge PDFs', 'ادمج الملفات') : say(locale, 'Extract pages', 'استخرج الصفحات')}</Action>
      {job.busy && <Busy locale={locale} />}
      <DownloadLink locale={locale} name={merge ? 'merged.pdf' : stem(files[0]?.name || '') + '-pages.pdf'} url={url} />
    </div>
    <ErrorLine message={job.error} />
  </div>
}
export function MergePdfTool(props: Props) { return <PdfTool {...props} merge /> }
export function ExtractPdfTool(props: Props) { return <PdfTool {...props} merge={false} /> }

type ImageMode = 'compress' | 'resize' | 'metadata'
const supportedImages = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp'

async function decodeImage(file: File) {
  fileLimit([file], 24)
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const jpeg = header[0] === 255 && header[1] === 216 && header[2] === 255
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => header[i] === byte)
  const webp = String.fromCharCode(...header.slice(0, 4)) === 'RIFF' && String.fromCharCode(...header.slice(8, 12)) === 'WEBP'
  if (!jpeg && !png && !webp) throw new ToolError('Choose a JPEG, PNG or WebP image.', 'اختر صورة JPEG أو PNG أو WebP.')
  const image = await createImageBitmap(file)
  if (image.width * image.height > 32_000_000 || image.width > 8192 || image.height > 8192) {
    image.close()
    throw new ToolError('Choose an image up to 8,192 px per side and 32 megapixels.', 'اختر صورة حتى 8192 بكسل لكل جانب و32 ميغابكسل.')
  }
  return image
}

export function ImageTool({ locale, mode }: Props & { mode: ImageMode }) {
  const [file, setFile] = useState<File | null>(null)
  const [quality, setQuality] = useState('80')
  const [mime, setMime] = useState('image/webp')
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [locked, setLocked] = useState(true)
  const [original, setOriginal] = useState<{ width: number, height: number } | null>(null)
  const [error, setError] = useState('')
  const job = useJob<Blob>(locale)
  const preview = useObjectUrl(job.value)
  useEffect(() => {
    if (!file) return
    let active = true
    decodeImage(file).then(image => {
      if (active) {
        setOriginal({ width: image.width, height: image.height })
        setWidth(String(image.width)); setHeight(String(image.height))
      }
      image.close()
    }).catch(error => { if (active) setError(explain(error, locale)) })
    return () => { active = false }
  }, [file, locale])
  const outputType = mode === 'compress' ? mime : 'image/png'
  const extension = outputType.split('/')[1].replace('jpeg', 'jpg')
  const filename = stem(file?.name || '') + '-' + (mode === 'metadata' ? 'clean' : mode === 'resize' ? 'resized' : 'compressed') + '.' + extension
  function resizeInput(value: string, horizontal: boolean) {
    if (horizontal) setWidth(value)
    else setHeight(value)
    if (locked && original) {
      const ratio = original.width / original.height
      if (horizontal) setHeight(value ? String(Math.max(1, Math.round(+value / ratio))) : '')
      else setWidth(value ? String(Math.max(1, Math.round(+value * ratio))) : '')
    }
    job.clear()
  }
  return <div className="tool-fields">
    <FilePicker locale={locale} disabled={job.busy} accept={supportedImages} help="JPEG · PNG · WebP · 24 MiB" name={file?.name}
      onFiles={files => { setFile(files[0]); setOriginal(null); setError(''); job.clear() }} />
    {original && <p className="muted compact"><bdi>{original.width} × {original.height} px</bdi> · {byteLabel(file!.size, locale)}</p>}
    <fieldset disabled={job.busy} className="tool-fields">
      {mode === 'resize' && <>
        <div className="field-grid">
          <Field label={say(locale, 'Width (px)', 'العرض (بكسل)')}><input type="number" min={1} max={8192} value={width} onChange={event => resizeInput(event.target.value, true)} /></Field>
          <Field label={say(locale, 'Height (px)', 'الارتفاع (بكسل)')}><input type="number" min={1} max={8192} value={height} onChange={event => resizeInput(event.target.value, false)} /></Field>
        </div>
        <label className="checkbox"><input type="checkbox" checked={locked} onChange={event => {
          setLocked(event.target.checked)
          if (event.target.checked && width && original) setHeight(String(Math.max(1, Math.round(+width * original.height / original.width))))
          job.clear()
        }} />{say(locale, 'Keep original aspect ratio', 'حافظ على النسبة الأصلية')}</label>
      </>}
      {mode === 'compress' && <div className="field-grid">
        <Field label={say(locale, 'Output format', 'تنسيق الناتج')}><select value={mime} onChange={event => { setMime(event.target.value); job.clear() }}>
          <option value="image/webp">WebP</option><option value="image/jpeg">JPEG</option></select></Field>
        <Field label={say(locale, 'Quality', 'الجودة') + ' · ' + quality + '%'}>
          <input type="range" min={5} max={100} value={quality} onChange={event => { setQuality(event.target.value); job.clear() }} />
        </Field>
      </div>}
    </fieldset>
    <div className="toolbar">
      <Action disabled={!original || !file || job.busy} onClick={() => job.run(async () => {
        const image = await decodeImage(file!)
        try {
          const w = mode === 'resize' ? Number(width) : image.width
          const h = mode === 'resize' ? Number(height) : image.height
          if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 8192 || h > 8192 || w * h > 32_000_000) {
            throw new ToolError('Use whole dimensions within 8,192 px per side and 32 megapixels.', 'استخدم أبعادًا صحيحة ضمن 8192 بكسل لكل جانب و32 ميغابكسل.')
          }
          const canvas = document.createElement('canvas')
          canvas.width = w; canvas.height = h
          const context = canvas.getContext('2d')!
          if (outputType === 'image/jpeg') { context.fillStyle = '#fff'; context.fillRect(0, 0, w, h) }
          context.drawImage(image, 0, 0, w, h)
          const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, outputType, +quality / 100))
          canvas.width = 0; canvas.height = 0
          if (!blob || blob.type !== outputType) throw new ToolError('Your browser cannot export this format. Try JPEG.', 'لا يمكن لمتصفحك تصدير هذا التنسيق. جرّب JPEG.')
          return blob
        } finally { image.close() }
      })}>{mode === 'resize' ? say(locale, 'Resize image', 'غيّر الأبعاد') : mode === 'metadata' ? say(locale, 'Remove metadata', 'أزل البيانات') : say(locale, 'Compress image', 'اضغط الصورة')}</Action>
      {job.busy && <Busy locale={locale} />}
      <DownloadLink locale={locale} name={filename} url={preview} />
    </div>
    <ErrorLine message={error || job.error} />
    {preview && job.value && file && <div className="result">
      <strong>{say(locale, 'Output size', 'حجم الناتج')} · {byteLabel(job.value.size, locale)}</strong>
      {mode === 'compress' && <p className="compact muted">{job.value.size >= file.size ? say(locale, 'The output is as large as or larger than the original. Try lowering quality.', 'الناتج بحجم الأصل أو أكبر. جرّب خفض الجودة.') :
        new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(1 - job.value.size / file.size) + ' ' + say(locale, 'smaller', 'أصغر')}</p>}
      <img className="image-preview" src={preview} alt={say(locale, 'Processed image', 'الصورة المعالَجة')} />
    </div>}
  </div>
}
export function CompressImageTool(props: Props) { return <ImageTool {...props} mode="compress" /> }
export function ResizeImageTool(props: Props) { return <ImageTool {...props} mode="resize" /> }
export function MetadataTool(props: Props) { return <ImageTool {...props} mode="metadata" /> }

export function CipherTool({ locale }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [decrypt, setDecrypt] = useState(false)
  const job = useJob<Blob>(locale)
  const url = useObjectUrl(job.value)
  return <div className="tool-fields">
    <fieldset disabled={job.busy} className="tool-fields">
      <Field label={say(locale, 'Operation', 'العملية')}><select value={String(decrypt)} onChange={event => {
        setDecrypt(event.target.value === 'true'); setFile(null); setPassword(''); setConfirm(''); job.clear()
      }}>
        <option value="false">{say(locale, 'Encrypt', 'تشفير')}</option><option value="true">{say(locale, 'Decrypt', 'فك التشفير')}</option>
      </select></Field>
      <FilePicker locale={locale} onFiles={files => { setFile(files[0]); job.clear() }} name={file?.name} accept={decrypt ? '.ckenc' : undefined} help="32 MiB" />
      <Field label={say(locale, 'Passphrase', 'عبارة المرور')} help={decrypt ? undefined : say(locale, 'At least 12 characters. Store it safely to recover the file.', '12 محرفًا على الأقل. احفظ العبارة لاستعادة الملف.')}>
        <input type="password" dir="auto" autoComplete="off" maxLength={1024} value={password} onChange={event => { setPassword(event.target.value); job.clear() }} />
      </Field>
      {!decrypt && <Field label={say(locale, 'Confirm passphrase', 'أكّد عبارة المرور')}>
        <input type="password" dir="auto" autoComplete="off" maxLength={1024} value={confirm} onChange={event => { setConfirm(event.target.value); job.clear() }} />
      </Field>}
    </fieldset>
    <div className="toolbar">
      <Action disabled={!file || !password || job.busy} onClick={() => job.run(async () => {
        if (!decrypt && password !== confirm) throw new ToolError('The two passphrases must match.', 'يجب أن تتطابق عبارتا المرور.')
        const limit = 32 * 1024 ** 2 + (decrypt ? 52 : 0)
        if (file!.size > limit) throw new ToolError('Choose a file up to 32 MiB.', 'اختر ملفًا حجمه 32 ميبيبايت أو أقل.')
        const data = await file!.arrayBuffer()
        const result = await workerJob<ArrayBuffer>({ type: 'cipher', data, password, decrypt }, [data])
        setPassword(''); setConfirm('')
        return new Blob([result], { type: 'application/octet-stream' })
      })}>{decrypt ? say(locale, 'Decrypt file', 'فك تشفير الملف') : say(locale, 'Encrypt file', 'شفّر الملف')}</Action>
      {job.busy && <Busy locale={locale} />}
      <DownloadLink locale={locale} name={decrypt ? (file?.name.replace(/\.ckenc$/i, '') || 'decrypted') : (file?.name || 'file') + '.ckenc'} url={url} />
    </div>
    <ErrorLine message={job.error} />
  </div>
}

export function AudioTool({ locale }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [start, setStart] = useState('0')
  const [end, setEnd] = useState('')
  const [decoded, setDecoded] = useState<AudioBuffer | null>(null)
  const inputUrl = useObjectUrl(decoded ? file : null)
  const job = useJob<Blob>(locale)
  const load = useJob<AudioBuffer>(locale)
  const url = useObjectUrl(job.value)
  return <div className="tool-fields">
    <FilePicker locale={locale} disabled={load.busy || job.busy} accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac,.opus" name={file?.name}
      help={say(locale, 'Up to 16 MiB · browser-supported audio', 'حتى 16 ميبيبايت · صيغ يدعمها المتصفح')}
      onFiles={files => {
        const selected = files[0]
        setFile(selected); setDecoded(null); job.clear()
        void load.run(async () => {
          fileLimit([selected], 16)
          const context = new AudioContext()
          try {
            let buffer: AudioBuffer
            try { buffer = await context.decodeAudioData(await selected.arrayBuffer()) }
            catch { throw new ToolError('The browser could not decode this audio file.', 'تعذّر على المتصفح فك ترميز هذا الملف الصوتي.') }
            if (buffer.numberOfChannels > 2 || buffer.duration > 900) throw new ToolError('Choose mono or stereo audio up to 15 minutes long.', 'اختر صوتًا أحاديًا أو ثنائيًا حتى 15 دقيقة.')
            setStart('0'); setEnd(String(buffer.duration)); setDecoded(buffer)
            return buffer
          } finally { void context.close() }
        })
      }} />
    {load.busy && <Busy locale={locale} />}
    {inputUrl && <audio controls preload="metadata" src={inputUrl} aria-label={say(locale, 'Audio preview', 'معاينة الصوت')} />}
    {decoded && <div className="field-grid">
      <Field label={say(locale, 'Start (seconds)', 'البداية (بالثواني)')}><input type="number" step="any" min={0} max={decoded.duration} value={start} disabled={job.busy} onChange={event => { setStart(event.target.value); job.clear() }} /></Field>
      <Field label={say(locale, 'End (seconds)', 'النهاية (بالثواني)')}><input type="number" step="any" min={0} max={decoded.duration} value={end} disabled={job.busy} onChange={event => { setEnd(event.target.value); job.clear() }} /></Field>
    </div>}
    <div className="toolbar">
      <Action disabled={!decoded || job.busy} onClick={() => job.run(async () => {
        const source = decoded!
        if (!start || !end || +start < 0 || +end <= +start || +end > source.duration) {
          throw new ToolError('Use a valid start and end within the audio duration.', 'استخدم بداية ونهاية صالحتين ضمن مدة التسجيل.')
        }
        await new Promise(resolve => setTimeout(resolve, 0))
        const channels = Array.from({ length: source.numberOfChannels }, (_, index) => source.getChannelData(index))
        const wav = encodeWav(source.sampleRate, channels, Math.round(+start * source.sampleRate), Math.min(source.length, Math.round(+end * source.sampleRate)))
        return new Blob([wav], { type: 'audio/wav' })
      })}>{say(locale, 'Trim to WAV', 'قص إلى WAV')}</Action>
      {job.busy && <Busy locale={locale} />}
      <DownloadLink locale={locale} name={stem(file?.name || '') + '-trim.wav'} url={url} />
    </div>
    <ErrorLine message={load.error || job.error} />
  </div>
}
