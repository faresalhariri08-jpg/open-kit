import { useEffect, useMemo, useRef, useState } from 'react'
import { type Locale } from '../registry'
import { say } from '../tools/ui'
import type { Panel } from './model'

function Clock({ zones, locale }: { zones: string[]; locale: Locale }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 350)
    return () => window.clearInterval(id)
  }, [])
  const clocks = useMemo(
    () =>
      zones.map((zone) => ({
        zone,
        formatter: new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en-GB', {
          timeZone: zone,
          dateStyle: 'medium',
          timeStyle: 'medium',
          hourCycle: 'h23',
        }),
      })),
    [zones, locale],
  )
  return (
    <ul className="utility-clock-list">
      {clocks.map(({ zone, formatter }) => (
        <li key={zone}>
          <strong dir="ltr">{zone}</strong> · <time>{formatter.format(now)}</time>
        </li>
      ))}
    </ul>
  )
}
const padded = (n: number) => String(n).padStart(2, '0')
function formatTime(ms: number, precise = false) {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  return (
    padded(Math.floor(seconds / 3600)) +
    ':' +
    padded(Math.floor(seconds / 60) % 60) +
    ':' +
    padded(seconds % 60) +
    (precise ? '.' + padded(Math.floor(ms / 10) % 100) : '')
  )
}
function Timer({ phases, stopwatch, locale }: Extract<Panel, { kind: 'timer' }> & { locale: Locale }) {
  const [start, setStart] = useState<number | null>(null)
  const [carried, setCarried] = useState(0)
  const [now, setNow] = useState(0)
  const [laps, setLaps] = useState<number[]>([])
  const total = phases.reduce((sum, phase) => sum + phase.seconds * 1000, 0)
  const elapsed = carried + (start === null ? 0 : Math.max(0, now - start))
  const complete = !stopwatch && elapsed >= total
  const active = start !== null && !complete
  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => setNow(performance.now()), stopwatch ? 31 : 160)
    return () => window.clearInterval(id)
  }, [active, stopwatch])
  let offset = 0
  const phase = phases.find((p) => {
    offset += p.seconds * 1000
    return elapsed < offset
  })
  const left = stopwatch ? elapsed : complete ? 0 : Math.ceil((offset - elapsed) / 1000) * 1000
  function toggle() {
    const t = performance.now()
    if (active) {
      setCarried(carried + Math.max(0, t - start!))
      setStart(null)
    } else {
      if (complete) setCarried(0)
      setNow(t)
      setStart(t)
    }
  }
  function reset() {
    setStart(null)
    setCarried(0)
    setNow(0)
    setLaps([])
  }
  const label = complete
    ? say(locale, 'Finished', 'انتهى')
    : stopwatch
      ? say(locale, 'Stopwatch', 'ساعة الإيقاف')
      : phase?.label.startsWith('Work')
        ? say(locale, phase.label, 'تمرين ' + phase.label.slice(5))
        : phase?.label === 'Rest'
          ? say(locale, 'Rest', 'راحة')
          : say(locale, 'Countdown', 'العد التنازلي')
  return (
    <section className="utility-live-panel">
      <p role="status">{label}</p>
      <p className="utility-timer-value" role="timer" dir="ltr">
        {formatTime(left, stopwatch)}
      </p>
      <div className="toolbar">
        <button type="button" className="button secondary" onClick={toggle}>
          {active ? say(locale, 'Pause', 'إيقاف مؤقت') : say(locale, 'Start', 'ابدأ')}
        </button>
        <button type="button" className="button secondary" onClick={reset}>
          {say(locale, 'Reset', 'أعد الضبط')}
        </button>
        {stopwatch && (
          <button
            type="button"
            className="button secondary"
            disabled={!active || laps.length >= 100}
            onClick={() => setLaps([...laps, carried + Math.max(0, performance.now() - start!)])}
          >
            {say(locale, 'Record lap', 'سجّل لفة')}
          </button>
        )}
      </div>
      {laps.length > 0 && (
        <ol>
          {laps.map((v, i) => (
            <li key={i} dir="ltr">
              {formatTime(v - (laps[i - 1] ?? 0), true)} · {formatTime(v, true)} {say(locale, 'total', 'إجمالي')}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
function Typing({ phrase, locale }: { phrase: string; locale: Locale }) {
  const [start, setStart] = useState<number | null>(null),
    [complete, setComplete] = useState<number | null>(null)
  const [value, setValue] = useState('')
  const area = useRef<HTMLTextAreaElement>(null)
  const expected = [...phrase],
    actual = [...value]
  const matching = actual.reduce((sum, ch, i) => sum + Number(ch === expected[i]), 0)
  const minutes = complete !== null && start !== null ? Math.max(0.1, complete - start) / 60000 : null
  const accuracy = actual.length ? ((matching / Math.max(actual.length, expected.length)) * 100).toFixed(1) : '0.0'
  return (
    <section className="utility-live-panel">
      <p className="utility-typing-passage" dir="auto">
        {phrase}
      </p>
      <label className="tool-field">
        <span>{say(locale, 'Type the passage', 'اكتب المقطع')}</span>
        <textarea
          ref={area}
          rows={4}
          dir="auto"
          maxLength={2000}
          autoComplete="off"
          spellCheck={false}
          readOnly={complete !== null}
          value={value}
          onPaste={(event) => event.preventDefault()}
          onChange={(event) => {
            if (start === null) setStart(performance.now())
            setValue(event.target.value)
            if (event.target.value === phrase) setComplete(performance.now())
          }}
        />
      </label>
      <div className="toolbar">
        <button
          type="button"
          className="button secondary"
          disabled={!value || start === null || complete !== null}
          onClick={() => setComplete(performance.now())}
        >
          {say(locale, 'Finish', 'أنهِ الاختبار')}
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setValue('')
            setStart(null)
            setComplete(null)
            area.current?.focus()
          }}
        >
          {say(locale, 'Restart', 'ابدأ من جديد')}
        </button>
      </div>
      {minutes !== null && (
        <p role="status">
          {say(locale, 'Words per minute', 'كلمات في الدقيقة')} {Math.round(matching / 5 / minutes)} ·{' '}
          {say(locale, 'Accuracy', 'الدقة')} {accuracy}%
        </p>
      )}
    </section>
  )
}
function Ipa({ symbols, initial, locale }: Extract<Panel, { kind: 'ipa' }> & { locale: Locale }) {
  const [value, setValue] = useState(initial)
  const field = useRef<HTMLTextAreaElement>(null)
  const [status, setStatus] = useState('')
  function add(symbol: string) {
    const el = field.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? start
    if (value.length + symbol.length > 10000) return
    setValue(value.slice(0, start) + symbol + value.slice(end))
    setStatus('')
    window.requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + symbol.length, start + symbol.length)
    })
  }
  return (
    <section className="utility-live-panel">
      <label className="tool-field">
        <span>{say(locale, 'IPA text', 'نص IPA')}</span>
        <textarea
          ref={field}
          dir="auto"
          rows={4}
          maxLength={10000}
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setStatus('')
          }}
        />
      </label>
      <div className="utility-symbol-keys">
        {symbols.map((symbol) => (
          <button
            type="button"
            key={symbol}
            className="button secondary"
            onClick={() => add(symbol)}
            aria-label={say(locale, 'Insert ', 'أدرج ') + symbol}
          >
            {symbol}
          </button>
        ))}
        <button type="button" className="button secondary" onClick={() => add(' ')}>
          {say(locale, 'Space', 'مسافة')}
        </button>
      </div>
      <div className="toolbar">
        <button
          type="button"
          className="button secondary"
          disabled={!value}
          onClick={() =>
            void (async () => {
              try {
                await navigator.clipboard.writeText(value)
                setStatus(say(locale, 'Copied', 'نُسخ النص'))
              } catch {
                setStatus(say(locale, 'Copy unavailable', 'النسخ غير متاح'))
              }
            })()
          }
        >
          {say(locale, 'Copy text', 'انسخ النص')}
        </button>
        {status && <output>{status}</output>}
      </div>
    </section>
  )
}

export function LiveTool({ panel, locale }: { panel: Panel; locale: Locale }) {
  if (panel.kind === 'clock') return <Clock zones={panel.zones} locale={locale} />
  if (panel.kind === 'timer') return <Timer {...panel} locale={locale} />
  if (panel.kind === 'typing') return <Typing phrase={panel.phrase} locale={locale} />
  if (panel.kind === 'ipa') return <Ipa {...panel} locale={locale} />
  const design =
    panel.style === 'solid' ? ' utility-focus-solid' : panel.style === 'dotted' ? ' utility-focus-dotted' : ''
  return (
    <section className={'utility-live-panel' + design}>
      <p>
        {say(
          locale,
          'Press Tab and Shift+Tab to move between controls.',
          'اضغط Tab أو Shift+Tab للتنقل بين عناصر التحكم.',
        )}
      </p>
      <div className="toolbar">
        <button type="button" className="button secondary">
          {say(locale, 'Sample button', 'زر تجريبي')}
        </button>
        <label className="tool-field">
          <span>{say(locale, 'Sample field', 'حقل تجريبي')}</span>
          <input type="text" />
        </label>
        <label>
          <input type="checkbox" /> {say(locale, 'Sample checkbox', 'خانة اختيار تجريبية')}
        </label>
      </div>
    </section>
  )
}
