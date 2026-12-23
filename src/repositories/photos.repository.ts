import type { PersonPhoto, Photo } from "../types/tree.ts"

import { getDataBase, saveDatabase } from "../db/db.ts";
import { checkChangeCount, checkText, checkIfDataEmpty, checkId } from "./validation.functions.ts";
import { buildInsertSQLPromptFromData, buildUpdateSQLPromptFromData } from "./helper.functions.ts";
import { getLastInsertRowId, parseSqlData } from "./helper.functions.ts";
import type { Database } from "sql.js";
const COLUMN_MAP: Record<string,string> = {
    name: "nazwa_zdj",
    mime: "mime",
    file: "plik" 
}


export async function updatePhoto(id: number, data: Partial<Omit<Photo,'id'>>): Promise<void> {
    checkIfDataEmpty(data);

    checkId(id,"Id",{necessary:true, allowNull : false});
    checkText(data.name,"name",{necessary:false,allowNull:false});
    if (data.mime !== undefined) {
        if (data.mime !== null) {
            if (typeof data.mime !== 'string' || !data.mime.startsWith('image/')) throw new Error(`Pole mime może przyjmować wartości w formacie: image/.... lub null!`);
        }
    }
    if (data.file !== undefined) {
        if (!(data.file instanceof Uint8Array) || data.file.byteLength === 0)  {
            throw new Error(`Pole file musi być niepustą wartością Uint8Array!`);
        }
    }

    const db = await getDataBase();


    const sql = buildUpdateSQLPromptFromData(id,'id',data,COLUMN_MAP,'zdjecia');
    db.run(sql.sqlPrompt,sql.values)

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function deletePhoto(id:number): Promise<void> {
    checkId(id,'id',{necessary:true,allowNull:false})
    const db = await getDataBase();

    const sql = `DELETE FROM zdjecia WHERE id = ?`;
    db.run(sql,[id]);

    checkChangeCount(db,id);

    await saveDatabase();
}

export async function createPhoto(data: Omit<Photo,'id'>): Promise<number> {
    checkIfDataEmpty(data);

    checkText(data.name,"name",{necessary:true,allowNull:false});
    if (data.mime !== null) {
        if (typeof data.mime !== 'string' || !data.mime.startsWith('image/')) throw new Error(`Pole mime może przyjmować wartości w formacie: image/.... lub null!`);
    }
    if (!(data.file instanceof Uint8Array) || data.file.byteLength === 0)  {
        throw new Error(`Pole file musi być niepustą wartością Uint8Array!`);
    }

    const db = await getDataBase();

    const sql = buildInsertSQLPromptFromData(data,COLUMN_MAP,'zdjecia');
    db.run(sql.sqlPrompt,sql.values);

    const newId: number = getLastInsertRowId(db);

    await saveDatabase();
    return newId;
}

export async function getPhoto(Id: number,db: Database | null = null): Promise<Photo> {
    checkId(Id,"Id",{necessary:true,allowNull:false});
    if (!db) db = await getDataBase();
    const result = db.exec(`
        SELECT
            id,
            nazwa_zdj as name,
            mime,
            plik as file
        FROM zdjecia WHERE id = ?`,[Id])
    const photos = parseSqlData<Photo>(result);
    if (photos.length === 0) throw new Error(`Nie istnieje zdjęcie o id = ${Id}!`);
    return photos[0];
}

export async function getPhotosFromPersonId(personId: number,db: Database | null = null): Promise<PersonPhoto[]> {
    checkId(personId,`personId`,{necessary:true,allowNull:false});
    if (!db) db = await getDataBase();

    const result = db.exec(`
        SELECT
            z.id,
            z.nazwa_zdj as name,
            z.mime,
            z.plik as file,
            r.opis_zdj as description,
            r.pinned,
            r.id as personPhotoRelationId
        FROM zdjecia z
        INNER JOIN os_zdj r ON z.id = r.id_zdj
        WHERE r.id_os = ?`,[personId])
    const photos = parseSqlData<PersonPhoto>(result);
    return photos;
}