import type { RelationType } from "../types/tree.ts"
import { ALLOWED_LINESTYLE_VALUES } from "../types/tree.ts";

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkBoolean, checkChangeCount, checkText, checkIfDataEmpty, checkId, checkColor } from "./validation.functions.ts";
import { buildInsertSQLPromptFromData, buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId, parseSqlData } from "./helper.functions.ts";
import type { Database } from "sql.js";


const COLUMN_MAP: Record<string,string> = {
    name: "nazwa",
    color: "kolor",
    lineStyle: "styl_linii",
    directional: "kierunkowa",
    arrowId: "id_strzalki",
}


export async function updateRelationType(id: number, data: Partial<Omit<RelationType,'id'>>): Promise<void> {
    checkIfDataEmpty(data);

    checkId(id,"Id",{necessary:true, allowNull : false});
    checkText(data.name,"name",{necessary:false, allowNull : false});
    checkColor(data.color,"color",{necessary:false, allowNull : false});
    if (data.lineStyle !== undefined) {
        if (!ALLOWED_LINESTYLE_VALUES.includes(data.lineStyle)) throw new Error(`Pole lineStyle może przyjmować wartości ${ALLOWED_LINESTYLE_VALUES.map(String).join(',')!}`);
    }
    checkBoolean(data.directional,"directional",{necessary:false,allowNull:false});
    checkId(data.arrowId,"arrowId",{necessary:false,allowNull:false});

    const db = await getDataBase();


    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'typy_relacji');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function deleteRelationType(id:number): Promise<void> {
    checkId(id,'id',{necessary:true,allowNull:false});
    const db = await getDataBase();

    const sql = `DELETE FROM typy_relacji WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function createRelationType(data: Omit<RelationType,'id'>): Promise<number> {
    checkIfDataEmpty(data);

    checkText(data.name,"name",{necessary:true, allowNull : false});
    checkColor(data.color,"color",{necessary:true, allowNull : false});
    if (!ALLOWED_LINESTYLE_VALUES.includes(data.lineStyle)) throw new Error(`Pole lineStyle może przyjmować wartości ${ALLOWED_LINESTYLE_VALUES.map(String).join(',')!}`);
    checkBoolean(data.directional,"directional",{necessary:true,allowNull:false});
    checkId(data.arrowId,"arrowId",{necessary:true,allowNull:false});


    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'typy_relacji');
    db.run(sql.sqlPrompt,sql.values);

    const newId: number = getLastInsertRowId(db);

    await saveDatabase();
    return newId;
}

export async function getRelationTypes(): Promise<RelationType[]> {
    const db = await getDataBase();
    const result = db.exec(`
        SELECT
            id,
            nazwa as name,
            kolor as color,
            styl_linii as lineStyle,
            kierunkowa as directional,
            id_strzalki as arrowId
        FROM typy_relacji`) 
    const relationTypes = parseSqlData<RelationType>(result);
    return relationTypes;
}

export async function getRelationType(id:number, db:Database | null = null): Promise<RelationType> {
    if (!db) db = await getDataBase();
    const result = db.exec(`
        SELECT
            id,
            nazwa as name,
            kolor as color,
            styl_linii as lineStyle,
            kierunkowa as directional,
            id_strzalki as arrowId
        FROM typy_relacji WHERE id = ?`, [id]) 
    const relationType = parseSqlData<RelationType>(result)[0];
    return relationType;
}