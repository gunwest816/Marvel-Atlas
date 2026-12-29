import { BookSummary, WorkShortcut } from './book-links'
import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock3,
  Gamepad2,
  Telescope,
  Eclipse,
  Navigation,
  GitCompareArrows,
  Maximize2,
  Minimize2,
  Network,
  Orbit,
  UsersRound,
} from 'lucide-react'
import {
  cast,
  code,
  displayName,
  connected,
  forces,
  holder,
  index,
  label,
  looks,
  variantMembers,
  media,
  opposite,
  persons,
  sources,
  teamNames,
  teamsOf,
  variantWorlds,
  worlds,
  type World,
  type Variant,
  type Edge,
} from '../atlas'
import {
  useAtlas,
  ConnectionNote,
  WorldRow,
  Spoiler,
  External,
  IconBtn,
  Close,
  Favorite,
  Status,
  Heading,
  Switch,
} from './common'

const tabs = ['Обзор', 'Персонажи', 'Команды', 'История', 'События', 'Связи', 'Что смотреть и читать']
const jump = [
  'Обзор',
  'Персонажи',
  'Команды',
  'История',
  'События',
  'Связанные реальности',
  'Что посмотреть или прочитать',
]
export interface GuideState {
  id: string
  tab: number
  item?: Variant
}
type Nav = (type: Variant['type'], key: string) => void

const wordForms: Record<string, string> = {
  ben: 'дядя Бен|дяди Бена|дяде Бену|дядю Бена|дядей Беном',
  aunt: 'тётя Мэй|тёти Мэй|тёте Мэй|тётей Мэй|тётю Мэй',
  p: 'Питер|Питера|Питеру|Питером|Паркера|Паркеру|Паркером|Паука|Пауком|Пауку',
  m: 'Майлз|Майлза|Майлзу|Майлзом',
  mg: 'местный Майлз|местного Майлза|Майлз Г. Моралес',
  gw: 'Гвен|Гвеном|Женщина-паук',
  gwen: 'Гвен',
  mig: 'Мигель|Мигеля|Мигелю|Мигелем|Мигелем О’Харой',
  reed: 'Рид|Рида|Риду|Ридом|Ричардса',
  maker: 'Творца|Творцом|Творцу',
  sue: 'Сью|Сьюзан',
  thing: 'Бен|Бена|Бену|Беном',
  john: 'Джонни',
  gal: 'Галактуса|Галактусу|Галактусом|Пожирателя миров',
  x: 'Ксавьер|Ксавьера|Ксавьером|Ксавьеру|Чарльз|Чарльза|Профессора Икс',
  log: 'Росомахи|Росомаху|Росомахой|Логан|Логана|Логаном|Логану',
  cy: 'Циклопа|Скотт|Скотта',
  jean: 'Джин',
  storm: 'Шторм',
  mag: 'Магнето',
  gamx: 'Гамбит|Гамбита|Реми',
  rog: 'Шельмы|Шельму',
  str: 'Стрэндж|Стрэнджа|Стрэнджем|Стрэнджу|Стивен|Стивена|Стивеном',
  wan: 'Ванда|Ванды|Ванде|Вандой|Ванду|Алой Ведьмы',
  tony: 'Старк|Старка|Старку|Старком|Тони|Железного человека',
  cap: 'Стив|Стива|Стиву|Стивом|Капитана Америки',
  dead: 'Дэдпула|Дэдпулом|Уэйд|Уэйда',
  fury: 'Фьюри',
  nat: 'Наташа|Наташи|Наташу|Чёрную вдову',
  pep: 'Пегги|Картер',
  palmer: 'Кристина|Кристины|Кристину|Кристиной',
  clint: 'Клинт|Клинта|Клинту|Клинтом',
  hulk: 'Халка|Халку|Халком|Брюс|Брюса|Бэннер|Бэннера',
  pym: 'Хэнк|Хэнка Пима|Пима',
  thor: 'Тора|Тором',
  thanos: 'Таноса|Таносом|Таносу',
  doom: 'Дум|Дума|Думом|Думу|Виктора|Виктор',
  ven: 'Венома|Веномом|Веному',
  eddie: 'Эдди',
  gob: 'Гоблина|Гоблином|Гоблину|Норман|Нормана|Норману',
  goblin: 'Гоблин',
  oct: 'Отто|Октавиуса|Октавиусом',
  harry: 'Гарри',
  king: 'Фиска|Фиск|Кингпина|Фиском',
  spot: 'Пятна|Пятном',
  george: 'Капитана Стейси|Джордж|Джорджа',
  mj: 'Мэри Джейн|Эм-Джей',
  vis: 'Вижена|Виженом',
  watch: 'Наблюдателя|Наблюдателем|Уату',
  bast: 'Бастиона|Бастионом',
  rachel: 'Рэйчел',
  casa: 'Кассандру Нову',
  kitty: 'Кейт|Китти',
  apo: 'Апокалипсиса|Апокалипсисом',
  bish: 'Бишопа|Бишопу',
  lay: 'Лайла|Лайлы|Лайлой Миллер',
  aaron: 'Аарона|Аарон',
  sur: 'Сёрфер|Сёрфера|Сёрфером',
  quick: 'Пьетро',
  tch: 'Т’Чалла|Т’Чаллу|Т’Чаллы',
  may: 'Мэйдэй|Мэй',
  pork: 'Поркер|Поркеру|Поркера',
  phil: 'Фил|Шелдон|Шелдона',
  rocket: 'Ракету|Ракетой',
  gam: 'Гаморы|Гамору',
  quill: 'Квилл|Квилла|Питера Квилла|Питеру Квиллу|Питером Квиллом',
  lyla: 'Лайла|Лайлы',
  jess: 'Джессика|Джессики|Джессикой',
  jones: 'Джессика|Джессики|Джессикой Джонс',
  luke: 'Люк|Люка Кейджа|Люком Кейджем',
  iron: 'Дэнни|Железным кулаком',
  sam: 'Сэм|Сэма|Сэмом',
  bucky: 'Баки',
  ghost: 'Эйва|Эйвы',
  walker: 'Джон Уокер|Джона Уокера',
  guardian: 'Красного Стража',
  drake: 'Дрейк|Карлтона Дрейка',
  jub: 'Джубили',
  drax: 'Дракса|Драксу',
  ult: 'Альтрона|Альтроном|Альтрону',
  lokiold: 'Древней',
  rhodey: 'Роудс|Джеймса Роудса',
  michelle: 'Эм-Джей|Мишель',
  ned: 'Нед|Неда|Недом',
  scorp: 'Скорпиона|Скорпиону',
  rhino: 'Носорога|Носорогом',
  yel: 'Елена|Елены|Елене',
  scott: 'Скотт|Скотта|Скотту',
  hope: 'Хоуп',
  noir: 'Питер|Питера|Питеру|Питером|Паркера',
  cindy: 'Лиз|Лиз Аллан',
  riot: 'Райота',
  carn: 'Карнажа|Карнажем',
}
const linkCache = new Map<string, { map: Map<string, string>; regex: RegExp }>()
function terms(id: string) {
  const old = linkCache.get(id)
  if (old) return old
  const map = new Map<string, string>()
  for (const c of persons(id)) {
    const forms = [c.name, c.real, ...(wordForms[c.key] || '').split('|')]
    if (c.key === 'thing' && id === '616') forms.push('Беном Гриммом', 'Бена Гримма', 'Бену Гримму')
    if (c.key === 'p' && id === 'a1610') forms.push('местного Питера')
    for (let s of forms) {
      const key = s.toLowerCase()
      if (!s || s.length < 3 || s.length > 34 || map.has(key)) continue
      if ((c.key === 'p' && c.name !== 'Человек-паук' && key.includes('паук')) || key === 'гвеном') continue
      map.set(key, c.key)
    }
  }
  const escape = (v: string) => v.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&')
  const words = [...map.keys()].sort((a, b) => b.length - a.length).map(escape)
  const regex = new RegExp('(?<![А-ЯЁа-яёA-Za-z-])(' + words.join('|') + ')(?![А-ЯЁа-яёA-Za-z-])', 'giu')
  const result = { map, regex }
  linkCache.set(id, result)
  return result
}
function Fact({ id, text, nav, skip }: { id: string; text: string; nav: Nav; skip?: string }) {
  const t = terms(id)
  return (
    <>
      {text.split(t.regex).map((s, i) => {
        const k = i % 2 === 1 && t.map.get(s.toLowerCase())
        return k && k !== skip ? (
          <button key={i} type="button" onClick={() => nav('person', k)} className="in-text">
            {s}
          </button>
        ) : (
          s
        )
      })}
    </>
  )
}
function CastList({
  id,
  keys,
  nav,
  compact = false,
}: {
  id: string
  keys: string[]
  nav: Nav
  compact?: boolean
}) {
  return (
    <div className={compact ? 'pill-row' : 'cast-list'}>
      {keys.map((key) => {
        const c = cast[id][key]
        if (!c) return null
        return (
          <button
            type="button"
            key={key}
            onClick={() => nav('person', key)}
            className={compact ? 'tag' : 'cast-link'}
          >
            <span>
              {compact ? displayName(id, key) : c.name}
              {!compact && c.name !== c.real && <small>{c.real}</small>}
            </span>
            {!compact && <ChevronRight size={16} />}
          </button>
        )
      })}
    </div>
  )
}
function Sources({ w }: { w: World }) {
  return (
    <section className="source-list">
      <h3>Источники</h3>
      {w.refs.map((k) => (
        <External key={k} url={sources[k].url}>
          {sources[k].title}
        </External>
      ))}
      <small>
        Основа описания — перечисленные произведения. Внешние ссылки ведут к издателям, студиям и
        справочникам, часть материалов на английском языке.
      </small>
    </section>
  )
}
function VariantButtons({ v }: { v: Variant }) {
  const { variant } = useAtlas()
  const all = variantWorlds(v)
  const same = { ...v, scope: 'identity' as const }
  const identities = v.type === 'person' ? variantWorlds(same) : []
  const otherSet =
    identities.length > 1 && (identities.length !== all.length || identities.some((w) => !all.includes(w)))
  if (all.length <= 1 && !otherSet) return null
  return (
    <div className="variant-actions">
      {all.length > 1 && (
        <button type="button" className="primary" onClick={() => variant(v)}>
          <Network size={17} />
          Найти варианты <span>{all.length}</span>
        </button>
      )}
      {otherSet && (
        <button type="button" className="inline-action" onClick={() => variant(same)}>
          <Orbit size={14} />
          {cast[v.id][v.key].real} · все версии ({identities.length})
        </button>
      )}
      {v.type === 'person' && cast[v.id][v.key].group === 'spider' && (
        <small>На карте отмечены Пауки разных миров, включая гостей.</small>
      )}
    </div>
  )
}
function Variants({ v }: { v: Variant }) {
  const { open } = useAtlas()
  const variants = variantWorlds(v).filter((w) => w.id !== v.id)
  if (!variants.length) return <p className="note">В этом путеводителе пока представлена одна версия.</p>
  return (
    <section>
      <h3>
        Другие реальности <small>{variants.length}</small>
      </h3>
      <div className="results mini">
        {variants.map((w) => {
          const c = variantMembers(v, w.id)[0]
          return (
            <WorldRow
              key={w.id}
              world={w}
              hint={
                c
                  ? c.name + ' · ' + c.real + (c.origin && index[c.origin] ? ' · гость' : '')
                  : teamNames[v.key]
              }
              onClick={() =>
                open(w.id, v.type === 'team' ? 2 : 1, { id: w.id, key: c?.key || v.key, type: v.type })
              }
            />
          )
        })}
      </div>
    </section>
  )
}
function Dossier({ v, nav, back }: { v: Variant; nav: Nav; back: () => void }) {
  const { open } = useAtlas()
  const { id, key } = v,
    w = index[id]
  const c = cast[id][key],
    team = teamsOf(id)[key]
  const lists = forces(id).filter((k) => teamsOf(id)[k].members.includes(key))
  if (v.type === 'team') {
    return (
      <div className="guide-copy">
        <Heading sub={code(id) + ' / Команда'} back={back}>
          {teamNames[key]}
        </Heading>
        <p>
          <Fact id={id} nav={nav} text={team.detail} />
        </p>
        <VariantButtons v={v} />
        {team.members.length > 0 && (
          <section>
            <h3>Участники в путеводителе</h3>
            <CastList id={id} keys={team.members} nav={nav} />
          </section>
        )}
        <Variants v={v} />
      </div>
    )
  }
  const origin = c.origin || id
  const ref = index[origin]
  const status = <Fact id={id} text={c.status} nav={nav} skip={c.key} />
  return (
    <div className="guide-copy">
      <Heading back={back} sub="Личное досье">
        {c.name}
      </Heading>
      <dl className="facts">
        <dt>Настоящее имя</dt>
        <dd>{c.real}</dd>
        <dt>Родная вселенная</dt>
        <dd>
          {ref ? (
            origin === id ? (
              code(id)
            ) : (
              <button className="inline-action" onClick={() => open(origin)}>
                {label(origin)} <ArrowUpRight size={14} />
              </button>
            )
          ) : (
            origin
          )}
        </dd>
        {c.originWorld && (
          <>
            <dt>Родная планета</dt>
            <dd>{c.originWorld}</dd>
          </>
        )}
        <dt>Состояние</dt>
        <dd>{c.spoiler ? <Spoiler caption="Раскрыть судьбу">{status}</Spoiler> : status}</dd>
      </dl>
      <p>
        <Fact id={id} nav={nav} skip={c.key} text={c.bio} />
      </p>
      <VariantButtons v={v} />
      <section>
        <h3>Способности и навыки</h3>
        <p>{c.power}</p>
      </section>
      <section>
        <h3>Команды и организации</h3>
        {lists.length ? (
          <div className="pill-row">
            {lists.map((k) => (
              <button key={k} className="tag" onClick={() => nav('team', k)}>
                {teamNames[k]}
              </button>
            ))}
          </div>
        ) : (
          <p>Принадлежность к команде в этой истории не указана.</p>
        )}
      </section>
      <section>
        <h3>Союзники</h3>
        {c.allies.length ? (
          <CastList compact id={id} keys={c.allies} nav={nav} />
        ) : (
          <p>Постоянные союзники в этом сюжете не указаны.</p>
        )}
      </section>
      <section>
        <h3>Противники</h3>
        {c.enemies.length ? (
          <CastList compact id={id} keys={c.enemies} nav={nav} />
        ) : (
          <p>Личных противников в этом сюжете не выделено.</p>
        )}
      </section>
      <section>
        <h3>Ключевые появления</h3>
        {c.appearances ? (
          <p>{c.appearances}</p>
        ) : (
          c.works.map((i) => (
            <p className="appearance" key={i}>
              {w.works[i]?.name} <small>{w.works[i]?.year}</small>
            </p>
          ))
        )}
      </section>
      <Variants v={v} />
    </div>
  )
}
function Chronology({ w, nav }: { w: World; nav: Nav }) {
  const [step, set] = useState(0)
  const event = w.eras[step]
  return (
    <div className="timeline">
      <p className="lead">
        <Fact id={w.id} text={w.history} nav={nav} />
      </p>
      <div className="split-line">
        <h3>Хронология</h3>
        <small>
          {step + 1} из {w.eras.length}
        </small>
      </div>
      <div className="timeline-steps">
        {w.eras.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={'Этап ' + (i + 1)}
            aria-current={step === i ? 'step' : undefined}
            className={i <= step ? 'done' : ''}
            onClick={() => set(i)}
          >
            <span>{String(i + 1).padStart(2, '0')}</span>
          </button>
        ))}
      </div>
      <div className="epoch" key={step}>
        <small>{event.time}</small>
        {event.spoiler ? (
          <Spoiler>
            <h2>{event.title}</h2>
            <p>
              <Fact id={w.id} text={event.text} nav={nav} />
            </p>
          </Spoiler>
        ) : (
          <>
            <h2>{event.title}</h2>
            <p>
              <Fact id={w.id} text={event.text} nav={nav} />
            </p>
          </>
        )}
      </div>
      <div className="split-line">
        <button className="subtle" onClick={() => set(step - 1)} disabled={!step}>
          <ChevronLeft size={16} />
          Раньше
        </button>
        <button className="subtle" onClick={() => set(step + 1)} disabled={step === w.eras.length - 1}>
          Дальше
          <ChevronRight size={16} />
        </button>
      </div>
      <p className="note">
        Этапы следуют друг за другом внутри выбранной истории. Годы выпусков указаны во вкладке о
        произведениях.
      </p>
      <section>
        <h3>Что изменило мир</h3>
        <p>
          <Fact id={w.id} text={w.diff} nav={nav} />
        </p>
      </section>
    </div>
  )
}
function Route({ e, id, nav }: { e: Edge; id: string; nav: Nav }) {
  const { open, compare } = useAtlas(),
    other = opposite(e, id)
  const body = (
    <>
      <ConnectionNote edge={e} onLocal={nav} here={id} />
      <small>{e.work}</small>
    </>
  )
  return (
    <section className="route">
      <div className="split-line">
        <small>{e.kind}</small>
        <IconBtn label="Сравнить миры" onClick={() => compare(id, other)}>
          <GitCompareArrows size={16} />
        </IconBtn>
      </div>
      {e.spoiler ? (
        <Spoiler>
          <h3>{e.title}</h3>
          {body}
        </Spoiler>
      ) : (
        <>
          <h3>{e.title}</h3>
          {body}
        </>
      )}
      <button className="inline-action" onClick={() => open(other)}>
        {label(other)} <ArrowRight size={15} />
      </button>
    </section>
  )
}
function Content({ w, tab, nav, choose }: { w: World; tab: number; nav: Nav; choose: (n: number) => void }) {
  const { prefs, settings, map, study } = useAtlas(),
    id = w.id
  if (tab === 1)
    return (
      <>
        {(
          [
            ['hero', 'Герои'],
            ['antihero', 'Неоднозначные герои'],
            ['support', 'Близкие и союзники'],
            ['villain', 'Противники'],
          ] as const
        ).map(([role, title]) => {
          const keys = persons(id)
            .filter((c) => c.role === role)
            .map((c) => c.key)
          return keys.length ? (
            <section key={role}>
              <h3>
                {title} <small>{keys.length}</small>
              </h3>
              <CastList id={id} keys={keys} nav={nav} />
            </section>
          ) : null
        })}
        <section>
          <h3>Главная угроза</h3>
          <p>
            <Fact id={id} text={w.threat} nav={nav} />
          </p>
        </section>
        <section>
          <h3>Кто носит маску Паука</h3>
          <p>
            <Fact id={id} text={w.spider} nav={nav} />
          </p>
        </section>
      </>
    )
  if (tab === 2)
    return (
      <>
        {forces(id).map((k) => (
          <section className="team-block" key={k}>
            <button type="button" onClick={() => nav('team', k)} className="team-head">
              <UsersRound size={17} />
              {teamNames[k]}
              <ChevronRight size={16} />
            </button>
            <p>
              <Fact id={id} text={teamsOf(id)[k].detail} nav={nav} />
            </p>
            <CastList id={id} compact keys={teamsOf(id)[k].members} nav={nav} />
          </section>
        ))}
        {['av', 'x', 'ff'].some((k) => !teamsOf(id)[k]?.present) && (
          <section>
            <h3>Другие команды</h3>
            {['av', 'x', 'ff']
              .filter((k) => !teamsOf(id)[k]?.present)
              .map((k) => (
                <p key={k}>
                  <strong>{teamNames[k]}. </strong>
                  {teamsOf(id)[k]?.detail || 'В выбранной истории команда не показана.'}
                </p>
              ))}
          </section>
        )}
        <p className="note">
          Составы приведены для описанных событий. Если о команде нет сведений, это не исключает её
          существования.
        </p>
      </>
    )
  if (tab === 3) return <Chronology w={w} nav={nav} />
  if (tab === 4)
    return (
      <>
        <Switch
          label="Скрывать спойлеры"
          value={prefs.spoilers}
          change={(spoilers) => settings({ spoilers })}
        />
        <section>
          <h3>Судьбы героев</h3>
          <Spoiler caption="Показать судьбы и развязку">
            <p>
              <Fact id={id} nav={nav} text={w.fate} />
            </p>
          </Spoiler>
        </section>
        {w.eras.map((e, i) => {
          const content = (
            <>
              <h3>{e.title}</h3>
              <p>
                <Fact id={id} nav={nav} text={e.text} />
              </p>
            </>
          )
          return (
            <section className="event-block" key={i}>
              <small>{e.time}</small>
              {e.spoiler ? <Spoiler>{content}</Spoiler> : content}
            </section>
          )
        })}
      </>
    )
  if (tab === 5)
    return (
      <>
        <h3>Связанные реальности</h3>
        <button className="primary" type="button" onClick={() => map(id)}>
          <Network size={16} />
          Показать связи на карте <span>{connected(id).length}</span>
        </button>
        {connected(id).map((e, i) => (
          <Route key={i} e={e} id={id} nav={nav} />
        ))}
      </>
    )
  if (tab === 6)
    return (
      <>
        <h3>Что посмотреть или прочитать</h3>
        <BookSummary id={id} />
        {w.works.map((m, i) => (
          <section className="work-ref" key={i}>
            <div className="split-line">
              <small>
                {String(i + 1).padStart(2, '0')} / {m.year}
              </small>
              {w.types[0] === 'comic' ? (
                <BookOpen size={16} />
              ) : w.types[0] === 'game' && i === 0 ? (
                <Gamepad2 size={16} />
              ) : (
                <Clapperboard size={16} />
              )}
            </div>
            <h3>{m.name}</h3>
            <p>{m.tip}</p>
            <WorkShortcut id={id} n={i} title={m.name} />
          </section>
        ))}
        <Sources w={w} />
      </>
    )
  return (
    <>
      <p className="lead">
        <Fact id={id} nav={nav} text={w.about} />
      </p>
      <dl className="facts overview-facts">
        <dt>Формат</dt>
        <dd>{w.types.map((k) => media[k]).join(' · ')}</dd>
        <dt>Первое появление</dt>
        <dd>{w.first}</dd>
        <dt>В центре истории</dt>
        <dd>
          <button className="inline-action" onClick={() => nav('person', holder(id).key)}>
            {holder(id).name}
            <ChevronRight size={13} />
          </button>
        </dd>
      </dl>
      <section>
        <h3>Основные команды</h3>
        <div className="pill-row">
          {forces(id).map((k) => (
            <button key={k} type="button" className="tag" onClick={() => nav('team', k)}>
              {teamNames[k]}
              <ChevronRight size={13} />
            </button>
          ))}
        </div>
      </section>
      <button className="primary" type="button" onClick={() => choose(3)}>
        <Clock3 size={16} />
        Открыть хронологию
        <ArrowRight size={16} />
      </button>
      <section>
        <h3>Кто защищает Землю</h3>
        <p>
          <Fact id={id} text={w.protect} nav={nav} />
        </p>
      </section>
      <section>
        <h3>Главная угроза</h3>
        <p>
          <Fact id={id} text={w.threat} nav={nav} />
        </p>
      </section>
      <section>
        <h3>Чем отличается этот мир</h3>
        <p>
          <Fact id={id} text={w.diff} nav={nav} />
        </p>
      </section>
      <section>
        <h3>Какая история охвачена</h3>
        <p>{w.period}.</p>
      </section>
      {w.note && (
        <section>
          <h3>О нумерации и границах истории</h3>
          <p>{w.note}</p>
        </section>
      )}
      <section className="world-studies">
        <h3>Место в мультивселенной</h3>
        <button
          onClick={() =>
            study({
              section: 'cosmos',
              id:
                (
                  {
                    '616': 'universe',
                    '1610': 'incursions',
                    '811': 'timeline',
                    a1610: 'web',
                    '65': 'web',
                    a65: 'web',
                    a928: 'web',
                    '199999': 'timeline',
                    '6160': 'eighth',
                  } as Record<string, string>
                )[id] || 'multiverse',
            })
          }
        >
          <Telescope size={17} />
          Открыть космологию
          <ArrowRight size={15} />
        </button>
        <button onClick={() => study({ section: 'incursion', pair: [id, id === '616' ? '1610' : '616'] })}>
          <Eclipse size={17} />
          Смоделировать вторжение
          <ArrowRight size={15} />
        </button>
      </section>
      <section className="art-note">
        <h3>
          <Orbit size={15} />
          Художественная интерпретация
        </h3>
        <p>{looks[id]?.art || 'Облик планеты создан для путеводителя.'}</p>
      </section>
      <Sources w={w} />
    </>
  )
}
function SheetHandle({ reading, onRead }: { reading: boolean; onRead: (n: boolean) => void }) {
  const touch = useRef<number | null>(null)
  return (
    <button
      className="sheet-handle"
      type="button"
      aria-label={reading ? 'Уменьшить панель' : 'Развернуть сведения'}
      aria-pressed={reading}
      onPointerDown={(e) => {
        touch.current = e.clientY
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerUp={(e) => {
        if (touch.current === null) return
        const delta = e.clientY - touch.current
        touch.current = null
        onRead(Math.abs(delta) > 12 ? delta < 0 : !reading)
      }}
      onPointerCancel={() => {
        touch.current = null
      }}
      onClick={(e) => {
        if (e.detail === 0) onRead(!reading)
      }}
    >
      <span />
    </button>
  )
}
export function Guide({
  selection,
  change,
  immersive,
  onImmersive,
  reading,
  onRead,
}: {
  selection: GuideState
  change: (s: GuideState) => void
  immersive: boolean
  onImmersive: () => void
  reading: boolean
  onRead: (n: boolean) => void
}) {
  const { close, compare, journey, open } = useAtlas()
  const backToBook = () => journey.open({ restore: true })
  const { id, tab, item } = selection
  const w = index[id],
    scroll = useRef<HTMLDivElement>(null)
  const pages = useRef<{ item?: Variant; offset: number }[]>([])
  const nextOffset = useRef(0)
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = nextOffset.current
    if (!immersive) nextOffset.current = 0
  }, [tab, id, item, immersive])
  const choose = (n: number) => {
    pages.current = []
    if (n === tab && !item) scroll.current?.scrollTo({ top: 0 })
    change({ id, tab: n })
  }
  const nav: Nav = (type, key) => {
    if (item?.type === type && item.key === key) return
    pages.current.push({ item, offset: scroll.current?.scrollTop ?? 0 })
    if (pages.current.length > 50) pages.current.shift()
    change({ id, tab, item: { id, type, key } })
  }
  const back = () => {
    const entry = pages.current.pop()
    nextOffset.current = entry?.offset ?? 0
    change({ id, tab, item: entry?.item })
  }
  const expand = () => {
    if (!immersive) nextOffset.current = scroll.current?.scrollTop ?? 0
    onImmersive()
  }
  return (
    <>
      {!immersive && (
        <aside className="sheet" aria-label="Сведения о реальности" key={id}>
          <div className="sheet-top">
            <SheetHandle reading={reading} onRead={onRead} />
            <div className="split-line">
              <Status w={w} />
              <div className="icon-group">
                <IconBtn
                  label="Маршрут по этой Земле"
                  extra="open-world-book"
                  onClick={() => journey.open({ world: id })}
                >
                  <BookOpen size={18} />
                </IconBtn>
                <Favorite id={id} />
                <IconBtn label="Сравнить Землю" onClick={() => compare(id)}>
                  <GitCompareArrows size={19} />
                </IconBtn>
                <Close onClick={close} />
              </div>
            </div>
            <h1>{code(id)}</h1>
            <div className="official">{w.title}</div>
            <nav className="guide-tabs" aria-label="Разделы реальности">
              {tabs.map((t, i) => (
                <button
                  type="button"
                  title={jump[i]}
                  aria-label={jump[i]}
                  aria-current={tab === i ? 'page' : undefined}
                  onClick={() => choose(i)}
                  key={i}
                >
                  {t}
                </button>
              ))}
            </nav>
          </div>
          <div
            ref={scroll}
            className="guide-content scroll"
            key={id + (item?.type ?? '') + (item?.key ?? '') + '-' + tab}
          >
            {item ? (
              <Dossier v={item} nav={nav} back={back} />
            ) : (
              <Content w={w} tab={tab} nav={nav} choose={choose} />
            )}
          </div>
        </aside>
      )}
      <div className="focus-footer">
        <button className="back-button" aria-label="К мультивселенной" type="button" onClick={close}>
          <ArrowLeft size={18} />
          <span>К мультивселенной</span>
          {!journey.returning && <kbd>Esc</kbd>}
        </button>
        {journey.returning && !immersive && (
          <button
            className="back-button back-book"
            type="button"
            aria-label="К маршруту"
            onClick={backToBook}
          >
            <BookOpen size={17} />
            <span>К маршруту</span>
            <kbd>Esc</kbd>
          </button>
        )}
        <label className="back-button fly-target" title="Перелёт на другую Землю">
          <Navigation size={16} />
          <span>Перелёт</span>
          <select
            aria-label="Перелёт на другую Землю"
            value=""
            onChange={(e) => {
              if (e.target.value) open(e.target.value)
            }}
          >
            <option disabled value="">
              Выбрать Землю
            </option>
            {worlds
              .filter((t) => t.id !== id)
              .map((t) => (
                <option value={t.id} key={t.id}>
                  {label(t.id)}
                </option>
              ))}
          </select>
        </label>
        <button
          type="button"
          className="back-button expand"
          onClick={expand}
          aria-label={immersive ? 'Вернуть сведения' : 'Рассмотреть планету'}
        >
          {immersive ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          <span>{immersive ? 'Вернуть сведения' : 'Рассмотреть планету'}</span>
        </button>
      </div>
    </>
  )
}
