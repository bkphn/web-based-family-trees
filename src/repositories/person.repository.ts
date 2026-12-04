import type { Person } from '../types/tree'

import { getDataBase } from '../db/db'
import { saveDatabase } from '../db/db';
import { mapDataForSqlPrompt } from './helper.functions';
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

    const mappedData = mapDataForSqlPrompt(data,COLUMN_MAP,false);
    const setClauses = mappedData.setClauses;
    const values = mappedData.values

    if (setClauses.length === 0) return;
    values.push(id);

    const sql = `UPDATE osoby SET ${setClauses.join(', ')} WHERE id = ?`;
    db.run(sql, values);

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

    const mappedData = mapDataForSqlPrompt(data,COLUMN_MAP,true);
    console.log(mappedData)
    const columns = mappedData.columns;
    const placeholders= mappedData.placeholders;
    const values= mappedData.values;

    const sql = `INSERT INTO osoby (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
    db.run(sql,values);

    const result = db.exec("SELECT last_insert_rowid()");
    const rawValue = result[0]?.values[0]?.[0];
    if (typeof rawValue !== 'number') {
        throw new Error("Nie udało się pobrać ID nowo wstawionego rekordu.");
    }
    const newId: number = rawValue;

    await saveDatabase();

    return newId;
    
}

