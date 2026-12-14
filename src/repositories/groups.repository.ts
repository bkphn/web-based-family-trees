import type { Group } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkBoolean, checkChangeCount, checkText, checkIfDataEmpty, checkId, checkColor } from "./validation.functions.ts";
import { buildInsertSQLPromptFromData, buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId, parseSqlData } from "./helper.functions.ts";

const COLUMN_MAP: Record<string,string> = {
    name: "nazwa_grupy",
    description: "opis_grupy",
    color: "kolor"
}


export async function updateGroup(id: number, data: Partial<Omit<Group,'id'>>): Promise<void> {
    checkIfDataEmpty(data);

    checkId(id,"Id",{necessary:true, allowNull : false});
    checkText(data.name,"name",{necessary:false,allowNull:false});
    checkText(data.description,"description",{necessary:false,allowNull:true});
    checkColor(data.color,"color",{necessary:false,allowNull:false});

    const db = await getDataBase();


    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'grupy');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function deleteGroup(id:number): Promise<void> {
    checkId(id,'id',{necessary:true,allowNull:false})
    const db = await getDataBase();

    const sql = `DELETE FROM grupy WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function createGroup(data: Omit<Group,'id'>): Promise<number> {
    checkIfDataEmpty(data);

    checkText(data.name,"name",{necessary:true,allowNull:false});
    checkText(data.description,"description",{necessary:false,allowNull:true});
    checkColor(data.color,"color",{necessary:true,allowNull:false});
    

    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'grupy');
    db.run(sql.sqlPrompt,sql.values);

    const newId: number = getLastInsertRowId(db);

    await saveDatabase();
    return newId;
}

export async function getGroups(): Promise<Group[]> {
    const db = await getDataBase();
    const result = db.exec(`
        SELECT
            id,
            nazwa_grupy as name,
            opis_grupy as description,
            kolor as color
        FROM grupy`)
    const groups = parseSqlData<Group>(result);
    return groups;
}