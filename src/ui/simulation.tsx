import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Eye,
  Info,
  Maximize2,
  Minimize2,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sunrise,
  Telescope,
} from 'lucide-react'
import { code, index, label, looks, worlds } from '../atlas'
import { resetView, type Outcome, type StudyModel, type Vantage } from '../scene/lens'
import { IconBtn, Spoiler, useAtlas } from './common'
import { Viewport } from './viewport'
import { references } from '../cosmos'
import './simulation.css'
const views: Vantage[] = ['orbit', 'first', 'second']
const conclusions: Outcome[] = ['collision', 'repulse', 'first', 'second']
const speeds = [0.5, 1, 2, 4]
const stages = ['Контакт', 'Две Земли', 'Сближение', 'Последний шанс', 'Исход']
const story = [
  'В одном месте начинают пересекаться две реальности. Над горизонтом появляется другая Земля. В «Новых Мстителях» признаки первого вторжения замечает Чёрная Пантера.',
  'Две планеты сближаются. В области контакта можно перейти на другую сторону и встретить людей, которые пытаются спасти свой мир.',
  'Иллюминаты рассматривают варианты. Если убрать из точки контакта одну Землю, обе вселенные могут уцелеть. Но кто вправе принять такое решение?',
  'Пока у Земель остаётся время, можно попробовать раздвинуть их. Именно такой риск берёт на себя Капитан Америка с Перчаткой Бесконечности.',
]
const clamp = (n: number) => Math.max(0, Math.min(1, n))
function clock(value: number) {
  const total = Math.max(0, Math.ceil(value))
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
function pairText(ids: [string, string], i: number) {
  const redundant = index[ids[0]].number === index[ids[1]].number
  return redundant ? label(ids[i]) : code(ids[i])
}
function endingName(choice: Outcome, pair: [string, string]) {
  if (choice === 'repulse') return 'Оттолкнуть Земли'
  if (choice === 'collision') return 'Столкновение'
  return (
    'Потеря Земли ' + (choice === 'first' ? 'А' : 'Б') + ' · ' + index[pair[choice === 'first' ? 0 : 1]].short
  )
}
function finish(choice: Outcome, pair: [string, string]) {
  const i = choice === 'first' ? 0 : 1
  if (choice === 'repulse')
    return 'Планеты расходятся. Обе Земли спасены в этом окне контакта, но причина последующих вторжений остаётся. Такой прецедент описан в New Avengers №3.'
  if (choice === 'collision')
    return 'Земли соприкоснулись. По правилам ранних «Новых Мстителей» обе вселенные погибают. Этот исход показывает, почему Иллюминаты ищут выход до истечения срока.'
  return (
    pairText(pair, i) +
    ' уничтожена до контакта. Обе вселенные могут продолжить существование. ' +
    pairText(pair, 1 - i) +
    ' уцелела, но для неё остаётся риск нового вторжения.'
  )
}
function Worlds({ pair, change }: { pair: [string, string]; change: (pair: [string, string]) => void }) {
  return (
    <div className="sim-worlds">
      {pair.map((id, i) => (
        <label
          key={i}
          className={'sim-world seat-' + i}
          style={{ '--tint': looks[id].tint } as CSSProperties}
        >
          <span>{i ? 'Б' : 'А'}</span>
          <div>
            <b>{code(id)}</b>
            <small>{index[id].short}</small>
          </div>
          <ChevronDown size={15} />
          <select
            value={id}
            aria-label={'Земля ' + (i ? 'Б' : 'А')}
            onChange={(e) => change(i ? [pair[0], e.target.value] : [e.target.value, pair[1]])}
          >
            {worlds.map((w) => (
              <option value={w.id} disabled={w.id === pair[1 - i]} key={w.id}>
                {label(w.id)}
              </option>
            ))}
          </select>
        </label>
      ))}
      <IconBtn label="Поменять Земли местами" extra="sim-swap" onClick={() => change([pair[1], pair[0]])}>
        <ArrowLeftRight size={17} />
      </IconBtn>
    </div>
  )
}
function FlatOrbit({ model: v }: { model: StudyModel }) {
  const p = v.progress
  return (
    <div className="flat-space">
      {v.pair.map((id, i) => {
        const lost =
          v.outcome === 'collision' ||
          (v.outcome === 'first' ? i === 0 : v.outcome === 'second' ? i === 1 : false)
        return (
          <span
            key={id}
            style={
              {
                '--planet': looks[id].tint,
                left:
                  50 +
                  (i ? 1 : -1) * (34 - 21 * p + (v.outcome === 'repulse' ? Math.max(0, p - 0.8) * 110 : 0)) +
                  '%',
                opacity: lost ? clamp((1 - p) * 10) : 1,
              } as CSSProperties
            }
          >
            {code(id)}
          </span>
        )
      })}
      <small>Условная схема · 3D недоступно</small>
    </div>
  )
}

export function IncursionView({
  model: v,
  visit,
  flat,
  disabled,
  cinema,
  widen,
}: {
  model: StudyModel
  visit: (id: string) => void
  flat: boolean
  disabled: boolean
  cinema: boolean
  widen: () => void
}) {
  const { journey, prefs } = useAtlas()
  const [pair, pick] = useState<[string, string]>(v.pair)
  const [playing, run] = useState(false),
    [rate, speed] = useState(1)
  const [progress, report] = useState(v.progress)
  const [view, setView] = useState(v.vantage),
    [outcome, setOutcome] = useState(v.outcome)
  const [details, explain] = useState(false)
  const refresh = useRef(0)
  const step = progress === 1 ? 4 : Math.floor(progress * 4)
  const familiar = pair.includes('616') && pair.includes('1610')
  const choose = (p: number) => {
    v.progress = clamp(p)
    report(v.progress)
  }
  const seek = (p: number) => {
    run(false)
    choose(p)
  }
  const toggle = () => {
    if (v.progress >= 1) choose(0)
    run((on) => !on)
  }
  const restart = () => {
    seek(0)
    resetView(v)
  }
  const change = (pair: [string, string]) => {
    v.pair = pair
    pick(pair)
    restart()
  }
  useLayoutEffect(() => {
    v.outcome = outcome
    v.vantage = view
    resetView(v)
  }, [outcome, view, v])
  useEffect(() => {
    if (!playing || disabled) return
    let handle = 0,
      stamp = performance.now()
    function advance(now: number) {
      const elapsed = Math.max(0, now - stamp)
      stamp = now
      if (!document.hidden && !v.paused) {
        v.progress = clamp(v.progress + (Math.min(250, elapsed) * rate) / 48000)
        if (v.progress === 1) {
          report(1)
          run(false)
          return
        }
        if (now - refresh.current >= 50) {
          report(v.progress)
          refresh.current = now
        }
      }
      handle = requestAnimationFrame(advance)
    }
    const resync = () => {
      stamp = performance.now()
    }
    document.addEventListener('visibilitychange', resync)
    handle = requestAnimationFrame(advance)
    return () => {
      cancelAnimationFrame(handle)
      document.removeEventListener('visibilitychange', resync)
    }
  }, [playing, disabled, rate, v])
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (disabled || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
      const target = e.target as HTMLElement
      if (target.matches('select,input,textarea')) return
      if (e.code === 'Space' && !e.repeat) {
        if (target.matches('button:not(.sim-play):focus-visible')) return
        e.preventDefault()
        toggle()
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault()
        seek(v.progress + (e.code === 'ArrowRight' ? 1 : -1) / 16)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const time = clock(8 * 3600 * (1 - progress))
  const playingLabel = playing ? 'Пауза' : step === 4 ? 'Повторить' : 'Запустить'
  return (
    <div className="simulation">
      <section className="sim-stage" aria-label="Восемь часов вторжения">
        <div className="sim-head">
          <div className="countdown">
            <small>{step === 4 ? 'Окно закрыто' : 'До контакта'}</small>
            <time>{time}</time>
          </div>
          {!flat && (
            <div className="sim-views" aria-label="Точка наблюдения">
              {views.map((name, i) => (
                <button
                  key={name}
                  aria-pressed={view === name}
                  data-view={name}
                  onClick={() => setView(name)}
                  title={i === 0 ? 'Обе Земли из космоса' : 'С поверхности ' + label(pair[i - 1])}
                >
                  {i === 0 ? <Orbit size={16} /> : <Sunrise size={16} />}
                  <span>{i === 0 ? 'Орбита' : i === 1 ? 'Земля А' : 'Земля Б'}</span>
                </button>
              ))}
              <IconBtn
                label={cinema ? 'Вернуть панель' : 'Развернуть симуляцию'}
                extra="sim-wide"
                onClick={widen}
              >
                {cinema ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </IconBtn>
            </div>
          )}
        </div>
        <Viewport
          v={v}
          flat={flat}
          hint={view === 'orbit' ? 'Потяни, чтобы изменить ракурс' : 'Условный вид с поверхности'}
        >
          {flat ? (
            <FlatOrbit model={v} />
          ) : step === 4 ? (
            <div className="scene-result">
              <strong>
                {outcome === 'collision'
                  ? 'Контакт завершён'
                  : outcome === 'repulse'
                    ? 'Контакт прерван'
                    : 'Потеря Земли ' + (outcome === 'first' ? 'А' : 'Б')}
              </strong>
              <span>
                {outcome === 'collision'
                  ? 'Обе вселенные погибли'
                  : outcome === 'repulse'
                    ? 'Обе Земли уцелели'
                    : 'Сохранена ' + pairText(pair, outcome === 'first' ? 1 : 0)}
              </span>
            </div>
          ) : view === 'orbit' ? (
            <div className="sim-tags">
              {pair.map((id, i) => (
                <span key={id} style={{ '--tint': looks[id].tint } as CSSProperties}>
                  <i />
                  {i ? 'Б' : 'А'} · {code(id)}
                </span>
              ))}
            </div>
          ) : (
            <div className="sim-ground-label">
              <Eye size={15} />
              {label(pair[view === 'first' ? 0 : 1])}
            </div>
          )}
        </Viewport>
        <div className="sim-transport">
          <div
            className="sim-track"
            style={{ '--played': (progress * 100).toFixed(2) + '%' } as CSSProperties}
          >
            <div className="sim-markers">
              {stages.map((stage, i) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => seek(i / 4)}
                  aria-label={stage}
                  aria-current={step === i ? 'step' : undefined}
                >
                  <span>{stage}</span>
                  <b>{i === 4 ? '00' : String(8 - i * 2).padStart(2, '0')} ч</b>
                </button>
              ))}
            </div>
            <input
              type="range"
              aria-label="Время вторжения"
              aria-valuetext={'Осталось ' + time}
              min="0"
              max="28800"
              step="1"
              value={Math.round(progress * 28800)}
              onChange={(e) => seek(e.target.valueAsNumber / 28800)}
            />
          </div>
          <div className="sim-playback">
            <IconBtn label="В начало" onClick={restart}>
              <RotateCcw size={17} />
            </IconBtn>
            <button type="button" className="sim-play" onClick={toggle} aria-label={playingLabel}>
              {playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
              {playingLabel}
            </button>
            <div className="sim-rate">
              {speeds.map((n) => (
                <button onClick={() => speed(n)} aria-pressed={rate === n} key={n}>
                  {String(n).replace('.', ',')}×
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <aside className="sim-panel scroll" aria-label="Параметры вторжения">
        <div className="sim-eyebrow">
          <i />
          Художественная модель
        </div>
        <h1>Вторжение</h1>
        <Worlds pair={pair} change={change} />
        <label className="sim-ending">
          <span>Сценарий</span>
          <div>
            <select
              value={outcome}
              aria-label="Сценарий вторжения"
              onChange={(e) => setOutcome(e.target.value as Outcome)}
            >
              {conclusions.map((k) => (
                <option key={k} value={k}>
                  {endingName(k, pair)}
                </option>
              ))}
            </select>
            <ChevronDown size={16} />
          </div>
        </label>
        <div className="sim-story" aria-live="polite" aria-atomic="true">
          <h2>
            <span>0{step + 1}</span>
            {step < 4
              ? stages[step]
              : outcome === 'collision'
                ? 'Столкновение'
                : outcome === 'repulse'
                  ? 'Отступление'
                  : 'Потеря Земли'}
          </h2>
          <p>{step === 4 ? finish(outcome, pair) : story[step]}</p>
        </div>
        <div className="sim-explanation">
          {familiar
            ? 'Эта пара встречается в Secret Wars (2015) №1. Исход выбираешь ты.'
            : 'Для этой пары показан воображаемый сценарий по правилам New Avengers (2013) №1–3.'}
        </div>
        <button className="sim-more" onClick={() => explain(!details)} aria-expanded={details}>
          <Info size={16} />
          Как читать модель
          <ChevronDown size={16} />
        </button>
        {details && (
          <div className="sim-notes">
            <p>
              При скорости 1× восемь сюжетных часов занимают 48 секунд. Движение, пейзаж, этапы и момент
              вмешательства условны. Перемотка показывает разные стадии одного эксперимента.
            </p>
            <p>
              На месте миров могут быть любые две записи атласа, даже из разных экранизаций. Карточки Земель и
              прогресс чтения останутся прежними.
            </p>
            <Spoiler caption="Что произошло в комиксах">
              <p>
                Стив Роджерс применяет Камни в New Avengers №3. В №21 Т’Чалла и его союзники сталкиваются с
                Великим обществом. Последнее вторжение двух Земель открывает Secret Wars №1.
              </p>
            </Spoiler>
            {[references.hours, references.gauntlet, references.collision].map(([name, url]) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                {name}
                <ArrowRight size={14} />
              </a>
            ))}
            <p>Клавиши ← и → смещают время на полчаса. Пробел ставит модель на паузу или продолжает показ.</p>
            {prefs.reduced && <p>Уменьшение движения включено. Можно выбрать любую стадию вручную.</p>}
          </div>
        )}
        <div className="sim-links">
          <button onClick={() => visit('incursions')}>
            <Telescope size={16} />
            Вторжения в комиксах
            <ArrowRight size={16} />
          </button>
          <button
            onClick={() => {
              run(false)
              journey.open({ target: step === 4 && familiar ? '11-1' : '10-1' })
            }}
          >
            <BookOpen size={16} />
            Открыть в маршруте
            <ArrowRight size={16} />
          </button>
        </div>
      </aside>
    </div>
  )
}
