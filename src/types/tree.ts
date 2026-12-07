export interface Person {
    id: number;
    name: string;
    surname?: string;
    birthSurname?: string;
    birthDate?: string;
    deathDate?: string | null;
    sex?: 'male' | 'female' | 'other';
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
    typeId: number;

    personAId: number;
    groupAId: number;

    personBId: number;
    groupBId: number;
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