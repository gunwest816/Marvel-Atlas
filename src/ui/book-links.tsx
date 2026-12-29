import { ArrowRight, BookOpen, Check, ChevronRight, Minus } from 'lucide-react'
import { useAtlas } from './common'
import { countDone, forWork, items, fmt } from '../journey'

export function Tick({ keys, title, extra = '' }: { keys: string[]; title: string; extra?: string }) {
  const {
    journey: { checked, mark },
  } = useAtlas()
  const on = keys.every((k) => checked.has(k)),
    mixed = !on && keys.some((k) => checked.has(k))
  return (
    <span className={'book-tick ' + extra}>
      <input
        ref={(el) => {
          if (el) el.indeterminate = mixed
        }}
        type="checkbox"
        checked={on}
        aria-label={title}
        onChange={(e) => mark(keys, e.currentTarget.checked)}
      />
      <i aria-hidden="true">
        {mixed ? <Minus size={14} strokeWidth={3} /> : on ? <Check size={14} strokeWidth={3} /> : null}
      </i>
    </span>
  )
}

export function BookSummary({ id }: { id?: string }) {
  const { journey } = useAtlas()
  const rows = id ? items.filter((r) => r.worlds.includes(id)) : items
  const done = countDone(rows, journey.checked)
  return (
    <button className="book-summary" type="button" onClick={() => journey.open(id ? { world: id } : {})}>
      <BookOpen size={19} />
      <span>
        <strong>{id ? 'Маршрут по этой Земле' : 'Маршрут по Marvel'}</strong>
        <small>
          Пройдено {done} из {rows.length}
        </small>
      </span>
      <ArrowRight size={17} />
    </button>
  )
}

export function WorkShortcut({ id, n, title }: { id: string; n: number; title: string }) {
  const { journey } = useAtlas()
  const { item, path, keys, exact } = forWork(id, n)
  const done = keys.every((key) => journey.checked.has(key))
  return (
    <div className="work-shortcut">
      {exact && (
        <label>
          <Tick keys={keys} title={title} />
          {done ? 'Пройдено' : 'Отметить'}
        </label>
      )}
      <button type="button" title={item.name} onClick={() => journey.open({ target: path })}>
        {!exact && (done ? <Check size={14} /> : <BookOpen size={14} />)}
        {exact ? 'К пункту' : 'В подборке'} · Глава {fmt(item.chapter)} <ChevronRight size={14} />
      </button>
    </div>
  )
}
