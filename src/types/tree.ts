export interface Person {
    id: number;
    name: string;
    surname?: string | null;
    birthSurname?: string | null;
    birthDate?: string | null;
    deathDate?: string | null;
    sex?: 'male' | 'female' | 'other' | null;
    photoId?: number | null;
}

export interface Note {
    id: number;
    text: string;
    personId: number;
    pinned: boolean;
}

export interface PersonPosition {
    personId: number;
    x: number;
    y: number;
    pinned: boolean;
}
export interface Relation {
    id: number;

    personAId: number | null;
    groupAId: number | null;

    personBId: number | null;
    groupBId: number | null;
    
    typeId: number;
}





export interface Group {
    id: number;
    name: string;
    description: string;
    color: string;
}
export interface TreeData {
    persons: Person[];
    relations: Relation[];
    groups: Group[];
}