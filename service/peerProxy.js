const { WebSocketServer, WebSocket } = require('ws');
const DB = require('./database.js');

// Pulls one cookie value out of the raw Cookie header on the upgrade request
function getCookie(req, name) {
  const cookies = (req.headers.cookie || '').split(';');
  for (const cookie of cookies) {
    const [key, ...rest] = cookie.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

let socketServer = null;

// Attaches a WebSocket server to the HTTP server so both share the same port
function peerProxy(httpServer, authCookieName) {
  socketServer = new WebSocketServer({ server: httpServer });

  socketServer.on('connection', async (socket, req) => {
    // Only logged in users get live activity
    const user = await DB.getUserByToken(getCookie(req, authCookieName) || '');
    if (!user) {
      socket.close(1008, 'Unauthorized');
      return;
    }

    socket.userEmail = user.email;
    socket.role = user.role || 'owner';
    socket.clinicId = user.clinicId || null;
    socket.isAlive = true;
    socket.on('pong', () => {
      socket.isAlive = true;
    });

    broadcastOnlineCount();
    socket.on('close', broadcastOnlineCount);
  });

  // Ping every client every 10 seconds and drop any that stopped answering
  setInterval(() => {
    socketServer.clients.forEach((client) => {
      if (client.isAlive === false) return client.terminate();
      client.isAlive = false;
      client.ping();
    });
  }, 10000);
}

// Sends a message to every connected user except the one who caused it
function broadcast(message, exceptEmail) {
  if (!socketServer) return;
  const data = JSON.stringify(message);
  socketServer.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && client.userEmail && client.userEmail !== exceptEmail) {
      client.send(data);
    }
  });
}

// Sends a message to one user (every tab they have open)
function sendToUser(email, message) {
  sendWhere((client) => client.userEmail === email, message);
}

// Sends a message to every vet logged in at a clinic
function sendToClinic(clinicId, message) {
  if (!clinicId) return;
  sendWhere((client) => client.role === 'vet' && client.clinicId === clinicId, message);
}

function sendWhere(match, message) {
  if (!socketServer) return;
  const data = JSON.stringify(message);
  socketServer.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && match(client)) client.send(data);
  });
}

// Tells everyone how many pet owners are online right now
function broadcastOnlineCount() {
  const online = [...socketServer.clients].filter((c) => c.readyState === WebSocket.OPEN && c.userEmail).length;
  broadcast({ type: 'online', count: online });
}

module.exports = { peerProxy, broadcast, sendToUser, sendToClinic };
