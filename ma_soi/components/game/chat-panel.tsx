"use client";

import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { ChatMessage, RoleDefinition } from "@/lib/types";
import { getRoleEmoji } from "@/lib/roles";
import { Send, Crown, Skull, Heart, Lock, Moon } from "lucide-react";

export interface ChatPlayerInfo {
  uuid: string;
  name: string;
  isAlive: boolean;
  isGameMaster?: boolean;
  role?: RoleDefinition | null;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendPublicMessage: (text: string) => void;
  onSendPrivateMessage: (text: string, targetPlayerUuid: string) => void;
  onKillPlayer?: (uuid: string) => void;
  onRevivePlayer?: (uuid: string) => void;
  currentUuid: string;
  isAlive: boolean;
  isGameMaster: boolean;
  disabled?: boolean;
  players: ChatPlayerInfo[];
  hasGM: boolean;
  currentPhase: "day" | "night";
  activeStepRoleNames?: string[];
  activeStepId?: string | null;
  myRoleName?: string;
}

const MessageList = React.memo(function MessageList({
  messages,
  currentUuid,
}: {
  messages: ChatMessage[];
  currentUuid: string;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    });
  }, [messages.length]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-4">
        <p className="text-sm text-muted-foreground">Chưa có tin nhắn</p>
      </div>
    );
  }

  return (
    <ScrollArea className="flex-1 min-h-0 p-3">
      <div className="space-y-2">
        {messages.map((msg) => {
          if (msg.channel === "system") {
            return (
              <div key={msg.id} className="text-center">
                <span className="text-xs text-muted-foreground bg-secondary px-3 py-1 rounded-full">
                  {msg.text}
                </span>
              </div>
            );
          }

          const isOwn = msg.senderUuid === currentUuid;
          const isPrivate = msg.channel.startsWith("private:");
          const isDead = msg.channel === "dead";

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isOwn ? "items-end" : "items-start"} animate-fade-in`}
            >
              <div className="flex items-center gap-1 mb-0.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {msg.senderName}
                </span>
                {isPrivate && (
                  <Badge className="text-[10px] bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
                    <Lock className="h-2 w-2 mr-0.5" />
                    Riêng
                  </Badge>
                )}
                {isDead && (
                  <Badge variant="destructive" className="text-[10px]">
                    Linh hồn
                  </Badge>
                )}
                <span className="text-[10px] text-muted-foreground/50">
                  {new Date(msg.timestamp).toLocaleTimeString("vi-VN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <div
                className={`px-3 py-2 rounded-xl text-sm max-w-[85%] break-words ${
                  isOwn
                    ? isPrivate
                      ? "bg-yellow-600/30 text-yellow-100 rounded-br-sm border border-yellow-500/20"
                      : "bg-primary text-primary-foreground rounded-br-sm"
                    : isPrivate
                    ? "bg-yellow-500/10 border border-yellow-500/20 text-yellow-200 rounded-bl-sm"
                    : isDead
                    ? "bg-red-500/10 border border-red-500/20 text-red-200 rounded-bl-sm"
                    : "bg-secondary text-foreground rounded-bl-sm"
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
});

function ChatPanelInner({
  messages,
  onSendPublicMessage,
  onSendPrivateMessage,
  onKillPlayer,
  onRevivePlayer,
  currentUuid,
  isAlive,
  isGameMaster,
  disabled,
  players,
  hasGM,
  currentPhase,
  activeStepRoleNames,
  activeStepId,
  myRoleName,
}: ChatPanelProps) {
  const [text, setText] = useState("");
  const [activeTab, setActiveTab] = useState("public");

  const WOLF_ROLE_NAMES = [
    "Ma Sói thường", "Sói đầu đàn", "Sói con", "Sói phù thủy",
    "Sói hóa sói", "Sói thầy đồng", "Sói câm lặng", "Sói ẩn mình",
    "Sói nguyền rủa", "Sói nguyền",
  ];

  const isNight = currentPhase === "night";
  const publicChatLocked = isNight && !isGameMaster;

  const isMyTurnForChat = (() => {
    if (!isNight || isGameMaster) return true;
    if (!activeStepRoleNames || activeStepRoleNames.length === 0) return true;
    if (myRoleName && activeStepRoleNames.includes(myRoleName)) return true;
    if (myRoleName && WOLF_ROLE_NAMES.includes(myRoleName) &&
      (activeStepId === "wolves" || activeStepId === "special-wolves")) return true;
    return false;
  })();

  useEffect(() => {
    if (publicChatLocked && activeTab === "public" && hasGM && isMyTurnForChat) {
      setActiveTab("gm");
    }
    // If player is on gm tab but not their turn anymore, switch away
    if (activeTab === "gm" && !isMyTurnForChat && isNight && !isGameMaster) {
      setActiveTab("public");
    }
  }, [publicChatLocked, activeTab, hasGM, isMyTurnForChat, isNight, isGameMaster]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (activeTab === "public") {
      onSendPublicMessage(trimmed);
    } else if (activeTab === "gm") {
      onSendPrivateMessage(trimmed, currentUuid);
    } else if (activeTab.startsWith("private:")) {
      const targetUuid = activeTab.replace("private:", "");
      onSendPrivateMessage(trimmed, targetUuid);
    }

    setText("");
  };

  const publicMessages = messages.filter(
    (m) => !m.channel.startsWith("private:")
  );

  const getPrivateMessages = (playerUuid: string) =>
    messages.filter((m) => m.channel === `private:${playerUuid}`);

  const gmPrivateMessages = messages.filter((m) =>
    m.channel === `private:${currentUuid}`
  );

  const nonGMPlayers = players.filter((p) => !p.isAlive !== undefined);

  // Unread counters
  const getUnreadHint = (channelMessages: ChatMessage[]) => {
    if (channelMessages.length === 0) return null;
    const lastMsg = channelMessages[channelMessages.length - 1];
    if (Date.now() - lastMsg.timestamp < 5000 && lastMsg.senderUuid !== currentUuid) {
      return true;
    }
    return false;
  };

  const renderTabs = () => {
    if (isGameMaster) {
      return (
        <div className="flex items-center gap-1 px-2 py-1.5 border-b border-border overflow-x-auto shrink-0">
          <button
            onClick={() => setActiveTab("public")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === "public"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary hover:bg-secondary/80 text-muted-foreground"
            }`}
          >
            Chung
          </button>
          {players
            .filter((p) => !p.isGameMaster)
            .map((player) => {
              const tabId = `private:${player.uuid}`;
              const pMsgs = getPrivateMessages(player.uuid);
              const hasNew = getUnreadHint(pMsgs);
              return (
                <button
                  key={player.uuid}
                  onClick={() => setActiveTab(tabId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                    activeTab === tabId
                      ? "bg-yellow-500/30 text-yellow-200 border border-yellow-500/30"
                      : "bg-secondary hover:bg-secondary/80 text-muted-foreground"
                  }`}
                >
                  {!player.isAlive && <Skull className="h-2.5 w-2.5 text-red-400" />}
                  <span>{player.name}</span>
                  {player.role && (
                    <span className="text-[10px] opacity-70">
                      {getRoleEmoji(player.role.category)}
                    </span>
                  )}
                  {hasNew && (
                    <span className="h-1.5 w-1.5 rounded-full bg-yellow-400 animate-pulse" />
                  )}
                  {pMsgs.length > 0 && (
                    <span className="text-[10px] opacity-50">({pMsgs.length})</span>
                  )}
                </button>
              );
            })}
        </div>
      );
    }

    // Normal player view
    return (
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-border shrink-0">
        <button
          onClick={() => !publicChatLocked && setActiveTab("public")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            publicChatLocked
              ? "opacity-40 cursor-not-allowed bg-secondary text-muted-foreground"
              : activeTab === "public"
              ? "bg-primary text-primary-foreground cursor-pointer"
              : "bg-secondary hover:bg-secondary/80 text-muted-foreground cursor-pointer"
          }`}
        >
          {isAlive ? "Chat Dân Làng" : "Chat Linh Hồn"}
          {publicChatLocked && <Moon className="h-3 w-3 text-purple-400" />}
        </button>
        {hasGM && isMyTurnForChat && (
          <button
            onClick={() => setActiveTab("gm")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === "gm"
                ? "bg-yellow-500/30 text-yellow-200 border border-yellow-500/30"
                : "bg-secondary hover:bg-secondary/80 text-muted-foreground"
            }`}
          >
            <Crown className="h-3 w-3 text-yellow-400" />
            Quản trò
            {getUnreadHint(gmPrivateMessages) && (
              <span className="h-1.5 w-1.5 rounded-full bg-yellow-400 animate-pulse" />
            )}
          </button>
        )}
        {hasGM && !isMyTurnForChat && isNight && (
          <div className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 bg-secondary/40 text-muted-foreground opacity-50 cursor-not-allowed">
            <Lock className="h-3 w-3 text-gray-400" />
            Chưa đến lượt
          </div>
        )}
      </div>
    );
  };

  const renderActiveMessages = () => {
    if (activeTab === "public") {
      return <MessageList messages={publicMessages} currentUuid={currentUuid} />;
    }
    if (activeTab === "gm") {
      return <MessageList messages={gmPrivateMessages} currentUuid={currentUuid} />;
    }
    if (activeTab.startsWith("private:")) {
      const playerUuid = activeTab.replace("private:", "");
      const pMsgs = getPrivateMessages(playerUuid);
      return <MessageList messages={pMsgs} currentUuid={currentUuid} />;
    }
    return null;
  };

  const renderGMQuickActions = () => {
    if (!isGameMaster || !activeTab.startsWith("private:")) return null;

    const playerUuid = activeTab.replace("private:", "");
    const player = players.find((p) => p.uuid === playerUuid);
    if (!player) return null;

    return (
      <div className="px-3 py-1.5 border-t border-border flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] text-muted-foreground mr-1">Hành động:</span>
        {player.isAlive ? (
          <Button
            variant="outline"
            size="sm"
            className="h-6 text-[11px] px-2 text-red-400 border-red-500/30 hover:bg-red-500/10"
            onClick={() => onKillPlayer?.(player.uuid)}
          >
            <Skull className="h-2.5 w-2.5 mr-1" />
            Loại bỏ
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-6 text-[11px] px-2 text-green-400 border-green-500/30 hover:bg-green-500/10"
            onClick={() => onRevivePlayer?.(player.uuid)}
          >
            <Heart className="h-2.5 w-2.5 mr-1" />
            Hồi sinh
          </Button>
        )}
        {player.role && (
          <Badge
            className="text-[10px] ml-auto"
            variant={
              player.role.category === "soi"
                ? "wolf"
                : player.role.category === "solo"
                ? "solo"
                : "village"
            }
          >
            {getRoleEmoji(player.role.category)} {player.role.name}
          </Badge>
        )}
      </div>
    );
  };

  const renderPlayerQuickActions = () => {
    if (isGameMaster || activeTab !== "gm") return null;

    const alivePlayers = players.filter((p) => p.isAlive && !p.isGameMaster && p.uuid !== currentUuid);
    if (alivePlayers.length === 0) return null;

    return (
      <div className="px-3 py-1.5 border-t border-border">
        <p className="text-[10px] text-muted-foreground mb-1">Yêu cầu nhanh:</p>
        <div className="flex gap-1 flex-wrap">
          {alivePlayers.map((p) => (
            <Button
              key={p.uuid}
              variant="outline"
              size="sm"
              className="h-6 text-[11px] px-2"
              onClick={() => {
                onSendPrivateMessage(`Tôi muốn chọn: ${p.name}`, currentUuid);
              }}
            >
              {p.name}
            </Button>
          ))}
        </div>
      </div>
    );
  };

  const headerLabel = isGameMaster
    ? activeTab === "public"
      ? "Chat Chung (QT thấy tất cả)"
      : `Chat riêng`
    : activeTab === "gm"
    ? "Chat riêng với Quản trò"
    : publicChatLocked
    ? "Ban đêm - Chat chung bị khoá"
    : isAlive
    ? "Chat Dân Làng"
    : "Chat Linh Hồn";

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b border-border flex items-center gap-2 shrink-0">
        <span className="font-semibold text-sm">{headerLabel}</span>
        {!isAlive && !isGameMaster && activeTab === "public" && (
          <Badge variant="destructive" className="text-[10px]">
            Bạn đã chết
          </Badge>
        )}
        {(activeTab === "gm" || activeTab.startsWith("private:")) && (
          <Lock className="h-3 w-3 text-yellow-400" />
        )}
      </div>

      {/* Tabs */}
      {renderTabs()}

      {/* GM quick actions bar */}
      {renderGMQuickActions()}

      {/* Messages */}
      {renderActiveMessages()}

      {/* Player quick actions */}
      {renderPlayerQuickActions()}

      {/* Input */}
      <div className="p-3 border-t border-border shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex gap-2"
        >
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              disabled
                ? "Trò chơi đã kết thúc..."
                : publicChatLocked && activeTab === "public"
                ? "Chat chung bị khoá ban đêm..."
                : activeTab === "gm" || activeTab.startsWith("private:")
                ? "Nhắn riêng..."
                : "Nhập tin nhắn..."
            }
            disabled={disabled || (publicChatLocked && activeTab === "public")}
            className={`flex-1 ${
              activeTab === "gm" || activeTab.startsWith("private:")
                ? "border-yellow-500/30 focus-visible:ring-yellow-500/50"
                : ""
            }`}
          />
          <Button
            type="submit"
            size="icon"
            disabled={disabled || !text.trim() || (publicChatLocked && activeTab === "public")}
            className={
              activeTab === "gm" || activeTab.startsWith("private:")
                ? "bg-yellow-600 hover:bg-yellow-500"
                : ""
            }
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}

const ChatPanel = React.memo(ChatPanelInner);
export default ChatPanel;
