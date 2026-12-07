import type { Relation } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkChangeCount } from "./helper.functions.ts";
import { buildInsertSQLPromptFromData } from "./helper.functions.ts";
import { buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId } from "./helper.functions.ts";
import { parseSqlData } from "./helper.functions.ts";


const COLUMN_MAP: Record<string,string> = {

    personAId: "id_osoby_od",
    groupAId: "id_grupy_od",

    personBId: "id_osoby_do",
    groupBId: "id_grupy_do",
    
    typeId: "id_typu"
}

export async function updateRelation(id: number, data: Partial<Omit<Relation,'id'>>): Promise<void> {
    assertValidId(id, 'id');
    if (data.personAId !== undefined && data.groupAId !== undefined) {
        throw new Error("Nie można jednocześnie ustawić personAId oraz groupAId w relacji!")
    }
    if (data.personBId !== undefined && data.groupBId !== undefined) {
        throw new Error("Nie można jednocześnie ustawić personBId oraz groupBId w relacji!")
    }

    if (data.personAId !== undefined) assertValidId(data.personAId, 'personAId');
    if (data.groupAId !== undefined)  assertValidId(data.groupAId, 'groupAId');
    if (data.personBId !== undefined) assertValidId(data.personBId, 'personBId');
    if (data.groupBId !== undefined)  assertValidId(data.groupBId, 'groupBId');
    if (data.typeId !== undefined)    assertValidId(data.typeId, 'typeId');

    // side A
    if (data.personAId !== undefined) {
        data.groupAId = null;
    } else if (data.groupAId !== undefined) {
        data.personAId = null;
    }

    // side B
    if (data.personBId !== undefined) {
        data.groupBId = null;
    } else if (data.groupBId !== undefined) {
        data.personBId = null;
    }

    const db = await getDataBase();
    
    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'relacje');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,id);

    await saveDatabase();
}


function assertValidId(val: unknown, fieldName: string): asserts val is number {
    if (val === null) {
        throw new Error(`Nie można ręcznie ustawić ${fieldName} na null! Przypisz wartość do przeciwstawnego pola.`);
    }
    if (typeof val !== 'number' || Number.isNaN(val) || val <= 0) {
        throw new Error(`Własność ${fieldName} wymaga poprawnej, dodatniej liczby!`);
    }
}

export async function deleteRelation(id:number): Promise<void> {
    assertValidId(id,'id');
    const db = await getDataBase();

    const sql = `DELETE FROM relacje WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id);

    await saveDatabase();
}




type SideA = 
  | { personAId: number; groupAId?: never }
  | { groupAId: number; personAId?: never };

type SideB = 
  | { personBId: number; groupBId?: never }
  | { groupBId: number; personBId?: never };

export type CreateRelationInput = SideA & SideB & {
  typeId: number;
};
export async function createRelation(data: CreateRelationInput): Promise<number> {
    if (!data || typeof data !== 'object') {
        throw new Error("Nie przekazano danych relacji!");
    }
    
    if (data.personAId !== undefined && data.groupAId !== undefined) {
        throw new Error("Nie można jednocześnie ustawić personAId oraz groupAId w relacji!");
    }
    if (data.personBId !== undefined && data.groupBId !== undefined) {
        throw new Error("Nie można jednocześnie ustawić personBId oraz groupBId w relacji!");
    }

    assertValidId(data.typeId, 'typeId');


    let personAId: number | null = null;
    let groupAId: number | null = null;

    if ('personAId' in data && data.personAId !== undefined) {
        assertValidId(data.personAId, 'personAId');
        personAId = data.personAId;
    } else if ('groupAId' in data && data.groupAId !== undefined) {
        assertValidId(data.groupAId, 'groupAId');
        groupAId = data.groupAId;
    } else {
        throw new Error("Wymagane jest podanie personAId lub groupAId!");
    }



    let personBId: number | null = null;
    let groupBId: number | null = null;

    if ('personBId' in data && data.personBId !== undefined) {
        assertValidId(data.personBId, 'personBId');
        personBId = data.personBId;
    } else if ('groupBId' in data && data.groupBId !== undefined) {
        assertValidId(data.groupBId, 'groupBId');
        groupBId = data.groupBId;
    } else {
        throw new Error("Wymagane jest podanie personBId lub groupBId!");
    }



    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'relacje');
    db.run(sql.sqlPrompt,sql.values);

    const newId: number = getLastInsertRowId(db);

    await saveDatabase();
    return newId;
}

export async function getRelation(id:number): Promise<Relation> {
    const db = await getDataBase();
    const result = db.exec(`
        SELECT
            id,
            id_osoby_od as personAId,
            id_grupy_od as groupAId,
            id_osoby_do as personBId,
            id_grupy_do as groupBId,
            id_typu as typeId
        FROM relacje WHERE id = ?`,[id])
    const relation = parseSqlData<Relation>(result)[0];
    if (!relation) throw new Error("Nie znaleziono relacji");
    return relation;
}