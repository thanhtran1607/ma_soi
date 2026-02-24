export interface RoleDefinition {
  name: string;
  level: string;
  scale: string;
  description: string;
  category: "dan_lang" | "soi" | "solo";
}

export interface RoleConfig {
  role: RoleDefinition;
  count: number;
}

export interface Player {
  uuid: string;
  name: string;
  role: RoleDefinition | null;
  isAlive: boolean;
  isGameMaster: boolean;
  isHost: boolean;
  isConnected: boolean;
}

export interface ChatMessage {
  id: string;
  senderUuid: string;
  senderName: string;
  text: string;
  timestamp: number;
  channel: string;
}

export interface Room {
  id: string;
  name: string;
  code: string;
  hostUuid: string;
  gameMasterUuid: string | null;
  players: Player[];
  roleConfigs: RoleConfig[];
  status: "waiting" | "playing" | "finished";
  messages: ChatMessage[];
  currentPhase: "day" | "night";
  dayCount: number;
}

export interface NightAction {
  playerUuid: string;
  playerName: string;
  roleName: string;
  action: string;
  targets: string[];
  targetNames: string[];
  timestamp: number;
  extraAction?: string;
  extraTargets?: string[];
  extraTargetNames?: string[];
  useHealPotion?: boolean;
  useKillPotion?: boolean;
  killTarget?: string;
  killTargetName?: string;
  useStealth?: boolean;
  autoResult?: string;
  autoResultRole?: string;
}

export interface CreateRoomPayload {
  roomName: string;
  roleConfigs: RoleConfig[];
  hostName: string;
  hostUuid: string;
  gameMasterUuid: string | null;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
  playerUuid: string;
}
