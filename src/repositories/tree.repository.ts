import type { TreeData } from '../types/tree'
import type { Person } from '../types/tree'
import type { Relation } from '../types/tree'
import type { Group } from '../types/tree'
import { getDataBase } from '../db/db'
import { parseSqlData } from './helper.functions'

export async function getFullTree(): Promise<TreeData> {
    const db = await getDataBase();

    // Persons
    const personsResult = db.exec(`
        SELECT 
            id,
            imie as name,
            nazwisko_rodowe as birthSurname,
            nazwisko as surname,
            data_start as birthDate,
            data_stop as deathDate,
            id_zdj as photoId,
            plec as sex
        FROM osoby`)
    let persons = parseSqlData<Person>(personsResult)

    // Relations
    const relationsResult = db.exec(`
        SELECT
            id,
            id_typu as typeId,
            id_osoby_od as personAId,
            id_grupy_od as groupAId,
            id_osoby_do as personBId,
            id_grupy_do as groupBId
        FROM relacje`)
    let relations = parseSqlData<Relation>(relationsResult)

    // Groups
    const groupsResult = db.exec(`
        SELECT
            id,
            nazwa_grupy as name,
            opis_grupy as description,
            kolor as color
        FROM grupy`)
    let groups = parseSqlData<Group>(groupsResult)
    return {persons: persons, relations: relations, groups: groups}
}

