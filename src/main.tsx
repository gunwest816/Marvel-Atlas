import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ChevronsRight,
  BookOpen,
  GitCompareArrows,
  Keyboard,
  LocateFixed,
  Maximize,
  Minimize,
  Minus,
  Network,
  Orbit,
  Plus,
  Scan,
  Search,
  Settings,
  Shuffle,
  X,
} from 'lucide-react'
import { Observatory } from './ui/observatory'
import type { Lens } from './scene/lens'
import { Eclipse, Telescope } from 'lucide-react'
import { Universe } from './scene/universe'
import { defaults, type SceneState, type Mode, type Settings as Preferences } from './scene/contracts'
import { Context, Progress, Brand, IconBtn, type Actions, WorldRow } from './ui/common'
import { Finder, type SearchMode } from './ui/search'
import { Labels } from './ui/labels'
import { Comparison, ModalView, RouteList, type Modal } from './ui/modes'
import { Guide, type GuideState } from './ui/guide'
import {
  bodies,
  clean,
  code,
  connections,
  find,
  index,
  safeData,
  useCount,
  variantAt,
  variantWorlds,
  worlds,
  type Filters,
  type Variant,
  type Edge,
} from './atlas'
import './style.css'
import './ui/responsive.css'
import { useJourney } from './journey'
import { Reader } from './ui/reader'
import './ui/reader.css'
import './ui/extended.css'
import './ui/study-responsive.css'
document.documentElement.style.setProperty(
  '--nebula',
  'url("' + (window.__atlas?.['nebula.webp'] || new URL('./space/nebula.webp', document.baseURI).href) + '")',
)
const phases = [
  'Инициализация навигационной системы',
  'Сканирование пространственно-временного континуума',
  'Обнаружение альтернативных реальностей',
  'Синхронизация данных',
]
function Loading({
  percent,
  phase,
  skip,
  skipped,
}: {
  percent: number
  phase: number
  skip: () => void
  skipped: boolean
}) {
  return (
    <div className="loading-screen">
      <div className="startup">
        <div className="loading-target">
          <i />
          <b />
          <span />
        </div>
        <Brand />
        <div className="loading-progress">
          <i style={{ width: percent + '%' }} />
        </div>
        <div className="startup-copy">
          <span key={phase}>{phases[phase]}</span>
          <b>{percent}%</b>
        </div>
      </div>
      <button className="skip" type="button" onClick={skip} disabled={skipped}>
        {skipped ? 'Загрузка ресурсов' : 'Пропустить вступление'}
        <ArrowRight size={15} />
      </button>
    </div>
  )
}
const restore = (key: string) => {
  const list = safeData<unknown>(key, [])
  return Array.isArray(list)
    ? [...new Set(list)].filter((id): id is string => typeof id === 'string' && Object.hasOwn(index, id))
    : []
}
const resetPrefs = {
  ...defaults,
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  quality: window.innerWidth <= 720 ? 1 : 2,
}
function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    elements = useRef<HTMLDivElement>(null)
  const scene = useRef<Universe | null>(null),
    pins = useRef<Labels | null>(null)
  const stats = useRef<HTMLSpanElement>(null),
    scale = useRef<HTMLSpanElement>(null),
    axis = useRef<SVGGElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [prefs, setPrefs] = useState<Preferences>(() => {
    const saved = safeData<Partial<Preferences>>('settings', {})
    const current = { ...resetPrefs }
    for (const k of Object.keys(current) as Array<keyof Preferences>) {
      if (k !== 'quality' && k !== 'flight' && typeof saved?.[k] === 'boolean') current[k] = saved[k]!
    }
    if ([0, 1, 2, 3].includes(saved?.quality ?? -1)) current.quality = saved.quality!
    if ([0, 1, 2].includes(saved?.flight ?? -1)) current.flight = saved.flight!
    return current
  })
  const [jump, setJump] = useState<[string, string] | null>(null)
  const routeProgress = useRef<HTMLDivElement>(null)
  const flying = useRef(false)
  function skipJump() {
    scene.current?.nav.finish()
    flying.current = false
    setJump(null)
  }
  const [seen, visit] = useState<string[]>(() => restore('visited')),
    [stars, star] = useState<string[]>(() => restore('favorites'))
  const [lab, setLab] = useState<Lens | null>(null)
  const [panel, setPanel] = useState<GuideState | null>(null)
  const [near, inspect] = useState(false),
    [reading, setReading] = useState(false)
  const [mode, setMode] = useState<Mode>('explore')
  const [lastMode, remember] = useState<Mode>('explore')
  const [variant, setVariant] = useState<Variant | null>(null)
  const [pair, pairUp] = useState<[string, string]>(['616', '199999'])
  const [findMode, setFind] = useState<SearchMode>(null),
    [text, query] = useState(''),
    [filters, setFilters] = useState<Filters>(clean)
  const [kind, setKind] = useState(''),
    [highlight, light] = useState<string[] | null>(null)
  const [anchor, setAnchor] = useState<string | null>(null)
  const [modal, show] = useState<Modal>(null)
  const [progress, setProgress] = useState(0),
    [ready, done] = useState(false),
    [skipped, skip] = useState(false)
  const [error, fail] = useState(''),
    [phase, setPhase] = useState(0)
  const [toast, say] = useState('')
  const already = useRef(safeData('intro', false) || prefs.reduced)
  const results = useMemo(() => find(text, filters), [text, filters])
  const inFocus = mode === 'compare' || mode === 'detail'
  const route = mode === 'map' || mode === 'variants'
  const reset = () => {
    query('')
    setFilters(clean())
    setFind(null)
  }
  const clearFloating = () => {
    show(null)
    setFind(null)
    input.current?.blur()
    light(null)
  }
  const navigate = (m: Mode) => {
    journey.forget()
    clearFloating()
    setPanel(null)
    setMode(m)
    inspect(false)
    if (m !== 'variants') setVariant(null)
    setKind('')
    setAnchor(null)
  }
  const exit = () => {
    journey.forget()
    clearFloating()
    setPanel(null)
    inspect(false)
    if (inFocus) {
      setMode(lastMode)
      return
    }
    navigate('explore')
  }
  const open = (id: string, tab = 0, item?: Variant) => {
    if (!index[id]) return
    setLab(null)
    if (!inFocus) setReading(false)
    if (!inFocus) remember(mode)
    clearFloating()
    if (panel && panel.id !== id && prefs.flight === 2 && !prefs.reduced && !error && scene.current) {
      flying.current = true
      setJump([panel.id, id])
    }
    setPanel({ id, tab, item })
    inspect(false)
    setMode('detail')
    visit((old) => [...old.filter((k) => k !== id), id])
  }
  const compare = (id?: string, other?: string) => {
    journey.forget()
    const a = id || pair[0]
    if (!inFocus) remember(mode)
    clearFloating()
    inspect(false)
    setPanel(null)
    pairUp([a, other || (pair[1] === a ? (a === '616' ? '199999' : '616') : pair[1])])
    setMode('compare')
  }
  const map = (id: string) => {
    reset()
    navigate('map')
    setAnchor(id)
  }
  const variations = (v: Variant) => {
    journey.forget()
    reset()
    clearFloating()
    inspect(false)
    setPanel(null)
    setVariant(v)
    setMode('variants')
  }
  const favorite = (id: string) => {
    const old = stars.includes(id)
    star(old ? stars.filter((k) => k !== id) : [id, ...stars])
    say(old ? 'Удалено из избранного' : 'Добавлено в избранное')
  }
  const journey = useJourney(clearFloating, (id) => {
    reset()
    setReading(false)
    open(id)
  })
  const bookOpen = !!journey.target
  const study = (lens: Lens) => {
    clearFloating()
    if (findMode) reset()
    setLab(lens)
  }
  const actions: Actions = {
    study,
    journey,
    renderCover: (id, element) => scene.current?.drawCover(id, element),
    mergeJournal: ({ visited, favorites, route }) => {
      if (route) journey.merge(route)
      // Уже посещённые здесь миры оставляем в прежнем порядке.
      visit((local) => [...visited.filter((k) => !local.includes(k)), ...local])
      star((local) => [...new Set([...local, ...favorites])])
    },
    open,
    close: exit,
    map,
    compare,
    variant: variations,
    favorite,
    favorites: stars,
    visited: seen,
    prefs,
    settings: (p) => setPrefs((old) => ({ ...old, ...p })),
  }
  const compactQuery = text.trim().length > 0 || useCount(filters) > 0
  const matches = useMemo(
    () =>
      mode === 'variants' && variant
        ? variantWorlds(variant).map((w) => w.id)
        : compactQuery
          ? results.map((r) => r.world.id)
          : null,
    [mode, variant, compactQuery, results],
  )
  const edges = useMemo<Edge[]>(() => {
    if (mode === 'variants' && variant)
      return (matches || [])
        .filter((id) => id !== variant.id)
        .map((to) => ({ from: variant.id, to, kind: 'Вариант', title: '', note: '', work: '' }))
    if (mode === 'map')
      return connections.filter(
        (e) =>
          (!anchor || e.from === anchor || e.to === anchor) &&
          (!kind || kind === e.kind) &&
          (!matches || matches.includes(e.from) || matches.includes(e.to)),
      )
    return []
  }, [mode, variant, matches, kind, anchor])
  const related = useMemo(
    () =>
      mode === 'map' && (kind || anchor)
        ? [...new Set([...(anchor ? [anchor] : []), ...edges.flatMap((e) => [e.from, e.to])])]
        : null,
    [mode, kind, anchor, edges],
  )
  const drawn = useMemo(
    () => (highlight ? edges.filter((e) => highlight.includes(e.from) && highlight.includes(e.to)) : edges),
    [edges, highlight],
  )
  const sceneState: SceneState = useMemo(
    () => ({
      mode,
      anchor: highlight ? null : mode === 'variants' ? variant?.id : mode === 'map' ? anchor : null,
      target: panel?.id || null,
      pair,
      settings: prefs,
      matches: inFocus ? null : highlight || related || matches,
      edges: drawn,
      immersive: near,
      reading: reading && mode === 'detail',
      pauseControls: !!modal || !!findMode || bookOpen || !!lab || !!jump,
      bookOpen,
    }),
    [
      mode,
      variant,
      anchor,
      panel,
      pair,
      prefs,
      matches,
      drawn,
      near,
      reading,
      modal,
      bookOpen,
      lab,
      jump,
      findMode,
      inFocus,
      highlight,
      related,
    ],
  )
  const stateRef = useRef(sceneState)
  const chooseRef = useRef<(id: string) => void>(open)
  chooseRef.current = (id) => {
    const item = mode === 'variants' && variant ? variantAt(variant, id) : undefined
    open(id, item ? (item.type === 'person' ? 1 : 2) : 0, item)
  }
  stateRef.current = sceneState
  useEffect(() => {
    try {
      localStorage.setItem('atlas.v1.settings', JSON.stringify(prefs))
      localStorage.setItem('atlas.v1.visited', JSON.stringify(seen))
      localStorage.setItem('atlas.v1.favorites', JSON.stringify(stars))
    } catch {
      say('Браузер не разрешил сохранить прогресс')
    }
  }, [prefs, seen, stars])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => say(''), 2350)
    return () => clearTimeout(t)
  }, [toast])
  useLayoutEffect(() => {
    let alive = true
    const el = canvas.current!
    const notice = () => {
      if (alive) {
        flying.current = false
        setJump(null)
        fail('Видеодрайвер остановил WebGL. Перезагрузите страницу для повторной попытки.')
        done(true)
      }
    }
    el.addEventListener('webglcontextlost', notice)
    try {
      const layer = new Labels(elements.current!, (id) => chooseRef.current(id))
      pins.current = layer
      const view = new Universe(el, bodies, {
        load: (n, total) => {
          if (alive) setProgress(Math.round((100 * n) / total))
        },
        select: (id) => chooseRef.current(id),
        hover: (id) => layer.hover(id),
        frame: (points, p, z) => {
          if (flying.current) {
            if (!view.nav.jumping) {
              flying.current = false
              setJump(null)
            } else if (routeProgress.current) routeProgress.current.style.setProperty('--travel', String(p))
          }
          layer.update(points, p, stateRef.current)
          if (scale.current) {
            const t = z.toFixed(2).replace('.', ',') + '×'
            if (scale.current.textContent !== t) scale.current.textContent = t
          }
          if (axis.current) {
            const m = view.nav.camera.matrixWorldInverse.elements
            for (let i = 0; i < 3; i++) {
              const x = m[i * 4] * 17,
                y = -m[1 + i * 4] * 17,
                z = m[2 + i * 4]
              const g = axis.current.children[i]
              g.setAttribute('transform', 'translate(20,20)')
              const [line, dot] = [...g.children]
              let sx = x - 0.49 * z * 17,
                sy = y + 0.61 * z * 17
              line.setAttribute('x2', String(sx))
              line.setAttribute('y2', String(sy))
              dot.setAttribute('cx', String(sx))
              dot.setAttribute('cy', String(sy))
            }
          }
        },
        stats: (fps, ratio, k) => {
          if (stats.current)
            stats.current.textContent =
              fps + ' кадр/с   ·   ' + ratio.toFixed(2).replace('.', ',') + '×   ·   ' + k + 'К'
        },
      })
      scene.current = view
      view.configure(stateRef.current)
      view.build().catch((err) => {
        if (alive) {
          console.error(err)
          fail('Не удалось загрузить ресурсы сцены. Проверьте целостность сборки.')
          done(true)
        }
      })
    } catch (err) {
      console.error(err)
      fail('Для трёхмерной сцены требуется WebGL 2. Включите аппаратное ускорение в браузере.')
      done(true)
    }
    return () => {
      alive = false
      scene.current?.dispose()
      pins.current?.dispose()
      el.removeEventListener('webglcontextlost', notice)
    }
  }, [])
  useLayoutEffect(() => {
    scene.current?.configure(sceneState)
  }, [sceneState])
  useEffect(() => {
    if (ready) return
    if (progress === 100 && (phase >= 4 || already.current || skipped)) {
      scene.current?.start(skipped || already.current)
      done(true)
      try {
        localStorage.setItem('atlas.v1.intro', 'true')
      } catch {}
      return
    }
    if (phase >= 4 || already.current || skipped) return
    const t = setTimeout(() => setPhase((n) => n + 1), phase === 1 ? 650 : 510)
    return () => clearTimeout(t)
  }, [phase, progress === 100, ready, skipped])
  useEffect(() => {
    if (ready) document.body.dataset.ready = '1'
  }, [ready])
  const home = () => {
    if (inFocus || route) {
      remember('explore')
      navigate('explore')
    }
    requestAnimationFrame(() => scene.current?.nav.reset())
  }
  const fit = () => scene.current?.nav.reset(true)
  const searchNow = () => {
    if (inFocus || mode === 'variants') navigate('explore')
    show(null)
    setFind('query')
    requestAnimationFrame(() => input.current?.focus())
  }
  const randomWorld = () => {
    let available = worlds.filter((w) => !seen.includes(w.id))
    if (!available.length) {
      available = worlds.filter((w) => w.id !== panel?.id)
      say('Все миры изучены. Повторный визит')
    }
    const loc = available[Math.floor(Math.random() * available.length)]
    reset()
    open(loc.id)
  }
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if (bookOpen || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return
      if (lab && !modal) return
      if (jump) {
        if (e.code === 'Space' || e.key === 'Escape') {
          e.preventDefault()
          skipJump()
        }
        return
      }
      const typing = (e.target as HTMLElement)?.matches?.('input,textarea,select')
      if (!ready) {
        if (e.key === 'Escape' || e.code === 'Space') skip(true)
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        if (modal) {
          show(modal === 'credits' ? 'settings' : null)
        } else if (findMode) {
          setFind(null)
          input.current?.blur()
        } else if (near) inspect(false)
        else if (mode === 'detail' && journey.returning) {
          exit()
          journey.open({ restore: true })
        } else if (inFocus || route) exit()
        else if (compactQuery) reset()
        else home()
      } else if (!typing && !e.repeat) {
        if (!modal && ['KeyC', 'KeyI'].includes(e.code)) {
          e.preventDefault()
          study(
            e.code === 'KeyC'
              ? { section: 'cosmos' }
              : {
                  section: 'incursion',
                  pair:
                    mode === 'compare'
                      ? pair
                      : panel
                        ? [panel.id, panel.id === '616' ? '1610' : '616']
                        : undefined,
                },
          )
        } else if (e.code === 'KeyR' && !modal) {
          e.preventDefault()
          journey.open(
            mode === 'detail' && panel ? (journey.returning ? { restore: true } : { world: panel.id }) : {},
          )
        } else if (e.code === 'Space' && !modal) {
          e.preventDefault()
          home()
        } else if (e.key === '?' && !modal) {
          e.preventDefault()
          show('controls')
        } else if (e.code === 'Slash' && !modal) {
          e.preventDefault()
          searchNow()
        } else if ((e.code === 'Equal' || e.code === 'Minus') && !modal)
          scene.current?.nav.zoomBy(e.code === 'Equal' ? -150 : 150)
      }
    }
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  })
  const zoom = (value: number) => scene.current?.nav.zoomBy(value)
  const [fullScreen, full] = useState(false)
  useEffect(() => {
    const change = () => full(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      say('Полноэкранный режим недоступен в этом окне')
    }
  }
  const navItems = [
    { label: 'Обзор', icon: Orbit, fn: home, on: mode === 'explore' },
    {
      label: 'Карта связей',
      short: 'Связи',
      icon: Network,
      fn: () => (mode === 'map' ? exit() : navigate('map')),
      on: mode === 'map',
    },
    { label: 'Сравнение', short: 'Сравнить', icon: GitCompareArrows, fn: () => compare(), on: false },
    {
      label: 'Космология',
      short: 'Космос',
      icon: Telescope,
      fn: () => study({ section: 'cosmos' }),
      on: false,
    },
    {
      label: 'Вторжение',
      short: 'Вторжение',
      icon: Eclipse,
      fn: () => study({ section: 'incursion' }),
      on: false,
    },
    { label: 'Маршрут', icon: BookOpen, fn: () => journey.open(), on: false },
  ]
  return (
    <Context.Provider value={actions}>
      <main
        className={
          'atlas mode-' +
          mode +
          (ready ? ' ready' : '') +
          (near ? ' immersive' : '') +
          (jump ? ' jumping' : '') +
          (lab ? ' in-study' : '') +
          (reading ? ' reading' : '') +
          (prefs.reduced ? ' reduced' : '') +
          (findMode ? ' finding' : '') +
          (error ? ' failed' : '')
        }
      >
        <canvas className="sky" ref={canvas} aria-label="Мультивселенная Marvel в 3D" />
        <div className="vignette" />
        {jump && !error && (
          <div className="jump-hud" ref={routeProgress}>
            <div role="status">
              <b>{code(jump[0])}</b>
              <i />
              <b>{code(jump[1])}</b>
            </div>
            <button autoFocus onClick={skipJump}>
              Пропустить <ChevronsRight size={17} />
            </button>
          </div>
        )}
        <div className="pin-layer" ref={elements} />
        {error && (
          <div className="fallback scroll">
            <p>{error} Доступен текстовый каталог.</p>
            {results.map(({ world: w, tab, item, hint }) => (
              <WorldRow key={w.id} world={w} hint={hint} onClick={() => open(w.id, tab, item)} />
            ))}
            {!results.length && <div className="empty">Нет подходящих Земель.</div>}
          </div>
        )}
        {ready ? (
          <div className="interface" inert={!!jump && !error}>
            <header className="header">
              <button
                type="button"
                className="home-brand"
                onClick={home}
                aria-label="Marvel Multiverse. К начальному виду"
              >
                <Brand />
              </button>
              {!inFocus && mode !== 'variants' && (
                <Finder
                  mode={findMode}
                  toggle={setFind}
                  input={input}
                  inputValue={text}
                  inputChange={query}
                  filters={filters}
                  set={setFilters}
                  results={results}
                  onChoice={open}
                />
              )}
              <div className="page-tools">
                {!inFocus && (
                  <button
                    className="explorer-btn mobile-journal"
                    title="Исследователь · журнал путешествий"
                    type="button"
                    aria-label="Исследователь"
                    onClick={() => show('explorer')}
                  >
                    <Progress />
                  </button>
                )}
                {!inFocus && <i className="divider" />}
                {inFocus && mode !== 'compare' && (
                  <IconBtn label="Поиск" onClick={searchNow}>
                    <Search size={18} />
                  </IconBtn>
                )}
                <IconBtn label="Настройки" onClick={() => show('settings')}>
                  <Settings size={20} />
                </IconBtn>
              </div>
            </header>
            {mode === 'explore' && compactQuery && !findMode && (
              <div className="active-query">
                <button onClick={searchNow}>
                  {text ? text : 'По фильтрам'} · {results.length} из {worlds.length}
                </button>
                <IconBtn label="Очистить поиск и фильтры" onClick={reset}>
                  <X size={15} />
                </IconBtn>
              </div>
            )}
            {mode === 'detail' && panel && (
              <Guide
                key={panel.id}
                reading={reading}
                onRead={setReading}
                selection={panel}
                change={setPanel}
                immersive={near}
                onImmersive={() => inspect(!near)}
              />
            )}
            {mode === 'compare' && <Comparison pair={pair} update={pairUp} />}
            {route && (
              <RouteList
                paths={edges}
                active={mode === 'variants' ? variant : null}
                kind={kind}
                filter={(k) => {
                  setKind(k)
                  light(null)
                }}
                leave={exit}
                onHighlight={light}
                anchor={anchor}
                unpin={() => {
                  setAnchor(null)
                  light(null)
                }}
                fallback={!!error}
                count={compactQuery ? results.length : null}
                clear={reset}
              />
            )}
            {!inFocus && (
              <aside className="zoom-tools" aria-label="Управление камерой">
                <div>
                  <IconBtn label="Приблизить" onClick={() => zoom(-205)}>
                    <Plus size={19} />
                  </IconBtn>
                  <i />
                  <IconBtn label="Отдалить" onClick={() => zoom(205)}>
                    <Minus size={19} />
                  </IconBtn>
                </div>
                <div>
                  <IconBtn label="Все Земли" onClick={fit}>
                    <Scan size={18} />
                  </IconBtn>
                  <i />
                  <IconBtn label="Начальное положение" onClick={home}>
                    <LocateFixed size={18} />
                  </IconBtn>
                </div>
              </aside>
            )}
            {!inFocus && (
              <footer className="foot">
                <div className="scale-meter">
                  <svg width="42" height="42" aria-hidden="true" viewBox="0 0 42 42">
                    <g ref={axis}>
                      {['#e98279', '#96dace', '#77b8ff'].map((t) => (
                        <g key={t} stroke={t} fill={t}>
                          <line x1="0" y1="0" x2="14" y2="0" />
                          <circle cx="14" cy="0" r="1.6" />
                        </g>
                      ))}
                    </g>
                    <circle cx="20" cy="20" r="2" fill="#d6e3fb" />
                  </svg>
                  <span>
                    Масштаб <b ref={scale}>1,00×</b>
                  </span>
                </div>
                <nav className="dock" aria-label="Режимы">
                  {navItems.map((b) => (
                    <button
                      type="button"
                      key={b.label}
                      className={b.label === 'Маршрут' ? 'route-button' : undefined}
                      aria-label={b.label}
                      title={b.label}
                      onClick={b.fn}
                      aria-pressed={b.on}
                    >
                      <b.icon size={19} strokeWidth={1.65} />
                      <span className="nav-wide">{b.label}</span>
                      <span className="nav-short" aria-hidden="true">
                        {b.short || b.label}
                      </span>
                    </button>
                  ))}
                </nav>
                <div className="foot-tools">
                  <IconBtn label="Случайная вселенная" onClick={randomWorld} extra="shuffle">
                    <Shuffle size={18} />
                  </IconBtn>
                  <button className="help" onClick={() => show('controls')} aria-label="Управление">
                    <Keyboard size={18} />
                    <span>Управление</span>
                  </button>
                  {document.fullscreenEnabled && (
                    <IconBtn
                      label={fullScreen ? 'Выйти из полноэкранного режима' : 'Во весь экран'}
                      onClick={fullscreen}
                    >
                      {fullScreen ? <Minimize size={17} /> : <Maximize size={17} />}
                    </IconBtn>
                  )}
                </div>
              </footer>
            )}
            {lab && (
              <Observatory
                initial={lab}
                engine={error ? null : scene.current}
                onLeave={() => setLab(null)}
                paused={bookOpen || !!modal}
                preferences={() => show('settings')}
              />
            )}
            <span className="performance" ref={stats} hidden={!prefs.fps} />
            {toast && (
              <div className="toast" role="status">
                {toast}
              </div>
            )}
            {modal && <ModalView modal={modal} set={show} />}
          </div>
        ) : (
          <Loading percent={progress} phase={Math.min(3, phase)} skip={() => skip(true)} skipped={skipped} />
        )}
      </main>
      {journey.used && <Reader />}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
