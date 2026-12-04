
import type { Database } from 'sql.js';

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