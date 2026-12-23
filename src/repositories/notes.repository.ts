import type { Note } from "../types/tree.ts"
import type { Database } from "sql.js";
import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkBoolean, checkChangeCount, checkText, checkIfDataEmpty, checkId } from "./validation.functions.ts";
import { buildInsertSQLPromptFromData, buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId, parseSqlData } from "./helper.functions.ts";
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
    checkId(id,'id',{necessary:true,allowNull:false})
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

type GetNotesOptions = {
    personId?: number;
    db?: Database | null;
};

export async function getNotes({personId, db = null}: GetNotesOptions = {}): Promise<Note[]> {
    if (personId !== undefined) {
        checkId(personId,'personId',{necessary:true,allowNull:false});
        if (!db) db = await getDataBase();
        const result = db.exec(`
        SELECT
            id,
            tresc_notatki as text,
            id_os as personId,
            pinned
        FROM notatki WHERE id_os = ?`,[personId])
        const notes = parseSqlData<Note>(result);
        return notes;
    } else {
        if (!db) db = await getDataBase();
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
}