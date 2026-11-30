import type { Person } from '../types/tree'

import { getDataBase } from '../db/db'

import { saveDatabase } from '../db/db';

const COLUMN_MAP: Record<string, string> = {
    name: "imie",
    surname: "nazwisko",
    birthDate: "data_start",
    deathDate: "data_stop",
    photoId: "id_zdj",
    posX: "pos_x",
    posY: "pos_y",
};

export async function updatePerson(id: number, data: Partial<Omit<Person,'id'>>): Promise<void> {
    const db = await getDataBase();

    const setClauses: string[] = []
    const values: any[] = []

    for (const [key,value] of Object.entries(data)) {
        if (value !== undefined) {
            const column = COLUMN_MAP[key];
            if (column != undefined) {
                setClauses.push(`${column} = ?`);
                values.push(value)
            }
        }
    }
    
    if (setClauses.length === 0) return;
    values.push(id);

    const sql = `UPDATE osoby SET ${setClauses.join(', ')} WHERE id = ?`;
    db.run(sql, values);
    await saveDatabase();
}




export async function deletePerson(id:number): Promise<void> {
    const db = await getDataBase();

    const sql = `DELETE FROM osoby WHERE id = ?`;
    db.run(sql,[id]);
    await saveDatabase();
}




type CreatePersonData = {
    name: string;
    posX?: number;
    posY?: number;
} & Partial<Omit<Person, 'id' | 'name' | 'posX' | 'posY'>>;

export async function createPerson(data: CreatePersonData): Promise<number> {
    if (!data.name || data.name.trim() === '') {
        throw new Error("Pole 'name' jest wymagane do utworzenia osoby.")
    }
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

    if (columns.length === 0) throw new Error("Nie można stworzyć osoby bez żadnych danych.");

    const sql = `INSERT INTO osoby (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
    db.run(sql,values);

    const result = db.exec("SELECT last_insert_rowid()");
    const newId = result[0].values[0][0] as number;

    await saveDatabase();

    return newId;
    
}