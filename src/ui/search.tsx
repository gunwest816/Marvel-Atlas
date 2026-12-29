import { useEffect, useRef, useState, type RefObject } from 'react'
import { Check, SlidersHorizontal, Search, ArrowRight, X } from 'lucide-react'
import {
  type Filters,
  mainTeams,
  teamNames,
  media,
  statuses,
  useCount,
  clean,
  type Result,
  type Variant,
} from '../atlas'
import { WorldRow, IconBtn, useAtlas } from './common'
import { findEntries } from '../journey'
import { findTopics, type Topic } from '../cosmos'
import { BookOpen, Orbit } from 'lucide-react'

export type SearchMode = 'query' | 'filter' | null
export interface SearchProps {
  mode: SearchMode
  toggle: (s: SearchMode) => void
  input: RefObject<HTMLInputElement | null>
  inputValue: string
  inputChange: (text: string) => void
  filters: Filters
  set: (f: Filters) => void
  results: Result[]
  onChoice: (id: string, tab?: number, item?: Variant) => void
}
function FilterList({
  group,
  ids,
  names,
  filters,
  set,
  title,
}: {
  group: keyof Filters
  ids: string[]
  names: Record<string, string>
  filters: Filters
  set: (s: Filters) => void
  title: string
}) {
  const v = filters[group]
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className={'filter-options ' + group}>
        {ids.map((k) => {
          const checked = v.includes(k)
          return (
            <button
              key={k}
              role="checkbox"
              aria-checked={checked}
              type="button"
              onClick={() => set({ ...filters, [group]: checked ? v.filter((t) => t !== k) : [...v, k] })}
            >
              <i>{checked && <Check size={12} strokeWidth={3} />}</i>
              {names[k]}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
export function Finder({
  mode,
  toggle,
  input,
  inputValue,
  inputChange,
  results,
  filters,
  set,
  onChoice,
}: SearchProps) {
  const count = useCount(filters)
  const { journey, study } = useAtlas()
  const articles =
    mode === 'query' && !count && inputValue.trim().length >= 2 ? findTopics(inputValue).slice(0, 5) : []
  const total = results.length + articles.length
  const goTopic = (t: Topic) => study({ section: t.section, id: t.id })
  const found = mode === 'query' && inputValue.trim() ? findEntries(inputValue).length : 0
  const showBook = () => {
    reset()
    toggle(null)
    journey.open({ query: inputValue })
  }
  const [active, pick] = useState(0)
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    pick(0)
    wrap.current?.querySelector('.results')?.scrollTo(0, 0)
  }, [inputValue, filters, mode])
  useEffect(() => {
    if (!mode) return
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !wrap.current?.contains(e.target)) toggle(null)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [mode, toggle])
  const selectResult = (r: Result) => onChoice(r.world.id, r.tab, r.item)
  const reset = () => {
    set(clean())
    inputChange('')
    if (mode === 'query') input.current?.focus()
  }
  const step = (d: number) => {
    if (!total) return
    let pos = (active + total + d) % total
    pick(pos)
    wrap.current?.querySelector('.results')?.children[pos]?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <div className={'finder' + (mode ? ' showing ' + mode : '')} ref={wrap}>
      <div className="find-bar">
        <div className="find-input">
          <button
            type="button"
            className="open-query"
            aria-label="Открыть поиск"
            onClick={() => {
              toggle('query')
              setTimeout(() => input.current?.focus(), 20)
            }}
          >
            <Search size={18} />
          </button>
          <input
            ref={input}
            type="search"
            placeholder="Поиск по мультивселенной"
            aria-label="Поиск по мультивселенной"
            autoComplete="off"
            value={inputValue}
            onChange={(e) => {
              inputChange(e.target.value)
              toggle('query')
            }}
            onClick={() => toggle('query')}
            onFocus={() => toggle('query')}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                step(e.key === 'ArrowDown' ? 1 : -1)
              }
              if (e.key === 'Enter' && !total && found) {
                e.preventDefault()
                showBook()
              }
              if (e.key === 'Enter' && total) {
                e.preventDefault()
                if (active >= results.length && articles[active - results.length])
                  goTopic(articles[active - results.length])
                else selectResult(results[active] || results[0])
                input.current?.blur()
              }
            }}
          />
          {inputValue ? (
            <IconBtn
              label="Очистить поиск"
              onClick={() => {
                inputChange('')
                input.current?.focus()
              }}
            >
              <X size={15} />
            </IconBtn>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <button
          className={'filter-toggle' + (mode === 'filter' || count ? ' chosen' : '')}
          type="button"
          aria-label="Фильтры"
          aria-expanded={mode === 'filter'}
          onClick={() => {
            input.current?.blur()
            toggle(mode === 'filter' ? null : 'filter')
          }}
        >
          <SlidersHorizontal size={16} />
          <span>Фильтры</span>
          {!!count && <b>{count}</b>}
        </button>
        {mode && (
          <button className="close-find" aria-label="Закрыть поиск" onClick={() => toggle(null)}>
            <X size={17} />
          </button>
        )}
      </div>
      {mode === 'query' && (
        <div className="query-box dropdown">
          <div className="search-caption">
            <span>
              {inputValue || count ? 'Найдено' : 'Все реальности'} · {total}
            </span>
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                toggle(null)
                input.current?.blur()
              }}
            >
              К обзору <ArrowRight size={14} />
            </button>
          </div>
          {found > 0 && (
            <button type="button" className="find-route" onClick={showBook}>
              <BookOpen size={15} />В маршруте · {found}
              <ArrowRight size={15} />
            </button>
          )}
          <div className="scroll results" role="list">
            {!total && (
              <div className="empty">
                <b>{found ? 'Среди Земель совпадений нет' : 'Совпадений нет'}</b>
                <p>Попробуйте другой номер, имя или название.</p>
                <button type="button" className="text-btn" onClick={reset}>
                  Очистить поиск и фильтры
                </button>
              </div>
            )}
            {results.map(({ world: w, hint }, i) => (
              <WorldRow
                key={w.id}
                world={w}
                hint={hint}
                onClick={() => selectResult(results[i])}
                selected={i === active}
              />
            ))}
            {articles.map((t, i) => (
              <button
                key={t.id}
                className={'cosmic-hit' + (active === results.length + i ? ' mark' : '')}
                onClick={() => goTopic(t)}
              >
                <Orbit size={18} color={t.tint} />
                <span>
                  <b>{t.title}</b>
                  <small>
                    {t.section === 'entities' ? 'Сущности и силы' : 'Космология'} · {t.scope}
                  </small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </div>
      )}
      {mode === 'filter' && (
        <div className="filter-box dropdown">
          <div className="scroll">
            <FilterList
              title="Команды"
              group="team"
              ids={mainTeams}
              filters={filters}
              set={set}
              names={teamNames}
            />
            <FilterList
              title="Тип вселенной"
              group="type"
              ids={Object.keys(media)}
              filters={filters}
              set={set}
              names={media}
            />
            <FilterList
              title="Состояние реальности"
              group="state"
              ids={Object.keys(statuses)}
              filters={filters}
              set={set}
              names={statuses}
            />
          </div>
          <div className="filter-bottom">
            <button className="text-btn" onClick={reset}>
              Сбросить всё
            </button>
            <button type="button" className="primary" onClick={() => toggle(null)}>
              На карте · {results.length}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
