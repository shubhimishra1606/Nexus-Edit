const WebSocket = require('ws');
const Y = require('yjs');

const activeDocs = new Map();

function initializeWebSocketServer(server) {
  const wss = new WebSocket.Server({ noServer: true });

  wss.on('connection', (ws, req) => {
    const urlParts = req.url.split('/');
    const docId = urlParts[urlParts.length - 1];

    console.log(`[Nexus Sync] New collaborator entering room space: ${docId}`);

    if (!activeDocs.has(docId)) {
      activeDocs.set(docId, new Y.Doc());
    }
    const ydoc = activeDocs.get(docId);

    ws.on('message', (message) => {
      try {
        Y.applyUpdate(ydoc, new Uint8Array(message));

        wss.clients.forEach((client) => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(message);
          }
        });
      } catch (err) {
        console.error('[Sync Engine] Failed to apply runtime delta state update:', err);
      }
    });

    ws.on('close', () => {
      console.log(`[Nexus Sync] Collaborator disconnected from room: ${docId}`);
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const { pathname } = new URL(request.url, `http://${request.headers.host}`);
    
    if (pathname.startsWith('/socket/')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  console.log('[Nexus Engine] Custom real-time synchronization layer safely bound to server core.');
}

module.exports = initializeWebSocketServer;