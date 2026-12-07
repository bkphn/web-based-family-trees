import type { Note } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkChangeCount } from "./helper.functions.ts";
import { buildInsertSQLPromptFromData } from "./helper.functions.ts";
import { buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId } from "./helper.functions.ts";
import { parseSqlData } from "./helper.functions.ts";


const COLUMN_MAP: Record<string,string> = {
    text: "tresc_notatki",
    personId: "id_os",
    pinned: "pinned",
}


export async function updateNote(id: number, data: Partial<Omit<Note,'id'>>): Promise<void> {
    if (!data || typeof data !== 'object') {
        throw new Error("Nie przekazano danych do aktualizacji!");
    }
    if (typeof id !== 'number'  || Number.isNaN(id) || id <=0) throw new Error("Id notatki musi być liczbą!");
    if (data.text !== undefined) {
        if (typeof data.text !== 'string' || data.text.trim().length === 0) throw new Error("Notatka nie może mieć pustej treści!");
    }
    if (data.personId !== undefined) {
        if (typeof data.personId !== 'number' || Number.isNaN(data.personId) || data.personId <= 0) throw new Error("Notatka musi mieć poprawne, dodatnie numeryczne Id osoby!");
    }
     if (data.pinned !== undefined) {
        if (typeof data.pinned !== 'boolean') throw new Error("Pole pinned musi być wartością typu boolean!");
    }

    const db = await getDataBase();


    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'notatki');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function deleteNote(id:number): Promise<void> {
    if (typeof id !== 'number'  || Number.isNaN(id) || id <= 0) throw new Error("Id notatki musi być liczbą!");
    const db = await getDataBase();

    const sql = `DELETE FROM notatki WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function createNote(data: Omit<Note,'id'>): Promise<number> {
    if (!data || typeof data !== 'object') {
    throw new Error("Nie przekazano danych notatki!");
    }
    if (typeof data.text !== 'string' || data.text.trim().length === 0) {
        throw new Error("Treść notatki jest wymagana i nie może być pusta!");
    }
    if (typeof data.personId !== 'number' || Number.isNaN(data.personId) || data.personId <=0) {
        throw new Error("Wymagane jest poprawne, dodatnie numeryczne ID osoby!");
    }
    if (typeof data.pinned !== 'boolean') {
        throw new Error("Pole 'pinned' musi mieć wartość true lub false!");
    }
    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'notatki');
    db.run(sql.sqlPrompt,sql.values);

    const newId: number = getLastInsertRowId(db);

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