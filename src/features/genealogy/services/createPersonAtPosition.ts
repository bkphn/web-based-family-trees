import { getDataBase, saveDatabase } from '../../../db/db'
import { getLastInsertRowId } from '../../../repositories/helper.functions'

type Position = {
  x: number
  y: number
}

export async function createPersonAtPosition(
  name: string,
  surname: string | null,
  position: Position
): Promise<number> {
  const trimmedName = name.trim()

  if (!trimmedName) {
    throw new Error('Imię osoby nie może być puste.')
  }

  if (
    !Number.isFinite(position.x) ||
    !Number.isFinite(position.y)
  ) {
    throw new Error('Nieprawidłowa pozycja osoby.')
  }

  const db = await getDataBase()

  db.run('BEGIN TRANSACTION')

  let newId: number

  try {
    db.run(
      'INSERT INTO osoby (imie, nazwisko) VALUES (?, ?)',
      [trimmedName, surname?.trim() || null]
    )

    newId = getLastInsertRowId(db)

    db.run(
      `INSERT INTO pozycje_osob
       (id_osoby, x, y, pinned)
       VALUES (?, ?, ?, 0)`,
      [newId, position.x, position.y]
    )

    db.run('COMMIT')
  } catch (error) {
    db.run('ROLLBACK')
    throw error
  }

  await saveDatabase()

  return newId
}
