import entries from './data/cosmos.json'
import { normalize } from './atlas'
import type { Diagram, Form, Section } from './scene/lens'

type RecordFields = Omit<(typeof entries)[number], 'section' | 'links' | 'form'>
export type Topic = RecordFields & {
  section: Exclude<Section, 'incursion'>
  links: Record<string, string>
  form: Form
}
export const topics = entries as unknown as Topic[]
export const topicsById = Object.fromEntries(topics.map((t) => [t.id, t])) as Record<string, Topic>
export const topicIndex = topics.map((t) => ({
  topic: t,
  name: normalize(t.title),
  aliases: normalize(t.alias),
  context: normalize(t.scope + ' ' + t.group + ' ' + t.source),
}))
export function findTopics(value: string, full = false) {
  const q = normalize(value)
  if (!q) return full ? topics : []
  return topicIndex
    .map(({ topic, name, aliases, context }) => {
      const score =
        name === q
          ? 1
          : name.startsWith(q)
            ? 2
            : name.includes(q)
              ? 3
              : aliases.includes(q)
                ? 4
                : full && context.includes(q)
                  ? 5
                  : 0
      return { topic, score }
    })
    .filter((a) => a.score)
    .sort((a, b) => a.score - b.score)
    .map((a) => a.topic)
}
export function diagram(topic: Topic): Diagram {
  return {
    id: topic.id,
    tint: topic.tint,
    form: topic.form,
    satellites: Object.keys(topic.links).map((id) => ({ id, tint: topicsById[id].tint })),
  }
}
export const references = {
  collision: ['Marvel · Secret Wars', 'https://share.marvel.com/comics/discover/508/secret-wars'],
  hours: ['New Avengers №2 · разбор', 'https://mightyavengers.net/comics/issue/new-avengers-3rd-series-2'],
  gauntlet: [
    'New Avengers №3 · разбор',
    'https://www.mightyavengers.net/comics/issue/new-avengers-3rd-series-3',
  ],
  infinity: ['Marvel · Infinity Trilogy', 'https://share.marvel.com/comics/discover/787/infinity-trilogy'],
  cosmos: [
    'Интервью с Элом Юингом',
    'https://www.syfy.com/syfy-wire/exclusive-al-ewing-takes-defenders-first-look',
  ],
  galactus: [
    'Marvel · Вестники Галактуса',
    'https://share.marvel.com/comics/discover/2511/the-heralds-of-galactus',
  ],
  dimension: ['Marvel · Маги', 'https://share.marvel.com/comics/discover/606/marvel-mystics'],
  dark: ['Marvel · Клеа', 'https://share.marvel.com/comics/discover/2271/clea'],
  celestials: ['Marvel · Судный день', 'https://share.marvel.com/comics/discover/2339/axe-judgment-day'],
  phoenix: [
    'Marvel · Сила Феникса',
    'https://share.marvel.com/comics/discover/2152/avengers-enter-the-phoenix',
  ],
  uatu: ['Marvel · Original Sin', 'https://share.marvel.com/comics/discover/367/original-sin'],
  beyond: ['Путешествие Алтимейтс', 'https://mightyavengers.net/characters/blue-marvel/biography/page/0/2'],
  ideas: [
    'Defenders: Beyond №5 · разбор',
    'https://comic-watch.com/comic-book-reviews/defenders-beyond-5-status-quo-is-and-is-not-god',
  ],
  below: ['Immortal Hulk №50 · разбор', 'https://worldcomicbookreview.com/2021/10/27/immortal-hulk-review/'],
  logos: ['Каталог GCD · Ultimates² №3', 'https://www.comics.org/issue/1667270/'],
  early: [
    'Defenders №4 · разбор',
    'https://comicsxf.com/2021/12/15/defenders-4-has-no-words-should-have-sent-a-poet/',
  ],
}
const map: Record<string, keyof typeof references> = {
  incursions: 'hours',
  multiverse: 'collision',
  seventh: 'collision',
  battleworld: 'collision',
  molecule: 'collision',
  beyonders: 'collision',
  beyonder: 'collision',
  neutral: 'beyond',
  superflow: 'beyond',
  eternity: 'beyond',
  above: 'ideas',
  white: 'ideas',
  astral: 'dimension',
  limbo: 'dimension',
  elders: 'infinity',
  tribunal: 'infinity',
  between: 'infinity',
  oblivion: 'infinity',
  death: 'infinity',
  order: 'logos',
  chaos: 'logos',
  epochs: 'cosmos',
  firmament: 'cosmos',
  sixth: 'cosmos',
  fifth: 'cosmos',
  eighth: 'cosmos',
}
export const readingSource = (key: string): string[] | undefined =>
  Object.hasOwn(references, key) ? references[key as keyof typeof references] : references[map[key]]
