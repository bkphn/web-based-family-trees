import type { Note } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkChangeCount } from "./helper.functions.ts";
import { mapDataForSqlPrompt } from "./helper.functions.ts";
import { parseSqlData } from "./helper.functions.ts";
const COLUMN_MAP: Record<string,string> = {
    text: "tresc_notatki",
    personId: "id_os",
    pinned: "pinned",
}


export async function updateNote(id: number, data: Partial<Omit<Note,'id'>>): Promise<void> {
    if (data.text !== undefined) {
        if (data.text === null || data.text.trim().length === 0) throw new Error("Notatka nie może mieć pustej treści!");
    }
    if (data.personId !== undefined) {
        if (data.personId === null) throw new Error("Notatka nie może mieć pustego id osoby!");
    }
     if (data.pinned !== undefined) {
        if (data.pinned === null) throw new Error("Notatka nie może mieć pinned = null!");
    }

    const db = await getDataBase();


    const mappedData = mapDataForSqlPrompt(data,COLUMN_MAP,false);
    const setClauses = mappedData.setClauses;
    const values = mappedData.values


    values.push(id)
    const sql = `UPDATE notatki SET ${setClauses.join(', ')} WHERE id = ?`;
    db.run(sql,values)

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function deleteNote(id:number): Promise<void> {
    const db = await getDataBase();

    const sql = `DELETE FROM notatki WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function createNote(data: Omit<Note,'id'>): Promise<number> {
    const db = await getDataBase();

    const mappedData = mapDataForSqlPrompt(data,COLUMN_MAP,true);
    const columns = mappedData.columns;
    const placeholders = mappedData.placeholders;
    const values = mappedData.values;

    const sql = `INSERT INTO notatki (${columns.join(', ')}) VALUES (${placeholders})`;
    db.run(sql,values);

    const result = db.exec(`SELECT last_insert_rowid()`);
    const rawValue = result[0]?.values[0]?.[0];
    if (typeof rawValue !== 'number') {
        throw new Error("Nie udało się pobrać ID nowo wstawionego rekordu.");
    }
    const newId: number = rawValue;


    await saveDatabase();
    return newId;
}

export async function getNotes(): Promise<Note[]> {
    const db = await getDataBase();
    const result = db.exec(`
        SELECT
            id,
            tresc_notatki as text,
            id_os as personId,
            pinned
        FROM notatki`)
    const notes = parseSqlData<Note>(result);
    return notes;
}