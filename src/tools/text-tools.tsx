import { useState } from 'react'
import { changeCase, generatePassword, hashAlgorithms, ipv4, wordStats } from './logic'
import { Action, Busy, ErrorLine, Field, FilePicker, ResultText, explain, fileLimit, say, useJob, workerJob, type Props } from './ui'

const textLimit = 250_000

function TextTransform({ locale, kind }: Props & { kind: 'json' | 'base64' }) {
  const [input, setInput] = useState('')
  const [mode, setMode] = useState(kind === 'json')
  const job = useJob<string>(locale)
  const json = kind === 'json'
  const reset = (value: string) => { setInput(value); job.clear() }
  return <div className="tool-fields">
    <Field label={say(locale, 'Input', 'المدخل')}>
      <textarea dir="auto" className="monospace" rows={8} maxLength={textLimit} value={input}
        placeholder={json ? '{"project": "Open Kit"}' : say(locale, 'Paste text here', 'ألصق النص هنا')}
        onChange={event => reset(event.target.value)} disabled={job.busy} />
    </Field>
    <div className="toolbar">
      <Field label={say(locale, 'Operation', 'العملية')}>
        <select disabled={job.busy} value={String(mode)} onChange={event => { setMode(event.target.value === 'true'); job.clear() }}>
          <option value={json ? 'true' : 'false'}>{json ? say(locale, 'Format', 'تنسيق') : say(locale, 'Encode', 'ترميز')}</option>
          <option value={json ? 'false' : 'true'}>{json ? say(locale, 'Minify', 'تصغير') : say(locale, 'Decode', 'فك الترميز')}</option>
        </select>
      </Field>
      <Action disabled={!input || job.busy} onClick={() => job.run(() => workerJob({ type: kind, content: input, mode }))}>{say(locale, 'Run', 'تنفيذ')}</Action>
      <button type="button" className="button secondary" disabled={!input || job.busy} onClick={() => reset('')}>{say(locale, 'Clear', 'مسح')}</button>
      {job.busy && <Busy locale={locale} />}
    </div>
    <ErrorLine message={job.error} />
    {job.value !== null && <ResultText value={job.value} locale={locale} />}
  </div>
}

export function JsonTool(props: Props) { return <TextTransform {...props} kind="json" /> }
export function Base64Tool(props: Props) { return <TextTransform {...props} kind="base64" /> }

export function PasswordTool({ locale }: Props) {
  const [length, setLength] = useState('20')
  const [enabled, setEnabled] = useState([true, true, true, true])
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const labels = [say(locale, 'Uppercase', 'أحرف كبيرة'), say(locale, 'Lowercase', 'أحرف صغيرة'), say(locale, 'Numbers', 'أرقام'), say(locale, 'Symbols', 'رموز')]
  return <div className="tool-fields">
    <Field label={say(locale, 'Password length', 'طول كلمة المرور')}>
      <input type="number" min={8} max={128} value={length} onChange={event => { setLength(event.target.value); setError(''); setValue('') }} />
    </Field>
    <fieldset className="check-group"><legend>{say(locale, 'Character sets', 'مجموعات المحارف')}</legend>
      {labels.map((label, index) => <label key={label}><input type="checkbox" checked={enabled[index]} onChange={event => {
        setEnabled(enabled.map((value, i) => i === index ? event.target.checked : value)); setError(''); setValue('')
      }} />{label}</label>)}
    </fieldset>
    <div><Action onClick={() => {
      setError('')
      try { setValue(generatePassword(Number(length), enabled)) } catch (error) { setValue(''); setError(explain(error, locale)) }
    }}>{say(locale, 'Generate password', 'إنشاء كلمة مرور')}</Action></div>
    <ErrorLine message={error} />
    {value && <ResultText value={value} locale={locale} />}
  </div>
}

export function HashTool({ locale }: Props) {
  const [algorithm, setAlgorithm] = useState('SHA-256')
  const [mode, setMode] = useState('text')
  const [input, setInput] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const job = useJob<string>(locale)
  return <div className="tool-fields">
    <fieldset disabled={job.busy} className="tool-fields">
      <div className="field-grid">
        <Field label={say(locale, 'Algorithm', 'الخوارزمية')}><select value={algorithm} onChange={event => { setAlgorithm(event.target.value); job.clear() }}>
          {hashAlgorithms.map(option => <option key={option}>{option}</option>)}
        </select></Field>
        <Field label={say(locale, 'Input type', 'نوع المدخل')}><select value={mode} onChange={event => { setMode(event.target.value); job.clear() }}>
          <option value="text">{say(locale, 'Text', 'نص')}</option><option value="file">{say(locale, 'File', 'ملف')}</option>
        </select></Field>
      </div>
      {mode === 'text' ? <Field label={say(locale, 'Text', 'النص')}>
        <textarea dir="auto" rows={5} maxLength={textLimit} value={input} onChange={event => { setInput(event.target.value); job.clear() }} />
      </Field> : <FilePicker locale={locale} name={file?.name} help="100 MiB" onFiles={files => { setFile(files[0]); job.clear() }} />}
    </fieldset>
    <div className="toolbar"><Action disabled={job.busy || (mode === 'file' && !file)} onClick={() => job.run(async () => {
      if (mode === 'file' && file) fileLimit([file], 100)
      const data = mode === 'file' && file ? await file.arrayBuffer() : new TextEncoder().encode(input).buffer
      return workerJob({ type: 'hash', algorithm, data }, [data])
    })}>{say(locale, 'Calculate hash', 'احسب البصمة')}</Action>{job.busy && <Busy locale={locale} />}</div>
    <ErrorLine message={job.error} />
    {job.value && <ResultText value={job.value} locale={locale} />}
  </div>
}

export function WordTool({ locale }: Props) {
  const [value, setValue] = useState('')
  const stats = wordStats(value, locale)
  const items = [[stats.words, say(locale, 'Words', 'الكلمات')], [stats.characters, say(locale, 'Characters', 'المحارف')],
    [stats.lines, say(locale, 'Lines', 'الأسطر')], [stats.minutes, say(locale, 'Reading minutes', 'دقائق القراءة')]] as const
  return <div className="tool-fields">
    <Field label={say(locale, 'Your text', 'النص')}><textarea dir="auto" rows={9} maxLength={textLimit} value={value} onChange={event => setValue(event.target.value)} /></Field>
    <dl className="metrics" aria-live="polite">{items.map(([count, label]) => <div key={label}><dt>{label}</dt><dd>{count.toLocaleString(locale)}</dd></div>)}</dl>
  </div>
}

export function CaseTool({ locale }: Props) {
  const [value, setValue] = useState('')
  const [mode, setMode] = useState('upper')
  return <div className="tool-fields">
    <Field label={say(locale, 'Your text', 'النص')}><textarea dir="auto" rows={6} maxLength={textLimit} value={value} onChange={event => setValue(event.target.value)} /></Field>
    <Field label={say(locale, 'Case style', 'حالة الأحرف')}><select value={mode} onChange={event => setMode(event.target.value)}>
      <option value="upper">{say(locale, 'UPPERCASE', 'أحرف كبيرة')}</option><option value="lower">{say(locale, 'lowercase', 'أحرف صغيرة')}</option>
      <option value="title">{say(locale, 'Title Case', 'صيغة العنوان')}</option><option value="sentence">{say(locale, 'Sentence case', 'صيغة الجملة')}</option>
    </select></Field>
    {value && <ResultText locale={locale} value={changeCase(value, mode)} />}
  </div>
}

export function SubnetTool({ locale }: Props) {
  const [value, setValue] = useState('')
  const [result, setResult] = useState<ReturnType<typeof ipv4> | null>(null)
  const [error, setError] = useState('')
  const labels = {
    network: say(locale, 'Network', 'الشبكة'), mask: say(locale, 'Subnet mask', 'قناع الشبكة'),
    broadcast: say(locale, 'Broadcast', 'البث'), first: say(locale, 'First host', 'أول مضيف'),
    last: say(locale, 'Last host', 'آخر مضيف'), usable: say(locale, 'Usable addresses', 'العناوين المتاحة'),
  }
  return <form className="tool-fields" onSubmit={event => {
    event.preventDefault(); setError('')
    try { setResult(ipv4(value)) } catch (error) { setResult(null); setError(explain(error, locale)) }
  }}>
    <Field label={say(locale, 'IPv4 address and prefix', 'عنوان IPv4 والبادئة')}><input type="text" dir="ltr" className="monospace" maxLength={32} value={value}
      onChange={event => { setValue(event.target.value); setError(''); setResult(null) }} placeholder="192.168.1.42/24" required /></Field>
    <div><Action type="submit">{say(locale, 'Calculate subnet', 'احسب الشبكة الفرعية')}</Action></div>
    <ErrorLine message={error} />
    {result && <dl className="key-values">{Object.entries(result).map(([key, val]) => <div key={key}><dt>{labels[key as keyof typeof labels]}</dt><dd><bdi>{val ?? '—'}</bdi></dd></div>)}</dl>}
  </form>
}
