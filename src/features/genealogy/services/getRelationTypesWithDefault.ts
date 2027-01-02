import type { RelationType } from '../../../types/tree'
import { createRelationType, getRelationTypes } from '../../../repositories/relation.types.repository'

const DEFAULT_NAME = 'Nieokreślony'
const DEFAULT_TYPE: Omit<RelationType, 'id'> = {
  name: DEFAULT_NAME,
  color: '#94a3b8',
  lineStyle: 'solid',
  directional: false,
  arrowId: 1,
}

type RelationTypesResult = {
  types: RelationType[]
  defaultType: RelationType
}

// Wspólna obietnica chroni przed podwójnym utworzeniem typu domyślnego.
let pending: Promise<RelationTypesResult> | null = null

export async function getRelationTypesWithDefault(): Promise<RelationTypesResult> {
  if (pending) return pending

  const operation = async (): Promise<RelationTypesResult> => {
    const types = (await getRelationTypes()).map((type) => ({
      ...type,
      directional: Boolean(type.directional),
    }))
    let defaultType = types.find((type) => type.name.trim().toLocaleLowerCase('pl-PL') === DEFAULT_NAME.toLocaleLowerCase('pl-PL'))

    if (!defaultType) {
      const id = await createRelationType(DEFAULT_TYPE)
      defaultType = { id, ...DEFAULT_TYPE }
    }

    return {
      defaultType,
      types: [defaultType, ...types.filter((type) => type.id !== defaultType.id)],
    }
  }

  pending = operation()
  try {
    return await pending
  } finally {
    pending = null
  }
}
