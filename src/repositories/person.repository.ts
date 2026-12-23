import type { Person, PersonDetails, PersonPhoto } from '../types/tree'
import { ALLOWED_SEX_VALUES } from '../types/tree';

import { getDataBase, saveDatabase } from "../db/db.ts";
import {  checkChangeCount, checkText, checkIfDataEmpty, checkId, checkDate } from "./validation.functions.ts";
import { buildInsertSQLPromptFromData, buildUpdateSQLPromptFromData, parseSqlData } from "./helper.functions.ts";
import { getLastInsertRowId } from "./helper.functions.ts";
import { getNotes } from './notes.repository.ts';
import {  getPhotosFromPersonId } from './photos.repository.ts';




const COLUMN_MAP: Record<string, string> = {
    name: "imie",
    surname: "nazwisko",
    birthSurname: "nazwisko_rodowe",
    birthDate: "data_start",
    deathDate: "data_stop",
    sex: "plec",
    photoId: "id_zdj",
};


export async function updatePerson(id: number, data: Partial<Omit<Person,'id'>>): Promise<void> {
    checkIfDataEmpty(data);
    checkId(id,"id",{necessary:true, allowNull : false});
    checkText(data.name,"name",{necessary:false, allowNull : false});
    checkText(data.surname,"surname",{necessary:false, allowNull : true});
    checkText(data.birthSurname,"birthSurname",{necessary:false, allowNull : true})
    checkDate(data.birthDate,"birthDate",{necessary:false, allowNull : true});
    checkDate(data.deathDate,"deathDate",{necessary:false, allowNull : true});
    if (data.sex !== undefined) {
        if (!ALLOWED_SEX_VALUES.includes(data.sex)) throw new Error(`Pole 'sex' musi mieć wartość: ${ALLOWED_SEX_VALUES.map(String).join(', ')}!`);
    }
    checkId(data.photoId,"photoId",{necessary:false, allowNull : true})

    const db = await getDataBase();

    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'osoby');
    db.run(sql.sqlPrompt, sql.values);

    checkChangeCount(db,id)

    await saveDatabase();
}


export async function deletePerson(id:number): Promise<void> {
    checkId(id,"id",{necessary:true, allowNull : false})
    const db = await getDataBase();

    const sql = `DELETE FROM osoby WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id)

    await saveDatabase();
}




export async function createPerson(data: Omit<Person,'id'>): Promise<number> {
    checkIfDataEmpty(data);
    checkText(data.name,"name",{necessary:true, allowNull : false});
    checkText(data.surname,"surname",{necessary:false, allowNull : true});
    checkText(data.birthSurname,"birthSurname",{necessary:false, allowNull : true})
    checkDate(data.birthDate,"birthDate",{necessary:false, allowNull : true})
    checkDate(data.deathDate,"deathDate",{necessary:false, allowNull : true})
    if (data.sex !== undefined) {
        if (!ALLOWED_SEX_VALUES.includes(data.sex)) throw new Error(`Pole 'sex' musi mieć wartość: ${ALLOWED_SEX_VALUES.map(String).join(', ')}!`);
    }
    checkId(data.photoId,"photoId",{necessary:false, allowNull : true})
    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'osoby')
    db.run(sql.sqlPrompt,sql.values);

    const newId = getLastInsertRowId(db);

    await saveDatabase();

    return newId;
    
}



export async function getPersonInDetails(id: number): Promise<PersonDetails> {
    checkId(id,'id',{necessary:true,allowNull:false});
    const db = await getDataBase();
    const personResult = db.exec(`
        SELECT 
            id,
            imie as name,
            nazwisko_rodowe as birthSurname,
            nazwisko as surname,
            data_start as birthDate,
            data_stop as deathDate,
            id_zdj as photoId,
            plec as sex
        FROM osoby WHERE id = ?`,[id])
    const rawPerson = parseSqlData<Person>(personResult)[0]
    if (!rawPerson) throw new Error("Nie znaleziono osoby o danych id!")

    const {name,birthSurname,surname,birthDate,deathDate,sex} = rawPerson;
    
    const notes = await getNotes({personId:id,db:db});

    const photos:PersonPhoto[] = await getPhotosFromPersonId(id,db);

    const person: PersonDetails = {
        id,name,birthSurname,surname,birthDate,deathDate,sex,
        notes,
        photos,
    }

    return person;

}
