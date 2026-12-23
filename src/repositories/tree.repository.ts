import type { TreeData, TreePerson , TreeRelation, Person, Group , Relation, TreeGroup, GroupPerson, PersonPosition, Photo, RelationType, Arrow} from '../types/tree'

import { getDataBase } from '../db/db'
import { parseSqlData } from './helper.functions'


import { getRelationType } from './relation.types.repository'
import { getPersonGroupMemberships } from './person.group.membership.repository'


type RawTreePersonRow = Omit<Person, 'photoId' | 'birthSurname'> &
    Omit<PersonPosition, 'personId'> & {
        photoId: Photo['id'] | null;
        photoName: Photo['name'] | null;
        photoMime: Photo['mime'] | null;
        photoFile: Photo['file'] | null;
    };


type RawRelationRow = Omit<Relation,"typeId"> & 
    {
        typeId: RelationType['id'];
        typeName: RelationType['name'];
        typeColor: RelationType['color'];
        typeLineStyle: RelationType['lineStyle'];
        typeDirectional: RelationType['directional'];
        typeArrowId: RelationType['arrowId'];

        arrowId: Arrow['id'];
        arrowName: Arrow['name'];
    };
export async function getFullTree(): Promise<TreeData> {
    const db = await getDataBase();

    // Persons
    const personsResult = db.exec(`
        SELECT 
            o.id,
            o.imie as name,
            o.nazwisko as surname,
            o.data_start as birthDate,
            o.data_stop as deathDate,
            o.plec as sex,

            p.x,
            p.y,
            p.pinned,

            z.id as photoId,
            z.nazwa_zdj as photoName,
            z.mime as photoMime,
            z.plik as photoFile
        FROM osoby o
        INNER JOIN pozycje_osob p ON o.id = p.id_osoby
        LEFT JOIN zdjecia z ON o.id_zdj = z.id`)
    const rawPersons = parseSqlData<RawTreePersonRow>(personsResult)
    const treePersons: TreePerson[] = rawPersons.map((row) => {
        const {photoId,photoName,photoMime,photoFile, ...rest} = row;
        return {
            ...rest,
            photo : photoId !== null ? {id: photoId, name: photoName, mime: photoMime, file: photoFile} as Photo : null
        };
    });

    // Relations
    const relationsResult = db.exec(`
        SELECT
            r.id,
            r.id_osoby_od as personAId,
            r.id_grupy_od as groupAId,
            r.id_osoby_do as personBId,
            r.id_grupy_do as groupBId,

            t.id as typeId,
            t.nazwa as typeName,
            t.kolor as typeColor,
            t.styl_linii as typeLineStyle,
            t.kierunkowa as typeDirectional,
            t.id_strzalki as typeArrowId,

            s.id as arrowId,
            s.nazwa as arrowName
        FROM relacje r 
        INNER JOIN typy_relacji t ON r.id_typu = t.id
        INNER JOIN strzalki s ON t.id_strzalki = s.id`)
    const rawRelations = parseSqlData<RawRelationRow>(relationsResult)
    const treeRelations: TreeRelation[] = rawRelations.map((row) => {
        const {typeId, typeName, typeColor, typeLineStyle, typeDirectional, typeArrowId, arrowId, arrowName, ...rest} = row;
        return {
            ...rest,
            type: {
                id:typeId,
                name:typeName,
                color:typeColor,
                lineStyle:typeLineStyle,
                directional:typeDirectional,
                arrowId:typeArrowId
            } as RelationType,
            arrow: {
                id: arrowId,
                name: arrowName
            } as Arrow
        };
    });

    // Groups
    const groupsResult = db.exec(`
        SELECT
            id,
            nazwa_grupy as name,
            opis_grupy as description,
            kolor as color
        FROM grupy`)
    const rawGroups = parseSqlData<Group>(groupsResult)
    let treeGroups: TreeGroup[] = [];
    for (const group of rawGroups) {
        const {id,name,description,color} = group;
        const personGroupsMemberships = await getPersonGroupMemberships({groupId:id,db:db})

        let personsInGroup: GroupPerson[] = [];
        for (const personGroupMembership of personGroupsMemberships) {
            const person = treePersons.find((p) => p.id === personGroupMembership.personId)

            if (!person) throw new Error(`W grupie znajduje się osoba od id: ${personGroupMembership.personId}, która nie istnieje w tabeli osób!`);
            const groupPerson: GroupPerson = {
                person,
                status: personGroupMembership.status
            }
            personsInGroup.push(groupPerson);
        }

        const treeGroup: TreeGroup = {
            id,name,description,color,
            persons:personsInGroup
        }
        treeGroups.push(treeGroup)
    }
    return {persons: treePersons, relations: treeRelations, groups: treeGroups}
}

