import { createNote } from './repositories/notes.repository';
import { updateNote } from './repositories/notes.repository';
import { getNotes } from './repositories/notes.repository';

(window as any).createNote = createNote;
(window as any).updateNote = updateNote;
(window as any).getNotes = getNotes;


import { createPerson } from './repositories/person.repository';
import { updatePerson } from './repositories/person.repository';
import { getFullTree } from './repositories/tree.repository';

(window as any).createPerson = createPerson;
(window as any).updatePerson = updatePerson;
(window as any).getFullTree = getFullTree;


import { updatePersonPosition } from './repositories/personsPositions.repository';
import { getPersonPosition } from './repositories/personsPositions.repository';

(window as any).updatePersonPosition = updatePersonPosition;
(window as any).getPersonPosition = getPersonPosition;