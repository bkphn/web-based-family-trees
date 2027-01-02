import { getDataBase, saveDatabase } from '../db/db'
import { checkId } from './validation.functions'

function normalizeIds(ids: number[]): number[] {
  const unique = [...new Set(ids)]
  if (unique.length === 0) throw new Error('Nie wybrano relacji.')
  unique.forEach((id) => checkId(id, 'id relacji'))
  return unique
}

/** Jedno polecenie UPDATE: albo wszystkie wybrane relacje, albo żadna. */
export async function updateRelationsType(ids: number[], typeId: number): Promise<void> {
  const unique = normalizeIds(ids)
  checkId(typeId, 'id typu relacji')
  const db = await getDataBase()
  const placeholders = unique.map(() => '?').join(', ')

  const found = db.exec(`SELECT id FROM relacje WHERE id IN (${placeholders})`, unique)
  if (found[0]?.values.length !== unique.length) throw new Error('Nie znaleziono wszystkich wybranych relacji.')
  if (!db.exec('SELECT id FROM typy_relacji WHERE id = ?', [typeId])[0]?.values.length) {
    throw new Error('Nie znaleziono wybranego typu relacji.')
  }

  db.run(`UPDATE relacje SET id_typu = ? WHERE id IN (${placeholders})`, [typeId, ...unique])
  await saveDatabase()
}

/** Jedno polecenie DELETE dla całej widocznej krawędzi. */
export async function deleteRelations(ids: number[]): Promise<void> {
  const unique = normalizeIds(ids)
  const db = await getDataBase()
  const placeholders = unique.map(() => '?').join(', ')
  const found = db.exec(`SELECT id FROM relacje WHERE id IN (${placeholders})`, unique)
  if (found[0]?.values.length !== unique.length) throw new Error('Nie znaleziono wszystkich wybranych relacji.')

  db.run(`DELETE FROM relacje WHERE id IN (${placeholders})`, unique)
  await saveDatabase()
}
