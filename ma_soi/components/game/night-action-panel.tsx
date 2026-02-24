"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { NightAction, RoleDefinition } from "@/lib/types";
import { getRoleEmoji } from "@/lib/roles";
import {
  Check,
  X,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Skull,
  Heart,
  Shield,
  Eye,
  Swords,
  Sparkles,
  ListOrdered,
  Moon,
} from "lucide-react";

interface NightActionPlayer {
  uuid: string;
  name: string;
  isAlive: boolean;
  isGameMaster: boolean;
  role?: RoleDefinition | null;
}

interface NightPhaseStep {
  id: string;
  label: string;
  icon: string;
  instruction: string;
  roleNames: string[];
}

interface NightActionPanelProps {
  isGameMaster: boolean;
  myRole: RoleDefinition | null;
  players: NightActionPlayer[];
  currentUuid: string;
  dayCount: number;
  myNightAction: NightAction | null;
  myRoleState: Record<string, unknown>;
  nightActions?: Record<string, NightAction>;
  allRoleStates?: Record<string, Record<string, unknown>>;
  coupleUuids?: string[] | null;
  killedTonight?: boolean;
  wolfBiteVictim?: { uuid: string; name: string } | null;
  activeStepRoleNames?: string[];
  activeStepId?: string | null;
  nightPhaseOrder?: NightPhaseStep[];
  currentNightStep?: number;
  onSubmitAction: (data: {
    action: string;
    targets: string[];
    extra?: Record<string, unknown>;
  }) => void;
  onCancelAction: () => void;
  onSetNightStep?: (step: number) => void;
}

const WOLF_ROLES = [
  "Ma Sói thường", "Sói đầu đàn", "Sói con", "Sói phù thủy",
  "Sói hóa sói", "Sói thầy đồng", "Sói câm lặng", "Sói ẩn mình",
  "Sói nguyền rủa", "Sói nguyền",
];

const NO_ACTION_ROLES = [
  "Dân làng", "Chàng ngốc", "Già làng", "Sói con", "Kẻ say rượu",
  "Kẻ ăn trộm", "Người hầu gái",
];

interface AbilityDef {
  action: string;
  label: string;
  icon: string;
  description: string;
  targetCount: number;
  canTargetSelf: boolean;
  targetFilter: (p: NightActionPlayer, currentUuid: string) => boolean;
}

function getAbility(
  roleName: string,
  dayCount: number,
  roleState: Record<string, unknown>,
  killedTonight: boolean,
): AbilityDef | null {
  switch (roleName) {
    case "Tiên tri":
      return {
        action: "soi", label: "Soi", icon: "🔮",
        description: "Chọn 1 người để kiểm tra phe",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    case "Bảo vệ":
      return {
        action: "protect", label: "Bảo vệ", icon: "🛡️",
        description: `Chọn 1 người để bảo vệ${roleState?.lastProtectedUuid ? " (không trùng đêm trước)" : ""}`,
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) =>
          p.isAlive && p.uuid !== uuid && !p.isGameMaster &&
          p.uuid !== (roleState?.lastProtectedUuid as string),
      };
    case "Thầy tu":
      return {
        action: "bless", label: "Ban phước", icon: "✝️",
        description: "Chọn 1 người để ban phước bảo vệ",
        targetCount: 1, canTargetSelf: true,
        targetFilter: (p) => p.isAlive && !p.isGameMaster,
      };
    case "Đồ tể": {
      const meat = (roleState?.meatRemaining as number) ?? 6;
      if (meat <= 0) return null;
      return {
        action: "save", label: `Cứu (còn ${meat} thịt)`, icon: "🥩",
        description: "Chọn 1 người để cứu bằng thịt",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    }
    case "Người gác đêm": {
      const blocks = (roleState?.blocksRemaining as number) ?? 3;
      if (blocks <= 0) return null;
      return {
        action: "block", label: `Chặn (còn ${blocks} lần)`, icon: "🏰",
        description: "Chọn 1 người để chặn tấn công",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    }
    case "Thợ săn": {
      if (!killedTonight) return null;
      return {
        action: "shoot", label: "Bắn", icon: "🔫",
        description: "Bạn bị loại! Chọn 1 người để bắn theo",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    }
    case "Kẻ báo thù": {
      if (!killedTonight) return null;
      return {
        action: "revenge", label: "Kéo theo", icon: "💀",
        description: "Bạn bị loại! Chọn 1 người sẽ chết cùng",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    }
    case "Người vũ công":
      return {
        action: "dance", label: "Gián đoạn", icon: "💃",
        description: "Chọn 1 người để gián đoạn hành động đêm nay",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    case "Giám ngục":
      return {
        action: "imprison", label: "Giam giữ", icon: "⛓️",
        description: "Chọn 2 người để giam giữ",
        targetCount: 2, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    case "Kẻ cướp":
      return {
        action: "steal", label: "Cướp khả năng", icon: "🦹",
        description: "Chọn 1 người để cướp khả năng",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    case "Thầy đồng":
      return {
        action: "commune", label: "Giao tiếp linh hồn", icon: "👻",
        description: "Chọn 1 người chết để giao tiếp hoặc hồi sinh",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p) => !p.isAlive && !p.isGameMaster,
      };
    case "Cupid (Thần Tình Yêu)":
      if (dayCount !== 1) return null;
      return {
        action: "pair", label: "Ghép đôi", icon: "💘",
        description: "Chọn 2 người để ghép thành cặp đôi",
        targetCount: 2, canTargetSelf: true,
        targetFilter: (p) => p.isAlive && !p.isGameMaster,
      };
    case "Kẻ thổi sáo": {
      const enchanted = (roleState?.enchantedPlayers as string[]) || [];
      return {
        action: "enchant", label: "Ru ngủ", icon: "🎵",
        description: `Chọn 2 người để ru ngủ (đã ru ${enchanted.length} người)`,
        targetCount: 2, canTargetSelf: false,
        targetFilter: (p, uuid) =>
          p.isAlive && p.uuid !== uuid && !p.isGameMaster && !enchanted.includes(p.uuid),
      };
    }
    case "Sói ẩn mình": {
      const turns = (roleState?.stealthTurns as number) ?? 2;
      if (turns <= 0) return null;
      return {
        action: "stealth", label: `Ẩn mình (còn ${turns} lần)`, icon: "🫥",
        description: "Kích hoạt ẩn mình tránh bị Tiên tri soi đêm nay",
        targetCount: 0, canTargetSelf: false,
        targetFilter: () => false,
      };
    }
    case "Sói phù thủy":
      return {
        action: "disable", label: "Vô hiệu hóa", icon: "🧿",
        description: "Chọn 1 người để vô hiệu hóa khả năng đêm nay",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    case "Sói nguyền rủa":
      return {
        action: "curse", label: "Nguyền rủa", icon: "☠️",
        description: "Chọn 1 người để nguyền rủa, mất khả năng hoạt động",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    case "Sói hóa sói":
      return {
        action: "convert", label: "Hóa sói", icon: "🐺",
        description: "Chọn 1 dân làng để biến thành đồng minh",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    case "Người sói trắng":
      if (dayCount % 2 === 0) return null;
      return {
        action: "wolf-kill-wolf", label: "Giết sói", icon: "⚔️",
        description: "Chọn 1 sói để giết (chỉ đêm lẻ)",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
      };
    case "Người sói hóa hình":
      return {
        action: "disguise", label: "Giả dạng", icon: "🎭",
        description: "Chọn 1 người chết để giả dạng",
        targetCount: 1, canTargetSelf: false,
        targetFilter: (p) => !p.isAlive && !p.isGameMaster,
      };
    default:
      return null;
  }
}

function getWolfAbility(): AbilityDef {
  return {
    action: "wolf-kill", label: "Cắn nạn nhân", icon: "🐺",
    description: "Chọn mục tiêu tấn công đêm nay",
    targetCount: 1, canTargetSelf: false,
    targetFilter: (p, uuid) => p.isAlive && p.uuid !== uuid && !p.isGameMaster,
  };
}

function NightActionPanelInner({
  isGameMaster,
  myRole,
  players,
  currentUuid,
  dayCount,
  myNightAction,
  myRoleState,
  nightActions,
  allRoleStates,
  coupleUuids,
  killedTonight,
  wolfBiteVictim,
  activeStepRoleNames,
  activeStepId,
  nightPhaseOrder,
  currentNightStep,
  onSubmitAction,
  onCancelAction,
  onSetNightStep,
}: NightActionPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [showAllActions, setShowAllActions] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);

  // Phù thủy state
  const [witchHeal, setWitchHeal] = useState(false);
  const [witchKill, setWitchKill] = useState(false);
  const [witchKillTarget, setWitchKillTarget] = useState<string | null>(null);

  if (isGameMaster) {
    return renderGMDashboard();
  }
  return renderPlayerAction();

  function renderActionSummary(na: NightAction) {
    return (
      <span className="text-green-300">
        {na.action === "wolf-kill" && `🐺→${na.targetNames[0]}`}
        {na.action === "soi" && `🔮→${na.targetNames[0]}`}
        {na.action === "protect" && `🛡️→${na.targetNames[0]}`}
        {na.action === "bless" && `✝️→${na.targetNames[0]}`}
        {na.action === "save" && `🥩→${na.targetNames[0]}`}
        {na.action === "block" && `🏰→${na.targetNames[0]}`}
        {na.action === "witch" && (
          <>
            {na.useHealPotion && "💚 cứu"}
            {na.useKillPotion && ` 💀→${na.killTargetName}`}
            {!na.useHealPotion && !na.useKillPotion && "⏭️ không dùng"}
          </>
        )}
        {na.action === "pair" && `💘 ${na.targetNames.join(" ❤️ ")}`}
        {na.action === "enchant" && `🎵→${na.targetNames.join(", ")}`}
        {na.action === "shoot" && `🔫→${na.targetNames[0]}`}
        {na.action === "revenge" && `💀→${na.targetNames[0]}`}
        {na.action === "stealth" && "🫥 ẩn mình"}
        {na.action === "disable" && `🧿→${na.targetNames[0]}`}
        {na.action === "curse" && `☠️→${na.targetNames[0]}`}
        {na.action === "convert" && `🐺→${na.targetNames[0]}`}
        {na.action === "wolf-kill-wolf" && `⚔️→${na.targetNames[0]}`}
        {na.action === "disguise" && `🎭→${na.targetNames[0]}`}
        {na.action === "commune" && `👻→${na.targetNames[0]}`}
        {na.action === "dance" && `💃→${na.targetNames[0]}`}
        {na.action === "imprison" && `⛓️→${na.targetNames.join(", ")}`}
        {na.action === "steal" && `🦹→${na.targetNames[0]}`}
        {na.action === "skip" && "⏭️ bỏ qua"}
      </span>
    );
  }

  function renderResourceBadges(player: NightActionPlayer, rs: Record<string, unknown>) {
    return (
      <>
        {player.role?.name === "Phù thủy" && (
          <span className="text-[9px] text-muted-foreground">
            💚{(rs as Record<string, boolean>).hasHealPotion ? "✓" : "✗"}
            💀{(rs as Record<string, boolean>).hasKillPotion ? "✓" : "✗"}
          </span>
        )}
        {player.role?.name === "Đồ tể" && (
          <span className="text-[9px] text-muted-foreground">
            🥩{(rs as Record<string, number>).meatRemaining ?? 6}
          </span>
        )}
        {player.role?.name === "Người gác đêm" && (
          <span className="text-[9px] text-muted-foreground">
            🏰{(rs as Record<string, number>).blocksRemaining ?? 3}
          </span>
        )}
        {player.role?.name === "Già làng" && (
          <span className="text-[9px] text-muted-foreground">
            ❤️{(rs as Record<string, number>).livesRemaining ?? 2}
          </span>
        )}
        {player.role?.name === "Sói ẩn mình" && (
          <span className="text-[9px] text-muted-foreground">
            🫥{(rs as Record<string, number>).stealthTurns ?? 2}
          </span>
        )}
        {player.role?.name === "Kẻ thổi sáo" && (
          <span className="text-[9px] text-muted-foreground">
            🎵{((rs as Record<string, string[]>).enchantedPlayers || []).length}
          </span>
        )}
      </>
    );
  }

  function getTargetedByMap(): Map<string, { icon: string; label: string }[]> {
    const map = new Map<string, { icon: string; label: string }[]>();
    if (!nightActions) return map;

    const addTarget = (uuid: string, icon: string, label: string) => {
      if (!map.has(uuid)) map.set(uuid, []);
      map.get(uuid)!.push({ icon, label });
    };

    for (const na of Object.values(nightActions)) {
      const actionIcons: Record<string, string> = {
        "wolf-kill": "🐺", soi: "🔮", protect: "🛡️", bless: "✝️",
        save: "🥩", block: "🏰", enchant: "🎵", dance: "💃",
        imprison: "⛓️", steal: "🦹", disable: "🧿", curse: "☠️",
        convert: "🐺", "wolf-kill-wolf": "⚔️", disguise: "🎭",
        commune: "👻", shoot: "🔫", revenge: "💀",
      };
      const icon = actionIcons[na.action] || "❓";

      for (const t of na.targets) {
        addTarget(t, icon, na.playerName);
      }
      if (na.useKillPotion && na.killTarget) {
        addTarget(na.killTarget, "💀", na.playerName);
      }
    }
    return map;
  }

  function playerHasNightAbility(player: NightActionPlayer): boolean {
    if (!player.role || !player.isAlive) return false;
    if (WOLF_ROLES.includes(player.role.name)) return true;
    if (NO_ACTION_ROLES.includes(player.role.name)) return false;
    return true;
  }

  function renderPlayerRow(player: NightActionPlayer, targetedBy?: Map<string, { icon: string; label: string }[]>) {
    const na = nightActions?.[player.uuid];
    const rs = allRoleStates?.[player.uuid] || {};
    const isWolf = player.role && WOLF_ROLES.includes(player.role.name);
    const targets = targetedBy?.get(player.uuid);
    const isCouple = coupleUuids?.includes(player.uuid);

    return (
      <div
        key={player.uuid}
        className={`flex flex-col gap-1 p-2 rounded-lg text-xs ${
          na
            ? "bg-green-500/10 border border-green-500/20"
            : targets && targets.length > 0
            ? "bg-amber-500/8 border border-amber-500/25"
            : "bg-secondary/30 border border-border/50"
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {!player.isAlive && <Skull className="h-3 w-3 text-red-400 shrink-0" />}
            <span className="font-medium truncate">{player.name}</span>
            {player.role && (
              <Badge
                variant={isWolf ? "wolf" : player.role.category === "solo" ? "solo" : "village"}
                className="text-[9px] px-1 py-0 shrink-0"
              >
                {getRoleEmoji(player.role.category)} {player.role.name}
              </Badge>
            )}
            {isCouple && (
              <span className="text-[9px] text-pink-400" title="Cặp đôi">💘</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {renderResourceBadges(player, rs)}
            {na ? (
              <div className="flex items-center gap-1">
                <Check className="h-3 w-3 text-green-400" />
                {renderActionSummary(na)}
                {na.autoResult && (
                  <Badge
                    variant={na.autoResult.includes("SÓI") && !na.autoResult.includes("KHÔNG") ? "wolf" : "village"}
                    className="text-[9px] px-1 py-0"
                  >
                    {na.autoResult}
                  </Badge>
                )}
              </div>
            ) : playerHasNightAbility(player) ? (
              <span className="text-muted-foreground/50">⏳</span>
            ) : (
              <span className="text-muted-foreground/30 text-[9px]">—</span>
            )}
          </div>
        </div>
        {/* Targeted-by indicators */}
        {targets && targets.length > 0 && (
          <div className="flex flex-wrap gap-1 ml-1">
            {targets.map((t, i) => (
              <span key={i} className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/20">
                {t.icon} ← {t.label}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  function renderGMDashboard() {
    const steps = nightPhaseOrder || [];
    const stepIdx = currentNightStep ?? 0;
    const currentStep = steps[stepIdx];
    const actionCount = Object.keys(nightActions || {}).length;
    const playablePlayers = players.filter((p) => !p.isGameMaster);
    const targetedBy = getTargetedByMap();

    const actionablePlayers = playablePlayers.filter(
      (p) => playerHasNightAbility(p) || nightActions?.[p.uuid] || targetedBy.has(p.uuid)
    );

    const relevantPlayers = currentStep
      ? currentStep.roleNames.length > 0
        ? playablePlayers.filter(
            (p) => p.isAlive && p.role && currentStep.roleNames.includes(p.role.name)
          )
        : currentStep.id === "cupid-couple" && coupleUuids
        ? playablePlayers.filter((p) => coupleUuids.includes(p.uuid))
        : []
      : [];

    const stepHasActions = relevantPlayers.some((p) => nightActions?.[p.uuid]);
    const stepAllDone =
      relevantPlayers.length > 0 &&
      relevantPlayers.every((p) => nightActions?.[p.uuid]);

    return (
      <div className="border-b border-purple-500/20 bg-purple-950/30 shrink-0 max-h-[50vh] overflow-y-auto">
        {/* Header */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full px-3 py-2 flex items-center justify-between text-sm font-semibold hover:bg-purple-500/10 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <ListOrdered className="h-4 w-4 text-purple-400" />
            <span>Thứ tự gọi ban đêm</span>
            <Badge variant="secondary" className="text-[10px]">
              {stepIdx + 1}/{steps.length}
            </Badge>
            <Badge variant="secondary" className="text-[10px]">
              {actionCount} hành động
            </Badge>
          </div>
          {collapsed ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronUp className="h-4 w-4" />
          )}
        </button>

        {!collapsed && (
          <div className="px-3 pb-3 space-y-3">
            {/* Step progress bar */}
            <div className="flex gap-0.5">
              {steps.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => onSetNightStep?.(i)}
                  className={`flex-1 h-1.5 rounded-full transition-all cursor-pointer ${
                    i < stepIdx
                      ? "bg-green-500/60"
                      : i === stepIdx
                      ? "bg-purple-400"
                      : "bg-secondary/40"
                  }`}
                  title={`${i + 1}. ${s.label}`}
                />
              ))}
            </div>

            {/* Step navigator (mini) */}
            <div className="flex gap-1 flex-wrap">
              {steps.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => onSetNightStep?.(i)}
                  className={`text-[10px] px-1.5 py-0.5 rounded transition-all cursor-pointer ${
                    i === stepIdx
                      ? "bg-purple-500/40 text-purple-100 border border-purple-400/50 font-semibold"
                      : i < stepIdx
                      ? "bg-green-500/15 text-green-300/80 border border-green-500/20"
                      : "bg-secondary/30 text-muted-foreground/60 border border-transparent hover:bg-secondary/50"
                  }`}
                >
                  {s.icon} {s.label}
                </button>
              ))}
            </div>

            {/* Current step detail */}
            {currentStep && (
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{currentStep.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-purple-100">
                        {currentStep.label}
                      </span>
                      <Badge variant="secondary" className="text-[9px]">
                        Bước {stepIdx + 1}/{steps.length}
                      </Badge>
                      {stepAllDone && relevantPlayers.length > 0 && (
                        <Badge className="text-[9px] bg-green-600/80">
                          <Check className="h-2.5 w-2.5 mr-0.5" />
                          Xong
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {currentStep.instruction}
                    </p>
                  </div>
                </div>

                {/* Relevant players for this step */}
                {relevantPlayers.length > 0 && (
                  <div className="space-y-1">
                    {relevantPlayers.map((p) => (
                      <React.Fragment key={p.uuid}>
                        {renderPlayerRow(p, targetedBy)}
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {currentStep.id === "end-night" && (
                  <div className="text-[11px] text-amber-300/80 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                    Kiểm tra tất cả hành động bên dưới rồi nhấn &quot;Chuyển sang ngày&quot;
                    để áp dụng kết quả.
                  </div>
                )}

                {/* Couple info in cupid-couple step */}
                {currentStep.id === "cupid-couple" && coupleUuids && (
                  <div className="p-2 rounded-lg bg-pink-500/10 border border-pink-500/20 text-xs">
                    <span className="text-pink-300">
                      💘 Cặp đôi:{" "}
                      {players.find((p) => p.uuid === coupleUuids[0])?.name} ❤️{" "}
                      {players.find((p) => p.uuid === coupleUuids[1])?.name}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={stepIdx <= 0}
                onClick={() => onSetNightStep?.(stepIdx - 1)}
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                Trước
              </Button>
              <span className="text-[10px] text-muted-foreground">
                {stepIdx + 1} / {steps.length}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={stepIdx >= steps.length - 1}
                onClick={() => onSetNightStep?.(stepIdx + 1)}
              >
                Tiếp
                <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>

            {/* Collapsible full action list */}
            <div>
              <button
                onClick={() => setShowAllActions(!showAllActions)}
                className="w-full flex items-center gap-2 text-[11px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer py-1"
              >
                <Sparkles className="h-3 w-3 text-purple-400" />
                <span>
                  Tổng quan hành động ({actionCount}/{actionablePlayers.length} có hành động)
                </span>
                {showAllActions ? (
                  <ChevronUp className="h-3 w-3 ml-auto" />
                ) : (
                  <ChevronDown className="h-3 w-3 ml-auto" />
                )}
              </button>

              {showAllActions && (
                <ScrollArea className="max-h-48 mt-1">
                  <div className="space-y-1">
                    {actionablePlayers.map((p) => (
                      <React.Fragment key={p.uuid}>
                        {renderPlayerRow(p, targetedBy)}
                      </React.Fragment>
                    ))}
                  </div>
                  {coupleUuids && (
                    <div className="mt-2 p-2 rounded-lg bg-pink-500/10 border border-pink-500/20 text-xs">
                      <span className="text-pink-300">
                        💘 Cặp đôi:{" "}
                        {players.find((p) => p.uuid === coupleUuids[0])?.name} ❤️{" "}
                        {players.find((p) => p.uuid === coupleUuids[1])?.name}
                      </span>
                    </div>
                  )}
                </ScrollArea>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  function isMyTurn(): boolean {
    if (!myRole) return false;
    if (!activeStepRoleNames || activeStepRoleNames.length === 0) return true;
    if (activeStepRoleNames.includes(myRole.name)) return true;
    // Wolves can act during wolf steps
    if (WOLF_ROLES.includes(myRole.name) && (activeStepId === "wolves" || activeStepId === "special-wolves")) return true;
    return false;
  }

  function renderWaitingTurn() {
    return (
      <div className="border-b border-yellow-500/20 bg-yellow-950/30 px-3 py-3 space-y-2">
        <div className="flex items-center gap-2 text-xs text-yellow-300">
          <Moon className="h-3.5 w-3.5 text-yellow-400" />
          <span>🌙 Chưa đến lượt của bạn — hãy chờ...</span>
        </div>
        {renderCoupleStatus()}
      </div>
    );
  }

  function renderPlayerAction() {
    if (!myRole) return null;
    if (NO_ACTION_ROLES.includes(myRole.name) && !WOLF_ROLES.includes(myRole.name)) {
      return renderNoAction();
    }

    if (myNightAction) return renderSubmitted();

    if (!isMyTurn()) return renderWaitingTurn();

    // Phù thủy has special UI
    if (myRole.name === "Phù thủy") return renderWitchAction();

    // Wolves get wolf-kill + optional extra ability
    const isWolf = WOLF_ROLES.includes(myRole.name);
    const wolfAbility = isWolf ? getWolfAbility() : null;
    const roleAbility = getAbility(myRole.name, dayCount, myRoleState, !!killedTonight);

    // If wolf with no extra ability, just show wolf-kill
    if (isWolf && !roleAbility) {
      return renderGenericAction(wolfAbility!);
    }
    // If wolf with extra ability, show wolf-kill (extra is submitted separately via chat)
    if (isWolf && roleAbility) {
      return renderGenericAction(wolfAbility!, roleAbility);
    }
    // Non-wolf with ability
    if (roleAbility) {
      return renderGenericAction(roleAbility);
    }

    return renderNoAction();
  }

  function renderCoupleStatus() {
    if (!coupleUuids || !coupleUuids.includes(currentUuid)) return null;
    const partnerUuid = coupleUuids.find((u) => u !== currentUuid);
    const partner = players.find((p) => p.uuid === partnerUuid);
    if (!partner) return null;

    return (
      <div className="flex items-center gap-2 p-2 rounded-lg bg-pink-500/10 border border-pink-500/20 text-xs">
        <span className="text-pink-400">💘</span>
        <span className="text-pink-300">
          Cặp đôi với <span className="font-semibold">{partner.name}</span>
          {" "}— nếu một người chết, người kia cũng sẽ chết theo
        </span>
      </div>
    );
  }

  function renderNoAction() {
    return (
      <div className="border-b border-purple-500/20 bg-purple-950/30 px-3 py-3 space-y-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-purple-400" />
          <span>Ban đêm - Chờ trời sáng...</span>
        </div>
        {renderCoupleStatus()}
      </div>
    );
  }

  function renderSubmitted() {
    return (
      <div className="border-b border-green-500/20 bg-green-950/30 px-3 py-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs">
            <Check className="h-3.5 w-3.5 text-green-400" />
            <span className="text-green-300 font-medium">Đã gửi hành động!</span>
            <span className="text-muted-foreground">
              {myNightAction?.action === "wolf-kill" && `🐺 Cắn → ${myNightAction.targetNames[0]}`}
              {myNightAction?.action === "soi" && (
                <>
                  🔮 Soi → {myNightAction.targetNames[0]}
                  {myNightAction.autoResult && (
                    <span className={`ml-1 font-semibold ${myNightAction.autoResult.includes("SÓI") && !myNightAction.autoResult.includes("KHÔNG") ? "text-red-400" : "text-green-400"}`}>
                      [{myNightAction.autoResult}]
                    </span>
                  )}
                </>
              )}
              {myNightAction?.action === "protect" && `🛡️ Bảo vệ → ${myNightAction.targetNames[0]}`}
              {myNightAction?.action === "witch" && "🧙 Phù thủy đã quyết định"}
              {myNightAction?.action === "pair" && `💘 Ghép đôi → ${myNightAction.targetNames.join(" ❤️ ")}`}
              {myNightAction?.action === "enchant" && `🎵 Ru ngủ → ${myNightAction.targetNames.join(", ")}`}
              {myNightAction?.action === "stealth" && "🫥 Ẩn mình"}
              {!["wolf-kill", "soi", "protect", "witch", "pair", "enchant", "stealth"].includes(myNightAction?.action || "") &&
                `${myNightAction?.targetNames.join(", ") || "Đã gửi"}`}
            </span>
          </div>
          {isGameMaster && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-[11px] text-red-400 hover:text-red-300"
              onClick={onCancelAction}
            >
              <X className="h-3 w-3 mr-1" />
              Huỷ
            </Button>
          )}
        </div>
        {renderCoupleStatus()}
      </div>
    );
  }

  function renderGenericAction(primaryAbility: AbilityDef, secondaryAbility?: AbilityDef) {
    const ability = primaryAbility;
    const eligible = players.filter((p) => ability.targetFilter(p, currentUuid));

    const handleSubmit = () => {
      if (ability.targetCount === 0) {
        onSubmitAction({ action: ability.action, targets: [] });
        return;
      }
      if (selectedTargets.length === ability.targetCount) {
        onSubmitAction({ action: ability.action, targets: selectedTargets });
        setSelectedTargets([]);
      }
    };

    const toggleTarget = (uuid: string) => {
      setSelectedTargets((prev) => {
        if (prev.includes(uuid)) return prev.filter((u) => u !== uuid);
        if (prev.length >= ability.targetCount) {
          return [...prev.slice(1), uuid];
        }
        return [...prev, uuid];
      });
    };

    return (
      <div className="border-b border-purple-500/20 bg-purple-950/30 px-3 py-3 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">{ability.icon}</span>
          <div>
            <span className="text-xs font-semibold text-purple-200">{ability.label}</span>
            <p className="text-[10px] text-muted-foreground">{ability.description}</p>
          </div>
        </div>

        {ability.targetCount > 0 && (
          <div className="flex flex-wrap gap-1">
            {eligible.map((p) => (
              <button
                key={p.uuid}
                onClick={() => toggleTarget(p.uuid)}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-all cursor-pointer ${
                  selectedTargets.includes(p.uuid)
                    ? "bg-purple-500/40 text-purple-100 border border-purple-400/50 ring-1 ring-purple-400/30"
                    : "bg-secondary/50 text-muted-foreground hover:bg-secondary/80 border border-transparent"
                }`}
              >
                {p.name}
              </button>
            ))}
            {eligible.length === 0 && (
              <span className="text-[10px] text-muted-foreground">Không có mục tiêu hợp lệ</span>
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="h-7 text-xs bg-purple-600 hover:bg-purple-500"
            disabled={ability.targetCount > 0 && selectedTargets.length !== ability.targetCount}
            onClick={handleSubmit}
          >
            <Check className="h-3 w-3 mr-1" />
            {ability.label}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-muted-foreground"
            onClick={() => onSubmitAction({ action: "skip", targets: [] })}
          >
            Bỏ qua
          </Button>
          {selectedTargets.length > 0 && ability.targetCount > 0 && (
            <span className="text-[10px] text-purple-300 ml-auto">
              {selectedTargets.length}/{ability.targetCount} đã chọn
            </span>
          )}
        </div>

        {secondaryAbility && (
          <div className="mt-2 pt-2 border-t border-purple-500/10 text-[10px] text-muted-foreground">
            💡 Khả năng phụ ({secondaryAbility.icon} {secondaryAbility.label}): gửi qua chat riêng với Quản trò
          </div>
        )}
        {renderCoupleStatus()}
      </div>
    );
  }

  function renderWitchAction() {
    const rs = myRoleState || {};
    const hasHeal = rs.hasHealPotion as boolean;
    const hasKill = rs.hasKillPotion as boolean;
    const alivePlayers = players.filter(
      (p) => p.isAlive && p.uuid !== currentUuid && !p.isGameMaster
    );

    const handleSubmit = () => {
      onSubmitAction({
        action: "witch",
        targets: [],
        extra: {
          useHealPotion: witchHeal,
          useKillPotion: witchKill,
          killTarget: witchKillTarget,
        },
      });
    };

    return (
      <div className="border-b border-purple-500/20 bg-purple-950/30 px-3 py-3 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">🧙</span>
          <div>
            <span className="text-xs font-semibold text-purple-200">Phù thủy</span>
            <p className="text-[10px] text-muted-foreground">Quyết định sử dụng thuốc</p>
          </div>
        </div>

        {/* Wolf bite victim info */}
        {wolfBiteVictim ? (
          <div className="p-2 rounded-lg bg-red-500/15 border border-red-500/25 text-xs">
            <span className="text-red-300">
              🐺 Đêm nay có người bị Sói cắn!
            </span>
          </div>
        ) : (
          <div className="p-2 rounded-lg bg-green-500/10 border border-green-500/20 text-xs">
            <span className="text-green-300">
              🛡️ Đêm nay không có ai bị cắn (đã được bảo vệ hoặc chưa có ai bị cắn).
            </span>
          </div>
        )}

        <div className="space-y-2">
          {/* Heal potion */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => hasHeal && setWitchHeal(!witchHeal)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] transition-all cursor-pointer ${
                !hasHeal
                  ? "opacity-30 cursor-not-allowed bg-secondary/30"
                  : witchHeal
                  ? "bg-green-500/30 text-green-200 border border-green-500/40"
                  : "bg-secondary/50 text-muted-foreground hover:bg-secondary/80"
              }`}
              disabled={!hasHeal}
            >
              <Heart className="h-3 w-3" />
              Thuốc cứu {hasHeal ? "✓" : "✗"}
            </button>
            {witchHeal && (
              <span className="text-[10px] text-green-300">
                Cứu người bị Sói cắn đêm nay
              </span>
            )}
          </div>

          {/* Kill potion */}
          <div className="space-y-1">
            <button
              onClick={() => hasKill && setWitchKill(!witchKill)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] transition-all cursor-pointer ${
                !hasKill
                  ? "opacity-30 cursor-not-allowed bg-secondary/30"
                  : witchKill
                  ? "bg-red-500/30 text-red-200 border border-red-500/40"
                  : "bg-secondary/50 text-muted-foreground hover:bg-secondary/80"
              }`}
              disabled={!hasKill}
            >
              <Skull className="h-3 w-3" />
              Thuốc giết {hasKill ? "✓" : "✗"}
            </button>
            {witchKill && (
              <div className="flex flex-wrap gap-1 ml-2">
                {alivePlayers.map((p) => (
                  <button
                    key={p.uuid}
                    onClick={() => setWitchKillTarget(p.uuid)}
                    className={`px-2 py-0.5 rounded text-[10px] cursor-pointer ${
                      witchKillTarget === p.uuid
                        ? "bg-red-500/40 text-red-100 border border-red-400/50"
                        : "bg-secondary/50 text-muted-foreground hover:bg-secondary/80"
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="h-7 text-xs bg-purple-600 hover:bg-purple-500"
            onClick={handleSubmit}
            disabled={witchKill && !witchKillTarget}
          >
            <Check className="h-3 w-3 mr-1" />
            Xác nhận
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-muted-foreground"
            onClick={() => {
              setWitchHeal(false);
              setWitchKill(false);
              setWitchKillTarget(null);
              onSubmitAction({ action: "witch", targets: [], extra: {} });
            }}
          >
            Không dùng thuốc
          </Button>
        </div>
        {renderCoupleStatus()}
      </div>
    );
  }
}

const NightActionPanel = React.memo(NightActionPanelInner);
export default NightActionPanel;
