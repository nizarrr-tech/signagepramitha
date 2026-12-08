import { io, Socket } from 'socket.io-client';

function getWsUrl(): string {
  if (typeof window === 'undefined') return 'http://localhost:3001';
  // Check localStorage override first (from /network config page)
  const saved = localStorage.getItem('signage_server_url');
  if (saved) return saved;
  // Env vars (set at build time)
  return process.env.NEXT_PUBLIC_WS_URL
      || process.env.NEXT_PUBLIC_API_URL
      || 'http://localhost:3001';
}

let socket: Socket | null = null;
let currentUrl = '';

export function getSocket(): Socket {
  const url = getWsUrl();
  if (socket && currentUrl !== url) {
    socket.disconnect();
    socket = null;
  }
  if (!socket) {
    currentUrl = url;
    socket = io(url, {
      transports:          ['websocket', 'polling'],
      reconnection:        true,
      reconnectionAttempts: 10,
      reconnectionDelay:   1000,
    });
  }
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
