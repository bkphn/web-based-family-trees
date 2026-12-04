export interface Person {
    id: number;
    name: string;
    surname: string;
    birthSurname: string;
    birthDate: string;
    deathDate: string | null;
    photoId: number | null;
    sex: 'male' | 'female' | 'other';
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