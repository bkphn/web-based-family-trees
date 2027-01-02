import { getDataBase, saveDatabase } from '../../../db/db'
import { createRelationType, getRelationTypes, updateRelationType } from '../../../repositories/relation.types.repository'
import type { RelationType } from '../../../types/tree'
import { getRelationTypesWithDefault } from './getRelationTypesWithDefault'

export type RelationTypeDefinition = Omit<RelationType, 'id'>

const normalizeName = (name: string) => name.trim().toLocaleLowerCase('pl-PL')

export function isDefaultRelationType(type: RelationType): boolean {
  return normalizeName(type.name) === 'nieokreślony'
}

// W obecnym schemacie te nazwy identyfikują specjalne typy.
// Ich wygląd jest edytowalny, ale zmiana nazwy popsułaby ich znaczenie.
export function isReservedTypeName(type: RelationType): boolean {
  return ['nieokreślony', 'rodzicielstwo', 'adopcja', 'rodzic → dziecko'].includes(normalizeName(type.name))
}

export function isValidRelationColor(color: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(color.trim())
}

/** Walidacja i zapis definicji, bez tworzenia duplikatów nazw. */
export async function saveRelationTypeDefinition(
  id: number | null,
  data: RelationTypeDefinition,
): Promise<RelationType> {
  const name = data.name.trim()
  const color = data.color.trim().toLowerCase()
  if (!name) throw new Error('Podaj nazwę typu relacji.')
  if (!isValidRelationColor(color)) throw new Error('Podaj kolor w formacie #RRGGBB.')
  if (!['solid', 'dashed', 'dotted'].includes(data.lineStyle)) {
    throw new Error('Wybierz prawidłowy styl linii.')
  }
  if (typeof data.directional !== 'boolean') throw new Error('Określ kierunkowość relacji.')
  if (![1, 2, 3, 4, 5].includes(data.arrowId)) throw new Error('Wybierz prawidłowy grot.')

  const types = await getRelationTypes()
  const previous = id === null ? undefined : types.find((type) => type.id === id)
  if (id !== null && !previous) throw new Error('Ten typ relacji już nie istnieje.')
  if (previous && isReservedTypeName(previous) && name !== previous.name.trim()) {
    throw new Error('Nie można zmienić nazwy systemowego typu relacji.')
  }
  if (types.some((type) => type.id !== id && normalizeName(type.name) === normalizeName(name))) {
    throw new Error('Typ relacji o tej nazwie już istnieje.')
  }

  const definition: RelationTypeDefinition = {
    name,
    color,
    lineStyle: data.lineStyle,
    directional: data.directional,
    arrowId: data.directional ? data.arrowId : 1,
  }

  if (id === null) {
    const newId = await createRelationType(definition)
    return { id: newId, ...definition }
  }

  await updateRelationType(id, definition)
  return { id, ...definition }
}

/** Usuwamy definicję, ale nigdy połączenia osób. Oba SQL-e są w jednej transakcji. */
export async function deleteRelationTypePreservingRelations(id: number): Promise<RelationType> {
  const { defaultType, types } = await getRelationTypesWithDefault()
  const removed = types.find((type) => type.id === id)
  if (!removed) throw new Error('Ten typ relacji już nie istnieje.')
  if (id === defaultType.id || isDefaultRelationType(removed)) {
    throw new Error('Nie można usunąć domyślnego typu relacji.')
  }

  const db = await getDataBase()

  db.run('BEGIN IMMEDIATE')
  try {
    db.run('UPDATE relacje SET id_typu = ? WHERE id_typu = ?', [defaultType.id, id])
    db.run('DELETE FROM typy_relacji WHERE id = ?', [id])
    if (db.getRowsModified() !== 1) throw new Error('Nie udało się usunąć typu relacji.')
    db.run('COMMIT')
  } catch (error) {
    db.run('ROLLBACK')
    throw error
  }

  await saveDatabase()
  return defaultType
}
