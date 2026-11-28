import { useEffect, useState } from 'react'
import { Plus, Printer, X } from 'lucide-react'
import { convertUnit, gpa, invoiceTotals, palette, ToolError, unitGroups, type InvoiceItem, type UnitGroup } from './logic'
import { Action, Busy, CopyButton, DownloadLink, ErrorLine, Field, explain, say, useJob, useObjectUrl, type Props } from './ui'

export function QrTool({ locale }: Props) {
  const [text, setText] = useState('')
  const job = useJob<Blob>(locale)
  const url = useObjectUrl(job.value)
  return <div className="tool-fields">
    <Field label={say(locale, 'Link or text', 'الرابط أو النص')} help={say(locale, 'Up to 1,200 UTF-8 bytes.', 'حتى 1200 بايت بترميز UTF-8.')}>
      <textarea rows={4} dir="auto" value={text} maxLength={1200} disabled={job.busy} placeholder="https://example.com" onChange={event => { setText(event.target.value); job.clear() }} />
    </Field>
    <div className="toolbar">
      <Action disabled={!text.trim() || job.busy} onClick={() => job.run(async () => {
        if (new TextEncoder().encode(text).length > 1200) throw new ToolError('Use up to 1,200 UTF-8 bytes.', 'استخدم حتى 1200 بايت بترميز UTF-8.')
        const QRCode = await import('qrcode')
        const canvas = await QRCode.toCanvas(text, { scale: 8, margin: 4, errorCorrectionLevel: 'M' })
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
        if (!blob) throw new Error('PNG export failed')
        return blob
      })}>{say(locale, 'Generate QR code', 'أنشئ رمز QR')}</Action>
      {job.busy && <Busy locale={locale} />}
      <DownloadLink url={url} name="qr-code.png" locale={locale} />
    </div>
    <ErrorLine message={job.error} />
    {url && <img src={url} className="qr-preview" alt={say(locale, 'Generated QR code', 'رمز QR الناتج')} />}
  </div>
}

export function UnitTool({ locale }: Props) {
  const [group, setGroup] = useState<UnitGroup>('length')
  const [input, setInput] = useState('1')
  const [from, setFrom] = useState('m')
  const [to, setTo] = useState('ft')
  const units = Object.keys(unitGroups[group])
  const names = { length: ['Length', 'الطول'], mass: ['Mass', 'الكتلة'], temperature: ['Temperature', 'درجة الحرارة'],
    area: ['Area', 'المساحة'], volume: ['Volume', 'الحجم'], speed: ['Speed', 'السرعة'] } as const
  const result = input ? convertUnit(group, Number(input), from, to) : NaN
  const formatted = Number.isFinite(result) ? new Intl.NumberFormat(locale, {
    maximumSignificantDigits: 10, notation: result !== 0 && (Math.abs(result) < 1e-6 || Math.abs(result) >= 1e12) ? 'scientific' : 'standard',
  }).format(result) : ''
  return <div className="tool-fields">
    <div className="field-grid">
      <Field label={say(locale, 'Measurement', 'نوع القياس')}><select value={group} onChange={event => {
        const key = event.target.value as UnitGroup
        const choices = Object.keys(unitGroups[key])
        setGroup(key); setFrom(choices[0]); setTo(choices[1])
      }}>{Object.entries(names).map(([key, labels]) => <option value={key} key={key}>{labels[locale === 'ar' ? 1 : 0]}</option>)}</select></Field>
      <Field label={say(locale, 'Value', 'القيمة')}><input type="number" step="any" value={input} onChange={event => setInput(event.target.value)} /></Field>
      <Field label={say(locale, 'From', 'من')}><select value={from} onChange={event => setFrom(event.target.value)}>{units.map(unit => <option key={unit}>{unit}</option>)}</select></Field>
      <Field label={say(locale, 'To', 'إلى')}><select value={to} onChange={event => setTo(event.target.value)}>{units.map(unit => <option key={unit}>{unit}</option>)}</select></Field>
    </div>
    <div className="toolbar"><button className="button secondary" type="button" onClick={() => { setFrom(to); setTo(from) }}>{say(locale, 'Swap units', 'بدّل الوحدتين')}</button></div>
    {formatted ? <output className="large-result" aria-live="polite"><bdi>{formatted} {to}</bdi></output> :
      input && <ErrorLine message={say(locale, 'Enter a finite value within the supported range.', 'أدخل قيمة محدودة ضمن النطاق المدعوم.')} />}
  </div>
}

type GpaRow = { id: number, points: string, credits: string }
export function GpaTool({ locale }: Props) {
  const [scale, setScale] = useState(4)
  const [rows, setRows] = useState<GpaRow[]>([{ id: 1, points: '', credits: '' }, { id: 2, points: '', credits: '' }])
  const [next, setNext] = useState(3)
  const [result, setResult] = useState<ReturnType<typeof gpa>>(null)
  const [error, setError] = useState('')
  const update = (newRows: GpaRow[]) => { setRows(newRows); setResult(null); setError('') }
  return <form className="tool-fields" onSubmit={event => {
    event.preventDefault()
    try { setResult(gpa(rows, scale)); setError('') } catch (error) { setResult(null); setError(explain(error, locale)) }
  }}>
    <Field label={say(locale, 'GPA scale', 'مقياس المعدل')}><select value={scale} onChange={event => { setScale(+event.target.value); setResult(null); setError('') }}><option>4</option><option>5</option></select></Field>
    {rows.map((row, index) => <div className="item-row gpa-row" key={row.id}>
      <Field label={say(locale, 'Course', 'المقرر') + ' ' + (index + 1) + ' · ' + say(locale, 'Grade points', 'النقاط')}>
        <input type="number" min={0} max={scale} step="any" value={row.points} onChange={event => update(rows.map(item => item.id === row.id ? { ...item, points: event.target.value } : item))} />
      </Field>
      <Field label={say(locale, 'Credits', 'الساعات')}><input type="number" min={.01} max={100} step="any" value={row.credits} onChange={event => update(rows.map(item => item.id === row.id ? { ...item, credits: event.target.value } : item))} /></Field>
      <button type="button" className="icon-button" disabled={rows.length === 1} aria-label={say(locale, 'Remove course', 'احذف المقرر') + ' ' + (index + 1)} onClick={() => update(rows.filter(item => item.id !== row.id))}><X size={17} /></button>
    </div>)}
    <div className="toolbar">
      <button className="button secondary" type="button" disabled={rows.length >= 30} onClick={() => { update([...rows, { id: next, points: '', credits: '' }]); setNext(next + 1) }}><Plus size={16} />{say(locale, 'Add course', 'أضف مقررًا')}</button>
      <Action type="submit" disabled={rows.every(row => !row.credits && !row.points)}>{say(locale, 'Calculate GPA', 'احسب المعدل')}</Action>
    </div>
    <ErrorLine message={error} />
    {result && <output className="large-result" aria-live="polite"><bdi>{result.gpa.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {scale}</bdi>
      <small>{result.credits.toLocaleString(locale)} {say(locale, 'total credits', 'إجمالي الساعات')}</small></output>}
  </form>
}

export function TimerTool({ locale }: Props) {
  const [minutes, setMinutes] = useState('25')
  const [remaining, setRemaining] = useState(25 * 60_000)
  const [endTime, setEndTime] = useState<number | null>(null)
  const [finished, setFinished] = useState(false)
  useEffect(() => {
    if (endTime === null) return
    function tick() {
      const next = Math.max(0, endTime! - Date.now())
      setRemaining(next)
      if (!next) { setEndTime(null); setFinished(true) }
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [endTime])
  function reset(value = minutes) {
    setMinutes(value)
    setEndTime(null)
    setRemaining(Number(value) * 60_000)
    setFinished(false)
  }
  const seconds = Math.ceil(remaining / 1000)
  const valid = Number.isInteger(+minutes) && +minutes >= 1 && +minutes <= 180
  return <div className="tool-fields">
    <div className="toolbar">
      <Field label={say(locale, 'Minutes', 'الدقائق')}><input type="number" value={minutes} min={1} max={180} disabled={endTime !== null} onChange={event => reset(event.target.value)} /></Field>
      {[[25, say(locale, '25 min focus', 'تركيز 25 دقيقة')], [5, say(locale, '5 min break', 'استراحة 5 دقائق')]] .map(([value, label]) =>
        <button key={value} type="button" className="button secondary" onClick={() => reset(String(value))}>{label}</button>)}
    </div>
    <div className="timer-clock" role="timer" dir="ltr" aria-label={say(locale, 'Remaining time', 'الوقت المتبقي')}>
      {valid ? String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0') : '––:––'}
    </div>
    <div className="toolbar">
      <Action disabled={!valid} onClick={() => {
        if (endTime !== null) { setRemaining(Math.max(0, endTime - Date.now())); setEndTime(null) }
        else { setFinished(false); setEndTime(Date.now() + (remaining || +minutes * 60_000)) }
      }}>{endTime !== null ? say(locale, 'Pause', 'إيقاف مؤقت') : remaining && remaining < +minutes * 60_000 ? say(locale, 'Resume', 'استئناف') : say(locale, 'Start', 'ابدأ')}</Action>
      <button type="button" className="button secondary" onClick={() => reset()}>{say(locale, 'Reset', 'إعادة ضبط')}</button>
    </div>
    {finished && <p className="status" role="status">{say(locale, 'Session complete.', 'اكتملت الجلسة.')}</p>}
  </div>
}

export function PaletteTool({ locale }: Props) {
  const [color, setColor] = useState('#82243d')
  const [mode, setMode] = useState('analogous')
  const colors = palette(color, mode)
  function download() {
    const css = ':root {\n' + colors.map((value, index) => '  --color-' + (index + 1) + ': ' + value + ';').join('\n') + '\n}\n'
    const url = URL.createObjectURL(new Blob([css], { type: 'text/css' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'palette.css'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
  return <div className="tool-fields">
    <div className="field-grid">
      <Field label={say(locale, 'Base color', 'اللون الأساسي')}><input type="color" value={color} onChange={event => setColor(event.target.value)} /></Field>
      <Field label={say(locale, 'Harmony', 'التناغم')}><select value={mode} onChange={event => setMode(event.target.value)}>
        <option value="analogous">{say(locale, 'Analogous', 'متجاورة')}</option><option value="mono">{say(locale, 'Monochromatic', 'أحادية اللون')}</option>
        <option value="complement">{say(locale, 'Complementary', 'متكاملة')}</option><option value="triad">{say(locale, 'Triadic', 'ثلاثية')}</option>
      </select></Field>
    </div>
    <div className="swatches">{colors.map((hex, index) => <div key={index}>
      <svg viewBox="0 0 100 65" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="65" fill={hex} /></svg>
      <CopyButton locale={locale} value={hex} label={hex} />
    </div>)}</div>
    <div><Action onClick={download}>{say(locale, 'Download CSS', 'نزّل CSS')}</Action></div>
  </div>
}

function blankItem(id: number) { return { id, description: '', quantity: '1', rate: '' } }
export function InvoiceTool({ locale }: Props) {
  const [seller, setSeller] = useState('')
  const [client, setClient] = useState('')
  const [number, setNumber] = useState('')
  const [date, setDate] = useState('')
  useEffect(() => {
    const today = new Date()
    const local = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
    setDate(previous => previous || local.map(part => String(part).padStart(2, '0')).join('-'))
  }, [])
  const [currency, setCurrency] = useState(locale === 'ar' ? 'SAR' : 'USD')
  const [tax, setTax] = useState('0')
  const [rows, setRows] = useState([blankItem(1)])
  const [next, setNext] = useState(2)
  const [result, setResult] = useState<ReturnType<typeof invoiceTotals> | null>(null)
  const [error, setError] = useState('')
  const invalidate = () => { setResult(null); setError('') }
  const money = (amount: number) => new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount / 100)
  const update = (id: number, key: keyof InvoiceItem, value: string) => {
    setRows(rows.map(item => item.id === id ? { ...item, [key]: value } : item)); invalidate()
  }
  return <div className="tool-fields">
    <form className="tool-fields print-hide" onSubmit={event => {
      event.preventDefault()
      try {
        if (!seller.trim() || !client.trim() || !number.trim()) throw new ToolError('Enter seller, client and invoice number.', 'أدخل بيانات البائع والعميل ورقم الفاتورة.')
        setResult(invoiceTotals(rows, tax)); setError('')
      } catch (error) { setResult(null); setError(explain(error, locale)) }
    }}>
      <div className="field-grid">
        <Field label={say(locale, 'Seller', 'البائع')}><textarea dir="auto" required maxLength={160} rows={2} value={seller} onChange={event => { setSeller(event.target.value); invalidate() }} /></Field>
        <Field label={say(locale, 'Client', 'العميل')}><textarea dir="auto" required maxLength={160} rows={2} value={client} onChange={event => { setClient(event.target.value); invalidate() }} /></Field>
        <Field label={say(locale, 'Invoice number', 'رقم الفاتورة')}><input required maxLength={40} value={number} onChange={event => { setNumber(event.target.value); invalidate() }} /></Field>
        <Field label={say(locale, 'Issue date', 'تاريخ الإصدار')}><input type="date" required value={date} onChange={event => { setDate(event.target.value); invalidate() }} /></Field>
        <Field label={say(locale, 'Currency', 'العملة')}><select value={currency} onChange={event => { setCurrency(event.target.value); invalidate() }}>{['USD', 'SAR', 'EUR', 'GBP', 'AED', 'CAD', 'AUD', 'INR', 'EGP'].map(code => <option key={code}>{code}</option>)}</select></Field>
        <Field label={say(locale, 'Tax (%)', 'الضريبة (%)')}><input type="number" min={0} max={100} step=".01" required value={tax} onChange={event => { setTax(event.target.value); invalidate() }} /></Field>
      </div>
      {rows.map((row, index) => <div key={row.id} className="item-row invoice-row">
        <Field label={say(locale, 'Item', 'البند') + ' ' + (index + 1)}><input dir="auto" required maxLength={120} value={row.description} onChange={event => update(row.id, 'description', event.target.value)} /></Field>
        <Field label={say(locale, 'Qty', 'الكمية')}><input type="number" min=".001" max="9999.999" step=".001" required value={row.quantity} onChange={event => update(row.id, 'quantity', event.target.value)} /></Field>
        <Field label={say(locale, 'Unit price', 'سعر الوحدة')}><input type="number" min="0" max="9999999.99" step=".01" required value={row.rate} onChange={event => update(row.id, 'rate', event.target.value)} /></Field>
        <button className="icon-button" type="button" disabled={rows.length === 1} aria-label={say(locale, 'Remove item', 'احذف البند') + ' ' + (index + 1)} onClick={() => { setRows(rows.filter(item => item.id !== row.id)); invalidate() }}><X size={16} /></button>
      </div>)}
      <div className="toolbar">
        <button type="button" className="button secondary" disabled={rows.length >= 20} onClick={() => { setRows([...rows, blankItem(next)]); setNext(next + 1); invalidate() }}><Plus size={16} />{say(locale, 'Add item', 'أضف بندًا')}</button>
        <Action type="submit">{say(locale, 'Preview invoice', 'عاين الفاتورة')}</Action>
        {result && <button type="button" className="button secondary" onClick={() => window.print()}><Printer size={16} />{say(locale, 'Print / Save PDF', 'طباعة / حفظ PDF')}</button>}
      </div>
      <ErrorLine message={error} />
    </form>
    {result && <section className="invoice-document result" aria-label={say(locale, 'Invoice preview', 'معاينة الفاتورة')}>
      <h2>{say(locale, 'Invoice', 'فاتورة')} <bdi>{number}</bdi></h2><p>{date}</p>
      <dl className="field-grid"><div><dt>{say(locale, 'Seller', 'البائع')}</dt><dd dir="auto">{seller}</dd></div><div><dt>{say(locale, 'Bill to', 'المفوَّتر له')}</dt><dd dir="auto">{client}</dd></div></dl>
      <div className="table-scroll"><table>
        <thead><tr><th>{say(locale, 'Item', 'البند')}</th><th>{say(locale, 'Qty', 'الكمية')}</th><th>{say(locale, 'Unit price', 'سعر الوحدة')}</th><th>{say(locale, 'Amount', 'المبلغ')}</th></tr></thead>
        <tbody>{rows.map((row, index) => <tr key={row.id}><td dir="auto">{row.description}</td><td>{row.quantity}</td><td>{money(Math.round(+row.rate * 100))}</td><td>{money(result.lineAmounts[index])}</td></tr>)}</tbody>
      </table></div>
      <dl className="key-values invoice-totals"><div><dt>{say(locale, 'Subtotal', 'المجموع الفرعي')}</dt><dd>{money(result.subtotal)}</dd></div>
      <div><dt>{say(locale, 'Tax', 'الضريبة')} ({tax}%)</dt><dd>{money(result.tax)}</dd></div>
      <div><dt>{say(locale, 'Total', 'الإجمالي')}</dt><dd>{money(result.total)}</dd></div></dl>
    </section>}
  </div>
}
