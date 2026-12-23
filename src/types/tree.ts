export const ALLOWED_SEX_VALUES = ['male', 'female', 'other', null] as const;
export interface Person {
    id: number;
    name: string;
    surname: string | null;
    birthSurname: string | null;
    birthDate: string | null;
    deathDate: string | null;
    sex: (typeof ALLOWED_SEX_VALUES)[number];
    photoId: number | null;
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

export const ALLOWED_LINESTYLE_VALUES = ['solid', 'dashed', 'dotted'] as const;
export interface RelationType {
    id: number;
    name: string;
    color: string;
    lineStyle: (typeof ALLOWED_LINESTYLE_VALUES)[number];
    directional: boolean;
    arrowId: number;
}

export interface Group {
    id: number;
    name: string;
    description: string | null;
    color: string;
}

export interface PersonGroupMembership {
    id: number;
    personId: number;
    groupId: number;
    status: string | null;
} 
export interface PersonPhotoRelation {
    id: number;
    photoId: number;
    personId: number;
    description: string | null;
    pinned: boolean;
}

export interface Photo {
    id: number;
    name: string;
    mime: `image/${string}` | null;
    file: Uint8Array; 
}




// TREE
export type TreePerson = 
Omit<Person,'photoId' | 'birthSurname'> &
Omit<PersonPosition,'personId'> & {
    photo: Photo | null;
};


export interface Arrow {
    id: number;
    name: Text;
}
export type TreeRelation =
Omit<Relation,"typeId"> & {
    type: RelationType;
    arrow: Arrow;
}


export type TreeGroup = 
Group & {
    persons: GroupPerson[];
}
export type GroupPerson =
Pick<PersonGroupMembership,'status'> &{
    person: TreePerson;
}
export interface TreeData {
    persons: TreePerson[];
    relations: TreeRelation[];
    groups: TreeGroup[];
}



// Person Details
export type PersonPhoto = 
Photo & Pick<PersonPhotoRelation,'description' | 'pinned'> & {
    personPhotoRelationId: PersonPhotoRelation['id'];
};

export type PersonDetails = 
Omit<Person,'photoId'> & 
{
    notes : Note[]
    photos: PersonPhoto[]
}