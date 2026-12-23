import type { PersonPhotoRelation} from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkChangeCount, checkText, checkIfDataEmpty, checkId, checkBoolean } from "./validation.functions.ts";
import { buildInsertSQLPromptFromData, buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId, parseSqlData } from "./helper.functions.ts";
import type { Database } from "sql.js";
const COLUMN_MAP: Record<string,string> = {
    photoId: "id_zdj",
    personId: "id_os",
    description: "opis_zdj",
    pinned: "pinned"
}


export async function updatePersonPhotoRelation(id: number, data: Partial<Omit<PersonPhotoRelation,'id'>>): Promise<void> {
    checkIfDataEmpty(data);

    checkId(id,"Id",{necessary:true, allowNull : false});
    checkId(data.photoId,"photoId",{necessary:false,allowNull:false});
    checkId(data.personId,"personId",{necessary:false, allowNull : false});
    checkText(data.description,"status",{necessary:false,allowNull:true});
    checkBoolean(data.pinned,"pinned",{necessary:false,allowNull:false});

    const db = await getDataBase();


    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'os_zdj');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function deletePersonPhotoRelation(id:number): Promise<void> {
    checkId(id,'id',{necessary:true,allowNull:false})
    const db = await getDataBase();

    const sql = `DELETE FROM os_zdj WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function createPersonPhotoRelation(data: Omit<PersonPhotoRelation,'id'>): Promise<number> {
    checkIfDataEmpty(data);

    checkId(data.photoId,"photoId",{necessary:true,allowNull:false});
    checkId(data.personId,"personId",{necessary:true, allowNull : false});
    checkText(data.description,"status",{necessary:false,allowNull:true});
    checkBoolean(data.pinned,"pinned",{necessary:true,allowNull:false});

    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'os_zdj');
    db.run(sql.sqlPrompt,sql.values);

    const newId: number = getLastInsertRowId(db);

    await saveDatabase();
    return newId;
}

export async function getPersonPhotoRelations(personId: number,db: Database | null = null): Promise<PersonPhotoRelation[]> {
    checkId(personId,"personId",{necessary:true,allowNull:false});

    if (!db) db = await getDataBase();
    const result = db.exec(`
        SELECT
            id,
            id_zdj as photoId,
            id_os as personId,
            opis_zdj as description,
            pinned
        FROM os_zdj WHERE id_os = ?`,[personId])
    const photoRelations = parseSqlData<PersonPhotoRelation>(result);
    return photoRelations;
}