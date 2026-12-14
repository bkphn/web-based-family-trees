import type { Person } from '../types/tree'
import { ALLOWED_SEX_VALUES } from '../types/tree';

import { getDataBase } from '../db/db'
import { saveDatabase } from '../db/db';
import { buildInsertSQLPromptFromData } from './helper.functions';
import { buildUpdateSQLPromptFromData } from './helper.functions';
import { getLastInsertRowId } from './helper.functions';
import { checkChangeCount } from './helper.functions';
import { checkIfDataEmpty } from './helper.functions';
import { checkId } from './helper.functions';
import { checkText } from './helper.functions';
import { checkDate } from './helper.functions';


const COLUMN_MAP: Record<string, string> = {
    name: "imie",
    surname: "nazwisko",
    birthSurname: "nazwisko_rodowe",
    birthDate: "data_start",
    deathDate: "data_stop",
    sex: "plec",
    photoId: "id_zdj",
};


export async function updatePerson(id: number, data: Partial<Omit<Person,'id'>>): Promise<void> {
    checkIfDataEmpty(data);
    checkId(id,"id",{necessary:true, allowNull : false});
    checkText(data.name,"name",{necessary:false, allowNull : false});
    checkText(data.surname,"surname",{necessary:false, allowNull : true});
    checkText(data.birthSurname,"birthSurname",{necessary:false, allowNull : true})
    checkDate(data.birthDate,"birthDate",{necessary:false, allowNull : true});
    checkDate(data.deathDate,"deathDate",{necessary:false, allowNull : true});
    if (data.sex !== undefined) {
        if (!ALLOWED_SEX_VALUES.includes(data.sex)) throw new Error(`Pole 'sex' musi mieć wartość: ${ALLOWED_SEX_VALUES.map(String).join(', ')}!`);
    }
    checkId(data.photoId,"photoId",{necessary:false, allowNull : true})

    const db = await getDataBase();

    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'osoby');
    db.run(sql.sqlPrompt, sql.values);

    checkChangeCount(db,id)

    await saveDatabase();
}


export async function deletePerson(id:number): Promise<void> {
    checkId(id,"id",{necessary:true, allowNull : false})
    const db = await getDataBase();

    const sql = `DELETE FROM osoby WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id)

    await saveDatabase();
}




export async function createPerson(data: Omit<Person,'id'>): Promise<number> {
    checkIfDataEmpty(data);
    checkText(data.name,"name",{necessary:true, allowNull : false});
    checkText(data.surname,"surname",{necessary:false, allowNull : true});
    checkText(data.birthSurname,"birthSurname",{necessary:false, allowNull : true})
    checkDate(data.birthDate,"birthDate",{necessary:false, allowNull : true})
    checkDate(data.deathDate,"deathDate",{necessary:false, allowNull : true})
    if (data.sex !== undefined) {
        if (!ALLOWED_SEX_VALUES.includes(data.sex)) throw new Error(`Pole 'sex' musi mieć wartość: ${ALLOWED_SEX_VALUES.map(String).join(', ')}!`);
    }
    checkId(data.photoId,"photoId",{necessary:false, allowNull : true})
    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'osoby')
    db.run(sql.sqlPrompt,sql.values);

    const newId = getLastInsertRowId(db);

    await saveDatabase();

    return newId;
    
}

