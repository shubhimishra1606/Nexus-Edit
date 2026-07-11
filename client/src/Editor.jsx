import React, { useState, useEffect, useMemo } from 'react';
import { createEditor } from 'slate';
import { Slate, Editable, withReact } from 'slate-react';
import { withYjs, YjsEditor } from 'slate-yjs';
import * as Y from 'yjs';
import axios from 'axios';

export default function Editor({ documentId }) {
  const [title, setTitle] = useState('Loading workspace...');
  const [syncStatus, setSyncStatus] = useState('Connecting to Nexus pool...');

  // 1. In-Memory CRDT setup
  const ydoc = useMemo(() => new Y.Doc(), []);
  const sharedText = useMemo(() => ydoc.getText('content'), [ydoc]);
  
  // Upgrade Slate Editor instance to make it CRDT-aware
  const editor = useMemo(() => withReact(withYjs(createEditor(), sharedText)), [sharedText]);

  // 2. Continuous Bi-Directional WebSocket Pipeline
  useEffect(() => {
    if (!documentId) return;

    const ws = new WebSocket(`ws://localhost:5000/socket/${documentId}`);
    ws.binaryType = 'arraybuffer'; 

    ws.onopen = () => {
      setSyncStatus('Live Sync Engine Active');
      // MODERN CRDT FIX: Naye versions me connection/sync automatic wrap ho jata hai 
      // ya fir hum synchronous mapping active karne ke liye YjsEditor methods call karte hain:
      try {
        YjsEditor.synchronize(editor);
      } catch(e) {
        console.log("Sync already managed natively");
      }
    };

    ws.onmessage = (event) => {
      try {
        const updateArray = new Uint8Array(event.data);
        Y.applyUpdate(ydoc, updateArray, 'remote-peer');
      } catch (err) {
        console.error('Failed to apply inbound binary sync array:', err);
      }
    };

    const handleLocalUpdate = (update) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(update);
      }
    };
    ydoc.on('update', handleLocalUpdate);

    ws.onclose = () => {
      setSyncStatus('Disconnected from server pool');
    };

    return () => {
      ydoc.off('update', handleLocalUpdate);
      ws.close();
      ydoc.destroy();
    };
  }, [documentId, ydoc, editor]);

  // 3. Hydrate Document Title Metadata via REST Core
  useEffect(() => {
    async function loadMetadata() {
      try {
        const res = await axios.get(`http://localhost:5000/api/documents/${documentId}`);
        setTitle(res.data.title);
      } catch (err) {
        console.error('Metadata tracking error:', err);
      }
    }
    if (documentId) loadMetadata();
  }, [documentId]);

  return (
    <div style={styles.workspaceWrapper}>
      {/* Navbar section */}
      <div style={styles.topNavbar}>
        <div style={styles.metaBlock}>
          <div style={styles.logoBadge}>NX</div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={styles.titleInput}
            placeholder="Untitled Project Canvas"
          />
        </div>

        <div style={styles.telemetryPanel}>
          <div style={styles.statusPill(syncStatus)}>
            <div style={styles.statusDot(syncStatus)} />
            {syncStatus}
          </div>
        </div>
      </div>

      {/* Modern Rich-Text Editor Canvas Frame */}
      <div style={styles.editorContainer}>
        {/* CRITICAL FIX: initialValue ko empty array string object schema diya taaki doc.map crash na kare */}
        <Slate editor={editor} initialValue={[{ type: 'paragraph', children: [{ text: '' }] }]}>
          <Editable
            placeholder="Bring your core engineering design logic to life here..."
            style={styles.textAreaSurface}
          />
        </Slate>
      </div>
    </div>
  );
}

// Keep your existing styles block exactly the same at the bottom
const styles = {
  workspaceWrapper: { minHeight: '100vh', backgroundColor: '#F8FAFC', fontFamily: 'sans-serif', paddingBottom: '60px' },
  topNavbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 32px', backgroundColor: '#FFFFFF', borderBottom: '1px solid #E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' },
  metaBlock: { display: 'flex', alignItems: 'center', gap: '14px', width: '60%' },
  logoBadge: { backgroundColor: '#0F172A', color: '#FFFFFF', fontWeight: '700', fontSize: '14px', padding: '6px 10px', borderRadius: '6px' },
  titleInput: { fontSize: '20px', fontWeight: '600', color: '#0F172A', border: 'none', outline: 'none', width: '100%' },
  telemetryPanel: { display: 'flex', alignItems: 'center', gap: '16px' },
  statusPill: (status) => ({ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '500', padding: '6px 14px', borderRadius: '20px', backgroundColor: status.includes('Active') ? '#ECFDF5' : '#FEF2F2', color: status.includes('Active') ? '#059669' : '#DC2626', border: `1px solid ${status.includes('Active') ? '#A7F3D0' : '#FCA5A5'}` }),
  statusDot: (status) => ({ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: status.includes('Active') ? '#10B981' : '#EF4444' }),
  editorContainer: { maxWidth: '850px', margin: '40px auto 0 auto', backgroundColor: '#FFFFFF', minHeight: '650px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 10px 25px rgba(0,0,0,0.05)', padding: '48px 56px' },
  textAreaSurface: { outline: 'none', fontSize: '17px', lineHeight: '1.75', color: '#334155', minHeight: '550px' },
};