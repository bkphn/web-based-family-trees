import type { PersonGroupMembership } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkChangeCount, checkText, checkIfDataEmpty, checkId } from "./validation.functions.ts";
import { buildInsertSQLPromptFromData, buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId, parseSqlData } from "./helper.functions.ts";
import type { Database } from "sql.js";
const COLUMN_MAP: Record<string,string> = {
    personId:"id_os",
    groupId: "id_grupy",
    position: "stanowisko"
}


export async function updatePersonGroupMembership(id: number, data: Partial<Omit<PersonGroupMembership,'id'>>): Promise<void> {
    checkIfDataEmpty(data);

    checkId(id,"Id",{necessary:true, allowNull : false});
    checkId(data.personId,"personId",{necessary:false, allowNull : false});
    checkId(data.groupId,"groupId",{necessary:false,allowNull:false});
    checkText(data.status,"status",{necessary:false,allowNull:true});

    const db = await getDataBase();


    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'os_grupa');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function deletePersonGroupMembership(id:number): Promise<void> {
    checkId(id,'id',{necessary:true,allowNull:false})
    const db = await getDataBase();

    const sql = `DELETE FROM os_grupa WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function createPersonGroupMembership(data: Omit<PersonGroupMembership,'id'>): Promise<number> {
    checkIfDataEmpty(data);

    checkId(data.personId,"personId",{necessary:true, allowNull : false});
    checkId(data.groupId,"groupId",{necessary:true,allowNull:false});
    checkText(data.status,"status",{necessary:false,allowNull:true});

    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'os_grupa');
    db.run(sql.sqlPrompt,sql.values);

    const newId: number = getLastInsertRowId(db);

    await saveDatabase();
    return newId;
}



type GetMembershipsOptions = {
    groupId?: number;
    db?: Database | null;
};

export async function getPersonGroupMemberships({groupId,db = null}: GetMembershipsOptions = {}): Promise<PersonGroupMembership[]> {
    if (groupId !== undefined) {
        checkId(groupId,'id',{necessary:true,allowNull:false})
        if (!db) db = await getDataBase();
        const result = db.exec(`
            SELECT
                id,
                id_os as personId,
                id_grupy as groupId,
                stanowisko as status
            FROM os_grupa WHERE id_grupy = ?`,[groupId])
        const persons = parseSqlData<PersonGroupMembership>(result);
        return persons;
    } else {
        if (!db) db = await getDataBase();
        const result = db.exec(`
            SELECT
                id,
                id_os as personId,
                id_grupy as groupId,
                stanowisko as status
            FROM os_grupa`)
        const memberships = parseSqlData<PersonGroupMembership>(result);
        return memberships;
    }
}

