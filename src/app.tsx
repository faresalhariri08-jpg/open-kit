import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { ArrowRight, ChevronRight, CircleDollarSign, Clock3, Code2, Globe2, Heart, LayoutGrid, Menu, Moon, Search, ShieldCheck, Star, Sun, X } from 'lucide-react'
import { categories, href, infoNames, infoPages, popular, related, t, tools, toolsById, type Category, type Locale, type Route, type Tool, type ToolId } from './registry'
import { icon } from './icons'
import type { Props as ToolProps } from './tools/ui'
import { config, SUPPORT_LINKS } from './config'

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
  const arrival = path === ''
  return <div className={arrival ? 'shell arrival-shell' : 'shell'}>
    <a className="skip-link" href="#main">{label(locale, 'Skip to content', 'انتقل إلى المحتوى')}</a>
    <header className="topbar">
      <div className="top-brand">{!arrival && <button type="button" className="icon-button menu-toggle" aria-expanded={mobile} aria-controls="sidebar"
        aria-label={label(locale, 'Toggle navigation', 'إظهار أو إخفاء التنقل')} onClick={() => setMobile(!mobile)}>{mobile ? <X size={20} /> : <Menu size={20} />}</button>}<Brand locale={locale} /></div>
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
    {!arrival && <aside className={mobile ? 'sidebar open' : 'sidebar'} id="sidebar">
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
    </aside>}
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

function BurgundyDepth() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
    if (!gl) return
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      return shader
    }
    const program = gl.createProgram()!
    gl.attachShader(program, compile(gl.VERTEX_SHADER,
      'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
      precision highp float;
      uniform vec2 uRes; uniform float uTime; uniform vec2 uPointer;
      uniform float uScroll; uniform float uLight;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.55;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
        return v;
      }
      void main() {
        vec2 uv = gl_FragCoord.xy / uRes;
        float aspect = uRes.x / uRes.y;
        vec2 p = vec2(uv.x * aspect, uv.y);
        float t = uTime * 0.07;
        vec2 pointer = vec2(uPointer.x * aspect, uPointer.y);
        float pull = exp(-2.6 * distance(p, pointer));
        vec2 warp = vec2(fbm(p * 1.6 + t), fbm(p * 1.6 - t + 4.7));
        float silk = fbm(p * 2.2 + warp * 1.9 + vec2(t * 0.7, -t * 0.45) + pull * 0.55);
        float bands = 0.5 + 0.5 * sin(silk * 6.2831 + (uv.x - uv.y) * 2.2 - t * 2.0);
        float depth = clamp(silk * 0.82 + bands * 0.28 + pull * 0.18, 0.0, 1.0);
        depth = mix(depth, depth * 0.55, uScroll * 0.65);
        vec3 black = vec3(0.0);
        vec3 deepest = vec3(0.110, 0.0, 0.027);
        vec3 deep = vec3(0.180, 0.0, 0.043);
        vec3 mid = vec3(0.230, 0.0, 0.055);
        vec3 burgundy = vec3(0.290, 0.0, 0.075);
        vec3 dark = mix(black, deepest, smoothstep(0.05, 0.38, depth));
        dark = mix(dark, deep, smoothstep(0.34, 0.58, depth));
        dark = mix(dark, mid, smoothstep(0.56, 0.78, depth));
        dark = mix(dark, burgundy, smoothstep(0.76, 0.98, depth));
        float vignette = smoothstep(1.25, 0.25, distance(uv, vec2(0.5, 0.42)));
        dark *= 0.45 + 0.35 * vignette;
        // Black sections: top and bottom fall to pure black, burgundy holds the middle
        dark *= smoothstep(0.0, 0.32, uv.y) * 0.55 + 0.45;
        dark *= smoothstep(1.0, 0.68, uv.y) * 0.5 + 0.5;
        // Glowing burgundy light pools drifting through the silk (no shapes, pure light)
        float tt = uTime * 0.11;
        vec2 l1 = vec2(0.78 + 0.16 * sin(tt * 0.9), 0.82 + 0.12 * cos(tt * 0.7));
        vec2 l2 = vec2(0.18 + 0.14 * cos(tt * 0.6 + 2.1), 0.24 + 0.16 * sin(tt * 0.8 + 1.3));
        vec2 l3 = vec2(0.55 + 0.22 * sin(tt * 0.45 + 4.0), 0.48 + 0.18 * cos(tt * 0.55));
        float g1 = exp(-3.4 * distance(vec2(uv.x * aspect, uv.y), vec2(l1.x * aspect, l1.y)));
        float g2 = exp(-4.2 * distance(vec2(uv.x * aspect, uv.y), vec2(l2.x * aspect, l2.y)));
        float g3 = exp(-5.5 * distance(vec2(uv.x * aspect, uv.y), vec2(l3.x * aspect, l3.y)));
        float breathe = 0.82 + 0.18 * sin(uTime * 0.55);
        vec3 glowCol = vec3(0.290, 0.0, 0.075);
        dark += glowCol * (g1 * 0.28 + g2 * 0.20 + g3 * 0.16) * breathe * (0.45 + silk);
        // Pointer light: a soft burgundy lamp following the cursor
        dark += glowCol * pull * pull * 0.4;
        dark += vec3(0.18, 0.0, 0.043) * pull * 0.2;
        // Specular sheen along silk bands
        dark += glowCol * pow(bands, 6.0) * 0.1 * breathe;
        dark *= 1.0 - uScroll * 0.35;
        vec3 light = mix(vec3(1.0), burgundy, clamp(depth * 0.42, 0.0, 0.42));
        light = mix(light, mid, smoothstep(0.72, 1.0, depth) * 0.25);
        gl_FragColor = vec4(mix(dark, light, uLight), 1.0);
      }`))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'p')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const uRes = uniform('uRes'), uTime = uniform('uTime'), uPointer = uniform('uPointer')
    const uScroll = uniform('uScroll'), uLight = uniform('uLight')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pointerTarget = { x: 0.72, y: 0.68 }
    const pointer = { ...pointerTarget }
    let scroll = 0, light = document.documentElement.dataset.theme === 'light' ? 1 : 0
    let lightTarget = light, visible = true, frame = 0
    const started = performance.now()
    function resize() {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.8
      const width = Math.max(1, Math.round(canvas!.clientWidth * scale))
      const height = Math.max(1, Math.round(canvas!.clientHeight * scale))
      if (canvas!.width !== width || canvas!.height !== height) {
        canvas!.width = width
        canvas!.height = height
        gl!.viewport(0, 0, width, height)
      }
    }
    function draw(now: number) {
      resize()
      pointer.x += (pointerTarget.x - pointer.x) * 0.045
      pointer.y += (pointerTarget.y - pointer.y) * 0.045
      light += (lightTarget - light) * 0.06
      gl!.uniform2f(uRes, canvas!.width, canvas!.height)
      gl!.uniform1f(uTime, reduced ? 14 : (now - started) / 1000)
      gl!.uniform2f(uPointer, pointer.x, pointer.y)
      gl!.uniform1f(uScroll, scroll)
      gl!.uniform1f(uLight, light)
      gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    }
    function loop(now: number) {
      draw(now)
      if (visible && !document.hidden && !reduced) frame = requestAnimationFrame(loop)
    }
    function start() {
      cancelAnimationFrame(frame)
      if (reduced) draw(performance.now())
      else if (visible && !document.hidden) frame = requestAnimationFrame(loop)
    }
    function onPointer(event: PointerEvent) {
      const rect = canvas!.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      pointerTarget.x = Math.min(1.2, Math.max(-0.2, (event.clientX - rect.left) / rect.width))
      pointerTarget.y = Math.min(1.2, Math.max(-0.2, 1 - (event.clientY - rect.top) / rect.height))
    }
    function onScroll() {
      const height = canvas!.clientHeight || 1
      scroll = Math.min(1, Math.max(0, window.scrollY / height))
      if (reduced) draw(performance.now())
    }
    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting
      start()
    }, { threshold: 0 })
    observer.observe(canvas)
    const themeObserver = new MutationObserver(() => {
      lightTarget = document.documentElement.dataset.theme === 'light' ? 1 : 0
      if (reduced) { light = lightTarget; draw(performance.now()) }
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', start)
    document.addEventListener('visibilitychange', start)
    onScroll()
    start()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      themeObserver.disconnect()
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', start)
      document.removeEventListener('visibilitychange', start)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    }
  }, [])
  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />
}

function HomeHero({ locale }: { locale: Locale }) {
  const count = tools.length.toLocaleString(locale)
  const stats = [
    [count, label(locale, 'tools', 'أداة')],
    [categoryList.length.toLocaleString(locale), label(locale, 'categories', 'فئة')],
    [(0).toLocaleString(locale), label(locale, 'accounts', 'حسابات')],
  ] as const
  return <section className="hero" aria-labelledby="home-title">
    <BurgundyDepth />
    <div className="hero-content">
      <p className="hero-eyebrow">{label(locale, 'Open Kit · Browser tools', 'Open Kit · أدوات المتصفح')}</p>
      <h1 id="home-title">{label(locale, count + ' tools.', count + ' أداة.')}
        {' '}<span>{label(locale, 'No account.', 'دون حساب.')}</span>
      </h1>
      <p className="hero-lede">{label(locale,
        'PDFs, images, video, code and calculations — processed locally in your browser. Your files stay yours.',
        'ملفات PDF والصور والفيديو والشيفرات والحسابات — تُعالج محليًا في متصفحك. ملفاتك تبقى معك.')}</p>
      <div className="hero-ctas">
        <a className="button primary hero-enter" href={href(locale, 'tools')}>
          {label(locale, 'Enter tools', 'ادخل إلى الأدوات')}<ArrowRight size={18} aria-hidden="true" className="hero-enter-arrow" />
        </a>
        <a className="button hero-support" href={href(locale, 'support')}>
          <Heart size={17} aria-hidden="true" />{label(locale, 'Support', 'ادعم المشروع')}
        </a>
      </div>
      <dl className="hero-stats">
        {stats.map(([value, name]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>
  </section>
}

function CategorySets({ locale }: { locale: Locale }) {
  const sectionRef = useRef<HTMLElement>(null)
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const root = sectionRef.current
    if (!root) return
    const panels = [...root.querySelectorAll('.set-panel')]
    if (!('IntersectionObserver' in window) ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panels.forEach(panel => panel.classList.add('revealed'))
      return
    }
    setArmed(true)
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed')
          observer.unobserve(entry.target)
        }
      }
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' })
    panels.forEach(panel => observer.observe(panel))
    return () => observer.disconnect()
  }, [])
  const numeral = (index: number) => String(index + 1).padStart(2, '0')
  return <section ref={sectionRef} className={armed ? 'category-sets sets-armed' : 'category-sets'}
    aria-labelledby="category-sets-title">
    <div className="sets-head">
      <p className="hero-eyebrow">{label(locale, 'The directory', 'الدليل')}</p>
      <h2 id="category-sets-title">{label(locale, 'Eleven sets. One directory.', 'إحدى عشرة مجموعة. دليل واحد.')}</h2>
    </div>
    <div className="sets-layout">
      <nav className="sets-rail" aria-label={label(locale, 'Tool sets', 'مجموعات الأدوات')}>
        {categoryList.map((key, index) => <a key={key} href={'#set-' + key}
          aria-label={numeral(index) + ' · ' + t(categories[key], locale)}>{numeral(index)}</a>)}
      </nav>
      <div className="sets-panels">
        {categoryList.map((key, index) => {
          const inCategory = tools.filter(tool => tool.category === key)
          const Icon = icon(key)
          return <article key={key} id={'set-' + key} className="set-panel">
            <span className="set-ghost" aria-hidden="true">{numeral(index)}</span>
            <div className="set-panel-main">
              <p className="set-kicker"><Icon size={16} aria-hidden="true" />
                {numeral(index)} / 11 · {inCategory.length.toLocaleString(locale)} {label(locale, 'tools', 'أداة')}</p>
              <h3><a href={href(locale, 'categories/' + key)}>{t(categories[key], locale)}</a></h3>
              <ul className="set-examples">
                {inCategory.slice(0, 4).map(tool => <li key={tool.id}>
                  <a href={href(locale, 'tools/' + tool.id)}>{t(tool.name, locale)}<ChevronRight size={15} aria-hidden="true" /></a>
                </li>)}
              </ul>
              <a className="button secondary set-link" href={href(locale, 'categories/' + key)}>
                {label(locale, 'Browse ' + categories[key][0], 'تصفّح ' + categories[key][1])}
              </a>
            </div>
          </article>
        })}
      </div>
    </div>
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
    {isHome ? <HomeHero locale={locale} /> : <section className="page-intro">
      <h1>{pageTitle}</h1>
      <p>{collection === 'favorites' ? label(locale, 'Star a tool to keep it here on this device.', 'أضف الأداة إلى المفضلة للاحتفاظ بها هنا على هذا الجهاز.') :
        collection === 'recent' ? label(locale, 'Jump back to tools you opened on this device.', 'عد بسرعة إلى الأدوات التي فتحتها على هذا الجهاز.') :
        label(locale, 'Find a tool and start working in your browser.', 'ابحث عن أداة وابدأ العمل في متصفحك.')}</p>
      {!collection && search}
      {collection === 'recent' && <RecentClear locale={locale} available={order.length > 0} />}
    </section>}
    {!collection && !isHome && <nav className="category-strip" aria-label={label(locale, 'Filter by category', 'تصفّح حسب الفئة')}>
      <a className={!category ? 'selected' : ''} href={href(locale, 'tools')}><LayoutGrid size={15} />{label(locale, 'All tools', 'كل الأدوات')}</a>
      {categoryList.map(key => { const Icon = icon(key); return <a key={key} className={category === key ? 'selected' : ''} href={href(locale, 'categories/' + key)}><Icon size={15} />{t(categories[key], locale)}</a> })}
    </nav>}
    {isHome && !terms.length && <CategorySets locale={locale} />}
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
    {(!isHome || terms.length > 0) && <section className="directory-section">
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
    </section>}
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

const supportLabels: Record<keyof typeof SUPPORT_LINKS, string> = {
  githubSponsors: 'GitHub Sponsors',
  kofi: 'Ko-fi',
  paypal: 'PayPal',
  buyMeACoffee: 'Buy Me a Coffee',
  crypto: 'Crypto',
}

function SupportPage({ locale }: { locale: Locale }) {
  const l = (en: string, ar: string) => label(locale, en, ar)
  const extraLinks = (Object.entries(SUPPORT_LINKS) as [keyof typeof SUPPORT_LINKS, string | null][])
    .filter(([key, url]) => key !== 'githubSponsors' && url)
  return <article className="info-page support-page">
    <p className="hero-eyebrow">{l('Support', 'الدعم')}</p>
    <h1>{l('Support Open Kit', 'ادعم Open Kit')}</h1>
    <p>{l('Open Kit is free, with no account and no paywall. Every tool runs locally in your browser, and your files stay on your device. If it saves you time, here is how to help it grow.',
      'Open Kit مجاني، دون حساب ودون جدار دفع. تعمل كل أداة محليًا في متصفحك، وتبقى ملفاتك على جهازك. إذا وفّر عليك الوقت، فهذه طرق مساعدته على النمو.')}</p>
    <section className="support-card support-donate" aria-labelledby="support-donate-title">
      <div className="support-card-head">
        <h2 id="support-donate-title">{l('Donate', 'تبرّع')}</h2>
        <span className="support-status">{l('Launching soon — in review', 'قريبًا — قيد المراجعة')}</span>
      </div>
      <p>{l('Donations are not open yet. GitHub Sponsors is the planned route and is currently in review; this page will be updated the moment it goes live.',
        'التبرعات غير متاحة بعد. GitHub Sponsors هي الطريقة المخطط لها وهي قيد المراجعة حاليًا؛ وسيُحدّث هذا الصفحة فور إطلاقها.')}</p>
      <div className="support-actions">
        {SUPPORT_LINKS.githubSponsors &&
          <External href={SUPPORT_LINKS.githubSponsors}>{supportLabels.githubSponsors}</External>}
        {extraLinks.map(([key, url]) =>
          <External key={key} href={url!}>{supportLabels[key]}</External>)}
        {config.supportUrl &&
          <External href={config.supportUrl}>{l('Send a voluntary tip', 'قدّم دعمًا اختياريًا')}</External>}
      </div>
    </section>
    <h2 className="support-subtitle">{l('Support without money', 'ادعم دون مال')}</h2>
    <div className="support-grid">
      <section className="support-card">
        <Star size={22} strokeWidth={1.7} aria-hidden="true" />
        <h3>{l('Star the repository', 'ضع نجمة على المستودع')}</h3>
        <p>{l('Open Kit is open source. A star on GitHub helps other people find it.',
          'Open Kit مفتوح المصدر. نجمة على GitHub تساعد الآخرين على اكتشافه.')}</p>
        <External href="https://github.com/faresalhariri08-jpg/open-kit">
          {l('Star on GitHub', 'ضع نجمة على GitHub')}</External>
      </section>
      <section className="support-card">
        <LayoutGrid size={22} strokeWidth={1.7} aria-hidden="true" />
        <h3>{l('Share a tool', 'شارك أداة')}</h3>
        <p>{l('Send someone a link to a tool they need. Every tool has its own page, in English and Arabic.',
          'أرسل لشخص ما رابط أداة يحتاجها. لكل أداة صفحتها الخاصة بالإنجليزية والعربية.')}</p>
        <a className="button secondary" href={href(locale, 'tools')}>{l('Browse tools to share', 'تصفّح الأدوات للمشاركة')}</a>
      </section>
      <section className="support-card">
        <ShieldCheck size={22} strokeWidth={1.7} aria-hidden="true" />
        <h3>{l('Report a problem', 'أبلغ عن مشكلة')}</h3>
        <p>{l('Found a bug or a tool that should exist? Send the details through the Contact page.',
          'وجدت خللًا أو أداة ينبغي أن توجد؟ أرسل التفاصيل عبر صفحة التواصل.')}</p>
        <a className="button secondary" href={href(locale, 'contact')}>{l('Contact', 'التواصل')}</a>
      </section>
    </div>
  </article>
}

function Information({ route }: { route: Route }) {
  const { locale, info } = route
  if (info === 'support') return <SupportPage locale={locale} />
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
  }
  return <article className="info-page">
    <h1>{t(infoNames[info!], locale)}</h1>
    {text[info!].map(paragraph => <p key={paragraph}>{paragraph}</p>)}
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
  useEffect(() => {
    // Glow/spotlight + scroll reveals + progress (test build animation layer)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const root = document.documentElement
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const max = document.body.scrollHeight - innerHeight
        root.style.setProperty('--scroll-progress', String(max > 0 ? Math.min(1, scrollY / max) : 0))
      })
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    const revealSelector = '.tile, .home-highlight, .support-card, .directory-section > .section-head, .sets-head, .page-intro, .tool-intro'
    let observer: IntersectionObserver | undefined
    let counter = 0
    const register = (el: Element) => {
      if (el.classList.contains('inview')) return
      if (observer) {
        ;(el as HTMLElement).style.setProperty('--fx-delay', `${(counter++ % 6) * 55}ms`)
        observer.observe(el)
      } else el.classList.add('inview')
    }
    if (!reduced && 'IntersectionObserver' in window) {
      root.classList.add('fx-armed')
      observer = new IntersectionObserver(entries => {
        for (const e of entries) if (e.isIntersecting) { e.target.classList.add('inview'); observer!.unobserve(e.target) }
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
    }
    document.querySelectorAll(revealSelector).forEach(register)
    // Pagination/search re-render tiles without a route change; observe
    // dynamically added reveal targets so page 2+ tiles are not left hidden.
    const mutations = new MutationObserver(records => {
      for (const record of records) {
        record.addedNodes.forEach(node => {
          if (!(node instanceof Element)) return
          if (node.matches(revealSelector)) register(node)
          node.querySelectorAll(revealSelector).forEach(register)
        })
      }
    })
    mutations.observe(document.body, { childList: true, subtree: true })
    const onPointer = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest?.('.tile, .set-panel, .home-highlight, .support-card') as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`)
      el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`)
    }
    addEventListener('pointermove', onPointer, { passive: true })
    return () => { removeEventListener('scroll', onScroll); removeEventListener('pointermove', onPointer); observer?.disconnect(); mutations.disconnect(); cancelAnimationFrame(raf) }
  }, [route.path, route.tool?.id])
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
