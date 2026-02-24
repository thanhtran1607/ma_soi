import { io, Socket } from "socket.io-client";

function getSocketUrl(): string {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) return process.env.NEXT_PUBLIC_SOCKET_URL;
  if (typeof window === "undefined") return "http://localhost:3001";
  const { hostname, protocol } = window.location;
  return `${protocol}//${hostname}:3001`;
}

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    console.log("getSocketUrl", getSocketUrl());
    socket = io(getSocketUrl(), {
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

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getPlayerUuid(roomCode: string): string {
  if (typeof window === "undefined") return "";
  const key = `masoi_room_${roomCode}_uuid`;
  let uuid = localStorage.getItem(key);
  if (!uuid) {
    uuid = generateUuid();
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
