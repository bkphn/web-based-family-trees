import type { Note } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkBoolean, checkChangeCount, checkText } from "./helper.functions.ts";
import { buildInsertSQLPromptFromData } from "./helper.functions.ts";
import { buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId } from "./helper.functions.ts";
import { parseSqlData } from "./helper.functions.ts";
import { checkIfDataEmpty } from "./helper.functions.ts";
import { checkId } from "./helper.functions.ts";
const COLUMN_MAP: Record<string,string> = {
    text: "tresc_notatki",
    personId: "id_os",
    pinned: "pinned",
}


export async function updateNote(id: number, data: Partial<Omit<Note,'id'>>): Promise<void> {
    checkIfDataEmpty(data);

    checkId(id,"Id",{necessary:true, allowNull : false});
    checkText(data.text,"text",{necessary:false, allowNull : false});
    checkId(data.personId,"personId",{necessary:false, allowNull : false});
    checkBoolean(data.pinned,"pinned",{necessary:false, allowNull : false});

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
    checkIfDataEmpty(data);
    checkText(data.text,"text",{necessary:true, allowNull : false});
    checkId(data.personId,"personId",{necessary:true, allowNull : false})
    checkBoolean(data.pinned,"pinned",{necessary:true, allowNull : false});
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