import { useRef, useEffect, useLayoutEffect, useState, useMemo, type CSSProperties } from 'react'
import { createPortal, flushSync } from 'react-dom'
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Globe2,
  Search,
  X,
  Printer,
  BookOpen,
  ChevronDown,
  Check,
  Clapperboard,
  Tv,
  Gamepad2,
  ListOrdered,
  ListFilter,
  Ban,
} from 'lucide-react'
import { code, index, label, looks, worlds } from '../atlas'
import { chapters, items, byId, findEntries, inMode, countDone, fmt, modes, type Entry } from '../journey'
import { useAtlas, Brand, External } from './common'
import { Tick } from './book-links'

const names: Record<string, string> = { c: 'Комикс', w: 'Фильм', s: 'Сериал', g: 'Игра' }
const icons: Record<string, typeof BookOpen> = { c: BookOpen, w: Clapperboard, s: Tv, g: Gamepad2 }
const theme = (world: string) => ({ '--planet': looks[world].tint }) as CSSProperties
const numberOf = (entry: Entry) => fmt(chapters[entry.chapter].rows.findIndex((r) => r.id === entry.id) + 1)

function Cover({ id }: { id: string }) {
  const { journey, renderCover } = useAtlas()
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const el = canvas.current!
    // У одного мира могут быть несколько глав. Уже готовый кадр используем повторно.
    if (el.dataset.rendered === id) return
    delete el.dataset.rendered
    const next = requestAnimationFrame(() => {
      if (el.isConnected) renderCover(id, el)
    })
    return () => cancelAnimationFrame(next)
  }, [id])
  return (
    <button
      className="book-cover"
      style={theme(id)}
      title={'Перейти в атлас · ' + label(id)}
      aria-label={'Открыть в 3D · ' + label(id)}
      onClick={() => journey.travel(id)}
    >
      <span aria-hidden="true" className="cover-art">
        <canvas ref={canvas} width="400" height="400" />
      </span>
      <span className="cover-tag">
        {code(id)} <ArrowUpRight size={14} />
      </span>
    </button>
  )
}

function WorldJump({ id }: { id: string }) {
  const { journey } = useAtlas()
  return (
    <button
      className="book-planet"
      type="button"
      style={theme(id)}
      title={'Открыть в атласе · ' + label(id)}
      onClick={() => journey.travel(id)}
    >
      <i />
      {code(id)}
      <span> · {index[id].short}</span>
      <ArrowUpRight size={13} />
    </button>
  )
}

function EntryView({ r }: { r: Entry }) {
  const {
    journey: { checked },
  } = useAtlas()
  const n = r.keys.filter((k) => checked.has(k)).length,
    complete = n === r.keys.length
  const Icon = icons[r.what]
  return (
    <article id={'task-' + r.id} className={'book-entry' + (complete ? ' finished' : '')} data-entry={r.id}>
      <div className="entry-main">
        <div className={'entry-type type-' + r.what}>
          <b>{numberOf(r)}</b>
          <Icon size={14} />
          {names[r.what]}
          {r.bonus && <small>{r.chapter === 0 ? 'Предыстория' : 'Дополнительно'}</small>}
        </div>
        <h3>
          <label>
            <Tick keys={r.keys} title={'Пройдено · ' + r.name + ' · ' + r.meta} extra="entry-tick" />
            {r.name}
          </label>
        </h3>
        <div className="entry-meta">{r.meta}</div>
        <p>{r.note}</p>
        {r.flow.length > 0 && (
          <details className="book-steps">
            <summary>
              <ListOrdered size={16} />
              {r.chapter === 14 ? 'Порядок знакомства' : 'Порядок выпусков'}
              <b>
                {n} / {r.keys.length}
              </b>
              <ChevronDown size={14} />
            </summary>
            {r.flow.map((step, i) => (
              <label key={r.keys[i]} id={'step-' + r.keys[i]}>
                <Tick keys={[r.keys[i]]} title={step} />
                <small>{fmt(i + 1)}</small>
                <span>{step}</span>
              </label>
            ))}
          </details>
        )}
        <div className="entry-worlds" aria-label="Связанные Земли">
          {r.worlds.map((w) => (
            <WorldJump key={w} id={w} />
          ))}
        </div>
      </div>
    </article>
  )
}

function References({ chapter }: { chapter: number }) {
  const c = chapters[chapter]
  const { journey } = useAtlas()
  return (
    <details className="book-references">
      <summary>
        <BookOpen size={16} />
        {c.src.length ? 'Источники и порядок чтения' : 'Источники в досье Земель'}
        <ChevronDown size={16} />
      </summary>
      {c.src.length ? (
        c.src.map(({ url, name }) => (
          <External url={url} key={url}>
            {name}
          </External>
        ))
      ) : (
        <div className="entry-worlds">
          {c.rows
            .map((r) => r.worlds[0])
            .filter((v, i, a) => a.indexOf(v) === i)
            .map((id) => (
              <button className="text-btn" key={id} onClick={() => journey.travel(id)}>
                {label(id)}
                <ArrowUpRight size={14} />
              </button>
            ))}
        </div>
      )}
    </details>
  )
}

function Paper({ groups, title }: { groups: Group[]; title: string }) {
  const {
    journey: { checked },
  } = useAtlas()
  return createPortal(
    <div className="book-paper">
      <h1>Маршрут по Marvel · {title}</h1>
      {groups.map(({ chapter, rows }) => (
        <section key={chapter}>
          <h2>
            {fmt(chapter)} · {chapters[chapter].title}
          </h2>
          <p>{chapters[chapter].intro}</p>
          {rows.map((r) => (
            <article key={r.id}>
              <h3>
                {r.keys.every((k) => checked.has(k)) ? '[×]' : '[ ]'} {r.name} · {names[r.what]}
                {r.bonus ? ' · Дополнительно' : ''}
              </h3>
              <b>{r.meta}</b>
              <p>{r.note}</p>
              {r.flow.map((step, i) => (
                <div key={i}>
                  {checked.has(r.keys[i]) ? '[×]' : '[ ]'} {fmt(i + 1)} · {step}
                </div>
              ))}
              <small>{r.worlds.map(label).join(' / ')}</small>
            </article>
          ))}
          {chapters[chapter].src.map((s) => (
            <a key={s.url} href={s.url}>
              {s.name}{' '}
            </a>
          ))}
        </section>
      ))}
    </div>,
    document.body,
  )
}

type Group = { chapter: number; rows: Entry[] }
function groupRows(rows: Entry[]) {
  return chapters
    .map((_, chapter) => ({ chapter, rows: rows.filter((r) => r.chapter === chapter) }))
    .filter((group) => group.rows.length)
}
function chaptersFor(mode: number) {
  return groupRows(items.filter((r) => inMode(r, mode)))
}

export function Reader() {
  const { journey } = useAtlas()
  const {
    progress: { mode, chapter },
    target,
    checked,
    go,
  } = journey
  const dialog = useRef<HTMLDialogElement>(null),
    scroller = useRef<HTMLDivElement>(null),
    nav = useRef<HTMLElement>(null),
    search = useRef<HTMLInputElement>(null)
  const savedY = useRef(0),
    lastFocused = useRef<HTMLElement | null>(null)
  const [query, setQuery] = useState(''),
    [world, setWorld] = useState(''),
    [filter, limit] = useState(1)
  const [printing, print] = useState(false),
    [viewChapter, setView] = useState(0)
  const [jump, move] = useState<{ key?: string; resume?: boolean; section?: number }>({})
  const filtering = !!query.trim() || !!world
  const current = filtering ? filter : mode
  const matches = useMemo(() => {
    const rows = query.trim() ? findEntries(query) : items
    return world ? rows.filter((r) => r.worlds.includes(world)) : rows
  }, [query, world])
  const available = useMemo(() => matches.filter((r) => inMode(r, current)), [matches, current])
  const groups = useMemo(() => groupRows(available), [available])
  const done = countDone(available, checked)
  const active = filtering
    ? (groups.find((g) => g.chapter === viewChapter)?.chapter ?? groups[0]?.chapter ?? 0)
    : chapter
  const visible = filtering ? groups : groups.filter((g) => g.chapter === chapter)
  const offset = groups.findIndex((g) => g.chapter === active)
  const complete = done === available.length
  const isOpen = !!target
  const title = [modes[current], world && label(world), query.trim()].filter(Boolean).join(' · ')
  function clearFilters() {
    setQuery('')
    setWorld('')
    limit(1)
    setView(0)
    move({})
  }
  function openChapter(next: number, newMode = mode, key?: string) {
    clearFilters()
    go(newMode, next)
    move({ key })
  }
  function selectChapter(next: number) {
    if (filtering) {
      setView(next)
      move({ section: next })
    } else openChapter(next)
  }
  function selectMode(next: number) {
    if (filtering) {
      limit(next)
      setView(0)
      move({})
      return
    }
    const list = chaptersFor(next)
    openChapter(list.find((g) => g.chapter === chapter)?.chapter ?? list[0].chapter, next)
  }
  function resume() {
    const row = available.find((r) => r.keys.some((k) => !checked.has(k)))
    if (!row) return
    const partial = row.keys.some((k) => checked.has(k))
    const key = partial ? row.keys.find((k) => !checked.has(k)) : row.id
    if (filtering) {
      setView(row.chapter)
      move({ key })
    } else openChapter(row.chapter, current, key)
  }

  useLayoutEffect(() => {
    const el = dialog.current!
    if (!target) {
      if (el.open) {
        savedY.current = scroller.current?.scrollTop ?? 0
        lastFocused.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        el.close()
      }
      return
    }
    if (!el.open) {
      el.setAttribute('autofocus', '')
      el.showModal()
      el.focus({ preventScroll: true })
    }
    if (target.restore) {
      move({ resume: true })
      return
    }
    if (target.target) {
      const r = byId[target.target.split('_')[0]]
      openChapter(r.chapter, inMode(r, mode) ? mode : 1, target.target)
      return
    }
    setWorld(target.world || '')
    setQuery(target.query || '')
    limit(1)
    setView(0)
    move({})
  }, [target])
  useLayoutEffect(() => {
    const area = scroller.current
    if (!area || !dialog.current?.open) return
    if (jump.resume) {
      area.scrollTop = savedY.current
      if (lastFocused.current?.isConnected) lastFocused.current.focus({ preventScroll: true })
      return
    }
    area.querySelectorAll('.book-flash').forEach((el) => el.classList.remove('book-flash'))
    if (jump.key) {
      const child = jump.key.includes('_')
      const node = document.getElementById((child ? 'step-' : 'task-') + jump.key)
      if (!node) return
      const details = node.closest('details')
      if (details) details.open = true
      node.scrollIntoView({ block: 'center' })
      node.querySelector('input')?.focus({ preventScroll: true })
      node.classList.add('book-flash')
    } else if (jump.section != null)
      document.getElementById('chapter-' + jump.section)?.scrollIntoView({ block: 'start' })
    else area.scrollTop = 0
  }, [jump])
  useLayoutEffect(() => {
    if (isOpen) nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [isOpen, active, current, filtering])

  useEffect(() => {
    if (!isOpen) return
    const show = () => flushSync(() => print(true)),
      hide = () => print(false)
    window.addEventListener('beforeprint', show)
    window.addEventListener('afterprint', hide)
    return () => {
      window.removeEventListener('beforeprint', show)
      window.removeEventListener('afterprint', hide)
    }
  }, [isOpen])
  const avoidKeyboard = () => {
    if (window.innerWidth < 800) search.current?.blur()
  }
  const resetQuery = () => {
    setQuery('')
    limit(1)
    setView(0)
    move({})
  }
  const caption = available.length ? (complete ? 'Всё пройдено' : 'Продолжить') : 'Нет совпадений'
  const percentage = available.length ? Math.round((done * 100) / available.length) : 0
  const flyWorld = world || chapters[active].cover

  return (
    <dialog
      className="reader"
      aria-label="Маршрут просмотра и чтения"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        journey.close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          if (query) resetQuery()
          else if (world) clearFilters()
          else journey.close()
        }
        if (e.code === 'Slash' && e.target !== search.current && !(e.target instanceof HTMLSelectElement)) {
          e.preventDefault()
          search.current?.focus()
        }
        if (e.key === 'Enter' && e.target === search.current) avoidKeyboard()
      }}
    >
      <header className="reader-top">
        <button className="book-brand" type="button" onClick={journey.close} aria-label="Вернуться в атлас">
          <Brand />
        </button>
        <label className="reader-search">
          <Search size={17} />
          <input
            type="text"
            ref={search}
            enterKeyHint="search"
            placeholder="Название, герой, Земля"
            aria-label="Поиск по маршруту"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              limit(1)
              setView(0)
              move({})
            }}
          />
          {query ? (
            <button type="button" aria-label="Очистить запрос" onClick={resetQuery}>
              <X size={16} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </label>
        <div className="reader-actions">
          <button
            className="icon-btn book-print"
            type="button"
            title="Печать выбранного маршрута"
            aria-label="Напечатать маршрут"
            disabled={!available.length}
            onClick={() => window.print()}
          >
            <Printer size={18} />
          </button>
          <button type="button" className="book-close" onClick={journey.close}>
            <ArrowLeft size={17} />
            <span>В атлас</span>
            <kbd>Esc</kbd>
          </button>
        </div>
      </header>
      <div className="reader-body">
        <aside className="reader-side">
          <div className="book-meter">
            <div>
              <h1>
                <span>Твой </span>маршрут
              </h1>
              <strong>{percentage}%</strong>
            </div>
            <i>
              <b style={{ width: percentage + '%' }} />
            </i>
            <span aria-live="polite">
              {filtering ? 'Подборка' : modes[mode]}{' '}
              <b>
                {done} из {available.length}
              </b>
            </span>
          </div>
          <button
            className="book-resume"
            disabled={complete}
            title="К первому непройденному пункту"
            onClick={resume}
          >
            {caption}
            {complete ? <Check size={17} /> : <ArrowRight size={17} />}
          </button>
          <nav className="reader-contents scroll" ref={nav} aria-label="Главы маршрута">
            {groups.map(({ chapter: c, rows }) => {
              const done = countDone(rows, checked)
              return (
                <button
                  key={c}
                  aria-current={active === c ? 'page' : undefined}
                  data-chapter={c}
                  onClick={() => selectChapter(c)}
                >
                  <b>{fmt(c)}</b>
                  <span>{chapters[c].title}</span>
                  <small>{done === rows.length ? <Check size={14} /> : done + '/' + rows.length}</small>
                </button>
              )
            })}
            {!filtering && mode === 0 && (
              <button className="bonus-link" onClick={() => openChapter(0, 1)}>
                <b>00</b>
                <span>Что вспомнить до «Локи»</span>
                <ArrowUpRight size={14} />
              </button>
            )}
          </nav>
        </aside>
        <div className="reader-main">
          <div className="book-tools">
            <div className="book-modes" role="group" aria-label="Формат">
              {modes.map((m, i) => (
                <button
                  key={i}
                  className="book-mode"
                  disabled={filtering && !matches.some((r) => inMode(r, i)) && i !== 1}
                  onClick={() => selectMode(i)}
                  aria-pressed={current === i}
                >
                  {m}
                </button>
              ))}
            </div>
            <label className={'book-world-picker' + (world ? ' selected' : '')}>
              <Globe2 size={16} />
              <span>{world ? code(world) : 'Все Земли'}</span>
              <ChevronDown size={14} />
              <select
                value={world}
                aria-label="Выбрать Землю"
                onChange={(e) => {
                  setWorld(e.currentTarget.value)
                  limit(1)
                  setView(0)
                  move({})
                }}
              >
                <option value="">Все Земли</option>
                {worlds.map((w) => (
                  <option key={w.id} value={w.id}>
                    {label(w.id)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="reader-mobile">
            <label>
              <ListFilter size={16} />
              <span>
                {groups.length ? 'Глава ' + fmt(active) + ' · ' + chapters[active].title : 'Выбрать главу'}
              </span>
              <ChevronDown size={14} />
              <select
                aria-label="Выбрать главу"
                disabled={!groups.length}
                value={active}
                onChange={(e) => selectChapter(+e.currentTarget.value)}
              >
                {groups.map(({ chapter: c, rows }) => (
                  <option key={c} value={c}>
                    {fmt(c)} · {chapters[c].title} — {countDone(rows, checked)}/{rows.length}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {journey.unsaved && (
            <div className="book-warning" role="alert">
              Нет доступа к памяти браузера. Скачай журнал перед закрытием сайта.
            </div>
          )}
          {filtering && (
            <div className="reader-scope">
              <span>
                {world ? label(world) : 'Поиск по всем главам'} · {available.length}
              </span>
              <button onClick={clearFilters}>
                Сбросить
                <X size={14} />
              </button>
            </div>
          )}
          <div className="reader-page scroll" ref={scroller} tabIndex={0} aria-label="Произведения">
            {!available.length ? (
              <div className="book-empty">
                <Ban size={30} />
                <h2>Совпадений нет</h2>
                <p>Попробуй другое название или выбери все Земли.</p>
                <button onClick={clearFilters}>Вернуть маршрут</button>
              </div>
            ) : (
              <>
                {world && !query.trim() && (
                  <div className="scope-world">
                    <div>
                      <h2>{index[world].short}</h2>
                      <p>{index[world].title}</p>
                    </div>
                    <Cover id={world} />
                  </div>
                )}
                {visible.map(({ chapter: c, rows }) => {
                  const info = chapters[c]
                  return (
                    <section
                      key={c}
                      className={'book-section' + (filtering ? ' short' : '')}
                      id={'chapter-' + c}
                    >
                      <header className="chapter-head">
                        <div className="chapter-title">
                          <div className="chapter-line">
                            <strong>Глава {fmt(c)}</strong>
                            <i />
                            <span>
                              {countDone(rows, checked)} из {rows.length}
                            </span>
                          </div>
                          <h2>{info.title}</h2>
                          {!filtering && <p>{info.intro}</p>}
                          {filtering ? (
                            <button className="chapter-full" onClick={() => openChapter(c, 1)}>
                              Открыть всю главу <ArrowUpRight size={14} />
                            </button>
                          ) : (
                            c === 1 && (
                              <button className="chapter-full" onClick={() => openChapter(0, 1)}>
                                Что вспомнить до «Локи» <ArrowUpRight size={14} />
                              </button>
                            )
                          )}
                        </div>
                        {!filtering && <Cover id={flyWorld} />}
                      </header>
                      {rows.map((r) => (
                        <EntryView key={r.id} r={r} />
                      ))}
                      <References chapter={c} />
                    </section>
                  )
                })}
                {!filtering && (
                  <footer className="chapter-nav">
                    {offset > 0 ? (
                      <button type="button" onClick={() => selectChapter(groups[offset - 1].chapter)}>
                        <ArrowLeft size={16} />
                        Назад
                      </button>
                    ) : (
                      <span />
                    )}
                    {offset + 1 < groups.length ? (
                      <button type="button" onClick={() => selectChapter(groups[offset + 1].chapter)}>
                        К главе {fmt(groups[offset + 1].chapter)}
                        <ArrowRight size={16} />
                      </button>
                    ) : !complete ? (
                      <button onClick={resume}>
                        К непройденному
                        <ArrowRight size={15} />
                      </button>
                    ) : (
                      <button onClick={journey.close}>
                        В атлас
                        <ArrowRight size={16} />
                      </button>
                    )}
                  </footer>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {printing && <Paper groups={groups} title={title} />}
    </dialog>
  )
}
