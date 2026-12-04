import type { Person } from '../types/tree'
import type { Database } from 'sql.js';

import { getDataBase } from '../db/db'

import { saveDatabase } from '../db/db';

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

    const setClauses: string[] = []
    const values: any[] = []
    console.log(data)
    console.log(Object.entries(data))
    for (const [key,value] of Object.entries(data)) {
        if (value !== undefined) {
            const column = COLUMN_MAP[key];
            if (column != null) {
                setClauses.push(`${column} = ?`);
                values.push(value)
            }
        }
    }
    
    if (setClauses.length === 0) return;
    values.push(id);

    const sql = `UPDATE osoby SET ${setClauses.join(', ')} WHERE id = ?`;
    db.run(sql, values);

    checkChangeCount(db,id)

    await saveDatabase();
}


function checkChangeCount(db: Database,id:number) : void {
    const changes = db.getRowsModified();
    if (changes === 0) {
        throw new Error(`Osoba o id = ${id} nie istnieje w bazie danych!`);
    }
}


export async function deletePerson(id:number): Promise<void> {
    const db = await getDataBase();

    const sql = `DELETE FROM osoby WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id)

    await saveDatabase();
}




export async function createPerson(data: Person): Promise<number> {
    const db = await getDataBase();

    const columns: string[] = []
    const placeholders: string[] = []
    const values: any[] = []
    for (const [key,value] of Object.entries(data)) {
        if (value !== undefined) {
            const column = COLUMN_MAP[key];
            if (column) {
                columns.push(column);
                placeholders.push('?');
                values.push(value);
            }
        }
    }

    const sql = `INSERT INTO osoby (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
    db.run(sql,values);

    const result = db.exec("SELECT last_insert_rowid()");
    const newId = result[0].values[0][0] as number;

    await saveDatabase();

    return newId;
    
}

