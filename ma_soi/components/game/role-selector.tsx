"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { danLangRoles, soiRoles, soloRoles, getRoleEmoji } from "@/lib/roles";
import { RoleConfig, RoleDefinition } from "@/lib/types";
import { Minus, Plus, Info } from "lucide-react";

interface RoleSelectorProps {
  roleConfigs: RoleConfig[];
  onChange: (configs: RoleConfig[]) => void;
}

function RoleItem({
  role,
  count,
  onIncrement,
  onDecrement,
}: {
  role: RoleDefinition;
  count: number;
  onIncrement: () => void;
  onDecrement: () => void;
}) {
  const [showDesc, setShowDesc] = useState(false);
  const categoryColor =
    role.category === "soi"
      ? "border-red-500/30 bg-red-500/5"
      : role.category === "solo"
      ? "border-purple-500/30 bg-purple-500/5"
      : "border-blue-500/30 bg-blue-500/5";

  const badgeVariant =
    role.category === "soi" ? "wolf" : role.category === "solo" ? "solo" : "village";

  return (
    <div className={`border rounded-lg p-3 ${categoryColor} transition-all duration-200`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-lg">{getRoleEmoji(role.category)}</span>
          <div className="min-w-0">
            <span className="font-medium text-sm block truncate">{role.name}</span>
            <Badge variant={badgeVariant} className="text-[10px] mt-0.5">
              {role.scale}
            </Badge>
          </div>
          <button
            type="button"
            onClick={() => setShowDesc(!showDesc)}
            className="text-muted-foreground hover:text-foreground transition-colors ml-1 cursor-pointer"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-1.5 ml-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7"
            onClick={onDecrement}
            disabled={count === 0}
          >
            <Minus className="h-3 w-3" />
          </Button>
          <span className="w-6 text-center text-sm font-bold">{count}</span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7"
            onClick={onIncrement}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
      </div>
      {showDesc && (
        <p className="text-xs text-muted-foreground mt-2 pl-8">{role.description}</p>
      )}
    </div>
  );
}

export default function RoleSelector({ roleConfigs, onChange }: RoleSelectorProps) {
  const getCount = (roleName: string) => {
    return roleConfigs.find((rc) => rc.role.name === roleName)?.count || 0;
  };

  const setCount = (role: RoleDefinition, count: number) => {
    const existing = roleConfigs.find((rc) => rc.role.name === role.name);
    if (existing) {
      if (count === 0) {
        onChange(roleConfigs.filter((rc) => rc.role.name !== role.name));
      } else {
        onChange(
          roleConfigs.map((rc) => (rc.role.name === role.name ? { ...rc, count } : rc))
        );
      }
    } else if (count > 0) {
      onChange([...roleConfigs, { role, count }]);
    }
  };

  const totalRoles = roleConfigs.reduce((sum, rc) => sum + rc.count, 0);

  const sections = [
    { title: "Phe Dân Làng", emoji: "🛡️", roles: danLangRoles, color: "text-blue-400" },
    { title: "Phe Ma Sói", emoji: "🐺", roles: soiRoles, color: "text-red-400" },
    { title: "Vai Trò Đặc Biệt", emoji: "⚡", roles: soloRoles, color: "text-purple-400" },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-muted-foreground">Tổng vai trò:</span>
        <Badge variant="default" className="text-sm">
          {totalRoles} vai trò
        </Badge>
      </div>
      <ScrollArea className="h-[400px] pr-3">
        <div className="space-y-4">
          {sections.map((section) => (
            <div key={section.title}>
              <h4 className={`text-sm font-semibold mb-2 ${section.color} flex items-center gap-1.5`}>
                <span>{section.emoji}</span>
                {section.title}
              </h4>
              <div className="space-y-1.5">
                {section.roles.map((role) => (
                  <RoleItem
                    key={role.name}
                    role={role}
                    count={getCount(role.name)}
                    onIncrement={() => setCount(role, getCount(role.name) + 1)}
                    onDecrement={() => setCount(role, Math.max(0, getCount(role.name) - 1))}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
