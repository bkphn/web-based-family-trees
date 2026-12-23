import type { PersonPosition } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkBoolean, checkChangeCount, checkIfDataEmpty, checkId, checkNumber } from "./validation.functions.ts";
import { buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { parseSqlData } from "./helper.functions.ts";
import type { Database } from "sql.js";

const COLUMN_MAP: Record<string,string> = {
    x: "x",
    y: "y",
    pinned: "pinned"
}


export async function updatePersonPosition(personId: number, data: Partial<Omit<PersonPosition,'personId'>>): Promise<void> {
    checkIfDataEmpty(data);
    checkId(personId,"personId",{necessary:true, allowNull : false});
    checkNumber(data.x,"x",{necessary:false, allowNull : false});
    checkNumber(data.y,"y",{necessary:false, allowNull : false});
    checkBoolean(data.pinned,"pinned",{necessary:false, allowNull : false});

    const db = await getDataBase();
    
    const sql = buildUpdateSQLPromptFromData(personId,'id_osoby',data,COLUMN_MAP,'pozycje_osob');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,personId);

    await saveDatabase();
}

export async function getPersonPosition(personId: number,db: Database | null = null): Promise<PersonPosition> {
    checkId(personId,"personId",{necessary:true,allowNull:false});
    if (!db) db = await getDataBase();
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