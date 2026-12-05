import type { Person } from '../types/tree'

import { getDataBase } from '../db/db'
import { saveDatabase } from '../db/db';
import { buildInsertSQLPromptFromData } from './helper.functions';
import { buildUpdateSQLPromptFromData } from './helper.functions';
import { getLastInsertRowId } from './helper.functions';
import { checkChangeCount } from './helper.functions';



const COLUMN_MAP: Record<string, string> = {
    name: "imie",
    surname: "nazwisko",
    birthSurname: "nazwisko_rodowe",
    birthDate: "data_start",
    deathDate: "data_stop",
    photoId: "id_zdj",
    sex: "plec",
};

export async function updatePerson(id: number, data: Partial<Omit<Person,'id'>>): Promise<void> {
    if (data.name !== undefined) {
        if (data.name === null || data.name.trim().length === 0) throw new Error("Nie można ustawić imienia osoby na puste!");
    }
    const db = await getDataBase();

    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'osoby');
    db.run(sql.sqlPrompt, sql.values);

    checkChangeCount(db,id)

    await saveDatabase();
}


export async function deletePerson(id:number): Promise<void> {
    const db = await getDataBase();

    const sql = `DELETE FROM osoby WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id)

    await saveDatabase();
}




export async function createPerson(data: Omit<Person,'id'>): Promise<number> {
    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'osoby')
    db.run(sql.sqlPrompt,sql.values);

    const newId = getLastInsertRowId(db);

    await saveDatabase();

    return newId;
    
}

