import type { Database } from 'sql.js';




export function checkChangeCount(db: Database,id:number) : void {
    const changes = db.getRowsModified();
    if (changes === 0) {
        throw new Error(`Brak wprowadzonych zmian. Rekord o id = ${id} nie istnieje w bazie danych!`);
    }
}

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
        throw new Error(`${label} musi być dodatnią liczbą całkowitą! Podana wartość: ${id}`);
    }
}

export function checkText(text: unknown,label: string, { necessary = true, allowNull = false }: CheckOptions = {}): void {
    if (!shouldValidate(text,label,necessary,allowNull)) return;
    if (typeof text !== 'string' || text.trim().length === 0) throw new Error(`Pole ${label} nie może być puste! Podana wartość: ${text}`);
}


export function checkBoolean(bool: unknown, label: string,{ necessary = true, allowNull = false }: CheckOptions = {}):void {
    if (!shouldValidate(bool,label,necessary,allowNull)) return;
    if (typeof bool !== 'boolean') throw new Error(`Pole ${label} musi być wartością typu boolean! Podana wartość: ${bool}`);

}

export function checkNumber(val : unknown, label:string, { necessary = true, allowNull = false }: CheckOptions = {}):void {
    if (!shouldValidate(val,label,necessary,allowNull)) return;
    if (typeof val !== 'number' || Number.isNaN(val)) throw new Error(`Pole ${label} musi być liczbą! Podana wartość: ${val}`);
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
    if (typeof date !== 'string') throw new Error(`Pole ${label} musi być tekstem w formacie DD.MM.YYYY! Podana wartość: ${date}`);

    // Formatting check
    const regex = /^(\d{2})\.(\d{2})\.(\d{4})$/;
    const match = date.trim().match(regex);

    if (!match) {
        throw new Error(`Pole ${label} musi mieć format DD.MM.YYYY (np. 15.05.2024)! Podana wartość: ${date}`);
    }


    // Logical check
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const year = parseInt(match[3], 10);

    if (month < 1 || month > 12) {
        throw new Error(`Pole ${label} zawiera niepoprawny miesiąc (1-12)! Podana wartość: ${date}`);
    }

    const parsedDate = new Date(year, month - 1, day);

    if (
        parsedDate.getFullYear() !== year ||
        parsedDate.getMonth() !== month - 1 ||
        parsedDate.getDate() !== day
    ) {
        throw new Error(`Pole ${label} zawiera nieistniejącą datę w kalendarzu! Podana wartość: ${date}`);
    }
}

export function checkColor(color: unknown, label:string, {necessary = true, allowNull = false}: CheckOptions = {}): void {
    if (!shouldValidate(color,label,necessary,allowNull)) return;
    if (typeof color !== 'string') throw new Error(`Pole ${label} musi być tekstem w formacie #xxxxxx! Podana wartość: ${color}`);

    const regex = /^#[0-9a-fA-F]{6}$/
    const match = color.trim().match(regex);

    if (!match) {
        throw new Error(`Pole ${label} musi mieć format #xxxxxx! (np. #ff88AA)! Podana wartość: ${color}`);
    }
}