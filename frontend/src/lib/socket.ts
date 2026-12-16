import { io, type Socket } from 'socket.io-client';

/**
 * Creates a JWT-authenticated Socket.io client targeting the same origin
 * (proxied in Vite dev, served alongside API in production).
 */
export function createAppSocket(accessToken: string): Socket {
  return io('/', {
    auth: { token: accessToken },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });
}
