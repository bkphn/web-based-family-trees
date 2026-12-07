import type { PersonPosition } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkChangeCount } from "./helper.functions.ts";
import { buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { parseSqlData } from "./helper.functions.ts";


const COLUMN_MAP: Record<string,string> = {
    x: "x",
    y: "y",
    pinned: "pinned"
}


export async function updatePersonPosition(personId: number, data: Partial<Omit<PersonPosition,'personId'>>): Promise<void> {
    if (!data || typeof data !== 'object') {
        throw new Error("Nie przekazano danych do aktualizacji pozycji!");
    }
    if (typeof personId !== 'number' || Number.isNaN(personId) || personId<=0) throw new Error("personId musi być poprawną, dodatnią numeryczną wartością!");
    if (data.x !== undefined) {
        if (typeof data.x !== 'number' || Number.isNaN(data.x)) throw new Error("Współrzędna x musi być poprawną wartością numeryczną!");
    }
    if (data.y !== undefined) {
        if (typeof data.y !== 'number' || Number.isNaN(data.y)) throw new Error("Współrzędna y musi być poprawną wartością numeryczną!");
    }
     if (data.pinned !== undefined) {
        if (typeof data.pinned !== 'boolean') throw new Error("Właśność pinned musi być wartością boolean!");
    }

    const db = await getDataBase();
    
    const sql = buildUpdateSQLPromptFromData(personId,'id_osoby',data,COLUMN_MAP,'pozycje_osob');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,personId);

    await saveDatabase();
}

export async function getPersonPosition(personId: number): Promise<PersonPosition> {
    if (typeof personId !== 'number' || Number.isNaN(personId) || personId<=0) throw new Error("personId musi być poprawną, dodatnią numeryczną wartością!");
    const db = await getDataBase();
    const result = db.exec(`
        SELECT
            id_osoby as personId,
            x,
            y,
            pinned
        FROM pozycje_osob WHERE id_osoby = ?`,[personId])
    const position = parseSqlData<PersonPosition>(result)[0];
    return position;
}