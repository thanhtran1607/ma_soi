import { io, Socket } from "socket.io-client";

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:3001";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}

export function connectSocket(): Socket {
  const s = getSocket();
  if (!s.connected) {
    s.connect();
  }
  return s;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function getPlayerUuid(roomCode: string): string {
  if (typeof window === "undefined") return "";
  const key = `masoi_room_${roomCode}_uuid`;
  let uuid = localStorage.getItem(key);
  if (!uuid) {
    uuid = crypto.randomUUID();
    localStorage.setItem(key, uuid);
  }
  return uuid;
}

export function getPlayerName(roomCode: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(`masoi_room_${roomCode}_name`);
}

export function savePlayerName(roomCode: string, name: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(`masoi_room_${roomCode}_name`, name);
}
