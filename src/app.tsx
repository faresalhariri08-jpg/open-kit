import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { ChevronRight, CircleDollarSign, Clock3, Code2, Globe2, Heart, LayoutGrid, Menu, Moon, Search, ShieldCheck, Star, Sun, X } from 'lucide-react'
import { categories, href, infoNames, infoPages, popular, related, t, tools, toolsById, type Category, type Locale, type Route, type Tool, type ToolId } from './registry'
import { icon } from './icons'
import type { Props as ToolProps } from './tools/ui'
import { config } from './config'

const categoryList = Object.keys(categories) as Category[]
const validIds = new Set<string>(tools.map(tool => tool.id))
const prefix = 'commonkit.'

function readIds(key: string): ToolId[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(prefix + key) || '[]')
    return Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string' && validIds.has(id)))] : []
  } catch { return [] }
}
function store(key: string, value: string) {
  try { localStorage.setItem(prefix + key, value) } catch { /* Storage may be unavailable. */ }
}
function label(locale: Locale, en: string, ar: string) { return t([en, ar], locale) }

function Brand({ locale }: { locale: Locale }) {
  return <a className="brand" href={href(locale)} aria-label="Open Kit">
    <img src="/mark.svg" width={34} height={34} alt="" /> <span>Open <span>Kit</span></span>
  </a>
}

function SideLink({ children, url, active }: { children: ReactNode, url: string, active?: boolean }) {
  return <a href={url} className={active ? 'side-link active' : 'side-link'} aria-current={active ? 'page' : undefined}>{children}</a>
}

function SupportLink({ locale, className = '' }: { locale: Locale, className?: string }) {
  return <a className={'support-link ' + className} href={href(locale, 'support')}><Heart size={16} aria-hidden="true" />{label(locale, 'Support this project', 'ادعم هذا المشروع')}</a>
}

function Shell({ route, theme, toggleTheme, children }: { route: Route, theme: string, toggleTheme: () => void, children: ReactNode }) {
  const [mobile, setMobile] = useState(false)
  const { locale, path } = route
  const otherLocale = locale === 'ar' ? 'en' : 'ar'
  return <div className="shell">
    <a className="skip-link" href="#main">{label(locale, 'Skip to content', 'انتقل إلى المحتوى')}</a>
    <header className="topbar">
      <div className="top-brand"><button type="button" className="icon-button menu-toggle" aria-expanded={mobile} aria-controls="sidebar"
        aria-label={label(locale, 'Toggle navigation', 'إظهار أو إخفاء التنقل')} onClick={() => setMobile(!mobile)}>{mobile ? <X size={20} /> : <Menu size={20} />}</button><Brand locale={locale} /></div>
      <nav className="top-actions" aria-label={label(locale, 'Preferences and support', 'التفضيلات والدعم')}>
        <a className="locale-switch" href={href(otherLocale, route.found ? path : '')} lang={otherLocale} hrefLang={otherLocale}>
          <Globe2 size={17} aria-hidden="true" />{otherLocale === 'ar' ? 'العربية' : 'English'}
        </a>
        <button className="icon-button theme-toggle" type="button" onClick={toggleTheme} aria-label={theme === 'light' ?
          label(locale, 'Switch to dark mode', 'فعّل الوضع الداكن') : label(locale, 'Switch to light mode', 'فعّل الوضع الفاتح')}>
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
        <SupportLink locale={locale} className="top-support" />
      </nav>
    </header>
    <aside className={mobile ? 'sidebar open' : 'sidebar'} id="sidebar">
      <nav aria-label={label(locale, 'Tools navigation', 'التنقل بين الأدوات')}>
        <div className="side-group">
          <SideLink url={href(locale, 'tools')} active={!path || path === 'tools'}><LayoutGrid size={17} />{label(locale, 'All tools', 'كل الأدوات')}</SideLink>
          <SideLink url={href(locale, 'favorites')} active={path === 'favorites'}><Star size={17} />{label(locale, 'Favorites', 'المفضلة')}</SideLink>
          <SideLink url={href(locale, 'recent')} active={path === 'recent'}><Clock3 size={17} />{label(locale, 'Recently used', 'المستخدمة مؤخرًا')}</SideLink>
        </div>
        <div className="side-group side-categories">
          <p>{label(locale, 'Categories', 'الفئات')}</p>
          {categoryList.map(key => {
            const Icon = icon(key)
            const count = tools.filter(tool => tool.category === key).length
            return <SideLink key={key} url={href(locale, 'categories/' + key)} active={route.category === key}>
              <Icon size={17} />{t(categories[key], locale)}<small>{count.toLocaleString(locale)}</small>
            </SideLink>
          })}
        </div>
        <div className="side-support"><SupportLink locale={locale} /></div>
      </nav>
      <a className="side-privacy" href={href(locale, 'privacy')}><ShieldCheck size={17} aria-hidden="true" />{label(locale, 'Files stay on this device', 'تبقى ملفاتك على هذا الجهاز')}</a>
    </aside>
    <main id="main" className="main" tabIndex={-1}>
      <div className="content">{children}
        <footer className="footer">
          <span>
            Open Kit{path === '' && <> · {label(locale, 'by', 'من إعداد')} <bdi lang="en">Fares Alhariri</bdi></>}
          </span>
          <nav aria-label={label(locale, 'Site information', 'معلومات الموقع')}>
            {infoPages.map(page => <a key={page} href={href(locale, page)}>{t(infoNames[page], locale)}</a>)}
          </nav>
        </footer>
      </div>
    </main>
  </div>
}

const toolShortcuts = [
  { id: 'scanned-pdf-ocr', detail: ['Turn a scanned page into editable text.', 'حوّل صفحة ممسوحة ضوئيًا إلى نص قابل للتحرير.'] },
  { id: 'remove-image-metadata', detail: ['Remove embedded location and camera data.', 'أزل بيانات الموقع والكاميرا المضمّنة.'] },
  { id: 'video-resizer', detail: ['Set the exact dimensions of a video.', 'اضبط أبعاد الفيديو بدقة.'] },
] as const

function HomeHero({ locale, search }: { locale: Locale, search: ReactNode }) {
  const count = tools.length.toLocaleString(locale)
  return <section className="hero" aria-labelledby="home-title">
    <div className="hero-content">
      <h1 id="home-title">{label(locale, count + ' free tools.', count + ' أداة مجانية.')}
        <br /><span>{label(locale, 'Your files stay yours.', 'ملفاتك تبقى معك.')}</span>
      </h1>
      <p>{label(locale,
        'Edit PDFs, images and video, format code, or get a quick calculation. It all runs in your browser, without an account.',
        'حرّر ملفات PDF والصور والفيديو، ونسّق الشيفرات، وأنجز حساباتك بسرعة. كل ذلك في متصفحك دون حساب.')}</p>
      {search}
      <a className="hero-directory-link" href={href(locale, 'tools')}>
        <LayoutGrid size={17} aria-hidden="true" />
        {label(locale, 'Browse all tools', 'تصفّح كل الأدوات')}
      </a>
    </div>
    <nav className="hero-shortcuts" aria-labelledby="home-shortcuts">
      <h2 id="home-shortcuts">{label(locale, 'Try a tool', 'جرّب أداة')}</h2>
      <ul>
        {toolShortcuts.map(({ id, detail }) => {
          const tool = toolsById.get(id)!
          const Icon = icon(tool.icon)
          return <li key={id}>
            <a href={href(locale, 'tools/' + id)}>
              <span className="hero-shortcut-icon"><Icon size={20} strokeWidth={1.7} aria-hidden="true" /></span>
              <span><strong>{t(tool.name, locale)}</strong><span className="hero-shortcut-detail">{t(detail, locale)}</span></span>
            </a>
          </li>
        })}
      </ul>
    </nav>
  </section>
}

function HomeHighlights({ locale }: { locale: Locale }) {
  const count = categoryList.length.toLocaleString(locale)
  const highlights = [
    {
      Icon: ShieldCheck,
      title: label(locale, 'Local processing', 'معالجة محلية'),
      body: label(locale, 'Your files and inputs stay in your browser. Open Kit uses no analytics or tracking cookies.', 'تبقى ملفاتك ومدخلاتك في متصفحك. لا يستخدم Open Kit أدوات تحليل أو ملفات تعريف ارتباط للتتبّع.'),
      link: label(locale, 'Privacy policy', 'سياسة الخصوصية'),
      url: href(locale, 'privacy'),
    },
    {
      Icon: CircleDollarSign,
      title: label(locale, 'Free access', 'وصول مجاني'),
      body: label(locale, 'Use every tool without signing up or paying. You can support the project voluntarily.', 'استخدم كل الأدوات دون تسجيل أو دفع. ويمكنك دعم المشروع طوعًا.'),
      link: label(locale, 'Support options', 'خيارات الدعم'),
      url: href(locale, 'support'),
    },
    {
      Icon: Code2,
      title: label(locale, 'Open source', 'مفتوح المصدر'),
      body: label(locale, 'Open Kit’s source code is MIT licensed. Inspect it, suggest changes, or run your own copy.', 'الشيفرة المصدرية لـ Open Kit متاحة بترخيص MIT. يمكنك مراجعتها أو اقتراح تعديلات أو تشغيل نسختك الخاصة.'),
      link: label(locale, 'Source on GitHub', 'الشيفرة على GitHub'),
      url: 'https://github.com/faresalhariri08-jpg/open-kit',
    },
    {
      Icon: LayoutGrid,
      title: label(locale, count + ' categories, one search', count + ' فئة، وبحث واحد'),
      body: label(locale, 'Find tools for documents, media, privacy, code, business, school and more from the same search box.', 'ابحث من خانة واحدة عن أدوات المستندات والوسائط والخصوصية والبرمجة والأعمال والدراسة وغيرها.'),
    },
    {
      Icon: Star,
      title: label(locale, 'Pick up where you left off', 'تابع من حيث توقفت'),
      body: label(locale, 'Star favorites and reopen recent tools. Save drafts locally in tools that support them.', 'أضف الأدوات إلى المفضلة وعد إلى الأدوات الأخيرة. واحفظ مسوداتك محليًا في الأدوات التي تدعم ذلك.'),
    },
    {
      Icon: Globe2,
      title: label(locale, 'English and Arabic', 'الإنجليزية والعربية'),
      body: label(locale, 'Switch languages across the site, with right-to-left layouts in Arabic. Choose light or dark mode.', 'بدّل اللغة في جميع صفحات الموقع، مع عرض من اليمين إلى اليسار بالعربية. واختر الوضع الفاتح أو الداكن.'),
    },
  ]
  return <section className="directory-section home-highlights" aria-labelledby="home-highlights">
    <h2 id="home-highlights">{label(locale, 'What makes Open Kit different', 'ما الذي يميّز Open Kit؟')}</h2>
    <ul className="home-highlight-grid">
      {highlights.map(({ Icon, title, body, link, url }) => <li key={title} className="home-highlight">
        <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
        <div>
          <h3>{title}</h3>
          <p>{body}</p>
          {url && <a href={url}>{link}</a>}
        </div>
      </li>)}
    </ul>
  </section>
}

function Tile({ tool, locale, favorite, toggle }: { tool: Tool, locale: Locale, favorite: boolean, toggle: () => void }) {
  const Icon = icon(tool.icon)
  return <article className="tile">
    <a className="tile-link" href={href(locale, 'tools/' + tool.id)}>
      <span className={'tile-icon tone-' + tool.category}><Icon size={21} strokeWidth={1.7} aria-hidden="true" /></span>
      <h3>{t(tool.name, locale)}</h3>
      <p>{t(tool.description, locale)}</p>
      <span className="tile-category">{t(categories[tool.category], locale)}</span>
    </a>
    <button type="button" className="tile-star icon-button" aria-pressed={favorite}
      aria-label={label(locale, 'Favorite', 'المفضلة') + ' · ' + t(tool.name, locale)} onClick={toggle}><Star size={17} fill={favorite ? 'currentColor' : 'none'} /></button>
  </article>
}

type Favorites = { favorites: ToolId[], toggleFavorite: (id: ToolId) => void }
function ToolGrid({ items, locale, favorites, toggleFavorite }: Favorites & { items: readonly Tool[], locale: Locale }) {
  return <div className="tool-grid">{items.map(tool => <Tile key={tool.id} tool={tool} locale={locale} favorite={favorites.includes(tool.id)} toggle={() => toggleFavorite(tool.id)} />)}</div>
}

function normalized(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ـ/g, '')
}

function SearchBox({ locale, query, onQuery, input, ready, home }: { locale: Locale, query: string, onQuery: (value: string) => void, input: React.RefObject<HTMLInputElement | null>, ready: boolean, home: boolean }) {
  return <div className="search-box">
    <Search size={21} aria-hidden="true" />
    <input ref={input} type="search" disabled={!ready} value={query} dir="auto" maxLength={100} aria-label={label(locale, 'Search tools', 'ابحث عن أداة')}
      placeholder={home ? label(locale, 'Try “merge PDF” or “QR code”', 'جرّب «دمج PDF» أو «رمز QR»') : label(locale, 'Search any tool…', 'ابحث عن أي أداة…')} onChange={event => onQuery(event.currentTarget.value)} />
    {query ? <button className="icon-button" type="button" onClick={() => { onQuery(''); input.current?.focus() }}
      aria-label={label(locale, 'Clear search', 'امسح البحث')}><X size={18} /></button> : <kbd aria-hidden="true">Ctrl K</kbd>}
  </div>
}

function Directory({ route, favorites, toggleFavorite, recent, ready }: Favorites & { route: Route, recent: ToolId[], ready: boolean }) {
  const { locale, category, path, collection } = route
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 36
  const input = useRef<HTMLInputElement>(null)
  const isHome = path === ''
  const order = collection === 'favorites' ? favorites : recent
  const byId = (id: ToolId) => toolsById.get(id)!
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && input.current) {
        event.preventDefault()
        input.current.focus()
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [])
  const terms = normalized(query).trim().split(/\s+/).filter(Boolean)
  const matching = tools.filter(tool => terms.every(term => normalized([
    ...tool.name, ...tool.description, ...categories[tool.category], tool.keywords, tool.id,
  ].join(' ')).includes(term)))
  const baseTools = collection ? order.map(byId) : category ? tools.filter(tool => tool.category === category) : tools
  const displayed = terms.length ? matching : baseTools
  const pageCount = Math.ceil(displayed.length / pageSize)
  const currentPage = Math.min(page, Math.max(0, pageCount - 1))
  const pageItems = displayed.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
  const sectionTitle = useRef<HTMLHeadingElement>(null)
  function moveTo(next: number) {
    setPage(next)
    sectionTitle.current?.focus()
  }
  const gridProps = { locale, favorites, toggleFavorite }
  const search = <SearchBox locale={locale} query={query} onQuery={value => { setQuery(value); setPage(0) }} input={input} ready={ready} home={isHome} />
  const pageTitle = collection === 'favorites' ? label(locale, 'Favorites', 'المفضلة') : collection === 'recent' ? label(locale, 'Recently used', 'المستخدمة مؤخرًا') :
    category ? t(categories[category], locale) : label(locale, 'All tools', 'كل الأدوات')
  return <>
    {isHome ? <HomeHero locale={locale} search={search} /> : <section className="page-intro">
      <h1>{pageTitle}</h1>
      <p>{collection === 'favorites' ? label(locale, 'Star a tool to keep it here on this device.', 'أضف الأداة إلى المفضلة للاحتفاظ بها هنا على هذا الجهاز.') :
        collection === 'recent' ? label(locale, 'Jump back to tools you opened on this device.', 'عد بسرعة إلى الأدوات التي فتحتها على هذا الجهاز.') :
        label(locale, 'Find a tool and start working in your browser.', 'ابحث عن أداة وابدأ العمل في متصفحك.')}</p>
      {!collection && search}
      {collection === 'recent' && <RecentClear locale={locale} available={order.length > 0} />}
    </section>}
    {!collection && (!isHome || !terms.length) && <nav className="category-strip" aria-label={label(locale, 'Filter by category', 'تصفّح حسب الفئة')}>
      <a className={!category ? 'selected' : ''} href={href(locale, 'tools')}><LayoutGrid size={15} />{label(locale, 'All tools', 'كل الأدوات')}</a>
      {categoryList.map(key => { const Icon = icon(key); return <a key={key} className={category === key ? 'selected' : ''} href={href(locale, 'categories/' + key)}><Icon size={15} />{t(categories[key], locale)}</a> })}
    </nav>}
    {isHome && !terms.length && <section className="directory-section">
      <div className="section-head"><h2>{label(locale, 'Popular tools', 'أدوات رائجة')}</h2>
        <a className="button secondary" href={href(locale, 'tools')}>{label(locale, 'View all tools', 'عرض كل الأدوات')}</a>
      </div>
      <ToolGrid items={popular.map(byId)} {...gridProps} />
    </section>}
    {isHome && !terms.length && recent.length > 0 && <section className="directory-section">
      <div className="section-head"><h2>{label(locale, 'Recently used', 'المستخدمة مؤخرًا')}</h2><a href={href(locale, 'recent')}>{label(locale, 'View history', 'عرض السجل')}</a></div>
      <ToolGrid items={recent.slice(0, 3).map(byId)} {...gridProps} />
    </section>}
    {isHome && !terms.length && <HomeHighlights locale={locale} />}
    <section className="directory-section">
      <div className="section-head"><h2 tabIndex={-1} ref={sectionTitle}>{terms.length ? label(locale, 'Search results', 'نتائج البحث') : isHome ? label(locale, 'All tools', 'كل الأدوات') :
        collection ? label(locale, 'Saved tools', 'الأدوات المحفوظة') : label(locale, 'Available tools', 'الأدوات المتاحة')}</h2>
        <span className="section-count" aria-live="polite">{displayed.length.toLocaleString(locale)} {label(locale, displayed.length === 1 ? 'tool' : 'tools', 'أداة')}</span>
      </div>
      {displayed.length ? <ToolGrid items={pageItems} {...gridProps} /> : <div className="empty">
        <Search size={24} aria-hidden="true" />
        <p>{collection && !ready ? label(locale, 'Loading tools…', 'جارٍ تحميل الأدوات…') :
          collection === 'favorites' ? label(locale, 'Your favorites will appear here.', 'ستظهر أدواتك المفضلة هنا.') :
          collection === 'recent' ? label(locale, 'Your recently opened tools will appear here.', 'ستظهر هنا الأدوات التي فتحتها مؤخرًا.') :
          label(locale, 'No tools match this search.', 'لا توجد أدوات تطابق البحث.')}</p>
        {collection && ready && <a className="button secondary" href={href(locale, 'tools')}>{label(locale, 'Browse tools', 'تصفّح الأدوات')}</a>}
      </div>}
      {pageCount > 1 && <nav className="directory-pagination" aria-label={label(locale, 'Tool directory pages', 'صفحات دليل الأدوات')}>
        <button type="button" className="button secondary" disabled={currentPage === 0} onClick={() => moveTo(currentPage - 1)}>{label(locale, 'Previous', 'السابق')}</button>
        <span aria-live="polite">{(currentPage + 1).toLocaleString(locale)} / {pageCount.toLocaleString(locale)}</span>
        <button type="button" className="button secondary" disabled={currentPage + 1 === pageCount} onClick={() => moveTo(currentPage + 1)}>{label(locale, 'Next', 'التالي')}</button>
      </nav>}
    </section>
    {isHome && !terms.length && <PartnerLinks locale={locale} />}
  </>
}

function RecentClear({ locale, available }: { locale: Locale, available: boolean }) {
  return available ? <button type="button" className="button secondary" onClick={() => {
    store('recent', '[]')
    window.dispatchEvent(new Event('commonkit:clear-recent'))
  }}>{label(locale, 'Clear history', 'امسح السجل')}</button> : null
}

function External({ href: url, children, sponsored = false }: { href: string, children: ReactNode, sponsored?: boolean }) {
  return <a className="button secondary" href={url} target="_blank" rel={sponsored ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}>{children}</a>
}

function PartnerLinks({ locale }: { locale: Locale }) {
  const entries = [
    [config.sponsor, label(locale, 'Sponsored listing', 'إعلان برعاية')],
    [config.affiliate, label(locale, 'Affiliate link', 'رابط تسويق بالعمولة')],
    [config.ad, label(locale, 'Advertisement', 'إعلان')],
  ] as const
  const visible = entries.filter(([item]) => item.url && item.name)
  return visible.length > 0 ? <section className="partner-links" aria-label={label(locale, 'Partners', 'الشركاء')}>
    {visible.map(([item, type]) => <div key={type}><span>{type}</span><External href={item.url} sponsored>{item.name}</External></div>)}
  </section> : null
}

function ToolPage({ tool, locale, favorites, toggleFavorite, Component, ready }: Favorites & { tool: Tool, locale: Locale, ready: boolean, Component?: ComponentType<ToolProps> }) {
  const Icon = icon(tool.icon)
  const favored = favorites.includes(tool.id)
  return <>
    <nav className="breadcrumbs" aria-label={label(locale, 'Breadcrumb', 'مسار التنقل')}>
      <a href={href(locale, 'tools')}>{label(locale, 'All tools', 'كل الأدوات')}</a><ChevronRight size={15} />
      <a href={href(locale, 'categories/' + tool.category)}>{t(categories[tool.category], locale)}</a>
    </nav>
    <section className="tool-intro">
      <span className={'tile-icon tone-' + tool.category}><Icon size={26} strokeWidth={1.65} aria-hidden="true" /></span>
      <div><h1>{t(tool.name, locale)}</h1><p>{t(tool.description, locale)}</p></div>
      <button className="button secondary favorite-action" type="button" aria-pressed={favored} disabled={!ready} onClick={() => toggleFavorite(tool.id)}>
        <Star size={17} fill={favored ? 'currentColor' : 'none'} />{label(locale, 'Favorite', 'المفضلة')}
      </button>
    </section>
    <div className="tool-layout">
      <section className="workspace" aria-label={t(tool.name, locale)} aria-busy={Boolean(Component) && !ready}>
        {Component ? <fieldset className="tool-gate" disabled={!ready}><Component locale={locale} /></fieldset> : <p className="error" role="alert">{label(locale, 'The tool did not load. Refresh this page to try again.', 'تعذّر تحميل الأداة. حدّث الصفحة للمحاولة مجددًا.')}</p>}
      </section>
      <aside className="tool-notes">
        <section><h2>{label(locale, 'How to use', 'طريقة الاستخدام')}</h2><p>{t(tool.instructions, locale)}</p></section>
        <section><h2><ShieldCheck size={17} />{label(locale, 'Local processing', 'معالجة محلية')}</h2><p>{label(locale, 'Your inputs and files stay in this browser.', 'تبقى مدخلاتك وملفاتك في هذا المتصفح.')}</p></section>
      </aside>
    </div>
    <section className="directory-section related">
      <div className="section-head"><h2>{label(locale, 'Related tools', 'أدوات ذات صلة')}</h2></div>
      <ToolGrid locale={locale} items={related(tool)} favorites={favorites} toggleFavorite={toggleFavorite} />
    </section>
  </>
}

function Information({ route }: { route: Route }) {
  const { locale, info } = route
  const l = (en: string, ar: string) => label(locale, en, ar)
  const text = {
    about: [
      l('Open Kit brings everyday utilities into one workspace. It includes a growing collection of tools covering documents, media, privacy, code, text, networking, business, education, design and conversions.', 'يجمع Open Kit الأدوات اليومية في مساحة عمل واحدة. يضم مجموعة متنامية من الأدوات للمستندات والوسائط والخصوصية والشيفرات والنصوص والشبكات والأعمال والتعليم والتصميم والتحويلات.'),
      l('Tools run in the browser and are free to use. You can save favorites, revisit recent tools and switch between English and Arabic.', 'تعمل الأدوات داخل المتصفح وهي مجانية. يمكنك حفظ الأدوات المفضلة والعودة إلى الأدوات الأخيرة والتبديل بين الإنجليزية والعربية.'),
    ],
    contact: [
      l('For a bug report, include the tool name, browser and steps to reproduce it. Leave confidential files, credentials and personal data out of your message.', 'عند الإبلاغ عن خلل، اذكر اسم الأداة والمتصفح وخطوات تكرار المشكلة. تجنّب إرسال الملفات السرية وبيانات الدخول والمعلومات الشخصية.'),
      ...(!config.contactEmail ? [l('A contact address has yet to be configured.', 'لم يُضبط عنوان للتواصل بعد.')] : []),
    ],
    privacy: [
      l('The tools process files and inputs in your browser. The application sends neither to a server and does not use analytics, tracking cookies or embedded ad scripts.', 'تعالج الأدوات الملفات والمدخلات داخل متصفحك دون إرسالها إلى خادم. لا يستخدم التطبيق التحليلات أو ملفات تعريف الارتباط للتتبع أو سكربتات إعلانية مضمّنة.'),
      l('This browser stores your theme, favorite tool IDs and recently opened tool IDs locally. Clear the site’s browser data to remove these settings. Your files and passphrases are used only during the active session. Supported tools can store text drafts in this browser when you choose to save them.', 'يخزّن المتصفح المظهر ومعرّفات الأدوات المفضلة والمفتوحة مؤخرًا محليًا. امسح بيانات الموقع من المتصفح لإزالة هذه الإعدادات. تُستخدم ملفاتك وعبارات المرور خلال الجلسة الحالية فقط. ويمكن للأدوات التي تدعم المسودات تخزين النص في هذا المتصفح عندما تختار حفظه.'),
      l('Hosting providers may log page requests and connection metadata. If you follow a support or partner link, that service applies its own privacy policy.', 'قد يسجّل مزوّدو الاستضافة طلبات الصفحات وبيانات الاتصال. عند فتح رابط دعم أو شريك، تسري سياسة الخصوصية الخاصة بالخدمة الخارجية.'),
    ],
    terms: [
      l('Open Kit provides free utilities as available. Use them only with content you have the right to process. You are responsible for retaining original files and verifying outputs before relying on them.', 'يقدم Open Kit أدوات مجانية حسب توفرها. استخدمها فقط لمعالجة المحتوى الذي يحق لك استخدامه. احتفظ بالملفات الأصلية وتحقق من النتائج قبل الاعتماد عليها.'),
      l('Browser support and available memory may affect processing limits. The invoice tool generates a general-purpose document. Confirm the fields and requirements that apply to your invoices.', 'قد يؤثر دعم المتصفح والذاكرة المتاحة على حدود المعالجة. تنشئ أداة الفاتورة مستندًا عامًا. تحقق من الحقول والمتطلبات التي تنطبق على فواتيرك.'),
      l('External payment and partner services apply their own terms. Support payments are voluntary.', 'تخضع خدمات الدفع والشركاء الخارجية لشروطها الخاصة. مدفوعات الدعم اختيارية.'),
    ],
    support: [
      l('Open Kit keeps its essential tools free. You can help by sharing a tool with someone who needs it or reporting a problem.', 'تبقى الأدوات الأساسية في Open Kit مجانية. يمكنك المساعدة بمشاركة أداة يحتاجها شخص آخر أو بالإبلاغ عن مشكلة.'),
      ...(!config.supportUrl ? [l('Voluntary tips will be available once a payment link is configured.', 'سيتاح الدعم المالي الاختياري عند ضبط رابط الدفع.')] : []),
    ],
  }
  return <article className="info-page">
    <h1>{t(infoNames[info!], locale)}</h1>
    {text[info!].map(paragraph => <p key={paragraph}>{paragraph}</p>)}
    {info === 'support' && (config.supportUrl ? <External href={config.supportUrl}>{l('Send a voluntary tip', 'قدّم دعمًا اختياريًا')}</External> :
      <a className="button secondary" href={href(locale, 'contact')}>{l('Contact', 'تواصل')}</a>)}
    {info === 'contact' && config.contactEmail && <a className="button secondary" href={'mailto:' + config.contactEmail}>{l('Send email', 'أرسل بريدًا إلكترونيًا')}</a>}
  </article>
}

export function App({ route, toolComponent }: { route: Route, toolComponent?: ComponentType<ToolProps> }) {
  const [favorites, setFavorites] = useState<ToolId[]>([])
  const [recent, setRecent] = useState<ToolId[]>([])
  const [theme, setTheme] = useState('dark')
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setFavorites(readIds('favorites'))
    const history = readIds('recent')
    const id = route.tool?.id
    const updated = id ? [id, ...history.filter(entry => entry !== id)].slice(0, 12) : history
    setRecent(updated)
    if (id) store('recent', JSON.stringify(updated))
    try { if (localStorage.getItem(prefix + 'theme') === 'light') setTheme('light') } catch { /* Use the default theme. */ }
    setReady(true)
    function sync(event: StorageEvent) {
      if (event.key === prefix + 'favorites' || event.key === null) setFavorites(readIds('favorites'))
      if (event.key === prefix + 'recent' || event.key === null) setRecent(readIds('recent'))
    }
    const clear = () => setRecent([])
    window.addEventListener('storage', sync)
    window.addEventListener('commonkit:clear-recent', clear)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('commonkit:clear-recent', clear)
    }
  }, [route.tool?.id])
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  function toggleFavorite(id: ToolId) {
    const updated = favorites.includes(id) ? favorites.filter(value => value !== id) : [...favorites, id]
    setFavorites(updated)
    store('favorites', JSON.stringify(updated))
  }
  return <Shell route={route} theme={theme} toggleTheme={() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next); store('theme', next)
  }}>
    {route.tool ? <ToolPage tool={route.tool} Component={toolComponent} ready={ready} locale={route.locale} favorites={favorites} toggleFavorite={toggleFavorite} /> :
      route.info ? <Information route={route} /> : route.found ? <Directory route={route} ready={ready} favorites={favorites} recent={recent} toggleFavorite={toggleFavorite} /> :
        <section className="info-page"><h1>{label(route.locale, 'Page not found', 'الصفحة غير موجودة')}</h1><a className="button primary" href={href(route.locale, 'tools')}>{label(route.locale, 'Browse tools', 'تصفح الأدوات')}</a></section>}
  </Shell>
}
