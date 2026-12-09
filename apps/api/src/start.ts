import { createServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import app from './application.js';

const http = createServer(app);
const allowedOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173').split(',');
const io = new SocketServer(http, { cors: { origin: allowedOrigins, credentials: true } });

io.on('connection', socket => {
  socket.on('join', (payload: unknown, ack?: (response: { ok: boolean; reason?: string }) => void) => {
    const room = typeof payload === 'object' && payload !== null && 'room' in payload ? String((payload as { room?: unknown }).room ?? '') : '';
    if (!room.startsWith('case-')) { ack?.({ ok: false, reason: 'Unauthorized room' }); return; }
    void socket.join(room);
    ack?.({ ok: true });
  });
});

const port = Number(process.env.PORT ?? 4000);
http.listen(port, '0.0.0.0', () => console.log(`Nexus API listening on ${port}`));
