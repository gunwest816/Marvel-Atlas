import { parseProgress, type ProgressData } from './journey'
import { index } from './atlas'
const format = 'marvel-multiverse/journal-1'
export interface Journal {
  visited: string[]
  favorites: string[]
  route?: ProgressData
}

export const journalLink = (data: Journal) =>
  'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({ format, ...data }, null, 2))

/** Файл может приехать из другой версии каталога. Не записываем неизвестные идентификаторы. */
export async function readJournal(file: File): Promise<Journal> {
  if (file.size > 65536) throw new Error('Слишком большой файл')
  const data = JSON.parse(await file.text())
  if (!data?.format && Array.isArray(data?.checks))
    return { visited: [], favorites: [], route: parseProgress(data) }
  if (data?.format !== format) throw new Error('Формат')
  function validate(list: unknown): string[] {
    if (!Array.isArray(list) || !list.every((id) => typeof id === 'string')) throw new Error('Список')
    return [...new Set<string>(list)].filter((id) => Object.hasOwn(index, id))
  }
  return {
    visited: validate(data.visited),
    favorites: validate(data.favorites),
    route: data.route === undefined ? undefined : parseProgress(data.route),
  }
}
