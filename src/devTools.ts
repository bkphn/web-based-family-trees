//NOTES
import { createNote } from './repositories/notes.repository';
import { updateNote } from './repositories/notes.repository';
import { deleteNote } from './repositories/notes.repository';
import { getNotes } from './repositories/notes.repository';

(window as any).createNote = createNote;
(window as any).updateNote = updateNote;
(window as any).deleteNote = deleteNote;
(window as any).getNotes = getNotes;

//PERSONS
import { createPerson } from './repositories/person.repository';
import { updatePerson } from './repositories/person.repository';
import { getFullTree } from './repositories/tree.repository';

(window as any).createPerson = createPerson;
(window as any).updatePerson = updatePerson;
(window as any).getFullTree = getFullTree;


//PERSONS POSITIONS
import { updatePersonPosition } from './repositories/personsPositions.repository';
import { getPersonPosition } from './repositories/personsPositions.repository';

(window as any).updatePersonPosition = updatePersonPosition;
(window as any).getPersonPosition = getPersonPosition;

//RELATIONS

import { createRelation } from './repositories/relations.repository';
import { updateRelation } from './repositories/relations.repository';
import { deleteRelation } from './repositories/relations.repository';
import { getRelation } from './repositories/relations.repository';

(window as any).createRelation = createRelation;
(window as any).updateRelation = updateRelation;
(window as any).deleteRelation = deleteRelation;
(window as any).getRelation = getRelation;

//RELATION TYPES

import { createRelationType } from './repositories/relation.types.repository';
import { updateRelationType } from './repositories/relation.types.repository';
import { deleteRelationType } from './repositories/relation.types.repository';
import { getRelationTypes } from './repositories/relation.types.repository';

(window as any).createRelationType = createRelationType;
(window as any).updateRelationType = updateRelationType;
(window as any).deleteRelationType = deleteRelationType;
(window as any).getRelationTypes = getRelationTypes;

//GROUPS
import { createGroup } from './repositories/groups.repository';
import { updateGroup } from './repositories/groups.repository';
import { deleteGroup } from './repositories/groups.repository';
import { getGroups } from './repositories/groups.repository';

(window as any).createGroup = createGroup;
(window as any).updateGroup = updateGroup;
(window as any).deleteGroup = deleteGroup;
(window as any).getGroups = getGroups;

//PERSONTOGROPRELATIONS
import { createPersonGroupMembership } from './repositories/person.group.membership.repository';
import { updatePersonGroupMembership } from './repositories/person.group.membership.repository';
import { deletePersonGroupMembership } from './repositories/person.group.membership.repository';
import { getPersonGroupMemberships } from './repositories/person.group.membership.repository';

(window as any).createPersonGroupMembership = createPersonGroupMembership;
(window as any).updatePersonGroupMembership = updatePersonGroupMembership;
(window as any).deletePersonGroupMembership = deletePersonGroupMembership;
(window as any).getPersonGroupMemberships = getPersonGroupMemberships;

//PERSONPHOTOS
import { createPersonPhotoRelation } from './repositories/person.photo.relation.repository';
import { updatePersonPhotoRelation } from './repositories/person.photo.relation.repository';
import { deletePersonPhotoRelation } from './repositories/person.photo.relation.repository';
import { getPersonPhotoRelations } from './repositories/person.photo.relation.repository';

(window as any).createPersonPhotoRelation = createPersonPhotoRelation;
(window as any).updatePersonPhotoRelation = updatePersonPhotoRelation;
(window as any).deletePersonPhotoRelation = deletePersonPhotoRelation;
(window as any).getPersonPhotoRelations = getPersonPhotoRelations;


//PHOTOS
import { createPhoto } from './repositories/photos.repository';
import { updatePhoto } from './repositories/photos.repository';
import { deletePhoto } from './repositories/photos.repository';
import { getPhoto } from './repositories/photos.repository';

(window as any).createPhoto = createPhoto;
(window as any).updatePhoto = updatePhoto;
(window as any).deletePhoto = deletePhoto;
(window as any).getPhoto = getPhoto;


//PERSONDETAILS
import { getPersonInDetails } from './repositories/person.repository';
(window as any).getPersonInDetails = getPersonInDetails;