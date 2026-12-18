import type { TreeData, TreePerson , TreeRelation, Person, Group , Relation} from '../types/tree'

import { getDataBase } from '../db/db'
import { parseSqlData } from './helper.functions'

import { getPersonPosition } from './personsPositions.repository'
import { getPhoto } from './photos.repository'
import { getRelationType } from './relation.types.repository'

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
    const rawPersons = parseSqlData<Person>(personsResult)
    let treePersons : TreePerson[] = [];
    for (const person of rawPersons) {

        const {id, name, surname, birthDate, deathDate, sex} = person;
        const {x,y,pinned} = await getPersonPosition(person.id,db);
        let photo: any = null;
        if (person.photoId) photo = await getPhoto(person.photoId,db);

        const treePerson: TreePerson = {
            id,name,surname,birthDate,deathDate,sex,
            x,y,pinned,
            photo
        }
        treePersons.push(treePerson);
    }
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
    const rawRelations = parseSqlData<Relation>(relationsResult)
    let treeRelations: TreeRelation[] = [];
    for (const relation of rawRelations) {
        const {id, personAId, groupAId, personBId, groupBId} = relation;
        const type = await getRelationType(relation.typeId,db);

        const treeRelation: TreeRelation = {
            id,personAId,groupAId,personBId,groupBId,
            type
        }
        treeRelations.push(treeRelation);
    }

    // Groups
    const groupsResult = db.exec(`
        SELECT
            id,
            nazwa_grupy as name,
            opis_grupy as description,
            kolor as color
        FROM grupy`)
    const groups = parseSqlData<Group>(groupsResult)
    return {persons: treePersons, relations: treeRelations, groups: groups}
}

