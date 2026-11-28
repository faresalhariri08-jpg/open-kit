import { cloneElement, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactElement } from 'react'
import { Copy, Download, FileUp, LoaderCircle } from 'lucide-react'
import { t, type Locale, type Translation } from '../registry'
import { ToolError } from './logic'
import type { Work } from './processing.worker'

export type Props = { locale: Locale }
export function say(locale: Locale, en: string, ar: string) { return t([en, ar], locale) }

export function Field({ label, children, help }: {
  label: string, children: ReactElement<{ id?: string, 'aria-describedby'?: string }>, help?: string,
}) {
  const id = useId()
  const hintId = id + '-hint'
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {cloneElement(children, { id, 'aria-describedby': help ? hintId : undefined })}
    {help && <small id={hintId}>{help}</small>}
  </div>
}

export function Action({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={['button', 'primary', props.className].filter(Boolean).join(' ')}>{children}</button>
}

export function ErrorLine({ message }: { message: string }) {
  return message ? <p className="error" role="alert">{message}</p> : null
}

export function explain(error: unknown, locale: Locale) {
  return error instanceof ToolError ? say(locale, error.english, error.arabic) : say(locale, 'Processing failed. Verify the input and try again.', 'فشلت المعالجة. تحقق من المدخلات وأعد المحاولة.')
}

export function useJob<T>(locale: Locale) {
  const [value, setValue] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef(false)
  async function run(task: () => Promise<T>) {
    if (active.current) return
    active.current = true
    setValue(null)
    setError('')
    setBusy(true)
    try { setValue(await task()) }
    catch (error) { setError(explain(error, locale)) }
    finally { active.current = false; setBusy(false) }
  }
  return { value, error, busy, run, clear: () => { setValue(null); setError('') } }
}

export function workerJob<T>(work: Work, transfer: ArrayBuffer[] = []) {
  return new Promise<T>((resolve, reject) => {
    const worker = new Worker(new URL('./processing.worker.ts', import.meta.url), { type: 'module' })
    const timer = window.setTimeout(() => {
      worker.terminate()
      reject(new ToolError('Processing timed out. Try a smaller input.', 'انتهت مهلة المعالجة. جرّب مدخلًا أصغر.'))
    }, 60_000)
    const cleanup = () => { window.clearTimeout(timer); worker.terminate() }
    worker.onmessage = ({ data }: MessageEvent<{ result: T } | { message: Translation }>) => {
      cleanup()
      if ('message' in data) reject(new ToolError(...data.message))
      else resolve(data.result)
    }
    worker.onerror = worker.onmessageerror = () => { cleanup(); reject(new Error('Worker failed')) }
    try { worker.postMessage(work, transfer) }
    catch (error) { cleanup(); reject(error) }
  })
}

export function Busy({ locale }: Props) {
  return <span className="busy" role="status"><LoaderCircle size={16} />{say(locale, 'Processing…', 'جارٍ المعالجة…')}</span>
}

export function CopyButton({ value, locale, label }: { value: string, locale: Locale, label?: string }) {
  const [state, setState] = useState<'ready' | 'copied' | 'error'>('ready')
  useEffect(() => { setState('ready') }, [value])
  async function copy() {
    try { await navigator.clipboard.writeText(value); setState('copied') }
    catch { setState('error') }
  }
  return <button type="button" className="button secondary" onClick={copy} aria-live="polite">
    <Copy size={15} aria-hidden="true" />{state === 'copied' ? say(locale, 'Copied', 'تم النسخ') :
      state === 'error' ? say(locale, 'Copy failed', 'تعذّر النسخ') : label || say(locale, 'Copy', 'نسخ')}
  </button>
}

export function useObjectUrl(blob: Blob | null) {
  const [current, setCurrent] = useState<{ blob: Blob, url: string } | null>(null)
  useEffect(() => {
    if (!blob) { setCurrent(null); return }
    const url = URL.createObjectURL(blob)
    setCurrent({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return current?.blob === blob ? current?.url || '' : ''
}

export function DownloadLink({ url, name, locale }: { url: string, name: string, locale: Locale }) {
  return url ? <a className="button secondary" href={url} download={name}><Download size={16} aria-hidden="true" />{say(locale, 'Download', 'تنزيل')}</a> : null
}

export function FilePicker({ locale, accept, onFiles, multiple, disabled, help, name }: Props & {
  accept?: string, onFiles: (files: File[]) => void, multiple?: boolean, disabled?: boolean, help?: string, name?: string,
}) {
  return <label className="file-picker">
    <span className="file-icon"><FileUp size={22} aria-hidden="true" /></span>
    <strong>{name || say(locale, multiple ? 'Choose files' : 'Choose a file', multiple ? 'اختر الملفات' : 'اختر ملفًا')}</strong>
    {help && <small>{help}</small>}
    <input type="file" accept={accept} multiple={multiple} disabled={disabled} onChange={event => {
      const files = [...(event.currentTarget.files || [])]
      event.currentTarget.value = ''
      if (files.length) onFiles(files)
    }} />
  </label>
}

export function ResultText({ value, locale }: { value: string, locale: Locale }) {
  return <div className="result"><div className="result-head"><strong>{say(locale, 'Result', 'النتيجة')}</strong><CopyButton value={value} locale={locale} /></div>
    <textarea className="monospace" dir="auto" aria-label={say(locale, 'Result', 'النتيجة')} readOnly value={value} rows={Math.min(14, Math.max(2, value.split('\n').length))} />
  </div>
}

export function fileLimit(files: File[], maxMiB: number, maxCount = 1) {
  if (files.length > maxCount || files.reduce((size, file) => size + file.size, 0) > maxMiB * 1024 ** 2) {
    throw new ToolError(`Use up to ${maxCount} file(s), ${maxMiB} MiB total.`, `استخدم حتى ${maxCount} ملفًا بحجم إجمالي أقصاه ${maxMiB} ميبيبايت.`)
  }
}

export function byteLabel(size: number, locale: Locale) {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  return size >= 1024 ** 2 ? format.format(size / 1024 ** 2) + ' MiB' : size >= 1024 ? format.format(size / 1024) + ' KiB' : format.format(size) + ' B'
}

export const stem = (name: string) => name.replace(/\.[^.]+$/, '') || 'file'
