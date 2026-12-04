import { io, type Socket } from 'socket.io-client';

const RAW_WS_URL = import.meta.env.VITE_WS_URL || '/';

let socketInstance: Socket | null = null;

export function getRealtimeSocket(token?: string): Socket {
  const target = RAW_WS_URL === '/' ? window.location.origin : RAW_WS_URL;
  if (!socketInstance) {
    socketInstance = io(target, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      auth: token ? { token } : undefined,
    });
  }
  return socketInstance;
}

export function resetRealtimeSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
