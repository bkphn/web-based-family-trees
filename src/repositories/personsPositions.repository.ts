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
    if (data.x !== undefined) {
        if (data.x === null) throw new Error("Współrzędna x nie może być równa null!");
    }
    if (data.y !== undefined) {
        if (data.y === null) throw new Error("Współrzędna y nie może być równa null!");
    }
     if (data.pinned !== undefined) {
        if (data.pinned === null) throw new Error("Pozycja nie może mieć pinned = null!");
    }

    const db = await getDataBase();
    
    const sql = buildUpdateSQLPromptFromData(personId,'id_osoby',data,COLUMN_MAP,'pozycje_osob');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,personId);

    await saveDatabase();
}

export async function getPersonPosition(personId: number): Promise<PersonPosition> {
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