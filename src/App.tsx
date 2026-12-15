import AppLayout from './app/AppLayout';
import GraphViewport from './graph/components/GraphViewport';
import type { GraphNodeData, GraphEdgeData } from './graph/types'
import PersonNode from './features/genealogy/components/PersonNode'

import { useEffect, useState } from 'react';
import { getDataBase } from './db/db';
import './App.css';

import { getFullTree } from './repositories/tree.repository';
import type { TreeData } from './types/tree';

// Sample data
import { loadSampleData } from './db/seed';

// Testing
import "./devTools"

const demoNodes: GraphNodeData[] = [
  { id: 'a', label: 'Piotr Zdebik', x: 160, y: 140 },
  { id: 'b', label: 'Przemysław Pikosz', x: 360, y: 240 },
  { id: 'c', label: 'Tomasz Przebindowski', x: 60, y: 240 },
  { id: 'd', label: 'Adam Drażyk', x: 460, y: 240 },
]

const demoPhotos: Record<string, string> = {
  a: '/photos/piotr.jpg',
  b: '/photos/przemyslaw.jpg',
  c: '/photos/tomasz.jpg',
  d: '/photos/adam.jpg',
}

const demoEdges: GraphEdgeData[] = [
  { id: 'ab', sourceId: 'a', targetId: 'b' },
  { id: 'cd', sourceId: 'c', targetId: 'd' },
]

const demoStart: Record<string, string> = {
  a: '01.09.1939',
  c: '01.01.1690',
  d: '15.12.2077'
}

const demoEnd: Record<string, string> = {
  b: '15.03.44 p.n.e.',
  c: '31.12.499',
  d: '31.02.2353'
}

export default function App() {
  const [status, setStatus] = useState<string>('Trwa uruchamianiae silnika SQLite...');
  const [tree, setTree] = useState<TreeData | null>(null);
  const [nodes, setNodes] = useState<GraphNodeData[]>(demoNodes)


  useEffect(() => {
    let isMounted = true;

    const init = async() => {
      try {
        // loading the database
        const db = await getDataBase();

        if (!isMounted) return;

        console.log("Baza danych: ",db)
        setStatus("Baza uruchomiła się prawidłowo");

        // loading sample data and testing getting tree data
        await loadSampleData();
        const data = await getFullTree();
        console.log('Pobrane dane z bazy:', data);
        setTree(data);
      } catch (error: unknown) {
        console.error("Złapany błąd:", error);
        if (!isMounted) return;
        const message = error instanceof Error? error.message: 'Nieznany błąd';
        setStatus(`Błąd uruchamiania bazy: ${message}`);  
      }
      
      
    }
    init();
    return () => {
      isMounted = false;
    }
  },[]);

  const showGraphViewport = true /* true – widok grafu | false – wasze menu */

const handleNodeMove = (id: string, dx: number, dy: number) => {
  setNodes((currentNodes) =>
    currentNodes.map((node) =>
      node.id === id
        ? { ...node, x: node.x + dx, y: node.y + dy }
        : node
    )
  )
}

  return (
    <AppLayout>
          {showGraphViewport ? (
        
    <GraphViewport
      nodes={nodes}
      edges={demoEdges}
      onNodeMove={handleNodeMove}
      renderNode={(node) => (
        <PersonNode
          name={node.label}
          photoUrl={demoPhotos[node.id]}
          startDate={demoStart[node.id]}
          endDate={demoEnd[node.id]}
        />
      )}
    />

      ) : (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>Multimedialne Drzewa Genealogiczne</h1>
      <p>Status bazy danych:</p>
      <div style={{
        padding: '1rem',
        borderRadius: '6px',
        backgroundColor: status.includes('Błąd') ? '#ffebee' : '#e8f5e9',
        border: '1px solid #ccc'
      }}>
        <strong>{status}</strong>
      </div>
      {tree ? (
        <div style={{ marginTop: '1.5rem', display: 'flex', gap: '2rem' }}>
          {/* Osoby */}
          <div>
            <h3>Osoby ({tree.persons.length}):</h3>
            <ul>
              {tree.persons.map((person) => (
                <li key = {person.id}>
                  <strong>{person.name} {person.surname}</strong> (ur. {person.birthDate}
                  {person.deathDate ? ` - zm. ${person.deathDate}` : ''})
                </li>
              ))}
            </ul>
          </div>
          {/* Relacje */}
          <div> 
              <h3>Relacje ({tree.relations.length}):</h3>
              <ul>
                {tree.relations.map((relation) => (
                  <li key = {relation.id}>
                    #{relation.personAId} {relation.groupAId} &rarr; #{relation.personBId} {relation.groupBId} (typ relacji: {relation.typeId})
                  </li>
                ))}
              </ul>
          </div>
          {/* Grupy */}
          <div> 
              <h3>Grupy ({tree.groups.length}):</h3>
              <ul>
                {tree.groups.map((group) => (
                  <li key = {group.id}>
                    {group.id} {group.name} ({group.description}) {group.color}
                  </li>
                ))}
              </ul>
          </div>
        </div>

      ) : (
        <p>Ładowanie danych drzewa...</p>
      )}

    </div>
      )}
    </AppLayout>
  );
}

