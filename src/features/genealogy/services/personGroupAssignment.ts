import { getDataBase, saveDatabase } from '../../../db/db'
import { getLastInsertRowId, parseSqlData } from '../../../repositories/helper.functions'
import { checkId } from '../../../repositories/validation.functions'
import type { Group, PersonGroupMembership } from '../../../types/tree'
import { cleanGroupName, groupNameKey, nextGroupColor } from '../utils/groupAppearance'

export type GroupAssignment = { groupId: number } | { name: string }

type AssignedGroup = {
  group: Group
  status: string | null
}

const GROUP_SELECT = `SELECT id, nazwa_grupy AS name, opis_grupy AS description, kolor AS color FROM grupy`

/**
 * Tworzenie grupy (jeśli potrzebne) i przypisanie osoby wykonujemy w jednej
 * transakcji. Nie pozostawiamy pustej grupy, jeśli zapis członkostwa zawiedzie.
 */
export async function assignPersonToGroup(personId: number, assignment: GroupAssignment): Promise<AssignedGroup> {
  checkId(personId, 'Id osoby')
  const groupId = 'groupId' in assignment ? assignment.groupId : null
  if (groupId !== null) checkId(groupId, 'Id grupy')
  const name = 'name' in assignment ? cleanGroupName(assignment.name) : null
  if (name !== null && !name) throw new Error('Nazwa grupy nie może być pusta.')

  const db = await getDataBase()
  let result: AssignedGroup
  db.run('BEGIN IMMEDIATE')

  try {
    if (!db.exec('SELECT id FROM osoby WHERE id = ?', [personId])[0]?.values.length) {
      throw new Error('Ta osoba już nie istnieje.')
    }

    const groups = parseSqlData<Group>(db.exec(GROUP_SELECT))
    let group = groupId !== null
      ? groups.find((candidate) => candidate.id === groupId)
      : groups.find((candidate) => name !== null && groupNameKey(candidate.name) === groupNameKey(name))

    if (!group) {
      if (name === null) throw new Error('Ta grupa już nie istnieje.')

      const color = nextGroupColor(groups)
      db.run('INSERT INTO grupy (nazwa_grupy, opis_grupy, kolor) VALUES (?, ?, ?)', [name, null, color])
      group = { id: getLastInsertRowId(db), name, description: null, color }
    }

    const existing = parseSqlData<PersonGroupMembership>(db.exec(
      'SELECT id, id_os AS personId, id_grupy AS groupId, stanowisko AS status FROM os_grupa WHERE id_os = ? AND id_grupy = ? ORDER BY id',
      [personId, group.id],
    ))[0]

    if (!existing) {
      db.run('INSERT INTO os_grupa (id_os, id_grupy, stanowisko) VALUES (?, ?, ?)', [personId, group.id, null])
    }

    result = { group, status: existing?.status ?? null }
    db.run('COMMIT')
  } catch (error) {
    db.run('ROLLBACK')
    throw error
  }

  await saveDatabase()
  return result
}

/** Odpinamy osobę, nie usuwamy grupy ani relacji zapisanych osobno w tabeli relacje. */
export async function unassignPersonFromGroup(personId: number, groupId: number): Promise<void> {
  checkId(personId, 'Id osoby')
  checkId(groupId, 'Id grupy')
  const db = await getDataBase()
  db.run('DELETE FROM os_grupa WHERE id_os = ? AND id_grupy = ?', [personId, groupId])
  await saveDatabase()
}
