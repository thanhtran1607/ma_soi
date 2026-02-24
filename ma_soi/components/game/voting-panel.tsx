"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RoleDefinition } from "@/lib/types";
import { getRoleEmoji } from "@/lib/roles";
import {
  Vote,
  Skull,
  XCircle,
  Target,
  Hand,
  Ban,
} from "lucide-react";

interface VotingPlayer {
  uuid: string;
  name: string;
  isAlive: boolean;
  isGameMaster: boolean;
  role?: RoleDefinition | null;
}

interface PendingHangAction {
  uuid: string;
  name: string;
  roleName: string;
  action: "hunter-shoot" | "avenger-revenge";
}

interface VotingPanelProps {
  isGameMaster: boolean;
  players: VotingPlayer[];
  currentUuid: string;
  votingActive: boolean;
  votes: Record<string, string>;
  cannotVote: string[];
  pendingHangAction: PendingHangAction | null;
  onStartVote: () => void;
  onCastVote: (targetUuid: string) => void;
  onRetractVote: () => void;
  onCancelVote: () => void;
  onEndVote: () => void;
  onExecuteHang: (targetUuid: string) => void;
  onHangFollowUp: (targetUuid: string) => void;
  onSkipHangFollowUp: () => void;
}

function VotingPanelInner({
  isGameMaster,
  players,
  currentUuid,
  votingActive,
  votes,
  cannotVote,
  pendingHangAction,
  onStartVote,
  onCastVote,
  onRetractVote,
  onCancelVote,
  onEndVote,
  onExecuteHang,
  onHangFollowUp,
  onSkipHangFollowUp,
}: VotingPanelProps) {
  const alivePlayers = players.filter(
    (p) => p.isAlive && !p.isGameMaster
  );
  const myVote = votes[currentUuid] ?? null;
  const iCantVote = cannotVote.includes(currentUuid);

  const voteTally = computeTally();

  function computeTally() {
    const tally: Record<string, { name: string; count: number; voters: string[] }> = {};
    for (const [voterUuid, targetUuid] of Object.entries(votes)) {
      const voter = players.find((p) => p.uuid === voterUuid);
      if (!tally[targetUuid]) {
        const target = targetUuid === "__abstain"
          ? null
          : players.find((p) => p.uuid === targetUuid);
        tally[targetUuid] = {
          name: targetUuid === "__abstain" ? "🏳️ Phiếu trắng" : (target?.name || "?"),
          count: 0,
          voters: [],
        };
      }
      tally[targetUuid].count++;
      tally[targetUuid].voters.push(voter?.name || "?");
    }
    return Object.entries(tally)
      .map(([uuid, data]) => ({ uuid, ...data }))
      .sort((a, b) => b.count - a.count);
  }

  const totalVoters = alivePlayers.filter((p) => !cannotVote.includes(p.uuid)).length;
  const totalVoted = Object.keys(votes).length;

  if (pendingHangAction) {
    return renderPendingHangAction();
  }

  if (!votingActive) {
    if (!isGameMaster) return null;
    return renderGMStartVote();
  }

  return (
    <div className="border-b border-orange-500/20 bg-orange-950/20 shrink-0">
      {/* Header */}
      <div className="px-3 py-2 flex items-center gap-2 border-b border-orange-500/10">
        <Vote className="h-4 w-4 text-orange-400" />
        <span className="text-sm font-semibold text-orange-200">Bỏ phiếu treo cổ</span>
        <Badge variant="secondary" className="text-[10px]">
          {totalVoted}/{totalVoters} đã bỏ phiếu
        </Badge>
        {isGameMaster && (
          <div className="flex items-center gap-1 ml-auto">
            <Button
              size="sm"
              className="h-6 text-[11px] bg-orange-600 hover:bg-orange-500"
              onClick={onEndVote}
            >
              <Vote className="h-3 w-3 mr-1" />
              Kết thúc
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-[11px] text-muted-foreground"
              onClick={onCancelVote}
            >
              <XCircle className="h-3 w-3 mr-1" />
              Huỷ
            </Button>
          </div>
        )}
      </div>

      <div className="px-3 py-2 space-y-2">
        {/* Vote tally */}
        {voteTally.length > 0 && (
          <div className="space-y-1">
            {voteTally.map((entry) => (
              <div
                key={entry.uuid}
                className="flex items-center gap-2 p-1.5 rounded-lg bg-orange-500/10 border border-orange-500/15 text-xs"
              >
                <Target className="h-3 w-3 text-orange-400 shrink-0" />
                <span className="font-semibold text-orange-200">{entry.name}</span>
                <Badge className="text-[9px] bg-orange-600/80">{entry.count} phiếu</Badge>
                <span className="text-[9px] text-muted-foreground truncate ml-auto">
                  ← {entry.voters.join(", ")}
                </span>
                {isGameMaster && entry.uuid !== "__abstain" && (
                  <Button
                    size="sm"
                    className="h-5 text-[10px] px-1.5 bg-red-600/80 hover:bg-red-500 ml-1"
                    onClick={() => onExecuteHang(entry.uuid)}
                  >
                    <Skull className="h-2.5 w-2.5 mr-0.5" />
                    Treo
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Player vote UI (for non-GM alive players) */}
        {!isGameMaster && (
          <div>
            {iCantVote ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground p-2 rounded-lg bg-secondary/30">
                <Ban className="h-3.5 w-3.5 text-red-400" />
                <span>Bạn đã mất quyền bỏ phiếu (Chàng ngốc)</span>
              </div>
            ) : (
              <>
                <p className="text-[11px] text-muted-foreground mb-1">
                  Chọn người muốn treo cổ{myVote ? " (bấm lại để đổi)" : ""}:
                </p>
                <div className="flex flex-wrap gap-1">
                  {alivePlayers
                    .filter((p) => p.uuid !== currentUuid)
                    .map((p) => {
                      const isVoted = myVote === p.uuid;
                      return (
                        <button
                          key={p.uuid}
                          onClick={() => isVoted ? onRetractVote() : onCastVote(p.uuid)}
                          className={`px-2 py-1 rounded text-[11px] font-medium transition-all cursor-pointer ${
                            isVoted
                              ? "bg-orange-500/40 text-orange-100 border border-orange-400/50 ring-1 ring-orange-400/30"
                              : "bg-secondary/50 text-muted-foreground hover:bg-secondary/80 border border-transparent"
                          }`}
                        >
                          {isVoted && <Hand className="h-3 w-3 inline mr-0.5 -mt-0.5" />}
                          {p.name}
                        </button>
                      );
                    })}
                  <button
                    onClick={() => myVote === "__abstain" ? onRetractVote() : onCastVote("__abstain")}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-all cursor-pointer ${
                      myVote === "__abstain"
                        ? "bg-gray-500/40 text-gray-100 border border-gray-400/50 ring-1 ring-gray-400/30"
                        : "bg-secondary/50 text-muted-foreground hover:bg-secondary/80 border border-transparent"
                    }`}
                  >
                    {myVote === "__abstain" && <Ban className="h-3 w-3 inline mr-0.5 -mt-0.5" />}
                    🏳️ Trắng
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* GM tally overview with hang buttons */}
        {isGameMaster && voteTally.length === 0 && (
          <p className="text-[11px] text-muted-foreground">Chưa có ai bỏ phiếu.</p>
        )}

        {isGameMaster && (
          <div className="pt-1 border-t border-orange-500/10">
            <p className="text-[10px] text-muted-foreground mb-1">Treo cổ trực tiếp:</p>
            <ScrollArea className="max-h-24">
              <div className="flex flex-wrap gap-1">
                {alivePlayers.map((p) => (
                  <Button
                    key={p.uuid}
                    variant="outline"
                    size="sm"
                    className="h-6 text-[10px] px-2 text-red-400 border-red-500/20 hover:bg-red-500/10"
                    onClick={() => onExecuteHang(p.uuid)}
                  >
                    <Skull className="h-2.5 w-2.5 mr-0.5" />
                    {p.name}
                  </Button>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}
      </div>
    </div>
  );

  function renderGMStartVote() {
    return (
      <div className="border-b border-orange-500/20 bg-orange-950/20 px-3 py-2 shrink-0">
        <div className="flex items-center gap-2">
          <Vote className="h-4 w-4 text-orange-400" />
          <span className="text-xs text-muted-foreground">Ban ngày — Có thể mở bỏ phiếu treo cổ</span>
          <Button
            size="sm"
            className="h-7 text-xs bg-orange-600 hover:bg-orange-500 ml-auto"
            onClick={onStartVote}
          >
            <Vote className="h-3.5 w-3.5 mr-1" />
            Mở bỏ phiếu
          </Button>
        </div>
      </div>
    );
  }

  function renderPendingHangAction() {
    const isMe = pendingHangAction!.uuid === currentUuid;
    const actionLabel =
      pendingHangAction!.action === "hunter-shoot"
        ? "🔫 Thợ săn — Chọn 1 người để bắn theo"
        : "💀 Kẻ báo thù — Chọn 1 người kéo theo";

    if (isMe) {
      return (
        <div className="border-b border-red-500/30 bg-red-950/30 px-3 py-3 shrink-0 space-y-2">
          <div className="text-xs font-semibold text-red-200">{actionLabel}</div>
          <div className="flex flex-wrap gap-1">
            {alivePlayers
              .filter((p) => p.uuid !== currentUuid)
              .map((p) => (
                <button
                  key={p.uuid}
                  onClick={() => onHangFollowUp(p.uuid)}
                  className="px-2 py-1 rounded text-[11px] font-medium bg-red-500/20 text-red-200 border border-red-500/30 hover:bg-red-500/30 cursor-pointer transition-all"
                >
                  {p.name}
                </button>
              ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-[11px] text-muted-foreground"
            onClick={onSkipHangFollowUp}
          >
            Bỏ qua
          </Button>
        </div>
      );
    }

    if (isGameMaster) {
      return (
        <div className="border-b border-red-500/30 bg-red-950/30 px-3 py-3 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-red-300 font-semibold">{actionLabel}</span>
            <span className="text-muted-foreground">
              Chờ {pendingHangAction!.name} chọn mục tiêu...
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className="border-b border-red-500/30 bg-red-950/30 px-3 py-2 shrink-0">
        <div className="flex items-center gap-2 text-xs text-red-300">
          <Skull className="h-3.5 w-3.5" />
          <span>{pendingHangAction!.name} ({pendingHangAction!.roleName}) đang hành động cuối...</span>
        </div>
      </div>
    );
  }
}

const VotingPanel = React.memo(VotingPanelInner);
export default VotingPanel;
