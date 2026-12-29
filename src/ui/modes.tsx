import { useState, useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Download,
  Eclipse,
  ChevronDown,
  Compass,
  GitCompareArrows,
  Info,
  Network,
  Star,
  X,
  Upload,
} from 'lucide-react'
import { BookSummary } from './book-links'
import { journalLink, readJournal } from '../journal'
import {
  type Edge,
  type Variant,
  code,
  displayName,
  forces,
  label,
  kinds,
  worlds,
  variantAt,
  variantName,
  variantHint,
  persons,
  teamNames,
  teamsOf,
  media,
  index,
  exactTeamList,
} from '../atlas'
import {
  ConnectionNote,
  Close,
  Heading,
  IconBtn,
  Progress,
  Status,
  Switch,
  Spoiler,
  WorldRow,
  useAtlas,
  External,
} from './common'

export type Modal = 'explorer' | 'controls' | 'settings' | 'credits' | null
function AtlasSettings({ credits }: { credits: () => void }) {
  const { prefs, settings } = useAtlas()
  const quality = ['Низкая', 'Средняя', 'Высокая', 'Ультра']
  return (
    <>
      <h3>Качество графики</h3>
      <div className="quality">
        {quality.map((a, i) => (
          <button
            key={a}
            type="button"
            aria-pressed={prefs.quality === i}
            onClick={() => settings({ quality: i })}
          >
            {a}
          </button>
        ))}
      </div>
      <p className="note">
        {
          [
            'Базовые текстуры и упрощённые эффекты. Подходит для экономии заряда.',
            'Детальный рельеф и облака с картами до 2K. Без свечения ярких областей.',
            'При приближении включаются карты 4K. Разрешение адаптируется к скорости устройства.',
            'Для ближайших миров используется поверхность до 8K и карты рельефа и облаков 4K.',
          ][prefs.quality]
        }
      </p>
      <h3>Перелёты между Землями</h3>
      <div className="flight-setting">
        {['Мгновенно', 'Быстро', 'Кино'].map((name, i) => (
          <button
            key={name}
            type="button"
            disabled={prefs.reduced}
            aria-pressed={prefs.reduced ? i === 0 : prefs.flight === i}
            onClick={() => settings({ flight: i })}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="note">
        {prefs.reduced
          ? 'Мгновенный переход включён для режима уменьшенного движения.'
          : [
              'Камера сразу у цели.',
              'Короткий переход без тоннеля.',
              'Тоннель между Землями. Пропустить перелёт можно пробелом или Esc.',
            ][prefs.flight]}
      </p>
      <Switch label="Подписи планет" value={prefs.labels} change={(labels) => settings({ labels })} />
      <Switch label="Потоки между мирами" value={prefs.streams} change={(streams) => settings({ streams })} />
      <Switch label="Космическая пыль и разломы" value={prefs.dust} change={(dust) => settings({ dust })} />
      <Switch
        label="Уменьшить движение"
        info="Останавливает вращение и заменяет перелёты мгновенным переходом."
        value={prefs.reduced}
        change={(reduced) => settings({ reduced })}
      />
      <Switch
        label="Скрывать спойлеры"
        info="Скрывает отмеченные развязки и судьбы. Завязки историй остаются видимыми."
        value={prefs.spoilers}
        change={(spoilers) => settings({ spoilers })}
      />
      <Switch
        label="Показывать частоту кадров"
        info="Частота, масштаб рендеринга и активное разрешение текстур."
        value={prefs.fps}
        change={(fps) => settings({ fps })}
      />
      <button className="credits-link" onClick={credits}>
        <Info size={16} />О путеводителе и материалах
        <ArrowRight size={15} />
      </button>
    </>
  )
}
function Controls() {
  const rows = [
    ['ЛКМ', 'Выбрать Землю'],
    ['ЛКМ + движение', 'Повернуть камеру или выбранную Землю'],
    ['ПКМ + движение', 'Переместить камеру в плоскости экрана'],
    ['Колесо', 'Приблизиться или отдалиться'],
    ['W A S D', 'Лететь вперёд, влево, назад и вправо'],
    ['Q / E', 'Подняться / опуститься'],
    ['Shift', 'Ускориться'],
    ['Пробел', 'Вернуться в начало'],
    ['Esc', 'Закрыть окно или вернуться к обзору'],
    ['/', 'Найти мир, героя, команду, историю или тему'],
    ['?', 'Открыть подсказки'],
  ]
  return (
    <>
      <p className="note large">
        Наведите указатель на Землю и нажмите на неё. Чтобы увидеть все миры, отдалите камеру или выберите
        значок рамки на панели масштаба. Клавиша R открывает маршрут просмотра и чтения. Из досье она ведёт к
        историям выбранной Земли.
      </p>
      <div className="controls-table">
        {rows.map(([k, s]) => (
          <div key={k}>
            <kbd>{k}</kbd>
            <span>{s}</span>
          </div>
        ))}
      </div>
      <h3>Космология и вторжения</h3>
      <p>
        Клавиша C открывает схему мироздания. Нажмите на светящуюся точку, чтобы перейти к связанной теме.
        Клавиша I открывает модель вторжения. Чтобы выбрать пару, откройте её из сравнения. Стрелки влево и
        вправо меняют время на полчаса. Кнопка «Перелёт» в карточке Земли позволяет выбрать следующий мир.
      </p>
      <h3>Сенсорный экран</h3>
      <p>
        Коснитесь Земли для выбора. Поверните вид одним пальцем, перемещайте его двумя. Разведите пальцы для
        приближения.
      </p>
    </>
  )
}
function Credits() {
  return (
    <div className="credits">
      <p>
        Независимый русскоязычный путеводитель по избранным историям Marvel. Названия и персонажи принадлежат
        их правообладателям. Проект не связан с Marvel или Disney.
      </p>
      <h3>Marvel Multiverse Extended · 2.0</h3>
      <p>
        Космология раскрывает отдельные трактовки из комиксов. Узлы на орбитах обозначают смысловые связи.
        Условные виды вторжения основаны на New Avengers (2013) №1–3. Подбор любой пары Земель и варианты
        исхода служат для наглядного разбора сюжета.
      </p>
      <h3>Как читать карту</h3>
      <p>
        Мир описан в пределах указанных выпусков, фильмов или серий. Статус отражает положение дел в этом
        срезе. Составы иллюстрируют разные периоды, перечни героев не исчерпывающие. Даты могут обозначать год
        выхода произведения.
      </p>
      <p>
        Планеты, расстояния, разломы и цвета — художественная визуализация. Подробные ссылки находятся в
        обзоре каждой Земли. Справочные индексы указаны отдельно от объяснений в самих произведениях.
      </p>
      <h3>Текстуры и графика</h3>
      <p>
        Дневная и ночная Земля, нормали, маска отражения, облака, Луна и Млечный Путь предоставлены Solar
        System Scope. Карты уменьшены, часть каналов объединена и сжата в KTX2. В шейдерах изменены цвет, свет
        и материалы.
      </p>
      <External url="https://www.solarsystemscope.com/textures/">
        Solar System Scope · карты небесных тел
      </External>
      <External url="https://creativecommons.org/licenses/by/4.0/">Условия CC BY 4.0</External>
      <p>
        Дальний фон туманности создан с помощью генерации изображений OpenAI. Звёздное поле, галактики,
        орбитальные объекты и узоры поверхности созданы программно.
      </p>
      <h3>Инструменты</h3>
      <p>
        React, TypeScript, Three.js, Basis Universal, Vite. Значки Lucide. Шрифты Onest, Oswald и IBM Plex
        Mono.
      </p>
      <a
        className="ext"
        href={window.__atlas?.['Licenses.txt'] || './Licenses.txt'}
        download="Marvel-Multiverse-Licenses.txt"
      >
        Скачать лицензии и указания авторства <Download size={15} />
      </a>
      <p className="note">
        Прогресс и параметры хранятся только в локальной памяти браузера и привязаны к адресу страницы.
      </p>
    </div>
  )
}
function JournalTransfer() {
  const { visited, favorites, mergeJournal, journey } = useAtlas()
  const picker = useRef<HTMLInputElement>(null)
  const [result, hint] = useState('')
  async function restore(file: File) {
    try {
      const incoming = await readJournal(file)
      const newIds = incoming.visited.filter((id) => !visited.includes(id)).length
      const newStars = incoming.favorites.filter((id) => !favorites.includes(id)).length
      const newMarks = incoming.route?.checks.filter((k) => !journey.checked.has(k)).length || 0
      mergeJournal(incoming)
      hint(
        newIds || newStars || newMarks
          ? 'Добавлено миров в журнал — ' +
              newIds +
              ', в избранное — ' +
              newStars +
              ', отметок маршрута — ' +
              newMarks +
              '.'
          : 'Новых записей нет. Ваш прогресс сохранён.',
      )
    } catch {
      hint('Не удалось прочитать журнал. Выберите файл JSON, скачанный из путеводителя.')
    }
  }
  return (
    <>
      <div className="split-line journal-transfer">
        <a
          className="text-btn"
          href={journalLink({ visited, favorites, route: journey.progress })}
          download="Marvel-Multiverse-Journal.json"
        >
          <Download size={15} />
          Скачать журнал
        </a>
        <button
          className="text-btn"
          type="button"
          title="Добавить записи из файла без замены прогресса"
          onClick={() => picker.current?.click()}
        >
          <Upload size={15} />
          Загрузить
        </button>
        <input
          hidden
          type="file"
          ref={picker}
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (f) void restore(f)
          }}
        />
      </div>
      {result && (
        <p className="note" role="status">
          {result}
        </p>
      )}
    </>
  )
}
function Explorer() {
  const { visited, favorites } = useAtlas()
  const [part, to] = useState(0)
  const ids =
    part === 0
      ? [...visited].reverse()
      : part === 1
        ? favorites
        : worlds.filter((w) => !visited.includes(w.id)).map((w) => w.id)
  const msg =
    part === 0
      ? 'Выберите любую Землю в пространстве. Здесь появится журнал посещений.'
      : part === 1
        ? 'Выберите звезду в панели Земли, чтобы сохранить её здесь.'
        : 'Все доступные миры изучены.'
  return (
    <>
      <div className="explorer-progress">
        <Progress log />
        <span>{Math.round((visited.length / worlds.length) * 100)}%</span>
      </div>
      <div className="progress-bars" aria-hidden="true">
        {worlds.map((w, i) => (
          <i key={w.id} className={i < visited.length ? 'on' : ''} />
        ))}
      </div>
      <BookSummary />
      <JournalTransfer />
      <div className="segments">
        {['Посещённые', 'Избранное', 'Неизученные'].map((a, i) => (
          <button type="button" key={a} onClick={() => to(i)} aria-pressed={i === part}>
            {a}
          </button>
        ))}
      </div>
      {ids.length ? (
        <div className="results">
          {ids.map((id) => (
            <WorldRow world={index[id]} key={id} />
          ))}
        </div>
      ) : (
        <div className="empty">
          {part === 1 ? <Star /> : <Compass />}
          <p>{msg}</p>
        </div>
      )}
    </>
  )
}
export function ModalView({ modal, set }: { modal: NonNullable<Modal>; set: (m: Modal) => void }) {
  const title = {
    explorer: 'Исследователь',
    settings: 'Настройки',
    controls: 'Управление',
    credits: 'О путеводителе',
  }
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const active = document.activeElement as HTMLElement
    const panel = box.current
    panel?.focus({ preventScroll: true })
    function trap(e: KeyboardEvent) {
      if (e.key !== 'Tab' || !panel) return
      const focus = [
        ...panel.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not([hidden])'),
      ]
      const i = focus.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey && i <= 0) {
        focus.at(-1)?.focus()
        e.preventDefault()
      } else if (!e.shiftKey && i === focus.length - 1) {
        focus[0]?.focus()
        e.preventDefault()
      }
    }
    document.addEventListener('keydown', trap)
    return () => {
      document.removeEventListener('keydown', trap)
      active?.focus({ preventScroll: true })
    }
  }, [modal])
  return (
    <div
      className="shade"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) set(null)
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title[modal]}
        ref={box}
        tabIndex={-1}
        className={'dialog ' + modal}
      >
        <div className="dialog-title">
          <Heading back={modal === 'credits' ? () => set('settings') : undefined}>{title[modal]}</Heading>
          <Close onClick={() => set(null)} />
        </div>
        <div className="dialog-body scroll" key={modal}>
          {modal === 'settings' ? (
            <AtlasSettings credits={() => set('credits')} />
          ) : modal === 'controls' ? (
            <Controls />
          ) : modal === 'credits' ? (
            <Credits />
          ) : (
            <Explorer />
          )}
        </div>
      </div>
    </div>
  )
}

function PairPicker({
  value,
  opposite,
  change,
}: {
  value: string
  opposite: string
  change: (id: string) => void
}) {
  const { open } = useAtlas()
  return (
    <div className="pair-world">
      <div className="choose-world">
        <div>
          <b>{code(value)}</b>
          <span>{index[value].short}</span>
        </div>
        <ChevronDown size={17} />
        <select
          aria-label={'Выбрать вместо ' + label(value)}
          value={value}
          onChange={(e) => change(e.target.value)}
        >
          {worlds.map((w) => (
            <option key={w.id} disabled={w.id === opposite} value={w.id}>
              {label(w.id)}
            </option>
          ))}
        </select>
      </div>
      <IconBtn extra="to-world" label={'Открыть ' + label(value)} onClick={() => open(value)}>
        <ArrowUpRight size={20} />
      </IconBtn>
    </div>
  )
}
export function Comparison({
  pair,
  update,
}: {
  pair: [string, string]
  update: (a: [string, string]) => void
}) {
  const { close, open, study } = useAtlas()
  const rows: [string, (id: string) => ReactNode][] = [
    ['Состояние', (id) => <Status w={index[id]} />],
    ['Формат', (id) => index[id].types.map((k) => media[k]).join(' · ')],
    [
      'Мстители',
      (id) => {
        const t = teamsOf(id)['av']
        return (
          <>
            {t?.present && t.members.length > 0 && <strong>{exactTeamList(id, t.members)}. </strong>}
            {t?.detail || 'В выбранных произведениях не показаны.'}
          </>
        )
      },
    ],
    [
      'Другие команды',
      (id) =>
        forces(id)
          .filter((k) => k !== 'av')
          .map((k) => teamNames[k])
          .join(', ') || 'Не упоминаются',
    ],
    [
      'Герои и союзники',
      (id) =>
        persons(id)
          .filter((c) => c.role !== 'villain')
          .map((c) => (
            <button
              key={c.key}
              type="button"
              className="in-text"
              onClick={() => open(id, 1, { id, type: 'person', key: c.key })}
            >
              {displayName(id, c.key)}
            </button>
          )),
    ],
    [
      'Противники',
      (id) =>
        persons(id).filter((c) => c.role === 'villain').length
          ? persons(id)
              .filter((c) => c.role === 'villain')
              .map((c) => (
                <button
                  key={c.key}
                  className="in-text"
                  onClick={() => open(id, 1, { id, type: 'person', key: c.key })}
                >
                  {displayName(id, c.key)}
                </button>
              ))
          : 'Противостояние раскрыто через выбор самих героев.',
    ],
    ['Кто защищает мир', (id) => index[id].protect],
    ['Главная угроза', (id) => index[id].threat],
    ['Что изменилось', (id) => index[id].diff],
    ['Человек-паук', (id) => index[id].spider],
    [
      'Ключевые события',
      (id) =>
        index[id].eras.map((e, i) => (
          <div className="compare-event" key={i}>
            {e.spoiler ? (
              <Spoiler>
                <b>{e.title}</b> · {e.text}
              </Spoiler>
            ) : (
              <>
                <b>{e.title}</b> · {e.text}
              </>
            )}
          </div>
        )),
    ],
    ['Судьбы героев', (id) => <Spoiler>{index[id].fate}</Spoiler>],
    ['Первое появление', (id) => index[id].first],
  ]
  return (
    <div className="comparison">
      <div className="compare-title">
        <span>Сравнение Земель</span>
        <button
          className="compare-collision"
          aria-label="Смоделировать вторжение"
          title="Смоделировать вторжение"
          onClick={() => study({ section: 'incursion', pair })}
        >
          <Eclipse size={17} />
          <span>Вторжение</span>
        </button>
        <Close onClick={close} />
      </div>
      <div className="pair">
        <PairPicker value={pair[0]} opposite={pair[1]} change={(id) => update([id, pair[1]])} />
        <IconBtn label="Поменять местами" onClick={() => update([pair[1], pair[0]])}>
          <ArrowLeftRight size={18} />
        </IconBtn>
        <PairPicker value={pair[1]} opposite={pair[0]} change={(id) => update([pair[0], id])} />
      </div>
      <div className="compare-panel scroll" key={pair.join('-')}>
        <div className="compare-rows">
          {rows.map(([name, show]) => (
            <div className="compare-row" key={name}>
              <h3>{name}</h3>
              <div>{show(pair[0])}</div>
              <div>{show(pair[1])}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
type RouteProps = {
  paths: Edge[]
  active: Variant | null
  kind: string
  filter: (x: string) => void
  leave: () => void
  onHighlight: (ids: string[] | null) => void
  anchor: string | null
  unpin: () => void
  fallback: boolean
  count: number | null
  clear: () => void
}
export function RouteList({
  paths,
  active,
  kind,
  filter,
  leave,
  onHighlight,
  anchor,
  unpin,
  fallback,
  count,
  clear,
}: RouteProps) {
  const { open, compare } = useAtlas()
  const [list, setList] = useState(fallback)
  const name = active ? variantName(active) : 'Карта связей'
  const pinned = anchor && !active
  const showCount = !pinned && !active && count !== null
  const total = active ? paths.length + 1 : paths.length
  return (
    <>
      <div className={'map-head' + (pinned || showCount ? ' scoped' : '')}>
        {pinned ? (
          <button
            type="button"
            className="scope-btn"
            onClick={unpin}
            title={label(anchor) + ' · показать все связи'}
            aria-label="Снять выделение Земли"
          >
            <span>Земля-</span>
            {index[anchor].number}
            <X size={13} />
          </button>
        ) : showCount ? (
          <button
            type="button"
            className="scope-btn"
            onClick={clear}
            title="Очистить поиск и фильтры"
            aria-label="Сбросить фильтры карты"
          >
            <span>Найдено </span>
            {count}
            <X size={13} />
          </button>
        ) : (
          <b>
            <Network size={16} />
            {name}
          </b>
        )}
        {!active && (
          <select aria-label="Вид связи" value={kind} onChange={(e) => filter(e.target.value)}>
            <option value="">Все связи</option>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
        {fallback ? (
          <span>
            {active ? 'Миры' : 'Маршруты'} · {total}
          </span>
        ) : (
          <button
            type="button"
            className="text-btn"
            aria-expanded={list}
            onClick={() => {
              setList(!list)
              onHighlight(null)
            }}
          >
            {active ? 'Миры' : 'Маршруты'} · {total}
            <ChevronDown size={14} />
          </button>
        )}
        <Close onClick={leave} />
      </div>
      {list && (
        <div className="route-board scroll">
          {active ? (
            <div className="results">
              {[active.id, ...paths.map((p) => p.to)].map((id) => (
                <WorldRow
                  key={id}
                  hint={variantHint(active, id)}
                  world={index[id]}
                  onClick={() => open(id, active.type === 'person' ? 1 : 2, variantAt(active, id))}
                />
              ))}
            </div>
          ) : paths.length ? (
            paths.map((e) => (
              <article
                key={e.from + '-' + e.to + '-' + e.kind + '-' + e.title}
                onMouseEnter={() => onHighlight([e.from, e.to])}
                onMouseLeave={() => onHighlight(null)}
              >
                <div className="split-line">
                  <small className={'kind k' + kinds.indexOf(e.kind)}>{e.kind}</small>
                  <IconBtn label="Сравнить эти миры" onClick={() => compare(e.from, e.to)}>
                    <GitCompareArrows size={16} />
                  </IconBtn>
                </div>
                {e.spoiler ? (
                  <Spoiler>
                    <h3>{e.title}</h3>
                    <ConnectionNote edge={e} />
                  </Spoiler>
                ) : (
                  <>
                    <h3>{e.title}</h3>
                    <ConnectionNote edge={e} />
                  </>
                )}
                <small>{e.work}</small>
                <div className="route-ends">
                  <button onClick={() => open(e.from)}>
                    {code(e.from)}
                    <small>{index[e.from].short}</small>
                  </button>
                  <ArrowRight size={14} />
                  <button onClick={() => open(e.to)}>
                    {code(e.to)}
                    <small>{index[e.to].short}</small>
                  </button>
                </div>
              </article>
            ))
          ) : (
            <div className="empty">
              <p>Для этой подборки нет связей.</p>
              <button
                className="text-btn"
                onClick={() => {
                  filter('')
                  clear()
                }}
              >
                Сбросить фильтры
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
