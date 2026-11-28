import { useState, type FormEvent } from 'react'
import { t, type Locale, type Translation } from '../registry'
import { Action, Busy, DownloadLink, ErrorLine, Field, ResultText, say, useJob, useObjectUrl } from '../tools/ui'
import { ToolError } from '../tools/logic'
import type { Group } from './groups'
import { execute, type Download, type FieldSpec, type Input, type Operation, type Output } from './model'

function initial(field: FieldSpec): Input {
  if (field.kind === 'file' || field.kind === 'files') return []
  if (field.kind === 'color') return field.sample
  if (field.kind === 'choice') return field.choices?.[0]?.value ?? ''
  return ''
}

function runInWorker(group: Group, number: number, inputs: Input[]) {
  return new Promise<Output>((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    const timeout = window.setTimeout(() => {
      worker.terminate()
      reject(
        new ToolError('Processing took too long. Try a smaller input.', 'استغرقت المعالجة وقتًا طويلاً. جرّب مدخلاً أصغر.'),
      )
    }, 60_000)
    function cleanup() {
      window.clearTimeout(timeout)
      worker.terminate()
    }
    worker.onmessage = ({ data }: MessageEvent<{ result: Output } | { error: Translation | null }>) => {
      cleanup()
      if ('result' in data) resolve(data.result)
      else reject(data.error ? new ToolError(...data.error) : new Error('Processing failed'))
    }
    worker.onerror = worker.onmessageerror = () => {
      cleanup()
      reject(new Error('Worker failed'))
    }
    try {
      worker.postMessage({ group, number, inputs })
    } catch (error) {
      cleanup()
      reject(error)
    }
  })
}

function IndividualDownload({ download }: { download: Download }) {
  const url = useObjectUrl(download.blob)
  return url ? (
    <a className="button secondary" href={url} download={download.name}>
      {download.label ?? download.name}
    </a>
  ) : null
}

export function ExpansionWorkspace({
  operation,
  locale,
  group,
}: {
  operation: Operation
  locale: Locale
  group: Group
}) {
  const [inputs, setInputs] = useState<Input[]>(() => operation.fields.map(initial))
  const job = useJob<Output>(locale)
  const result = job.value
  const url = useObjectUrl(result?.file?.blob ?? null)

  function update(index: number, value: Input) {
    setInputs((current) => current.map((old, i) => (i === index ? value : old)))
    job.clear()
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const isolated =
      ['image', 'audio', 'video', 'files', 'web', 'developer', 'codes', 'privacy'].includes(group) &&
      operation.number !== 390
    void job.run(() => (isolated ? runInWorker(group, operation.number, inputs) : execute(operation, inputs)))
  }

  function example() {
    setInputs(
      operation.fields.map((field, i) => (field.kind === 'file' || field.kind === 'files' ? inputs[i] : field.sample)),
    )
    job.clear()
  }

  return (
    <form onSubmit={onSubmit} className="tool-fields">
      {operation.fields.map((field, index) => {
        const value = inputs[index]
        const label = t(field.label, locale)
        const required = !field.empty
        const common = { disabled: job.busy, required }
        const current = typeof value === 'string' ? value : ''
        const updateText = (value: string) => update(index, value)
        return (
          <Field key={index} label={label}>
            {field.kind === 'file' || field.kind === 'files' ? (
              <input
                {...common}
                type="file"
                {...(field.directory ? { webkitdirectory: '' } : {})}
                accept={field.accept}
                multiple={field.kind === 'files'}
                onChange={(event) => update(index, Array.from(event.currentTarget.files ?? []))}
              />
            ) : field.kind === 'multiline' ? (
              <textarea
                {...common}
                dir="auto"
                rows={5}
                maxLength={500_000}
                value={current}
                onChange={(event) => updateText(event.currentTarget.value)}
              />
            ) : field.kind === 'choice' ? (
              <select {...common} value={current} onChange={(event) => updateText(event.currentTarget.value)}>
                {field.choices?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label, locale)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                {...common}
                type={
                  field.kind === 'date' || field.kind === 'color' || field.kind === 'password' ? field.kind : 'text'
                }
                dir="auto"
                autoComplete={field.kind === 'password' ? 'off' : undefined}
                inputMode={field.kind === 'integer' ? 'numeric' : field.kind === 'decimal' ? 'decimal' : undefined}
                maxLength={500_000}
                value={current}
                onChange={(event) => updateText(event.currentTarget.value)}
              />
            )}
          </Field>
        )
      })}
      <div className="toolbar">
        <Action type="submit" disabled={job.busy}>
          {say(locale, 'Run tool', 'شغّل الأداة')}
        </Action>
        {operation.fields.some((field) => field.sample) && (
          <button type="button" className="button secondary" disabled={job.busy} onClick={example}>
            {say(locale, 'Load example', 'أدخل مثالًا')}
          </button>
        )}
        {job.busy && <Busy locale={locale} />}
      </div>
      <ErrorLine message={job.error} />
      {result?.preview && url && (
        <img className="expansion-preview" src={url} alt={say(locale, 'Generated image', 'الصورة الناتجة')} />
      )}
      {result?.text !== undefined && <ResultText value={result.text} locale={locale} />}
      {result?.file?.blob.type === 'audio/wav' && url && (
        <audio controls preload="metadata" src={url} aria-label={say(locale, 'Generated audio', 'الصوت الناتج')} />
      )}
      {result?.file && <DownloadLink url={url} name={result.file.name} locale={locale} />}
      {result?.downloads?.length ? (
        <div className="toolbar" aria-label={say(locale, 'Extracted files', 'الملفات المستخرجة')}>
          {result.downloads.map((download) => (
            <IndividualDownload key={download.label ?? download.name} download={download} />
          ))}
        </div>
      ) : null}
    </form>
  )
}
