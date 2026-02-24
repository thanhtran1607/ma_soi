"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import RoleSelector from "@/components/game/role-selector";
import { RoleConfig } from "@/lib/types";
import { connectSocket, getPlayerUuid, savePlayerName } from "@/lib/socket";
import { Moon, Users, Shield, Swords, Crown, Sparkles } from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);

  const [roomName, setRoomName] = useState("");
  const [hostName, setHostName] = useState("");
  const [isGameMaster, setIsGameMaster] = useState(false);
  const [roleConfigs, setRoleConfigs] = useState<RoleConfig[]>([]);
  const [creating, setCreating] = useState(false);

  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");

  const totalRoles = roleConfigs.reduce((sum, rc) => sum + rc.count, 0);

  const handleCreate = () => {
    if (!roomName.trim() || !hostName.trim()) {
      setError("Vui lòng nhập tên phòng và tên của bạn.");
      return;
    }
    if (totalRoles < 3) {
      setError("Cần chọn ít nhất 3 vai trò.");
      return;
    }
    setError("");
    setCreating(true);

    const socket = connectSocket();
    const tempCode = "TEMP";
    const hostUuid = getPlayerUuid(tempCode);

    socket.emit(
      "create-room",
      {
        roomName: roomName.trim(),
        roleConfigs,
        hostName: hostName.trim(),
        hostUuid,
        gameMasterUuid: isGameMaster ? hostUuid : null,
      },
      (res: { success: boolean; roomCode?: string; error?: string }) => {
        setCreating(false);
        if (res.success && res.roomCode) {
          const realUuid = getPlayerUuid(res.roomCode);
          if (realUuid !== hostUuid) {
            localStorage.setItem(`masoi_room_${res.roomCode}_uuid`, hostUuid);
          } else {
            localStorage.setItem(`masoi_room_${res.roomCode}_uuid`, hostUuid);
          }
          savePlayerName(res.roomCode, hostName.trim());
          router.push(`/room/${res.roomCode}`);
        } else {
          setError(res.error || "Không thể tạo phòng.");
        }
      }
    );
  };

  const handleJoin = () => {
    if (!joinCode.trim() || !joinName.trim()) {
      setError("Vui lòng nhập mã phòng và tên của bạn.");
      return;
    }
    setError("");
    setJoining(true);

    const code = joinCode.trim().toUpperCase();
    const socket = connectSocket();
    const playerUuid = getPlayerUuid(code);
    savePlayerName(code, joinName.trim());

    socket.emit(
      "join-room",
      {
        roomCode: code,
        playerName: joinName.trim(),
        playerUuid,
      },
      (res: { success: boolean; error?: string }) => {
        setJoining(false);
        if (res.success) {
          router.push(`/room/${code}`);
        } else {
          setError(res.error || "Không thể tham gia phòng.");
        }
      }
    );
  };

  return (
    <div className="min-h-screen wolf-gradient flex flex-col items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-10 left-10 w-2 h-2 bg-white/20 rounded-full animate-pulse-slow" />
        <div className="absolute top-20 right-20 w-1.5 h-1.5 bg-white/15 rounded-full animate-pulse-slow" style={{ animationDelay: "1s" }} />
        <div className="absolute top-40 left-1/4 w-1 h-1 bg-white/10 rounded-full animate-pulse-slow" style={{ animationDelay: "2s" }} />
        <div className="absolute bottom-20 right-1/3 w-2 h-2 bg-white/10 rounded-full animate-pulse-slow" style={{ animationDelay: "0.5s" }} />
        <div className="absolute bottom-40 left-1/5 w-1.5 h-1.5 bg-white/15 rounded-full animate-pulse-slow" style={{ animationDelay: "1.5s" }} />
      </div>

      <div className="relative z-10 text-center mb-10 animate-fade-in">
        <div className="flex items-center justify-center gap-3 mb-4">
          <Moon className="h-12 w-12 text-purple-400 animate-pulse-slow" />
        </div>
        <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-red-400 bg-clip-text text-transparent mb-3">
          Ma Sói Online
        </h1>
        <p className="text-muted-foreground text-lg max-w-md mx-auto">
          Trò chơi suy luận kinh điển - Chơi cùng bạn bè theo thời gian thực
        </p>
      </div>

      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl animate-fade-in" style={{ animationDelay: "0.2s" }}>
        <Card className="border-purple-500/20 hover:border-purple-500/40 transition-all duration-300 hover:shadow-lg hover:shadow-purple-500/10 cursor-pointer group"
          onClick={() => setShowCreate(true)}>
          <CardHeader className="text-center pb-3">
            <div className="mx-auto mb-3 p-3 rounded-full bg-purple-500/10 group-hover:bg-purple-500/20 transition-colors">
              <Crown className="h-8 w-8 text-purple-400" />
            </div>
            <CardTitle className="text-xl">Tạo Phòng</CardTitle>
            <CardDescription>Tạo phòng mới và mời bạn bè tham gia</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Shield className="h-4 w-4 text-blue-400" />
              <span>Chọn vai trò</span>
              <span className="text-border">|</span>
              <Swords className="h-4 w-4 text-red-400" />
              <span>Tùy chỉnh game</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-blue-500/20 hover:border-blue-500/40 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/10 cursor-pointer group"
          onClick={() => setShowJoin(true)}>
          <CardHeader className="text-center pb-3">
            <div className="mx-auto mb-3 p-3 rounded-full bg-blue-500/10 group-hover:bg-blue-500/20 transition-colors">
              <Users className="h-8 w-8 text-blue-400" />
            </div>
            <CardTitle className="text-xl">Tham Gia Phòng</CardTitle>
            <CardDescription>Nhập mã phòng để tham gia trò chơi</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="h-4 w-4 text-yellow-400" />
              <span>Nhập mã 6 ký tự để vào phòng</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-purple-400" />
              Tạo Phòng Mới
            </DialogTitle>
            <DialogDescription>
              Cấu hình phòng chơi, chọn vai trò và số lượng cho mỗi vai trò.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Tên phòng</label>
                <Input
                  placeholder="VD: Phòng của Tùng"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Tên của bạn</label>
                <Input
                  placeholder="Nhập tên hiển thị"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/50">
              <input
                type="checkbox"
                id="isGM"
                checked={isGameMaster}
                onChange={(e) => setIsGameMaster(e.target.checked)}
                className="h-4 w-4 rounded accent-purple-500"
              />
              <label htmlFor="isGM" className="text-sm cursor-pointer flex-1">
                <span className="font-medium">Tôi là Quản trò</span>
                <span className="text-muted-foreground block text-xs">
                  Quản trò điều hành game, không được chia vai trò
                </span>
              </label>
              <Badge variant="warning" className="text-[10px]">
                Tùy chọn
              </Badge>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Chọn vai trò</label>
              <RoleSelector roleConfigs={roleConfigs} onChange={setRoleConfigs} />
            </div>

            {error && (
              <p className="text-sm text-destructive bg-destructive/10 p-2 rounded-lg">{error}</p>
            )}

            <Button
              onClick={handleCreate}
              disabled={creating}
              className="w-full"
              size="lg"
            >
              {creating ? "Đang tạo phòng..." : `Tạo Phòng (${totalRoles} vai trò)`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showJoin} onOpenChange={setShowJoin}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-400" />
              Tham Gia Phòng
            </DialogTitle>
            <DialogDescription>Nhập mã phòng mà bạn bè đã chia sẻ.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Mã phòng</label>
              <Input
                placeholder="VD: ABC123"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                className="text-center text-2xl tracking-[0.3em] font-mono uppercase"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Tên của bạn</label>
              <Input
                placeholder="Nhập tên hiển thị"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
              />
            </div>

            {error && (
              <p className="text-sm text-destructive bg-destructive/10 p-2 rounded-lg">{error}</p>
            )}

            <Button
              onClick={handleJoin}
              disabled={joining}
              className="w-full"
              size="lg"
            >
              {joining ? "Đang tham gia..." : "Tham Gia Phòng"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
