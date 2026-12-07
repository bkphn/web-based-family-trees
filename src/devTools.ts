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