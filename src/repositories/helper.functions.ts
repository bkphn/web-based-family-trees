
import type { Database } from 'sql.js';
import type { QueryExecResult } from 'sql.js'



export function checkChangeCount(db: Database,id:number) : void {
    const changes = db.getRowsModified();
    if (changes === 0) {
        throw new Error(`Osoba o id = ${id} nie istnieje w bazie danych!`);
    }
}




type UpdateResult = {
    mode: "update",
    setClauses: string[],
    values: any[]
}

type InsertResult = {
    mode: "insert",
    columns: string[],
    placeholders: string[],
    values: any[]
}

type SqlBuilderResult = UpdateResult | InsertResult

export function mapDataForSqlPrompt(data: Record<any,any>, columnMap: Record<string,string>,isInsert: false): UpdateResult;

export function mapDataForSqlPrompt(data: Record<any,any>, columnMap: Record<string,string>,isInsert: true): InsertResult;

/**
 * Maps data for sql prompt
 * @param sqlData Raw result of sql.exec(), Must have the same property names as in type T
 * @returns Array of objects with mapped values
 * 
 * @throws {Error} Throws error if any 
 */
export function mapDataForSqlPrompt(data: Record<any,any>, columnMap: Record<string,string>,isInsert: boolean): SqlBuilderResult {
    if (!isInsert) {
        // Here we generate only setClauses and values for Update sql prompt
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

        return {
            mode: "update",
            setClauses: setClauses,
            values: values
        }
    } else {

        // Here we generate columns, placeholders and values for Insert sql prompt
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
        return {
            mode: 'insert',
            columns: columns,
            placeholders: placeholders,
            values: values,
        }
    }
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