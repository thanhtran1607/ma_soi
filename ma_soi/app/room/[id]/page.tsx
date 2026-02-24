"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef, use } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import ChatPanel, { ChatPlayerInfo } from "@/components/game/chat-panel";
import NightActionPanel from "@/components/game/night-action-panel";
import VotingPanel from "@/components/game/voting-panel";
import RoleSelector from "@/components/game/role-selector";
import {
  connectSocket,
  getPlayerUuid,
  getPlayerName,
  savePlayerName,
} from "@/lib/socket";
import { getRoleEmoji, getRoleBgColor } from "@/lib/roles";
import { ChatMessage, NightAction, Player, RoleConfig, RoleDefinition } from "@/lib/types";
import {
  Moon,
  Sun,
  Crown,
  Copy,
  Check,
  Users,
  Skull,
  Heart,
  Shield,
  Play,
  Settings,
  UserX,
  LogOut,
  Trophy,
  Eye,
  EyeOff,
  RotateCcw,
} from "lucide-react";
import type { Socket } from "socket.io-client";

interface RoomPlayer {
  uuid: string;
  name: string;
  isAlive: boolean;
  isGameMaster: boolean;
  isHost: boolean;
  isConnected: boolean;
  hasRole?: boolean;
  role?: RoleDefinition | null;
  pendingDeath?: boolean;
  pendingRevive?: boolean;
}

interface RoomState {
  id: string;
  name: string;
  code: string;
  hostUuid: string;
  gameMasterUuid: string | null;
  players: RoomPlayer[];
  roleConfigs: RoleConfig[];
  status: "waiting" | "playing" | "finished";
  currentPhase: "day" | "night";
  dayCount: number;
  totalPlayers: number;
  totalRoles: number;
  // GM only
  nightActions?: Record<string, NightAction>;
  allRoleStates?: Record<string, Record<string, unknown>>;
  coupleUuids?: string[] | null;
  nightPhaseOrder?: { id: string; label: string; icon: string; instruction: string; roleNames: string[] }[];
  currentNightStep?: number;
  // Voting
  votingActive?: boolean;
  votes?: Record<string, string>;
  cannotVote?: string[];
  pendingHangAction?: {
    uuid: string;
    name: string;
    roleName: string;
    action: "hunter-shoot" | "avenger-revenge";
  } | null;
  // Player only
  myRoleState?: Record<string, unknown>;
  myNightAction?: NightAction | null;
  wolfBiteVictim?: { uuid: string; name: string } | null;
  activeStepRoleNames?: string[];
  activeStepId?: string | null;
}

export default function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: roomCode } = use(params);
  const router = useRouter();

  const [socket, setSocket] = useState<Socket | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [myUuid, setMyUuid] = useState("");
  const [myRole, setMyRole] = useState<RoleDefinition | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showRole, setShowRole] = useState(false);
  const [copied, setCopied] = useState(false);
  const [gameEnded, setGameEnded] = useState<{
    winner: string;
    winText?: string;
    players: (Player & { role: RoleDefinition | null })[];
  } | null>(null);

  const [killedTonight, setKilledTonight] = useState(false);

  const [needsName, setNeedsName] = useState(false);
  const [inputName, setInputName] = useState("");
  const [joinError, setJoinError] = useState("");

  const me = room?.players.find((p) => p.uuid === myUuid);
  const isHost = me?.isHost || false;
  const isGM = me?.isGameMaster || false;
  const isAlive = me?.isAlive ?? true;
  const hasGM = !!room?.gameMasterUuid;

  const playersKey = useMemo(() =>
    room?.players.map((p) => `${p.uuid}:${p.isAlive}:${p.isGameMaster}:${p.role?.name}`).join(",") ?? "",
    [room?.players]
  );

  const chatPlayersMemo: ChatPlayerInfo[] = useMemo(() =>
    room?.players.map((p) => ({
      uuid: p.uuid,
      name: p.name,
      isAlive: p.isAlive,
      isGameMaster: p.isGameMaster,
      role: p.role || null,
    })) ?? [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playersKey]
  );

  const joinRoom = useCallback(
    (s: Socket, uuid: string, name: string) => {
      s.emit(
        "join-room",
        { roomCode, playerName: name, playerUuid: uuid },
        (res: {
          success: boolean;
          room?: RoomState;
          yourRole?: RoleDefinition;
          reconnected?: boolean;
          error?: string;
        }) => {
          if (res.success) {
            if (res.room) setRoom(res.room);
            if (res.yourRole) setMyRole(res.yourRole);
            if ((res as { killedTonight?: boolean }).killedTonight) setKilledTonight(true);
            s.emit(
              "get-messages",
              { roomCode, playerUuid: uuid },
              (msgs: ChatMessage[]) => {
                setMessages(msgs || []);
              }
            );
          } else {
            setJoinError(res.error || "Lỗi không xác định");
          }
        }
      );
    },
    [roomCode]
  );

  useEffect(() => {
    const uuid = getPlayerUuid(roomCode);
    setMyUuid(uuid);
    const savedName = getPlayerName(roomCode);

    const s = connectSocket();
    setSocket(s);

    s.on("room-state", (state: RoomState) => {
      setRoom(state);
      if (state.currentPhase === "day") setKilledTonight(false);
    });
    s.on("chat-message", (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    });
    s.on("your-role", (role: RoleDefinition) => {
      setMyRole(role);
      setShowRole(true);
    });
    s.on("game-ended", (data: { winner: string; winText?: string; players: (Player & { role: RoleDefinition | null })[] }) => {
      setGameEnded(data);
    });
    s.on("killed-tonight", () => {
      setKilledTonight(true);
    });
    s.on("cupid-paired", (data: { partnerName: string }) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `cupid-${Date.now()}`,
          senderUuid: "system",
          senderName: "Hệ thống",
          text: `💘 Cupid đã ghép đôi bạn với ${data.partnerName}! Nếu một người chết, người kia cũng sẽ ra đi.`,
          timestamp: Date.now(),
          channel: "system",
        },
      ]);
    });
    s.on("revived-tonight", () => {
      setKilledTonight(false);
    });
    s.on("room-reset", () => {
      setMyRole(null);
      setShowRole(false);
      setGameEnded(null);
      setMessages([]);
      setKilledTonight(false);
    });
    s.on("kicked", () => {
      alert("Bạn đã bị kick khỏi phòng!");
      router.push("/");
    });

    if (savedName) {
      joinRoom(s, uuid, savedName);
    } else {
      setNeedsName(true);
    }

    return () => {
      s.off("room-state");
      s.off("chat-message");
      s.off("your-role");
      s.off("game-ended");
      s.off("killed-tonight");
      s.off("cupid-paired");
      s.off("revived-tonight");
      s.off("room-reset");
      s.off("kicked");
    };
  }, [roomCode, joinRoom, router]);

  const handleJoinWithName = () => {
    if (!inputName.trim()) return;
    savePlayerName(roomCode, inputName.trim());
    setNeedsName(false);
    if (socket) {
      joinRoom(socket, myUuid, inputName.trim());
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const socketRef = useRef<Socket | null>(null);
  socketRef.current = socket;
  const myUuidRef = useRef(myUuid);
  myUuidRef.current = myUuid;

  const handleSetGM = useCallback((targetUuid: string) => {
    socketRef.current?.emit("set-game-master", { roomCode, targetUuid, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleKick = useCallback((targetUuid: string) => {
    socketRef.current?.emit("kick-player", { roomCode, targetUuid, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleStartGame = useCallback(() => {
    socketRef.current?.emit(
      "start-game",
      { roomCode, requesterUuid: myUuidRef.current },
      (res: { success: boolean; error?: string }) => {
        if (!res.success) alert(res.error || "Không thể bắt đầu trò chơi");
      }
    );
  }, [roomCode]);

  const handleSendPublicMessage = useCallback((text: string) => {
    socketRef.current?.emit("send-message", { roomCode, text, senderUuid: myUuidRef.current });
  }, [roomCode]);

  const handleSendPrivateMessage = useCallback((text: string, targetPlayerUuid: string) => {
    socketRef.current?.emit("send-private-message", {
      roomCode,
      text,
      senderUuid: myUuidRef.current,
      targetPlayerUuid,
    });
  }, [roomCode]);

  const handleTogglePhase = useCallback(() => {
    socketRef.current?.emit("toggle-phase", { roomCode, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleKillPlayer = useCallback((targetUuid: string) => {
    socketRef.current?.emit("kill-player", { roomCode, targetUuid, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleRevivePlayer = useCallback((targetUuid: string) => {
    socketRef.current?.emit("revive-player", { roomCode, targetUuid, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleEndGame = useCallback((winner: string) => {
    socketRef.current?.emit("end-game", { roomCode, requesterUuid: myUuidRef.current, winner });
  }, [roomCode]);

  const handleResetRoom = useCallback(() => {
    socketRef.current?.emit(
      "reset-room",
      { roomCode, requesterUuid: myUuidRef.current },
      (res: { success: boolean; error?: string }) => {
        if (!res.success) alert(res.error || "Không thể reset phòng");
      }
    );
  }, [roomCode]);

  const handleSubmitNightAction = useCallback((data: { action: string; targets: string[]; extra?: Record<string, unknown> }) => {
    socketRef.current?.emit("submit-night-action", {
      roomCode,
      playerUuid: myUuidRef.current,
      ...data,
    }, () => {});
  }, [roomCode]);

  const handleCancelNightAction = useCallback(() => {
    socketRef.current?.emit("cancel-night-action", { roomCode, playerUuid: myUuidRef.current }, () => {});
  }, [roomCode]);

  const handleSetNightStep = useCallback((step: number) => {
    socketRef.current?.emit("set-night-step", { roomCode, requesterUuid: myUuidRef.current, step });
  }, [roomCode]);

  const handleStartVote = useCallback(() => {
    socketRef.current?.emit("start-vote", { roomCode, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleCastVote = useCallback((targetUuid: string) => {
    socketRef.current?.emit("cast-vote", { roomCode, voterUuid: myUuidRef.current, targetUuid });
  }, [roomCode]);

  const handleRetractVote = useCallback(() => {
    socketRef.current?.emit("retract-vote", { roomCode, voterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleCancelVote = useCallback(() => {
    socketRef.current?.emit("cancel-vote", { roomCode, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleEndVote = useCallback(() => {
    socketRef.current?.emit("end-vote", { roomCode, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  const handleExecuteHang = useCallback((targetUuid: string) => {
    socketRef.current?.emit("execute-hang", { roomCode, requesterUuid: myUuidRef.current, targetUuid });
  }, [roomCode]);

  const handleHangFollowUp = useCallback((targetUuid: string) => {
    socketRef.current?.emit("hang-follow-up", { roomCode, playerUuid: myUuidRef.current, targetUuid });
  }, [roomCode]);

  const handleSkipHangFollowUp = useCallback(() => {
    socketRef.current?.emit("skip-hang-follow-up", { roomCode, playerUuid: myUuidRef.current });
  }, [roomCode]);

  const handleUpdateRoles = useCallback((configs: RoleConfig[]) => {
    socketRef.current?.emit("update-role-configs", { roomCode, roleConfigs: configs, requesterUuid: myUuidRef.current });
  }, [roomCode]);

  // ──────── ENTER NAME ────────
  if (needsName) {
    return (
      <div className="min-h-screen wolf-gradient flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2">
              <Users className="h-5 w-5 text-blue-400" />
              Tham gia phòng {roomCode}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Tên của bạn</label>
              <Input
                placeholder="Nhập tên hiển thị"
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleJoinWithName()}
                autoFocus
              />
            </div>
            {joinError && (
              <p className="text-sm text-destructive bg-destructive/10 p-2 rounded-lg">{joinError}</p>
            )}
            <Button onClick={handleJoinWithName} className="w-full" size="lg">
              Tham Gia
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ──────── LOADING ────────
  if (!room) {
    return (
      <div className="min-h-screen wolf-gradient flex items-center justify-center">
        <div className="text-center animate-pulse-slow">
          <Moon className="h-16 w-16 text-purple-400 mx-auto mb-4" />
          <p className="text-muted-foreground">Đang kết nối...</p>
        </div>
      </div>
    );
  }

  // ──────── LOBBY ────────
  if (room.status === "waiting") {
    return (
      <div className="min-h-screen wolf-gradient p-4">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Moon className="h-6 w-6 text-purple-400" />
                {room.name}
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm text-muted-foreground">Mã phòng:</span>
                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 bg-secondary px-3 py-1 rounded-lg font-mono text-lg tracking-widest hover:bg-secondary/80 transition-colors cursor-pointer"
                >
                  {roomCode}
                  {copied ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4 text-muted-foreground" />}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="warning" className="text-sm">Phòng chờ</Badge>
              <Badge variant="secondary" className="text-sm">{room.players.length} người</Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Người chơi ({room.players.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {room.players.map((player) => (
                      <div
                        key={player.uuid}
                        className={`flex items-center justify-between p-3 rounded-lg border transition-all ${
                          player.isConnected ? "bg-secondary/50 border-border" : "bg-secondary/20 border-border/50 opacity-60"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold ${
                            player.isGameMaster ? "bg-yellow-500/20 text-yellow-400" : player.isHost ? "bg-purple-500/20 text-purple-400" : "bg-blue-500/20 text-blue-400"
                          }`}>
                            {player.name[0]?.toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="font-medium text-sm truncate block">
                              {player.name}
                              {player.uuid === myUuid && <span className="text-muted-foreground ml-1">(Bạn)</span>}
                            </span>
                            <div className="flex items-center gap-1">
                              {player.isHost && <Badge variant="solo" className="text-[10px]">Chủ phòng</Badge>}
                              {player.isGameMaster && <Badge variant="warning" className="text-[10px]">Quản trò</Badge>}
                              {!player.isConnected && <Badge variant="destructive" className="text-[10px]">Mất kết nối</Badge>}
                            </div>
                          </div>
                        </div>
                        {isHost && player.uuid !== myUuid && (
                          <div className="flex items-center gap-1 ml-2">
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="Chỉ định Quản trò" onClick={() => handleSetGM(player.uuid)}>
                              <Crown className="h-3.5 w-3.5 text-yellow-400" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="Kick" onClick={() => handleKick(player.uuid)}>
                              <UserX className="h-3.5 w-3.5 text-red-400" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {isHost && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Settings className="h-5 w-5" />
                      Cấu hình vai trò
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <RoleSelector roleConfigs={room.roleConfigs} onChange={handleUpdateRoles} />
                  </CardContent>
                </Card>
              )}
            </div>

            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Thông tin phòng</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Người chơi:</span>
                    <span className="font-medium">{room.players.length}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tổng vai trò:</span>
                    <span className="font-medium">{room.totalRoles}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Quản trò:</span>
                    <span className="font-medium">
                      {room.gameMasterUuid ? room.players.find((p) => p.uuid === room.gameMasterUuid)?.name || "???" : "Chưa chọn"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Cần thêm:</span>
                    <span className="font-medium">
                      {(() => {
                        const playable = room.players.filter((p) => !p.isGameMaster).length;
                        const diff = room.totalRoles - playable;
                        return diff > 0 ? `${diff} người` : "Đủ người!";
                      })()}
                    </span>
                  </div>
                  {room.roleConfigs.length > 0 && (
                    <div className="pt-2 border-t border-border">
                      <p className="text-xs text-muted-foreground mb-2">Vai trò đã chọn:</p>
                      <div className="flex flex-wrap gap-1">
                        {room.roleConfigs.map((rc) => (
                          <Badge
                            key={rc.role.name}
                            variant={rc.role.category === "soi" ? "wolf" : rc.role.category === "solo" ? "solo" : "village"}
                            className="text-[10px]"
                          >
                            {getRoleEmoji(rc.role.category)} {rc.role.name} x{rc.count}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {isHost && (
                <Button
                  onClick={handleStartGame}
                  className="w-full"
                  size="lg"
                  disabled={room.players.filter((p) => !p.isGameMaster).length !== room.totalRoles || room.totalRoles < 3}
                >
                  <Play className="h-4 w-4 mr-2" />
                  Bắt Đầu Trò Chơi
                </Button>
              )}
              <Button variant="outline" className="w-full" onClick={() => router.push("/")}>
                <LogOut className="h-4 w-4 mr-2" />
                Rời Phòng
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ──────── GAME PLAYING & FINISHED ────────

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Header */}
      <div
        className={`px-4 py-2 border-b border-border flex items-center justify-between transition-colors duration-500 ${
          room.currentPhase === "night" ? "bg-[#0a0a1a] border-purple-500/20" : "bg-[#1a1a10] border-yellow-500/20"
        }`}
      >
        <div className="flex items-center gap-3">
          {room.currentPhase === "night" ? <Moon className="h-5 w-5 text-purple-400" /> : <Sun className="h-5 w-5 text-yellow-400" />}
          <div>
            <h1 className="text-sm font-bold">{room.name}</h1>
            <span className="text-xs text-muted-foreground">
              {room.currentPhase === "night" ? "Đêm" : "Ngày"} {room.dayCount}
              {room.status === "finished" && " - Kết thúc"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {myRole && !isGM && (
            <button
              onClick={() => setShowRole(!showRole)}
              className="flex items-center gap-1.5 bg-secondary px-3 py-1.5 rounded-lg text-sm hover:bg-secondary/80 transition-colors cursor-pointer"
            >
              {showRole ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showRole ? myRole.name : "Xem vai trò"}
            </button>
          )}
          {isGM && (
            <Badge variant="warning" className="text-xs">
              <Crown className="h-3 w-3 mr-1" />
              Quản trò
            </Badge>
          )}
          {/* {killedTonight && (
            <Badge variant="destructive" className="text-xs animate-pulse">
              <Skull className="h-3 w-3 mr-1" />
              Bạn bị loại đêm nay
            </Badge>
          )} */}
          <Badge variant={room.currentPhase === "night" ? "solo" : "village"} className="text-xs">
            {room.currentPhase === "night" ? "Ban đêm" : "Ban ngày"}
          </Badge>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Players */}
        <div className="w-72 border-r border-border flex flex-col bg-card/50">
          <div className="p-3 border-b border-border">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Users className="h-4 w-4" />
              Người chơi ({room.players.filter((p) => p.isAlive && !p.isGameMaster).length}/
              {room.players.filter((p) => !p.isGameMaster).length})
            </h2>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-2 space-y-1">
              {room.players
                .filter((p) => !p.isGameMaster)
                .sort((a, b) => (a.isAlive === b.isAlive ? 0 : a.isAlive ? -1 : 1))
                .map((player) => (
                  <div
                    key={player.uuid}
                    className={`flex items-center gap-2 p-2 rounded-lg transition-all ${
                      !player.isAlive
                        ? "opacity-50 bg-red-500/5"
                        : player.uuid === myUuid
                        ? "bg-primary/10 border border-primary/20"
                        : "hover:bg-secondary/50"
                    }`}
                  >
                    <div className="relative">
                      <div
                        className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${
                          player.isAlive ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                        }`}
                      >
                        {player.isAlive ? player.name[0]?.toUpperCase() : <Skull className="h-3.5 w-3.5" />}
                      </div>
                      {player.isConnected && (
                        <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-green-500 border-2 border-card" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-medium truncate block">
                        {player.name}
                        {player.uuid === myUuid && " (Bạn)"}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-muted-foreground">
                          {player.isAlive ? "Còn sống" : "Đã chết"}
                        </span>
                        {isGM && player.pendingDeath && (
                          <Badge variant="destructive" className="text-[9px] px-1.5 py-0">
                            <Skull className="h-2 w-2 mr-0.5" />Chờ chết
                          </Badge>
                        )}
                        {isGM && player.pendingRevive && (
                          <Badge variant="success" className="text-[9px] px-1.5 py-0">
                            <Heart className="h-2 w-2 mr-0.5" />Chờ sống
                          </Badge>
                        )}
                        {isGM && player.role && (
                          <Badge
                            variant={
                              player.role.category === "soi" ? "wolf" : player.role.category === "solo" ? "solo" : "village"
                            }
                            className="text-[9px] px-1.5 py-0"
                          >
                            {getRoleEmoji(player.role.category)} {player.role.name}
                          </Badge>
                        )}
                      </div>
                    </div>
                    {isGM && room.status === "playing" && (
                      <div className="flex gap-0.5">
                        {player.isAlive && !player.pendingDeath ? (
                          <Button variant="ghost" size="icon" className="h-6 w-6" title="Loại bỏ" onClick={() => handleKillPlayer(player.uuid)}>
                            <Skull className="h-3 w-3 text-red-400" />
                          </Button>
                        ) : player.pendingDeath ? (
                          <Button variant="ghost" size="icon" className="h-6 w-6" title="Huỷ loại bỏ" onClick={() => handleRevivePlayer(player.uuid)}>
                            <Heart className="h-3 w-3 text-green-400" />
                          </Button>
                        ) : !player.isAlive ? (
                          <Button variant="ghost" size="icon" className="h-6 w-6" title="Hồi sinh" onClick={() => handleRevivePlayer(player.uuid)}>
                            <Heart className="h-3 w-3 text-green-400" />
                          </Button>
                        ) : null}
                      </div>
                    )}
                  </div>
                ))}

              {room.players.some((p) => p.isGameMaster) && (
                <div className="pt-2 mt-2 border-t border-border">
                  {room.players
                    .filter((p) => p.isGameMaster)
                    .map((gm) => (
                      <div key={gm.uuid} className="flex items-center gap-2 p-2 rounded-lg bg-yellow-500/5">
                        <div className="h-8 w-8 rounded-full flex items-center justify-center bg-yellow-500/20 text-yellow-400 text-xs font-bold">
                          <Crown className="h-3.5 w-3.5" />
                        </div>
                        <div>
                          <span className="text-xs font-medium">
                            {gm.name}
                            {gm.uuid === myUuid && " (Bạn)"}
                          </span>
                          <Badge variant="warning" className="text-[10px] ml-1">Quản trò</Badge>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </ScrollArea>

          {/* GM Controls */}
          {isGM && room.status === "playing" && (
            <div className="p-3 border-t border-border space-y-2">
              <Button onClick={handleTogglePhase} variant="outline" size="sm" className="w-full">
                {room.currentPhase === "night" ? (
                  <><Sun className="h-3.5 w-3.5 mr-1" /> Chuyển sang Ngày</>
                ) : (
                  <><Moon className="h-3.5 w-3.5 mr-1" /> Chuyển sang Đêm</>
                )}
              </Button>
              <div className="grid grid-cols-2 gap-1">
                <Button onClick={() => handleEndGame("village")} variant="outline" size="sm" className="text-xs">
                  <Shield className="h-3 w-3 mr-1 text-blue-400" />
                  Dân thắng
                </Button>
                <Button onClick={() => handleEndGame("wolf")} variant="outline" size="sm" className="text-xs">
                  <Skull className="h-3 w-3 mr-1 text-red-400" />
                  Sói thắng
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Night Actions + Chat */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {room.status === "playing" && room.currentPhase === "day" && (
            <VotingPanel
              isGameMaster={isGM}
              players={room.players}
              currentUuid={myUuid}
              votingActive={room.votingActive ?? false}
              votes={room.votes ?? {}}
              cannotVote={room.cannotVote ?? []}
              pendingHangAction={room.pendingHangAction ?? null}
              onStartVote={handleStartVote}
              onCastVote={handleCastVote}
              onRetractVote={handleRetractVote}
              onCancelVote={handleCancelVote}
              onEndVote={handleEndVote}
              onExecuteHang={handleExecuteHang}
              onHangFollowUp={handleHangFollowUp}
              onSkipHangFollowUp={handleSkipHangFollowUp}
            />
          )}
          {room.status === "playing" && room.currentPhase === "night" && (
            <NightActionPanel
              isGameMaster={isGM}
              myRole={myRole}
              players={room.players}
              currentUuid={myUuid}
              dayCount={room.dayCount}
              myNightAction={room.myNightAction ?? null}
              myRoleState={room.myRoleState ?? {}}
              nightActions={room.nightActions}
              allRoleStates={room.allRoleStates}
              coupleUuids={room.coupleUuids}
              killedTonight={killedTonight}
              wolfBiteVictim={room.wolfBiteVictim}
              activeStepRoleNames={room.activeStepRoleNames}
              activeStepId={room.activeStepId}
              nightPhaseOrder={room.nightPhaseOrder}
              currentNightStep={room.currentNightStep}
              onSubmitAction={handleSubmitNightAction}
              onCancelAction={handleCancelNightAction}
              onSetNightStep={handleSetNightStep}
            />
          )}
          <ChatPanel
            messages={messages}
            onSendPublicMessage={handleSendPublicMessage}
            onSendPrivateMessage={handleSendPrivateMessage}
            onKillPlayer={isGM ? handleKillPlayer : undefined}
            onRevivePlayer={isGM ? handleRevivePlayer : undefined}
            currentUuid={myUuid}
            isAlive={isAlive}
            isGameMaster={isGM}
            disabled={room.status === "finished"}
            players={chatPlayersMemo}
            hasGM={hasGM}
            currentPhase={room.currentPhase}
            activeStepRoleNames={room.activeStepRoleNames}
            activeStepId={room.activeStepId}
            myRoleName={myRole?.name}
          />
        </div>
      </div>

      {/* Role reveal dialog */}
      <Dialog open={showRole && !!myRole} onOpenChange={setShowRole}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-center">Vai trò của bạn</DialogTitle>
            <DialogDescription className="text-center">Giữ bí mật vai trò của mình!</DialogDescription>
          </DialogHeader>
          {myRole && (
            <div className={`p-6 rounded-xl border text-center ${getRoleBgColor(myRole.category)}`}>
              <span className="text-4xl block mb-3">{getRoleEmoji(myRole.category)}</span>
              <h3 className="text-2xl font-bold mb-1">{myRole.name}</h3>
              <Badge
                variant={myRole.category === "soi" ? "wolf" : myRole.category === "solo" ? "solo" : "village"}
                className="mb-3"
              >
                {myRole.level} - {myRole.scale}
              </Badge>
              <p className="text-sm text-muted-foreground">{myRole.description}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Game ended dialog */}
      <Dialog open={!!gameEnded} onOpenChange={() => setGameEnded(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-center flex items-center justify-center gap-2">
              <Trophy className="h-6 w-6 text-yellow-400" />
              Trò chơi kết thúc!
            </DialogTitle>
            <DialogDescription className="text-center text-lg font-semibold">
              {gameEnded?.winText
                ? gameEnded.winText
                : gameEnded?.winner === "village"
                ? "🏠 Phe Dân Làng chiến thắng!"
                : gameEnded?.winner === "wolf"
                ? "🐺 Phe Ma Sói chiến thắng!"
                : gameEnded?.winner === "couple"
                ? "💘 Cặp đôi khác phe chiến thắng!"
                : gameEnded?.winner === "draw"
                ? "Hoà! Không ai chiến thắng."
                : `${gameEnded?.winner} chiến thắng!`}
            </DialogDescription>
          </DialogHeader>
          {gameEnded && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground mb-3">Danh sách vai trò:</p>
              {gameEnded.players
                .filter((p) => !p.isGameMaster)
                .map((player) => (
                  <div
                    key={player.uuid}
                    className={`flex items-center justify-between p-2 rounded-lg ${
                      player.role ? getRoleBgColor(player.role.category) : "bg-secondary"
                    } border`}
                  >
                    <div className="flex items-center gap-2">
                      {!player.isAlive && <Skull className="h-3.5 w-3.5 text-red-400" />}
                      <span className="text-sm font-medium">{player.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {player.role && (
                        <>
                          <span>{getRoleEmoji(player.role.category)}</span>
                          <span className="text-sm">{player.role.name}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              <div className="flex gap-2 mt-4">
                {isHost && (
                  <Button onClick={handleResetRoom} className="flex-1" size="lg">
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Chơi lại
                  </Button>
                )}
                <Button onClick={() => router.push("/")} variant={isHost ? "outline" : "default"} className="flex-1" size="lg">
                  <LogOut className="h-4 w-4 mr-2" />
                  Về trang chủ
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
