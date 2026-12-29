import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eclipse,
  Eye,
  LibraryBig,
  ListFilter,
  Orbit,
  Search,
  Settings,
  Shapes,
  Telescope,
  X,
} from 'lucide-react'
import { code, index } from '../atlas'
import { diagram, findTopics, topicsById, topics, readingSource, type Topic } from '../cosmos'
import { byId, fmt } from '../journey'
import { createStudy, resetView, type Lens, type Section, type StudyModel } from '../scene/lens'
import type { Universe } from '../scene/universe'
import { IconBtn, Spoiler, useAtlas } from './common'
import { IncursionView } from './simulation'
import { Viewport, adjustCamera } from './viewport'
import './observatory.css'

const menu = [
  { id: 'cosmos', title: 'Космология', icon: Telescope },
  { id: 'entities', title: 'Сущности', icon: Shapes },
  { id: 'incursion', title: 'Вторжение', icon: Eclipse },
] as const
const starts = { cosmos: 'multiverse', entities: 'eternity' }
export function accent(hex: string) {
  return { '--accent': hex } as CSSProperties
}
type Visit = (page: string) => void
function TopicList({ active, visit, close }: { active: string; visit: Visit; close: () => void }) {
  const [value, setValue] = useState('')
  const [tab, changeTab] = useState<Section>(topicsById[active]?.section || 'cosmos')
  const filtered = value.trim() ? findTopics(value, true) : topics.filter((t) => t.section === tab)
  const groups = [...new Set(filtered.map((t) => t.group))]
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = panel.current!
    const old = document.activeElement as HTMLElement
    if (window.matchMedia('(pointer:fine)').matches) el.querySelector('input')?.focus()
    else el.focus()
    return () => old?.focus({ preventScroll: true })
  }, [])
  return (
    <div
      className="catalog-veil"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Указатель космологии"
        className="topic-list"
        ref={panel}
        tabIndex={-1}
      >
        <div className="topic-query">
          <Search size={19} />
          <input
            aria-label="Поиск по темам"
            placeholder="Тема, сущность или серия"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered.length) {
                e.preventDefault()
                visit(filtered[0].id)
              }
            }}
          />
          <IconBtn label="Закрыть указатель" onClick={close}>
            <X size={18} />
          </IconBtn>
        </div>
        {!value.trim() && (
          <div className="study-filter">
            {menu.slice(0, 2).map((t) => (
              <button key={t.id} onClick={() => changeTab(t.id)} aria-pressed={tab === t.id}>
                <t.icon size={16} />
                {t.title}
                <b>{topics.filter((q) => q.section === t.id).length}</b>
              </button>
            ))}
          </div>
        )}
        <div className="scroll topic-scroll" key={value + tab}>
          {!filtered.length && (
            <div className="empty">По запросу ничего не найдено. Попробуй другое имя или название серии.</div>
          )}
          {groups.map((group) => (
            <section key={group}>
              <h3>{group}</h3>
              {filtered
                .filter((t) => t.group === group)
                .map((t) => (
                  <button
                    key={t.id}
                    onClick={() => visit(t.id)}
                    style={accent(t.tint)}
                    data-topic={t.id}
                    aria-current={t.id === active ? 'page' : undefined}
                  >
                    <i />
                    <span>
                      {t.title}
                      <small>{t.scope}</small>
                    </span>
                    {t.id === active ? <Check size={16} /> : <ChevronRight size={16} />}
                  </button>
                ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

function DiagramView({
  item,
  model: v,
  flat,
  visit,
}: {
  item: Topic
  model: StudyModel
  flat: boolean
  visit: Visit
}) {
  const nodes = useRef<HTMLDivElement>(null)
  const ids = Object.keys(item.links)
  useLayoutEffect(() => {
    const elements = Array.from(nodes.current!.querySelectorAll('button'))
    let size = '',
      boxes: number[] = []
    v.plot = (pins) => {
      const { width, height } = v.viewport
      if (width < 5 || height < 5) return
      if (size !== width + 'x' + height) {
        size = width + 'x' + height
        boxes = elements.map((el) => {
          const cap = el.firstElementChild as HTMLElement
          return cap.offsetWidth
        })
      }
      for (let i = 0; i < elements.length; i++) {
        const el = elements[i],
          p = pins[i]
        if (!p) continue
        el.style.transform = 'translate3d(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px,0)'
        const s = el.firstElementChild as HTMLElement
        const margin = boxes[i] / 2 + 3
        const n = Math.max(margin - p.x, Math.min(0, width - p.x - margin))
        // Leave the camera controls a clear row of their own on short screens.
        const pole = p.y < height * 0.25
        const above =
          (height < 344 && !pole) ||
          (p.y > height - (width < 580 ? 86 : 64) && p.x < 188) ||
          p.y > height - 49
        const shift = (above ? -1 : 1) * Math.max(height < 315 ? 13 : 17, p.radius + 10)
        s.style.setProperty('--lx', n.toFixed(1) + 'px')
        s.style.setProperty('--ly', shift.toFixed(1) + 'px')
        el.classList.toggle('above', shift < 0)
      }
      if (nodes.current && nodes.current.dataset.placed !== item.id) nodes.current.dataset.placed = item.id
    }
    return () => {
      v.plot = () => {}
    }
  }, [v, item])
  return (
    <Viewport v={v} flat={flat} hint="Вращение мышью · Выбери точку на орбите">
      <div key={item.id} ref={nodes} className="study-nodes" aria-label="Связанные темы">
        {flat && (
          <div className="flat-center">
            <Orbit size={56} />
            <span>Текстовая схема</span>
          </div>
        )}
        {ids.map((id, i) => {
          const info = topicsById[id],
            a = (2 * Math.PI * i) / ids.length + (ids.length === 4 ? Math.PI / 4 : 0)
          return (
            <button
              key={id}
              aria-label={info.title}
              title={item.links[id]}
              data-jump={id}
              onClick={() => visit(id)}
              style={{
                ...accent(info.tint),
                ...(flat ? { left: 50 + 34 * Math.cos(a) + '%', top: 48 + 30 * Math.sin(a) + '%' } : {}),
              }}
            >
              <span>{info.short}</span>
            </button>
          )
        })}
      </div>
    </Viewport>
  )
}
function TopicArticle({
  item,
  visit,
  back,
  expand,
  expanded,
  showList,
}: {
  item: Topic
  visit: Visit
  back?: () => void
  expand: () => void
  expanded: boolean
  showList: () => void
}) {
  const { open, journey } = useAtlas()
  const book = byId[item.route],
    source = readingSource(item.id)
  const series = topics.filter((t) => t.section === item.section)
  const pos = series.indexOf(item)
  const object = item.section === 'entities'
  return (
    <aside className="topic-panel" aria-label="Космический путеводитель">
      <button
        className="study-handle"
        onClick={expand}
        aria-label={expanded ? 'Свернуть статью' : 'Развернуть статью'}
        aria-expanded={expanded}
      >
        {expanded ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
      </button>
      <div className="topic-bar">
        {back && (
          <IconBtn label="К предыдущей теме" onClick={back}>
            <ArrowLeft size={17} />
          </IconBtn>
        )}
        <button onClick={showList}>
          {item.group}
          <ChevronDown size={14} />
        </button>
        <span>
          {fmt(pos + 1)} / {series.length}
        </span>
      </div>
      <article className="topic-body scroll" key={item.id} data-article={item.id}>
        <h1>{item.title}</h1>
        <div className="topic-kicker">{item.scope}</div>
        <p className="topic-lede">{item.intro}</p>
        {item.id === 'incursions' && (
          <button className="topic-sim" onClick={() => visit('simulation')}>
            <Eclipse size={17} />
            Смоделировать вторжение
            <ArrowRight size={16} />
          </button>
        )}
        <h3>{object ? 'Роль и границы силы' : 'Как это устроено'}</h3>
        <p>{item.rule}</p>
        <h3>В комиксах</h3>
        <div className="topic-example">
          {item.spoiler ? (
            <Spoiler caption="Раскрыть события истории">
              <p>{item.episode}</p>
            </Spoiler>
          ) : (
            <p>{item.episode}</p>
          )}
        </div>
        <div className="topic-source">
          <LibraryBig size={16} />
          <div>
            {item.source}
            {source && (
              <a href={source[1]} target="_blank" rel="noopener noreferrer">
                {source[0]}
                <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        </div>
        <h3>Связанные темы</h3>
        <div className="topic-links">
          {Object.entries(item.links).map(([id, note]) => (
            <button onClick={() => visit(id)} key={id} style={accent(topicsById[id].tint)}>
              <i />
              <span>
                {topicsById[id].title}
                <small>{note}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
        {!!item.worlds.length && (
          <>
            <h3>Показать в атласе</h3>
            <div className="study-worlds">
              {item.worlds.map((id) => (
                <button key={id} title={index[id].title} onClick={() => open(id)}>
                  <Orbit size={15} />
                  {code(id)}
                  <small>{index[id].short}</small>
                </button>
              ))}
            </div>
          </>
        )}
        <div className="diagram-note">
          <Eye size={16} />
          <span>
            Схема показывает связи между темами. Размеры и расстояния условны. Источники указаны для
            конкретных версий истории.
          </span>
        </div>
      </article>
      <footer className="topic-end">
        <button className="topic-book" onClick={() => journey.open({ target: item.route })}>
          <BookOpen size={19} />
          <span>
            <small>По теме в маршруте · {fmt(book.chapter)}</small>
            {book.name}
          </span>
          <ArrowRight size={17} />
        </button>
      </footer>
    </aside>
  )
}
type Props = {
  initial: Lens
  engine: Universe | null
  onLeave: () => void
  paused: boolean
  preferences: () => void
}
export function Observatory({ initial, engine, onLeave, paused, preferences }: Props) {
  const [model] = useState(() => {
    const v = createStudy()
    if (initial.pair) v.pair = [...initial.pair]
    return v
  })
  const [history, update] = useState<string[]>([
    initial.section === 'incursion' ? 'simulation' : initial.id || starts[initial.section],
  ])
  const [directory, showList] = useState(false),
    [expanded, expand] = useState(false),
    [cinema, widen] = useState(false)
  const last = useRef({ ...starts }).current
  const current = history[history.length - 1]
  const item = topicsById[current]
  const section = item?.section || 'incursion'
  const flat = !engine
  const visit: Visit = (id) => {
    showList(false)
    if (id === current) return
    widen(false)
    update((prev) => [...prev.slice(-80), id])
    expand(false)
  }
  const back =
    history.length > 1
      ? () => {
          expand(false)
          widen(false)
          update((prev) => prev.slice(0, -1))
        }
      : undefined
  const disabled = paused || directory
  const container = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    model.chart = item ? diagram(item) : null
    resetView(model)
    if (item) last[item.section] = item.id
  }, [item, model, last])
  useLayoutEffect(() => {
    model.paused = disabled
  }, [model, disabled])
  useLayoutEffect(() => {
    engine?.display(model)
    container.current?.focus({ preventScroll: true })
    return () => engine?.display(null)
  }, [engine, model])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (paused || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (directory) showList(false)
        else if (expanded) expand(false)
        else if (cinema) widen(false)
        else onLeave()
        return
      }
      if (directory || (e.target as HTMLElement).matches('input,textarea,select')) return
      if (e.code === 'Slash') {
        e.preventDefault()
        showList(true)
      } else if (e.code === 'KeyC') visit(last.cosmos)
      else if (e.code === 'KeyI') visit('simulation')
      else if (e.code === 'KeyF' && !item && !flat) widen((b) => !b)
      else if (e.key === 'Backspace' && back) {
        e.preventDefault()
        back()
      } else if (e.code === 'Equal' || e.code === 'Minus')
        adjustCamera(model, 0, 0, e.code === 'Equal' ? 1.15 : 1 / 1.15)
      else if (item && e.code.startsWith('Arrow')) {
        e.preventDefault()
        adjustCamera(
          model,
          e.key === 'ArrowRight' ? 0.14 : e.key === 'ArrowLeft' ? -0.14 : 0,
          e.key === 'ArrowUp' ? -0.12 : e.key === 'ArrowDown' ? 0.12 : 0,
          1,
        )
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  return (
    <div
      className={
        'observatory ' +
        section +
        (expanded ? ' expanded' : '') +
        (flat ? ' no-gl' : '') +
        (cinema ? ' is-wide' : '')
      }
      style={accent(item?.tint || '#ffab83')}
      tabIndex={-1}
      ref={container}
      inert={paused}
      aria-label="Космология и вторжения"
    >
      <div className="observatory-shell" inert={directory}>
        <header className="study-top">
          <button className="study-exit" onClick={onLeave} aria-label="Вернуться в атлас">
            <ArrowLeft size={19} />
            <span>В атлас</span>
          </button>
          <nav aria-label="Разделы космологии">
            {menu.map((m) => (
              <button
                key={m.id}
                onClick={() => visit(m.id === 'incursion' ? 'simulation' : last[m.id])}
                aria-pressed={section === m.id}
                data-section={m.id}
              >
                <m.icon size={18} />
                <span>{m.title}</span>
              </button>
            ))}
          </nav>
          <div className="study-actions">
            <button
              className="directory-trigger"
              aria-label="Указатель тем"
              title="Указатель тем"
              onClick={() => showList(true)}
            >
              <ListFilter size={18} />
              <span>Все темы</span>
            </button>
            <IconBtn label="Параметры просмотра" onClick={preferences}>
              <Settings size={18} />
            </IconBtn>
          </div>
        </header>
        {item ? (
          <div className="cosmos-view">
            <DiagramView item={item} model={model} flat={flat} visit={visit} />
            <TopicArticle
              item={item}
              visit={visit}
              back={back}
              expanded={expanded}
              expand={() => expand(!expanded)}
              showList={() => showList(true)}
            />
          </div>
        ) : (
          <IncursionView
            model={model}
            flat={flat}
            visit={visit}
            disabled={disabled}
            cinema={cinema}
            widen={() => widen(!cinema)}
          />
        )}
      </div>
      {directory && <TopicList visit={visit} active={current} close={() => showList(false)} />}
    </div>
  )
}
