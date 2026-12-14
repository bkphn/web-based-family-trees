
import type { Database } from 'sql.js';
import type { QueryExecResult } from 'sql.js'


type AllowedSQLTables = 'notatki' | 'osoby' | "pozycje_osob" | 'relacje' | 'typy_relacji';
type AllowedSQLIdColumn = 'id' | 'id_osoby';


export function checkChangeCount(db: Database,id:number) : void {
    const changes = db.getRowsModified();
    if (changes === 0) {
        throw new Error(`Brak wprowadzonych zmian. Rekord o id = ${id} nie istnieje w bazie danych!`);
    }
}


/** 
 * Creates Update SQL prompt from given data
 * @param data data to
 * @param idColumnName name of id column in database
 * @param columnMap a map that converts type property names to names in database table, for example: name: "imie"
 * @param tableToUpdate name of table in database for update
 * @returns sql prompt and values
 */
export function buildUpdateSQLPromptFromData(id: number,idColumnName: AllowedSQLIdColumn, data: Record<any,any>, columnMap: Record<string,string>, tableToUpdate: AllowedSQLTables): {sqlPrompt: string, values: any[]} {
    const setClauses: string[] = []
    const values: any[] = []
    
    for (const [key,value] of Object.entries(data)) {
        if (value !== undefined) {
            const column = columnMap[key];
            if (column != null) {
                setClauses.push(`${column} = ?`);
                values.push(value)
            }
        }
    }

    if (setClauses.length === 0) throw new Error("Brak kolumn do UPDATE.")
    values.push(id);
    const sqlPrompt = `UPDATE ${tableToUpdate} SET ${setClauses.join(', ')} WHERE ${idColumnName} = ?`;
    return {sqlPrompt,values}
}



/** 
 * Creates Insert SQL prompt from given data
 * @param data object to create
 * @param columnMap a map that converts type property names to names in database table, for example: name: "imie"
 * @param tableToInsert name of table in database to insert data to
 * @returns sql prompt and values
 */
export function buildInsertSQLPromptFromData(data: Record<any,any>, columnMap: Record<string,string>, tableToInsert: AllowedSQLTables): {sqlPrompt: string, values: any[]} {
    const columns: string[] = []
    const placeholders: string[] = []
    const values: any[] = []
    for (const [key,value] of Object.entries(data)) {
        if (value !== undefined) {
            const column = columnMap[key];
            if (column) {
                columns.push(column);
                placeholders.push('?');
                values.push(value);
            }
        }
    }
    const sqlPrompt = `INSERT INTO ${tableToInsert} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
    return {sqlPrompt,values}
}



export function getLastInsertRowId(dataBase: Database) : number {
    const result = dataBase.exec("SELECT last_insert_rowid()");
    const rawValue = result[0]?.values[0]?.[0];
    if (typeof rawValue !== 'number') {
        throw new Error("Nie udało się pobrać ID nowo wstawionego rekordu.");
    }
    return rawValue;
}


/**
 * Converts raw data got from sql.exec()
 * to array of specified type T.
 * @template T Type of single result record
 * @param sqlData Raw result of sql.exec(), Must have the same property names as in type T
 * @returns Array of objects with mapped values
 */
export function parseSqlData<T = Record<string,any>>(sqlData: readonly QueryExecResult[]/*, columnMap: Record<string,string>*/): T[] {
    const columns = sqlData[0]?.columns ?? [];
    const rows = sqlData[0]?.values ?? [];
    
   // if (!validateColumns(columns,Object.keys(columnMap))) throw new Error("Zwracane kolumny z zapytania sql, nie są takie same jak w podanym typie!")
    const data = []
    const columnsLength = columns.length;
    for (const row of rows) {
        const record: Record<string,any> = {};
        for (let i = 0; i < columnsLength; i++) {
            const key = columns[i];
            record[key] = row[i];
        }
        data.push(record)
    }
    return data as T[];
}
/*
function validateColumns(actualColumns: string[], RequiredColumns: readonly string[]): boolean {
    if (actualColumns.length !== RequiredColumns.length) return false;
    const actualSet = new Set(actualColumns);
    return RequiredColumns.every((col) => actualSet.has(col))
}*/

interface CheckOptions {
    necessary?: boolean;
    allowNull?: boolean;
}

export function checkIfDataEmpty(data: unknown): void {
    if (!data || typeof data !== 'object') {
        throw new Error("Nie przekazano danych do aktualizacji!");
    }
}
export function checkId(id: unknown,label: string,{ necessary = true, allowNull = false }: CheckOptions = {}): void {
    if (!shouldValidate(id,label,necessary,allowNull)) return;
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
        throw new Error(`${label} musi być dodatnią liczbą całkowitą!`);
    }
}

export function checkText(text: unknown,label: string, { necessary = true, allowNull = false }: CheckOptions = {}): void {
    if (!shouldValidate(text,label,necessary,allowNull)) return;
    if (typeof text !== 'string' || text.trim().length === 0) throw new Error(`Pole ${label} nie może być puste!`);
}


export function checkBoolean(bool: unknown, label: string,{ necessary = true, allowNull = false }: CheckOptions = {}):void {
    if (!shouldValidate(bool,label,necessary,allowNull)) return;
    if (typeof bool !== 'boolean') throw new Error(`Pole ${label} musi być wartością typu boolean!`);

}

export function checkNumber(val : unknown, label:string, { necessary = true, allowNull = false }: CheckOptions = {}):void {
    if (!shouldValidate(val,label,necessary,allowNull)) return;
    if (typeof val !== 'number' || Number.isNaN(val)) throw new Error(`Pole ${label} musi być liczbą!`);
}

function shouldValidate(value: unknown, label: string, necessary: boolean, allowNull:boolean): boolean {
    if (value === undefined) {
        if (necessary) {
            throw new Error(`${label} musi być podane!`);
        }
        return false;
    }
    if (value === null) {
        if (allowNull) return false
        throw new Error(`Pole ${label} nie może mieć wartości null!`);
    }

    return true;
}

export function checkDate(date: unknown,label:string,{ necessary = true, allowNull = false }: CheckOptions = {}): void {
    if (!shouldValidate(date,label,necessary,allowNull)) return;
    if (typeof date !== 'string') throw new Error(`Pole ${label} musi być tekstem w formacie DD.MM.YYYY!`);

    // Formatting check
    const regex = /^(\d{2})\.(\d{2})\.(\d{4})$/;
    const match = date.trim().match(regex);

    if (!match) {
        throw new Error(`Pole ${label} musi mieć format DD.MM.YYYY (np. 15.05.2024)!`);
    }


    // Logical check
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const year = parseInt(match[3], 10);

    if (month < 1 || month > 12) {
        throw new Error(`Pole ${label} zawiera niepoprawny miesiąc (1-12)!`);
    }

    const parsedDate = new Date(year, month - 1, day);

    if (
        parsedDate.getFullYear() !== year ||
        parsedDate.getMonth() !== month - 1 ||
        parsedDate.getDate() !== day
    ) {
        throw new Error(`Pole ${label} zawiera nieistniejącą datę w kalendarzu!`);
    }
}

export function checkColor(color: unknown, label:string, {necessary = true, allowNull = false}: CheckOptions = {}): void {
    if (!shouldValidate(color,label,necessary,allowNull)) return;
    if (typeof color !== 'string') throw new Error(`Pole ${label} musi być tekstem w formacie #xxxxxx!`);

    const regex = /^#[0-9a-fA-F]{6}$/
    const match = color.trim().match(regex);

    if (!match) {
        throw new Error(`Pole ${label} musi mieć format #xxxxxx! (np. #ff88AA)!`);
    }
}