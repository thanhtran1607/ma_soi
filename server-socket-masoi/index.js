require("dotenv").config()
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { v4: uuidv4 } = require("uuid");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

const rooms = new Map();

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const WOLF_ROLE_NAMES = [
  "Ma Sói thường", "Sói đầu đàn", "Sói con", "Sói phù thủy",
  "Sói hóa sói", "Sói thầy đồng", "Sói câm lặng", "Sói ẩn mình",
  "Sói nguyền rủa", "Sói nguyền",
];

function generateNightPhaseOrder(room) {
  const steps = [];
  // Include ALL playable players (dead or alive) so roles stay hidden
  const allPlayable = room.players.filter((p) => !p.isGameMaster);
  const hasRole = (name) => allPlayable.some((p) => p.role && p.role.name === name);
  const allWolves = [...WOLF_ROLE_NAMES, "Người sói trắng"];

  // 1. Sói đầu đàn / Sói con (nếu có) — gọi riêng trước
  const specialWolves = allPlayable.filter(
    (p) => p.role && ["Sói đầu đàn", "Sói con"].includes(p.role.name)
  );
  if (specialWolves.length > 0) {
    steps.push({
      id: "special-wolves",
      label: "Sói đặc biệt",
      icon: "🐺",
      instruction:
        "Gọi Sói đầu đàn / Sói con thức dậy trước để các Sói khác nhận biết thủ lĩnh.",
      roleNames: ["Sói đầu đàn", "Sói con"],
    });
  }

  // 2. Tất cả Sói — cùng cắn nạn nhân
  const wolves = allPlayable.filter((p) => p.role && allWolves.includes(p.role.name));
  if (wolves.length > 0) {
    steps.push({
      id: "wolves",
      label: "Phe Sói",
      icon: "🐺",
      instruction:
        "Gọi tất cả Sói thức dậy và cùng thống nhất cắn 1 nạn nhân.",
      roleNames: allWolves,
    });
  }

  // 3. Bảo vệ
  if (hasRole("Bảo vệ")) {
    steps.push({
      id: "guard",
      label: "Bảo vệ",
      icon: "🛡️",
      instruction:
        "Gọi Bảo vệ thức dậy và chọn 1 người bảo vệ. Nếu trùng người bị cắn thì đêm nay không ai chết.",
      roleNames: ["Bảo vệ"],
    });
  }

  // 4. Phù thủy
  if (hasRole("Phù thủy")) {
    steps.push({
      id: "witch",
      label: "Phù thủy",
      icon: "🧙",
      instruction:
        "Thông báo cho Phù thủy ai bị cắn (nếu đã được bảo vệ → ra hiệu không có ai chết). Phù thủy quyết định dùng thuốc cứu / thuốc giết.",
      roleNames: ["Phù thủy"],
    });
  }

  // 5. Sói nguyền (Kẻ bị nguyền)
  if (hasRole("Sói nguyền")) {
    steps.push({
      id: "cursed",
      label: "Sói nguyền (Kẻ bị nguyền)",
      icon: "🌑",
      instruction:
        "Nếu Sói nguyền bị cắn đêm nay, họ không chết mà trở thành Ma Sói và gia nhập phe Sói.",
      roleNames: ["Sói nguyền"],
    });
  }

  // 6. Tiên tri
  if (hasRole("Tiên tri")) {
    steps.push({
      id: "seer",
      label: "Tiên tri",
      icon: "🔮",
      instruction:
        "Gọi Tiên tri thức dậy và chỉ vào 1 người muốn soi. Quản trò ra hiệu Sói / Không phải Sói.",
      roleNames: ["Tiên tri"],
    });
  }

  // 7. Các chức năng khác (theo thứ tự hợp lý)
  const otherRoles = [
    { name: "Thầy tu", icon: "✝️", instruction: "Gọi Thầy tu thức dậy và chọn 1 người để ban phước bảo vệ." },
    { name: "Đồ tể", icon: "🥩", instruction: "Gọi Đồ tể thức dậy và chọn người để cứu bằng thịt." },
    { name: "Người gác đêm", icon: "🏰", instruction: "Gọi Người gác đêm thức dậy và chọn người chặn tấn công." },
    { name: "Kẻ thổi sáo", icon: "🎵", instruction: "Gọi Kẻ thổi sáo thức dậy và chọn 2 người để ru ngủ." },
    { name: "Người vũ công", icon: "💃", instruction: "Gọi Người vũ công thức dậy và chọn 1 người gián đoạn." },
    { name: "Giám ngục", icon: "⛓️", instruction: "Gọi Giám ngục thức dậy và chọn 2 người giam giữ." },
    { name: "Kẻ cướp", icon: "🦹", instruction: "Gọi Kẻ cướp thức dậy và chọn 1 người cướp khả năng." },
    { name: "Thầy đồng", icon: "👻", instruction: "Gọi Thầy đồng thức dậy để giao tiếp với linh hồn hoặc hồi sinh." },
    { name: "Sói phù thủy", icon: "🧿", instruction: "Gọi Sói phù thủy thức dậy và chọn 1 người vô hiệu hóa khả năng." },
    { name: "Sói nguyền rủa", icon: "☠️", instruction: "Gọi Sói nguyền rủa thức dậy và chọn 1 người nguyền rủa." },
    { name: "Sói hóa sói", icon: "🐺", instruction: "Gọi Sói hóa sói thức dậy và chọn 1 dân làng để hóa sói." },
    { name: "Sói ẩn mình", icon: "🫥", instruction: "Gọi Sói ẩn mình thức dậy và quyết định có ẩn mình đêm nay không." },
    { name: "Người sói trắng", icon: "⚔️", instruction: "Gọi Người sói trắng thức dậy (chỉ đêm lẻ) và chọn 1 sói để giết." },
    { name: "Người sói hóa hình", icon: "🎭", instruction: "Gọi Người sói hóa hình thức dậy và chọn 1 người chết giả dạng." },
    { name: "Thợ săn", icon: "🔫", instruction: "Nếu Thợ săn bị loại đêm nay, gọi thức dậy để chọn 1 người bắn theo." },
    { name: "Kẻ báo thù", icon: "💀", instruction: "Nếu Kẻ báo thù bị loại đêm nay, gọi thức dậy để chọn 1 người kéo theo." },
  ];

  for (const r of otherRoles) {
    if (hasRole(r.name)) {
      steps.push({
        id: `role-${r.name}`,
        label: r.name,
        icon: r.icon,
        instruction: r.instruction,
        roleNames: [r.name],
      });
    }
  }

  // 8. Cupid (chỉ đêm đầu tiên)
  if (room.dayCount === 1 && hasRole("Cupid (Thần Tình Yêu)")) {
    steps.push({
      id: "cupid",
      label: "Cupid (Thần Tình Yêu)",
      icon: "💘",
      instruction:
        "Gọi Cupid thức dậy và chọn 2 người ghép thành cặp đôi.",
      roleNames: ["Cupid (Thần Tình Yêu)"],
    });
    steps.push({
      id: "cupid-couple",
      label: "Cặp đôi thức dậy",
      icon: "❤️",
      instruction:
        "Gọi cặp đôi vừa được ghép thức dậy để nhận biết nhau và trao đổi.",
      roleNames: [],
    });
  }

  // Bước cuối: Kết thúc đêm
  steps.push({
    id: "end-night",
    label: "Kết thúc đêm",
    icon: "🌅",
    instruction: "Tất cả đã xong. Kiểm tra kết quả đêm và chuyển sang ngày.",
    roleNames: [],
  });

  return steps;
}

function initRoleState(roleName) {
  switch (roleName) {
    case "Bảo vệ": return { lastProtectedUuid: null };
    case "Người gác đêm": return { blocksRemaining: 3 };
    case "Đồ tể": return { meatRemaining: 6 };
    case "Phù thủy": return { hasHealPotion: true, hasKillPotion: true };
    case "Già làng": return { livesRemaining: 2 };
    case "Cupid (Thần Tình Yêu)": return {};
    case "Kẻ thổi sáo": return { enchantedPlayers: [] };
    case "Thợ săn": return { canShoot: true };
    case "Sói ẩn mình": return { stealthTurns: 2 };
    case "Người sói trắng": return {};
    case "Sói nguyền": return { converted: false };
    case "Kẻ báo thù": return { canRevenge: true };
    default: return {};
  }
}

// ──────── WIN CONDITION CHECK ────────
function checkWinCondition(room) {
  if (room.status !== "playing") return null;

  const alive = room.players.filter((p) => p.isAlive && !p.isGameMaster && p.role);
  if (alive.length === 0) return { winner: "draw", text: "Không còn ai sống sót! Hoà." };

  const allWolves = [...WOLF_ROLE_NAMES, "Người sói trắng"];
  const wolfAlive = alive.filter((p) => allWolves.includes(p.role.name));
  const nonWolfAlive = alive.filter((p) => !allWolves.includes(p.role.name));

  // Solo: Cặp đôi khác phe (1 sói + 1 dân trong couple) — thắng khi chỉ còn 2 người này
  if (room.coupleUuids && room.coupleUuids.length === 2) {
    const c1 = alive.find((p) => p.uuid === room.coupleUuids[0]);
    const c2 = alive.find((p) => p.uuid === room.coupleUuids[1]);
    if (c1 && c2) {
      const c1Wolf = allWolves.includes(c1.role.name);
      const c2Wolf = allWolves.includes(c2.role.name);
      const isCrossFaction = (c1Wolf && !c2Wolf) || (!c1Wolf && c2Wolf);
      if (isCrossFaction && alive.length === 2) {
        return {
          winner: "couple",
          text: `💘 Cặp đôi khác phe ${c1.name} & ${c2.name} chiến thắng! Tình yêu vượt qua tất cả!`,
        };
      }
    }
  }

  // Solo: Người sói trắng — thắng khi là người sống sót duy nhất
  const whitewolf = alive.find((p) => p.role.name === "Người sói trắng");
  if (whitewolf && alive.length === 1) {
    return {
      winner: "Người sói trắng",
      text: `⚔️ ${whitewolf.name} (Người sói trắng) là kẻ sống sót cuối cùng!`,
    };
  }

  // Solo: Kẻ thổi sáo — thắng khi tất cả người sống (trừ bản thân) đều bị thôi miên
  const piper = alive.find((p) => p.role.name === "Kẻ thổi sáo");
  if (piper) {
    const rs = room.roleStates[piper.uuid] || {};
    const enchanted = rs.enchantedPlayers || [];
    const others = alive.filter((p) => p.uuid !== piper.uuid);
    if (others.length > 0 && others.every((p) => enchanted.includes(p.uuid))) {
      return {
        winner: "Kẻ thổi sáo",
        text: `🎵 ${piper.name} (Kẻ thổi sáo) đã thôi miên tất cả! Chiến thắng!`,
      };
    }
  }

  // Sói thắng: số sói >= số dân (không tính solo riêng vì sói trắng đi với sói)
  if (wolfAlive.length > 0 && wolfAlive.length >= nonWolfAlive.length) {
    return {
      winner: "wolf",
      text: `🐺 Phe Sói chiến thắng! (${wolfAlive.length} sói ≥ ${nonWolfAlive.length} dân)`,
    };
  }

  // Dân thắng: hết sói
  if (wolfAlive.length === 0) {
    return {
      winner: "village",
      text: `🏠 Phe Dân chiến thắng! Tất cả Sói đã bị tiêu diệt!`,
    };
  }

  return null;
}

function endGameAuto(room, roomCode, result) {
  room.status = "finished";
  addSystemMessage(room, `🏆 ${result.text}`);

  room.players.forEach((player) => {
    if (player.socketId) {
      io.to(player.socketId).emit("game-ended", {
        winner: result.winner,
        winText: result.text,
        players: room.players.map((p) => ({
          uuid: p.uuid,
          name: p.name,
          role: p.role,
          isAlive: p.isAlive,
          isGameMaster: p.isGameMaster,
        })),
      });
    }
  });

  broadcastRoomState(roomCode, true);
}

function sanitizeRoom(room) {
  return {
    id: room.id,
    name: room.name,
    code: room.code,
    hostUuid: room.hostUuid,
    gameMasterUuid: room.gameMasterUuid,
    players: room.players.map((p) => ({
      uuid: p.uuid,
      name: p.name,
      isAlive: p.isAlive,
      isGameMaster: p.isGameMaster,
      isHost: p.isHost,
      isConnected: p.isConnected,
      hasRole: !!p.role,
    })),
    roleConfigs: room.roleConfigs,
    status: room.status,
    currentPhase: room.currentPhase,
    dayCount: room.dayCount,
    totalPlayers: room.players.length,
    totalRoles: room.roleConfigs.reduce((sum, rc) => sum + rc.count, 0),
    votingActive: room.votingActive || false,
    votes: room.votes || {},
    cannotVote: room.cannotVote || [],
    pendingHangAction: room.pendingHangAction || null,
  };
}

function sanitizeRoomForGM(room) {
  return {
    id: room.id,
    name: room.name,
    code: room.code,
    hostUuid: room.hostUuid,
    gameMasterUuid: room.gameMasterUuid,
    players: room.players.map((p) => ({
      uuid: p.uuid,
      name: p.name,
      isAlive: p.isAlive,
      isGameMaster: p.isGameMaster,
      isHost: p.isHost,
      isConnected: p.isConnected,
      hasRole: !!p.role,
      role: p.role,
      pendingDeath: room.pendingDeaths.includes(p.uuid),
      pendingRevive: room.pendingRevives.includes(p.uuid),
    })),
    roleConfigs: room.roleConfigs,
    status: room.status,
    currentPhase: room.currentPhase,
    dayCount: room.dayCount,
    totalPlayers: room.players.length,
    totalRoles: room.roleConfigs.reduce((sum, rc) => sum + rc.count, 0),
    pendingDeaths: room.pendingDeaths,
    pendingRevives: room.pendingRevives,
    nightActions: room.nightActions,
    allRoleStates: room.roleStates,
    coupleUuids: room.coupleUuids,
    nightPhaseOrder: room.nightPhaseOrder || [],
    currentNightStep: room.currentNightStep ?? 0,
    votingActive: room.votingActive || false,
    votes: room.votes || {},
    cannotVote: room.cannotVote || [],
    pendingHangAction: room.pendingHangAction || null,
  };
}

const broadcastTimers = new Map();
function broadcastRoomState(roomCode, immediate) {
  if (immediate) {
    if (broadcastTimers.has(roomCode)) {
      clearTimeout(broadcastTimers.get(roomCode));
      broadcastTimers.delete(roomCode);
    }
    _doBroadcast(roomCode);
    return;
  }
  if (broadcastTimers.has(roomCode)) return;
  broadcastTimers.set(roomCode, setTimeout(() => {
    broadcastTimers.delete(roomCode);
    _doBroadcast(roomCode);
  }, 50));
}

function _doBroadcast(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const gmState = sanitizeRoomForGM(room);
  const baseState = sanitizeRoom(room);

  room.players.forEach((p) => {
    if (!p.socketId || !p.isConnected) return;
    if (p.isGameMaster) {
      io.to(p.socketId).emit("room-state", gmState);
    } else {
      const playerState = {
        ...baseState,
        myRoleState: room.roleStates[p.uuid] || {},
        myNightAction: room.nightActions[p.uuid] || null,
        coupleUuids: room.coupleUuids && room.coupleUuids.includes(p.uuid) ? room.coupleUuids : null,
      };
      // Phù thủy: show who was bitten ONLY when it's the Witch's step
      if (p.role && p.role.name === "Phù thủy" && room.currentPhase === "night") {
        const steps = room.nightPhaseOrder || [];
        const stepIdx = room.currentNightStep ?? 0;
        const currentStep = steps[stepIdx];
        const isWitchStep = currentStep && currentStep.id === "witch";
        if (isWitchStep) {
          const wolfTarget = room.wolfKillTarget;
          const isStillBitten = wolfTarget && room.pendingDeaths.includes(wolfTarget);
          const bittenPlayer = isStillBitten ? room.players.find((pl) => pl.uuid === wolfTarget) : null;
          playerState.wolfBiteVictim = bittenPlayer
            ? { uuid: bittenPlayer.uuid, name: bittenPlayer.name }
            : null;
        } else {
          playerState.wolfBiteVictim = null;
        }
      }
      // Send active step role names so frontend knows when it's this player's turn
      if (room.currentPhase === "night") {
        const steps = room.nightPhaseOrder || [];
        const stepIdx = room.currentNightStep ?? 0;
        const currentStep = steps[stepIdx];
        playerState.activeStepRoleNames = currentStep ? (currentStep.roleNames || []) : [];
        playerState.activeStepId = currentStep ? currentStep.id : null;
      }
      io.to(p.socketId).emit("room-state", playerState);
    }
  });
}

function addSystemMessage(room, text) {
  const msg = {
    id: uuidv4(),
    senderUuid: "system",
    senderName: "Hệ thống",
    text,
    timestamp: Date.now(),
    channel: "system",
  };
  room.messages.push(msg);
  io.to(room.code).emit("chat-message", msg);
}

function addGMOnlySystemMessage(room, text) {
  const msg = {
    id: uuidv4(),
    senderUuid: "system",
    senderName: "Hệ thống",
    text,
    timestamp: Date.now(),
    channel: "system-gm",
  };
  room.messages.push(msg);
  const gm = room.players.find((p) => p.isGameMaster);
  if (gm && gm.socketId && gm.isConnected) {
    io.to(gm.socketId).emit("chat-message", msg);
  }
}

function notifyGMState(room) {
  const gm = room.players.find((p) => p.isGameMaster);
  if (gm && gm.socketId && gm.isConnected) {
    io.to(gm.socketId).emit("room-state", sanitizeRoomForGM(room));
  }
}

io.on("connection", (socket) => {
  let currentRoom = null;
  let currentUuid = null;

  socket.on("create-room", (data, callback) => {
    const { roomName, roleConfigs, hostName, hostUuid, gameMasterUuid } = data;

    let code;
    do {
      code = generateRoomCode();
    } while (rooms.has(code));

    const isHostGM = gameMasterUuid === hostUuid;

    const room = {
      id: uuidv4(),
      name: roomName,
      code,
      hostUuid,
      gameMasterUuid: gameMasterUuid || null,
      players: [
        {
          uuid: hostUuid,
          name: hostName,
          role: null,
          isAlive: true,
          isGameMaster: isHostGM,
          isHost: true,
          isConnected: true,
          socketId: socket.id,
        },
      ],
      roleConfigs,
      status: "waiting",
      messages: [],
      currentPhase: "day",
      dayCount: 0,
      pendingDeaths: [],
      pendingRevives: [],
      roleStates: {},
      nightActions: {},
      coupleUuids: null,
      nightPhaseOrder: [],
      currentNightStep: 0,
      votingActive: false,
      votes: {},
      cannotVote: [],
      pendingHangAction: null,
      wolfKillTarget: null,
    };

    rooms.set(code, room);
    socket.join(code);
    currentRoom = code;
    currentUuid = hostUuid;

    addSystemMessage(room, `${hostName} đã tạo phòng.`);
    callback({ success: true, roomCode: code, room: sanitizeRoom(room) });
  });

  socket.on("join-room", (data, callback) => {
    const { roomCode, playerName, playerUuid } = data;
    const room = rooms.get(roomCode);

    if (!room) {
      return callback({ success: false, error: "Không tìm thấy phòng." });
    }

    const existingPlayer = room.players.find((p) => p.uuid === playerUuid);
    if (existingPlayer) {
      existingPlayer.name = playerName;
      existingPlayer.isConnected = true;
      existingPlayer.socketId = socket.id;
      socket.join(roomCode);
      currentRoom = roomCode;
      currentUuid = playerUuid;

      addSystemMessage(room, `${playerName} đã kết nối lại.`);
      broadcastRoomState(roomCode);

      return callback({
        success: true,
        roomCode,
        room: existingPlayer.isGameMaster
          ? sanitizeRoomForGM(room)
          : {
              ...sanitizeRoom(room),
              myRoleState: room.roleStates[playerUuid] || {},
              myNightAction: room.nightActions[playerUuid] || null,
              coupleUuids: room.coupleUuids && room.coupleUuids.includes(playerUuid) ? room.coupleUuids : null,
            },
        yourRole: existingPlayer.role,
        reconnected: true,
        killedTonight: room.currentPhase === "night" && room.pendingDeaths.includes(playerUuid),
      });
    }

    if (room.status !== "waiting") {
      return callback({ success: false, error: "Trò chơi đã bắt đầu." });
    }

    const player = {
      uuid: playerUuid,
      name: playerName,
      role: null,
      isAlive: true,
      isGameMaster: false,
      isHost: false,
      isConnected: true,
      socketId: socket.id,
    };

    room.players.push(player);
    socket.join(roomCode);
    currentRoom = roomCode;
    currentUuid = playerUuid;

    addSystemMessage(room, `${playerName} đã tham gia phòng.`);
    broadcastRoomState(roomCode);
    callback({ success: true, roomCode, room: sanitizeRoom(room) });
  });

  socket.on("set-game-master", (data) => {
    const { roomCode, targetUuid, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || room.hostUuid !== requesterUuid) return;
    if (room.status !== "waiting") return;

    room.players.forEach((p) => {
      p.isGameMaster = p.uuid === targetUuid;
    });
    room.gameMasterUuid = targetUuid;

    const gmPlayer = room.players.find((p) => p.uuid === targetUuid);
    addSystemMessage(room, `${gmPlayer?.name || "???"} đã được chỉ định làm Quản trò.`);
    broadcastRoomState(roomCode);
  });

  socket.on("update-role-configs", (data) => {
    const { roomCode, roleConfigs, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || room.hostUuid !== requesterUuid) return;
    if (room.status !== "waiting") return;

    room.roleConfigs = roleConfigs;
    broadcastRoomState(roomCode);
  });

  socket.on("start-game", (data, callback) => {
    const { roomCode, requesterUuid } = data;
    const room = rooms.get(roomCode);

    if (!room) return callback({ success: false, error: "Phòng không tồn tại." });
    if (room.hostUuid !== requesterUuid)
      return callback({ success: false, error: "Chỉ chủ phòng mới có thể bắt đầu." });

    const playablePlayers = room.players.filter((p) => !p.isGameMaster);
    const totalRoles = room.roleConfigs.reduce((sum, rc) => sum + rc.count, 0);

    if (playablePlayers.length < totalRoles) {
      return callback({
        success: false,
        error: `Cần ít nhất ${totalRoles} người chơi (không tính quản trò). Hiện có ${playablePlayers.length}.`,
      });
    }
    if (playablePlayers.length > totalRoles) {
      return callback({
        success: false,
        error: `Có ${playablePlayers.length} người chơi nhưng chỉ ${totalRoles} vai trò. Hãy thêm vai trò hoặc bớt người.`,
      });
    }

    const rolePool = [];
    for (const rc of room.roleConfigs) {
      for (let i = 0; i < rc.count; i++) {
        rolePool.push(rc.role);
      }
    }

    const shuffledRoles = shuffleArray(rolePool);
    playablePlayers.forEach((player, idx) => {
      player.role = shuffledRoles[idx];
    });

    room.roleStates = {};
    playablePlayers.forEach((player) => {
      room.roleStates[player.uuid] = initRoleState(player.role.name);
    });

    room.status = "playing";
    room.currentPhase = "night";
    room.dayCount = 1;
    room.pendingDeaths = [];
    room.pendingRevives = [];
    room.nightActions = {};
    room.coupleUuids = null;
    room.wolfKillTarget = null;
    room.votingActive = false;
    room.votes = {};
    room.cannotVote = [];
    room.pendingHangAction = null;
    room.nightPhaseOrder = generateNightPhaseOrder(room);
    room.currentNightStep = 0;

    addSystemMessage(room, "Trò chơi bắt đầu! Đêm đầu tiên buông xuống...");

    room.players.forEach((player) => {
      if (player.socketId) {
        io.to(player.socketId).emit("your-role", player.role);
      }
    });

    broadcastRoomState(roomCode, true);
    callback({ success: true });
  });

  // ──────── NIGHT ACTION SUBMISSION ────────
  socket.on("submit-night-action", (data, callback) => {
    const { roomCode, playerUuid, action, targets, extra } = data;
    const room = rooms.get(roomCode);
    if (!room || room.currentPhase !== "night" || room.status !== "playing") {
      return callback?.({ success: false, error: "Không thể hành động lúc này." });
    }

    const player = room.players.find((p) => p.uuid === playerUuid);
    if (!player || !player.role || player.isGameMaster) {
      return callback?.({ success: false, error: "Người chơi không hợp lệ." });
    }

    // Check if it's this role's turn based on current night step
    const steps = room.nightPhaseOrder || [];
    const stepIdx = room.currentNightStep ?? 0;
    const currentStep = steps[stepIdx];
    if (currentStep && currentStep.roleNames && currentStep.roleNames.length > 0) {
      const isWolfAction = action === "wolf-kill";
      const isWolfRole = WOLF_ROLE_NAMES.includes(player.role.name) || player.role.name === "Người sói trắng";
      const roleMatch = currentStep.roleNames.includes(player.role.name);
      // Wolves can act during any wolf-related step
      const wolfStepIds = ["special-wolves", "wolves"];
      const isWolfStep = wolfStepIds.includes(currentStep.id);
      if (!(roleMatch || (isWolfRole && isWolfStep && isWolfAction))) {
        return callback?.({ success: false, error: "Chưa đến lượt vai trò của bạn." });
      }
    }

    const targetPlayers = (targets || []).map((uuid) => room.players.find((p) => p.uuid === uuid)).filter(Boolean);
    const targetNames = targetPlayers.map((p) => p.name);

    const nightAction = {
      playerUuid,
      playerName: player.name,
      roleName: player.role.name,
      action,
      targets: targets || [],
      targetNames,
      timestamp: Date.now(),
    };

    // Role-specific processing — AUTO-RESOLVE
    const rs = room.roleStates[playerUuid] || {};

    // Helper: add someone to pendingDeaths with couple cascade
    function addPendingDeath(uuid) {
      if (room.pendingDeaths.includes(uuid)) return;
      const p = room.players.find((pl) => pl.uuid === uuid);
      if (!p || !p.isAlive) return;
      room.pendingDeaths.push(uuid);
      if (p.socketId && p.isConnected) {
        io.to(p.socketId).emit("killed-tonight", {
          message: "Bạn đã bị loại trong đêm nay.",
        });
      }
      // Cupid couple cascade
      if (room.coupleUuids && room.coupleUuids.includes(uuid)) {
        const partnerUuid = room.coupleUuids.find((u) => u !== uuid);
        if (partnerUuid && !room.pendingDeaths.includes(partnerUuid)) {
          const partner = room.players.find((pl) => pl.uuid === partnerUuid);
          if (partner && partner.isAlive) {
            room.pendingDeaths.push(partnerUuid);
            addGMOnlySystemMessage(room, `💔 ${partner.name} (cặp đôi) cũng sẽ chết theo.`);
            if (partner.socketId && partner.isConnected) {
              io.to(partner.socketId).emit("killed-tonight", {
                message: "Nửa kia của bạn đã bị loại. Bạn cũng sẽ ra đi...",
              });
            }
          }
        }
      }
    }

    // Helper: remove someone from pendingDeaths (saved)
    function removePendingDeath(uuid) {
      room.pendingDeaths = room.pendingDeaths.filter((u) => u !== uuid);
    }

    switch (action) {
      case "wolf-kill": {
        const targetUuid = targets?.[0];
        if (targetUuid) {
          // Remove old wolf target if this wolf changes mind
          const oldAction = room.nightActions[playerUuid];
          if (oldAction && oldAction.action === "wolf-kill" && oldAction.targets[0]) {
            // Only remove if no OTHER wolf also targeted that person
            const otherWolvesTargetingSame = Object.values(room.nightActions).some(
              (na) => na.action === "wolf-kill" && na.playerUuid !== playerUuid && na.targets[0] === oldAction.targets[0]
            );
            if (!otherWolvesTargetingSame) {
              removePendingDeath(oldAction.targets[0]);
            }
          }
          // Set wolf kill target on room for Witch/Guard reference
          room.wolfKillTarget = targetUuid;
          // Già làng: absorb first kill
          const tgt = room.players.find((p) => p.uuid === targetUuid);
          const tgtRS = room.roleStates[targetUuid];
          if (tgt && tgt.role && tgt.role.name === "Già làng" && tgtRS && tgtRS.livesRemaining > 1) {
            tgtRS.livesRemaining--;
            addGMOnlySystemMessage(room, `👴 ${tgt.name} (Già làng) mất 1 mạng, còn ${tgtRS.livesRemaining}.`);
          } else {
            addPendingDeath(targetUuid);
          }
        }
        addGMOnlySystemMessage(room, `🐺 [${player.name}] cắn: ${targetNames[0] || "?"}`);
        break;
      }
      case "protect": {
        const protectedUuid = targets?.[0];
        rs.lastProtectedUuid = protectedUuid || null;
        room.roleStates[playerUuid] = rs;
        // Auto-resolve: if protected target is in pendingDeaths (wolf bite), save them
        if (protectedUuid && room.pendingDeaths.includes(protectedUuid)) {
          removePendingDeath(protectedUuid);
          addGMOnlySystemMessage(room, `🛡️ [${player.name}] bảo vệ ${targetNames[0]} → CỨU THÀNH CÔNG!`);
        } else {
          addGMOnlySystemMessage(room, `🛡️ [${player.name}] bảo vệ: ${targetNames[0] || "?"}`);
        }
        break;
      }
      case "soi": {
        const target = room.players.find((p) => p.uuid === targets?.[0]);
        if (target && target.role) {
          const isWolf = target.role.category === "soi";
          const targetState = room.roleStates[target.uuid];
          const stealthActive = target.role.name === "Sói ẩn mình" && targetState?.stealthTurns > 0 && targetState?.usingStealthThisNight;
          const result = stealthActive ? "👤 KHÔNG PHẢI SÓI (ẩn mình)" : isWolf ? "🐺 LÀ SÓI" : "👤 KHÔNG PHẢI SÓI";
          nightAction.autoResult = result;
          nightAction.autoResultRole = target.role.name;
          addGMOnlySystemMessage(room, `🔮 [${player.name}] soi ${target.name} → ${result}`);
        }
        break;
      }
      case "witch": {
        nightAction.useHealPotion = extra?.useHealPotion || false;
        nightAction.useKillPotion = extra?.useKillPotion || false;
        nightAction.killTarget = extra?.killTarget || null;
        nightAction.killTargetName = null;
        // Auto-resolve: heal removes wolf bite victim from pendingDeaths
        if (extra?.useHealPotion && rs.hasHealPotion) {
          rs.hasHealPotion = false;
          const wolfTarget = room.wolfKillTarget;
          if (wolfTarget && room.pendingDeaths.includes(wolfTarget)) {
            removePendingDeath(wolfTarget);
            addGMOnlySystemMessage(room, `🧙💚 Phù thủy cứu thành công!`);
          }
        }
        // Auto-resolve: kill adds target to pendingDeaths
        if (extra?.useKillPotion && rs.hasKillPotion && extra?.killTarget) {
          rs.hasKillPotion = false;
          nightAction.killTargetName = room.players.find((p) => p.uuid === extra.killTarget)?.name || "?";
          addPendingDeath(extra.killTarget);
          addGMOnlySystemMessage(room, `🧙💀 Phù thủy giết: ${nightAction.killTargetName}`);
        }
        room.roleStates[playerUuid] = rs;
        if (!nightAction.useHealPotion && !nightAction.useKillPotion) {
          addGMOnlySystemMessage(room, `🧙 [${player.name}] không dùng thuốc.`);
        }
        break;
      }
      case "bless": {
        const blessedUuid = targets?.[0];
        // Auto-resolve: blessed target is protected, remove from pendingDeaths
        if (blessedUuid && room.pendingDeaths.includes(blessedUuid)) {
          removePendingDeath(blessedUuid);
          addGMOnlySystemMessage(room, `✝️ [${player.name}] ban phước ${targetNames[0]} → CỨU THÀNH CÔNG!`);
        } else {
          addGMOnlySystemMessage(room, `✝️ [${player.name}] ban phước: ${targetNames[0] || "?"}`);
        }
        break;
      }
      case "save": {
        if (rs.meatRemaining > 0) {
          rs.meatRemaining--;
          room.roleStates[playerUuid] = rs;
          const savedUuid = targets?.[0];
          if (savedUuid && room.pendingDeaths.includes(savedUuid)) {
            removePendingDeath(savedUuid);
            addGMOnlySystemMessage(room, `🥩 [${player.name}] cứu ${targetNames[0]} → CỨU THÀNH CÔNG! (còn ${rs.meatRemaining} thịt)`);
          } else {
            addGMOnlySystemMessage(room, `🥩 [${player.name}] cứu: ${targetNames[0] || "?"} (còn ${rs.meatRemaining} thịt)`);
          }
        }
        break;
      }
      case "block": {
        if (rs.blocksRemaining > 0) {
          rs.blocksRemaining--;
          room.roleStates[playerUuid] = rs;
          const blockedUuid = targets?.[0];
          if (blockedUuid && room.pendingDeaths.includes(blockedUuid)) {
            removePendingDeath(blockedUuid);
            addGMOnlySystemMessage(room, `🏰 [${player.name}] chặn cho ${targetNames[0]} → CHẶN THÀNH CÔNG! (còn ${rs.blocksRemaining} lần)`);
          } else {
            addGMOnlySystemMessage(room, `🏰 [${player.name}] chặn cho: ${targetNames[0] || "?"} (còn ${rs.blocksRemaining} lần)`);
          }
        }
        break;
      }
      case "pair": {
        if (room.dayCount === 1 && targets?.length === 2) {
          room.coupleUuids = targets;
          addGMOnlySystemMessage(room, `💘 [${player.name}] ghép đôi: ${targetNames[0]} ❤️ ${targetNames[1]}`);
          targets.forEach((uuid) => {
            const p = room.players.find((pl) => pl.uuid === uuid);
            if (p && p.socketId && p.isConnected) {
              const partnerUuid = targets.find((u) => u !== uuid);
              const partner = room.players.find((pl) => pl.uuid === partnerUuid);
              io.to(p.socketId).emit("cupid-paired", { partnerName: partner?.name || "???" });
            }
          });
        }
        break;
      }
      case "enchant": {
        const existing = rs.enchantedPlayers || [];
        const newTargets = (targets || []).filter((t) => !existing.includes(t));
        rs.enchantedPlayers = [...existing, ...newTargets];
        room.roleStates[playerUuid] = rs;
        const total = room.players.filter((p) => p.isAlive && !p.isGameMaster && p.uuid !== playerUuid).length;
        addGMOnlySystemMessage(room, `🎵 [${player.name}] ru ngủ: ${targetNames.join(", ")} (tổng: ${rs.enchantedPlayers.length}/${total})`);
        break;
      }
      case "shoot": {
        // Auto-resolve: Thợ săn kills target immediately
        const shootUuid = targets?.[0];
        if (shootUuid) {
          addPendingDeath(shootUuid);
          addGMOnlySystemMessage(room, `🔫 [${player.name}] bắn chết: ${targetNames[0]}`);
        }
        break;
      }
      case "revenge": {
        // Auto-resolve: Kẻ báo thù drags target
        const revengeUuid = targets?.[0];
        if (revengeUuid) {
          addPendingDeath(revengeUuid);
          addGMOnlySystemMessage(room, `💀 [${player.name}] kéo theo: ${targetNames[0]}`);
        }
        break;
      }
      case "stealth": {
        if (rs.stealthTurns > 0) {
          rs.stealthTurns--;
          rs.usingStealthThisNight = true;
          room.roleStates[playerUuid] = rs;
        }
        addGMOnlySystemMessage(room, `🫥 [${player.name}] ẩn mình đêm nay (còn ${rs.stealthTurns} lần)`);
        break;
      }
      case "disable": {
        nightAction.extraAction = "disable";
        nightAction.extraTargets = extra?.extraTargets || [];
        nightAction.extraTargetNames = (extra?.extraTargets || []).map(
          (u) => room.players.find((p) => p.uuid === u)?.name || "?"
        );
        addGMOnlySystemMessage(room, `🧿 [${player.name}] vô hiệu hóa: ${nightAction.extraTargetNames[0] || targetNames[0] || "?"}`);
        break;
      }
      case "curse": {
        addGMOnlySystemMessage(room, `☠️ [${player.name}] nguyền rủa: ${targetNames[0] || "?"}`);
        break;
      }
      case "convert": {
        addGMOnlySystemMessage(room, `🐺 [${player.name}] hóa sói: ${targetNames[0] || "?"}`);
        break;
      }
      case "wolf-kill-wolf": {
        // Auto-resolve: Người sói trắng kills a wolf
        const wkwUuid = targets?.[0];
        if (wkwUuid) {
          addPendingDeath(wkwUuid);
          addGMOnlySystemMessage(room, `⚔️ [${player.name}] giết sói: ${targetNames[0]}`);
        }
        break;
      }
      case "disguise": {
        addGMOnlySystemMessage(room, `🎭 [${player.name}] giả dạng: ${targetNames[0] || "?"}`);
        break;
      }
      case "commune": {
        addGMOnlySystemMessage(room, `👻 [${player.name}] giao tiếp với: ${targetNames[0] || "?"}`);
        break;
      }
      case "dance": {
        addGMOnlySystemMessage(room, `💃 [${player.name}] gián đoạn: ${targetNames[0] || "?"}`);
        break;
      }
      case "imprison": {
        addGMOnlySystemMessage(room, `⛓️ [${player.name}] giam giữ: ${targetNames.join(", ")}`);
        break;
      }
      case "steal": {
        addGMOnlySystemMessage(room, `🦹 [${player.name}] cướp khả năng: ${targetNames[0] || "?"}`);
        break;
      }
      default: {
        addGMOnlySystemMessage(room, `❓ [${player.name}] ${action}: ${targetNames.join(", ") || "không mục tiêu"}`);
        break;
      }
    }

    room.nightActions[playerUuid] = nightAction;
    notifyGMState(room);

    // Send personalized state back to submitting player
    if (player.socketId) {
      const ps = {
        ...sanitizeRoom(room),
        myRoleState: room.roleStates[playerUuid] || {},
        myNightAction: nightAction,
        coupleUuids: room.coupleUuids && room.coupleUuids.includes(playerUuid) ? room.coupleUuids : null,
      };
      io.to(player.socketId).emit("room-state", ps);
    }

    callback?.({ success: true });
  });

  socket.on("cancel-night-action", (data, callback) => {
    const { roomCode, playerUuid, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || room.currentPhase !== "night") return callback?.({ success: false });

    // Only GM can cancel a player's action (prevent Seer re-checking etc.)
    const requester = room.players.find((p) => p.uuid === (requesterUuid || playerUuid));
    if (!requester || !requester.isGameMaster) {
      return callback?.({ success: false, error: "Chỉ Quản trò mới có thể huỷ hành động." });
    }

    delete room.nightActions[playerUuid];
    addGMOnlySystemMessage(room, `↩️ QT huỷ hành động của ${room.players.find((p) => p.uuid === playerUuid)?.name || "?"}.`);
    notifyGMState(room);
    broadcastRoomState(roomCode);
    callback?.({ success: true });
  });

  socket.on("set-night-step", (data) => {
    const { roomCode, requesterUuid, step } = data;
    const room = rooms.get(roomCode);
    if (!room || room.currentPhase !== "night") return;
    const req = room.players.find((p) => p.uuid === requesterUuid);
    if (!req || !req.isGameMaster) return;
    const maxStep = (room.nightPhaseOrder || []).length - 1;
    room.currentNightStep = Math.max(0, Math.min(step, maxStep));
    broadcastRoomState(roomCode, true);
  });

  // ──────── CHAT ────────

  socket.on("send-message", (data) => {
    const { roomCode, text, senderUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || room.status !== "playing") return;

    const player = room.players.find((p) => p.uuid === senderUuid);
    if (!player) return;

    if (player.isGameMaster) {
      const msg = {
        id: uuidv4(),
        senderUuid,
        senderName: `[QT] ${player.name}`,
        text,
        timestamp: Date.now(),
        channel: "living",
      };
      room.messages.push(msg);
      io.to(roomCode).emit("chat-message", msg);
      return;
    }

    if (room.currentPhase === "night") return;

    const channel = player.isAlive ? "living" : "dead";
    const msg = {
      id: uuidv4(),
      senderUuid,
      senderName: player.name,
      text,
      timestamp: Date.now(),
      channel,
    };
    room.messages.push(msg);

    room.players.forEach((p) => {
      if (!p.socketId || !p.isConnected) return;
      if (p.isGameMaster) {
        io.to(p.socketId).emit("chat-message", msg);
        return;
      }
      if (channel === "living") {
        const canSeeDead = ["Thầy đồng", "Sói thầy đồng"];
        if (p.isAlive || (p.role && canSeeDead.includes(p.role.name))) {
          io.to(p.socketId).emit("chat-message", msg);
        }
      } else {
        const canSeeDead = ["Thầy đồng", "Sói thầy đồng"];
        if (!p.isAlive || (p.role && canSeeDead.includes(p.role.name))) {
          io.to(p.socketId).emit("chat-message", msg);
        }
      }
    });
  });

  socket.on("send-private-message", (data) => {
    const { roomCode, text, senderUuid, targetPlayerUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || room.status !== "playing") return;

    const sender = room.players.find((p) => p.uuid === senderUuid);
    if (!sender) return;

    const gm = room.players.find((p) => p.isGameMaster);
    if (!gm) return;

    let playerUuid;
    if (sender.isGameMaster) {
      playerUuid = targetPlayerUuid;
    } else {
      playerUuid = senderUuid;
    }

    const targetPlayer = room.players.find((p) => p.uuid === playerUuid);
    if (!targetPlayer || targetPlayer.isGameMaster) return;

    const msg = {
      id: uuidv4(),
      senderUuid,
      senderName: sender.isGameMaster ? `[QT] ${sender.name}` : sender.name,
      text,
      timestamp: Date.now(),
      channel: `private:${playerUuid}`,
    };
    room.messages.push(msg);

    if (gm.socketId && gm.isConnected) {
      io.to(gm.socketId).emit("chat-message", msg);
    }
    if (targetPlayer.socketId && targetPlayer.isConnected && targetPlayer.uuid !== gm.uuid) {
      io.to(targetPlayer.socketId).emit("chat-message", msg);
    }
  });

  // ──────── PHASE TOGGLE ────────

  socket.on("toggle-phase", (data) => {
    const { roomCode, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room) return;

    const requester = room.players.find((p) => p.uuid === requesterUuid);
    if (!requester || !requester.isGameMaster) return;

    if (room.currentPhase === "day") {
      // Day → Night
      room.currentPhase = "night";
      room.pendingDeaths = [];
      room.pendingRevives = [];
      room.nightActions = {};
      room.votingActive = false;
      room.votes = {};
      room.pendingHangAction = null;
      room.wolfKillTarget = null;
      // Reset per-night stealth flag
      Object.values(room.roleStates).forEach((rs) => {
        if (rs.usingStealthThisNight !== undefined) rs.usingStealthThisNight = false;
      });
      room.nightPhaseOrder = generateNightPhaseOrder(room);
      room.currentNightStep = 0;
      addSystemMessage(room, `Đêm thứ ${room.dayCount} buông xuống. Mọi người nhắm mắt...`);
    } else {
      // Night → Day: apply pending deaths & revives
      const killed = [];
      const revived = [];

      for (const uuid of room.pendingDeaths) {
        const p = room.players.find((pl) => pl.uuid === uuid);
        if (p && p.isAlive) {
          p.isAlive = false;
          killed.push(p.name);
        }
      }
      for (const uuid of room.pendingRevives) {
        const p = room.players.find((pl) => pl.uuid === uuid);
        if (p && !p.isAlive) {
          p.isAlive = true;
          revived.push(p.name);
        }
      }

      room.pendingDeaths = [];
      room.pendingRevives = [];
      room.nightActions = {};
      room.currentPhase = "day";
      room.dayCount++;

      if (killed.length > 0) {
        addSystemMessage(room, `Ngày thứ ${room.dayCount} bắt đầu. Đêm qua, ${killed.join(", ")} đã không qua khỏi...`);
      } else {
        addSystemMessage(room, `Ngày thứ ${room.dayCount} bắt đầu. Một đêm bình yên, không ai bị hại!`);
      }
      if (revived.length > 0) {
        addSystemMessage(room, `${revived.join(", ")} đã được hồi sinh!`);
      }

      // Auto win-condition check after Night → Day
      const winResult = checkWinCondition(room);
      if (winResult) {
        endGameAuto(room, roomCode, winResult);
        return;
      }
    }

    broadcastRoomState(roomCode, true);
  });

  // ──────── VOTING & HANGING ────────

  socket.on("start-vote", (data) => {
    const { roomCode, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || room.currentPhase !== "day" || room.status !== "playing") return;
    const req = room.players.find((p) => p.uuid === requesterUuid);
    if (!req || !req.isGameMaster) return;
    room.votingActive = true;
    room.votes = {};
    room.pendingHangAction = null;
    addSystemMessage(room, "🗳️ Quản trò mở phiên bỏ phiếu! Hãy chọn người muốn treo cổ.");
    broadcastRoomState(roomCode);
  });

  socket.on("cast-vote", (data) => {
    const { roomCode, voterUuid, targetUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || !room.votingActive) return;
    const voter = room.players.find((p) => p.uuid === voterUuid);
    if (!voter || !voter.isAlive || voter.isGameMaster) return;
    if ((room.cannotVote || []).includes(voterUuid)) return;
    // targetUuid === "__abstain" means blank vote
    if (targetUuid !== "__abstain") {
      const target = room.players.find((p) => p.uuid === targetUuid);
      if (!target || !target.isAlive || target.isGameMaster) return;
    }
    room.votes[voterUuid] = targetUuid;
    broadcastRoomState(roomCode);
  });

  socket.on("retract-vote", (data) => {
    const { roomCode, voterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || !room.votingActive) return;
    delete room.votes[voterUuid];
    broadcastRoomState(roomCode);
  });

  socket.on("cancel-vote", (data) => {
    const { roomCode, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room) return;
    const req = room.players.find((p) => p.uuid === requesterUuid);
    if (!req || !req.isGameMaster) return;
    room.votingActive = false;
    room.votes = {};
    addSystemMessage(room, "Phiên bỏ phiếu đã bị huỷ.");
    broadcastRoomState(roomCode);
  });

  socket.on("end-vote", (data) => {
    const { roomCode, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || !room.votingActive) return;
    const req = room.players.find((p) => p.uuid === requesterUuid);
    if (!req || !req.isGameMaster) return;

    // Tally votes (exclude abstain)
    const tally = {};
    let abstainCount = 0;
    for (const targetUuid of Object.values(room.votes)) {
      if (targetUuid === "__abstain") { abstainCount++; continue; }
      tally[targetUuid] = (tally[targetUuid] || 0) + 1;
    }

    const totalVoted = Object.keys(room.votes).length;
    const totalEligible = room.players.filter(
      (p) => p.isAlive && !p.isGameMaster && !(room.cannotVote || []).includes(p.uuid)
    ).length;
    const entries = Object.entries(tally).sort((a, b) => b[1] - a[1]);

    if (entries.length === 0) {
      room.votingActive = false;
      room.votes = {};
      addSystemMessage(room, `🗳️ Không có ai bị chỉ định (${abstainCount} phiếu trắng). Không ai bị treo cổ.`);
      broadcastRoomState(roomCode);
      return;
    }

    const topCount = entries[0][1];
    const tied = entries.filter((e) => e[1] === topCount);

    // Hoà phiếu → không ai bị treo
    if (tied.length > 1) {
      const names = tied.map((e) => {
        const p = room.players.find((pl) => pl.uuid === e[0]);
        return `${p?.name || "?"} (${e[1]} phiếu)`;
      });
      room.votingActive = false;
      room.votes = {};
      addSystemMessage(room, `🗳️ Hoà phiếu giữa ${names.join(", ")}! Không ai bị treo cổ.${abstainCount > 0 ? ` (${abstainCount} phiếu trắng)` : ""}`);
      broadcastRoomState(roomCode);
      return;
    }

    // Chỉ 1 người bị chỉ định → cần >50% tổng số phiếu hợp lệ
    const majority = Math.floor(totalEligible / 2) + 1;
    if (topCount < majority) {
      const winnerName = room.players.find((p) => p.uuid === entries[0][0])?.name || "?";
      room.votingActive = false;
      room.votes = {};
      addSystemMessage(room, `🗳️ ${winnerName} nhận ${topCount} phiếu, chưa đủ đa số (cần ≥${majority}/${totalEligible}). Không ai bị treo cổ.${abstainCount > 0 ? ` (${abstainCount} phiếu trắng)` : ""}`);
      broadcastRoomState(roomCode);
      return;
    }

    // Winner with majority → execute hang
    const winnerUuid = entries[0][0];
    const winnerName = room.players.find((p) => p.uuid === winnerUuid)?.name || "?";
    addSystemMessage(room, `🗳️ ${winnerName} nhận ${topCount}/${totalEligible} phiếu (≥${majority}). Treo cổ!${abstainCount > 0 ? ` (${abstainCount} phiếu trắng)` : ""}`);

    room.votingActive = false;
    room.votes = {};

    socket.emit("execute-hang", { roomCode, requesterUuid, targetUuid: winnerUuid });
  });

  socket.on("execute-hang", (data) => {
    const { roomCode, requesterUuid, targetUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || room.currentPhase !== "day" || room.status !== "playing") return;
    const req = room.players.find((p) => p.uuid === requesterUuid);
    if (!req || !req.isGameMaster) return;

    const target = room.players.find((p) => p.uuid === targetUuid);
    if (!target || !target.isAlive || target.isGameMaster) return;

    room.votingActive = false;
    room.votes = {};

    // Chàng ngốc: doesn't die, loses voting right
    if (target.role && target.role.name === "Chàng ngốc") {
      if (!room.cannotVote) room.cannotVote = [];
      room.cannotVote.push(target.uuid);
      addSystemMessage(room, `🤪 ${target.name} bị treo cổ nhưng... hoá ra là Chàng ngốc! Không chết nhưng mất quyền bỏ phiếu.`);
      broadcastRoomState(roomCode);
      return;
    }

    const isWolf = target.role && WOLF_ROLE_NAMES.includes(target.role.name);
    const roleName = target.role ? target.role.name : "Không rõ";

    // Kill the player
    target.isAlive = false;

    if (isWolf) {
      addSystemMessage(room, `⚰️ ${target.name} đã bị treo cổ! Lật thẻ: 🐺 Là SÓI (${roleName}).`);
    } else {
      addSystemMessage(room, `⚰️ ${target.name} đã bị treo cổ! Lật thẻ: 🏠 Là DÂN (${roleName}).`);
    }

    // Sói con: next night wolves get 2 kills
    if (target.role && target.role.name === "Sói con") {
      if (!room.roleStates.__wolfChildKilled) {
        room.roleStates.__wolfChildKilled = true;
        addSystemMessage(room, `🐺 Sói con đã bị treo cổ! Đêm tới phe Sói được cắn 2 người.`);
      }
    }

    // Cupid couple
    if (room.coupleUuids && room.coupleUuids.includes(targetUuid)) {
      const partnerUuid = room.coupleUuids.find((u) => u !== targetUuid);
      if (partnerUuid) {
        const partner = room.players.find((p) => p.uuid === partnerUuid);
        if (partner && partner.isAlive) {
          partner.isAlive = false;
          addSystemMessage(room, `💔 ${partner.name} (nửa kia của cặp đôi) đau buồn mà ra đi theo...`);
        }
      }
    }

    // Thợ săn: can shoot someone before dying
    if (target.role && target.role.name === "Thợ săn") {
      const rs = room.roleStates[target.uuid];
      if (!rs || rs.canShoot !== false) {
        room.pendingHangAction = {
          uuid: target.uuid,
          name: target.name,
          roleName: "Thợ săn",
          action: "hunter-shoot",
        };
        addSystemMessage(room, `🔫 ${target.name} là Thợ săn! Trước khi chết, hãy chọn 1 người để bắn theo.`);
        if (target.socketId && target.isConnected) {
          io.to(target.socketId).emit("hang-action-needed", {
            action: "hunter-shoot",
            message: "Bạn bị treo cổ! Là Thợ săn, hãy chọn 1 người để bắn theo.",
          });
        }
        broadcastRoomState(roomCode);
        return;
      }
    }

    // Kẻ báo thù: can drag someone
    if (target.role && target.role.name === "Kẻ báo thù") {
      const rs = room.roleStates[target.uuid];
      if (!rs || rs.canRevenge !== false) {
        room.pendingHangAction = {
          uuid: target.uuid,
          name: target.name,
          roleName: "Kẻ báo thù",
          action: "avenger-revenge",
        };
        addSystemMessage(room, `💀 ${target.name} là Kẻ báo thù! Trước khi chết, hãy chọn 1 người kéo theo.`);
        if (target.socketId && target.isConnected) {
          io.to(target.socketId).emit("hang-action-needed", {
            action: "avenger-revenge",
            message: "Bạn bị treo cổ! Là Kẻ báo thù, hãy chọn 1 người kéo theo.",
          });
        }
        broadcastRoomState(roomCode);
        return;
      }
    }

    // Auto win-condition check after hanging
    const winResult = checkWinCondition(room);
    if (winResult) { endGameAuto(room, roomCode, winResult); return; }

    broadcastRoomState(roomCode);
  });

  socket.on("hang-follow-up", (data) => {
    const { roomCode, playerUuid, targetUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || !room.pendingHangAction) return;
    if (room.pendingHangAction.uuid !== playerUuid) return;

    const target = room.players.find((p) => p.uuid === targetUuid);
    if (!target || !target.isAlive || target.isGameMaster) {
      room.pendingHangAction = null;
      broadcastRoomState(roomCode);
      return;
    }

    const actionType = room.pendingHangAction.action;
    const actorName = room.pendingHangAction.name;

    if (actionType === "hunter-shoot") {
      target.isAlive = false;
      addSystemMessage(room, `🔫 ${actorName} bắn chết ${target.name} trước khi ra đi!`);
      if (room.roleStates[playerUuid]) room.roleStates[playerUuid].canShoot = false;
    } else if (actionType === "avenger-revenge") {
      target.isAlive = false;
      addSystemMessage(room, `💀 ${actorName} kéo ${target.name} cùng chết!`);
      if (room.roleStates[playerUuid]) room.roleStates[playerUuid].canRevenge = false;
    }

    // The follow-up kill can also trigger couple
    if (room.coupleUuids && room.coupleUuids.includes(targetUuid)) {
      const partnerUuid = room.coupleUuids.find((u) => u !== targetUuid);
      if (partnerUuid) {
        const partner = room.players.find((p) => p.uuid === partnerUuid);
        if (partner && partner.isAlive) {
          partner.isAlive = false;
          addSystemMessage(room, `💔 ${partner.name} (nửa kia của cặp đôi) cũng ra đi theo...`);
        }
      }
    }

    room.pendingHangAction = null;

    // Auto win-condition check after follow-up kill
    const winResult = checkWinCondition(room);
    if (winResult) { endGameAuto(room, roomCode, winResult); return; }

    broadcastRoomState(roomCode);
  });

  socket.on("skip-hang-follow-up", (data) => {
    const { roomCode, playerUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || !room.pendingHangAction) return;
    if (room.pendingHangAction.uuid !== playerUuid) return;
    const actorName = room.pendingHangAction.name;
    addSystemMessage(room, `${actorName} quyết định không hành động.`);
    room.pendingHangAction = null;

    const winResult = checkWinCondition(room);
    if (winResult) { endGameAuto(room, roomCode, winResult); return; }

    broadcastRoomState(roomCode);
  });

  // ──────── KILL / REVIVE ────────

  socket.on("kill-player", (data) => {
    const { roomCode, targetUuid, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room) return;

    const requester = room.players.find((p) => p.uuid === requesterUuid);
    if (!requester || !requester.isGameMaster) return;

    const target = room.players.find((p) => p.uuid === targetUuid);
    if (!target) return;

    if (room.currentPhase === "night") {
      // Già làng: absorb first kill
      const targetRS = room.roleStates[targetUuid];
      if (target.role && target.role.name === "Già làng" && targetRS && targetRS.livesRemaining > 1) {
        targetRS.livesRemaining--;
        addGMOnlySystemMessage(room, `👴 ${target.name} (Già làng) mất 1 mạng, còn ${targetRS.livesRemaining} mạng.`);
        notifyGMState(room);
        return;
      }

      if (room.pendingRevives.includes(targetUuid)) {
        room.pendingRevives = room.pendingRevives.filter((u) => u !== targetUuid);
      }
      if (!room.pendingDeaths.includes(targetUuid) && target.isAlive) {
        room.pendingDeaths.push(targetUuid);

        if (target.socketId && target.isConnected) {
          io.to(target.socketId).emit("killed-tonight", {
            message: "Bạn đã bị loại trong đêm nay. Chờ trời sáng để mọi người biết.",
          });
        }

        addGMOnlySystemMessage(room, `[Đêm] ${target.name} đã bị đánh dấu loại bỏ.`);

        // Cupid couple: auto-kill partner
        if (room.coupleUuids && room.coupleUuids.includes(targetUuid)) {
          const partnerUuid = room.coupleUuids.find((u) => u !== targetUuid);
          if (partnerUuid && !room.pendingDeaths.includes(partnerUuid)) {
            const partner = room.players.find((p) => p.uuid === partnerUuid);
            if (partner && partner.isAlive) {
              room.pendingDeaths.push(partnerUuid);
              addGMOnlySystemMessage(room, `💔 ${partner.name} (nửa kia của cặp đôi) cũng sẽ bị loại.`);
              if (partner.socketId && partner.isConnected) {
                io.to(partner.socketId).emit("killed-tonight", {
                  message: "Nửa kia của bạn đã bị loại. Bạn cũng sẽ ra đi...",
                });
              }
            }
          }
        }
      }
      notifyGMState(room);
    } else {
      if (!target.isAlive) return;
      target.isAlive = false;
      addSystemMessage(room, `${target.name} đã bị loại khỏi trò chơi.`);

      // Cupid couple: auto-kill partner during day too
      if (room.coupleUuids && room.coupleUuids.includes(targetUuid)) {
        const partnerUuid = room.coupleUuids.find((u) => u !== targetUuid);
        if (partnerUuid) {
          const partner = room.players.find((p) => p.uuid === partnerUuid);
          if (partner && partner.isAlive) {
            partner.isAlive = false;
            addSystemMessage(room, `💔 ${partner.name} (nửa kia của cặp đôi) cũng ra đi theo...`);
          }
        }
      }

      const winResult = checkWinCondition(room);
      if (winResult) { endGameAuto(room, roomCode, winResult); return; }

      broadcastRoomState(roomCode);
    }
  });

  socket.on("revive-player", (data) => {
    const { roomCode, targetUuid, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room) return;

    const requester = room.players.find((p) => p.uuid === requesterUuid);
    if (!requester || !requester.isGameMaster) return;

    const target = room.players.find((p) => p.uuid === targetUuid);
    if (!target) return;

    if (room.currentPhase === "night") {
      if (room.pendingDeaths.includes(targetUuid)) {
        room.pendingDeaths = room.pendingDeaths.filter((u) => u !== targetUuid);
        addGMOnlySystemMessage(room, `[Đêm] ${target.name} đã được huỷ loại bỏ.`);
        if (target.socketId && target.isConnected) {
          io.to(target.socketId).emit("revived-tonight");
        }
      } else if (!target.isAlive && !room.pendingRevives.includes(targetUuid)) {
        room.pendingRevives.push(targetUuid);
        addGMOnlySystemMessage(room, `[Đêm] ${target.name} đã được đánh dấu hồi sinh.`);
      }
      notifyGMState(room);
    } else {
      if (target.isAlive) return;
      target.isAlive = true;
      addSystemMessage(room, `${target.name} đã được hồi sinh!`);
      broadcastRoomState(roomCode);
    }
  });

  // ──────── END / RESET ────────

  socket.on("end-game", (data) => {
    const { roomCode, requesterUuid, winner } = data;
    const room = rooms.get(roomCode);
    if (!room) return;

    const requester = room.players.find((p) => p.uuid === requesterUuid);
    if (!requester || !requester.isGameMaster) return;

    for (const uuid of room.pendingDeaths) {
      const p = room.players.find((pl) => pl.uuid === uuid);
      if (p) p.isAlive = false;
    }
    for (const uuid of room.pendingRevives) {
      const p = room.players.find((pl) => pl.uuid === uuid);
      if (p) p.isAlive = true;
    }
    room.pendingDeaths = [];
    room.pendingRevives = [];

    room.status = "finished";
    const winText = winner === "village" ? "Phe Dân" : winner === "wolf" ? "Phe Sói" : winner;
    addSystemMessage(room, `Trò chơi kết thúc! ${winText} chiến thắng!`);

    room.players.forEach((player) => {
      if (player.socketId) {
        io.to(player.socketId).emit("game-ended", {
          winner,
          players: room.players.map((p) => ({
            uuid: p.uuid,
            name: p.name,
            role: p.role,
            isAlive: p.isAlive,
            isGameMaster: p.isGameMaster,
          })),
        });
      }
    });

    broadcastRoomState(roomCode);
  });

  socket.on("reset-room", (data, callback) => {
    const { roomCode, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room) return callback({ success: false, error: "Phòng không tồn tại." });
    if (room.hostUuid !== requesterUuid)
      return callback({ success: false, error: "Chỉ chủ phòng mới có thể reset." });

    room.status = "waiting";
    room.currentPhase = "day";
    room.dayCount = 0;
    room.messages = [];
    room.pendingDeaths = [];
    room.pendingRevives = [];
    room.roleStates = {};
    room.nightActions = {};
    room.coupleUuids = null;
    room.nightPhaseOrder = [];
    room.currentNightStep = 0;
    room.votingActive = false;
    room.votes = {};
    room.cannotVote = [];
    room.pendingHangAction = null;
    room.wolfKillTarget = null;
    room.players.forEach((p) => {
      p.role = null;
      p.isAlive = true;
    });

    addSystemMessage(room, "Phòng đã được reset. Sẵn sàng cho ván mới!");
    room.players.forEach((player) => {
      if (player.socketId) {
        io.to(player.socketId).emit("room-reset");
      }
    });

    broadcastRoomState(roomCode);
    callback({ success: true });
  });

  // ──────── MESSAGES / KICK / DISCONNECT ────────

  socket.on("get-messages", (data, callback) => {
    const { roomCode, playerUuid } = data;
    const room = rooms.get(roomCode);
    if (!room) return callback([]);

    const player = room.players.find((p) => p.uuid === playerUuid);
    if (!player) return callback([]);

    if (player.isGameMaster) return callback(room.messages);

    const canSeeDead = ["Thầy đồng", "Sói thầy đồng"];
    const canSeeDeadChat = player.role && canSeeDead.includes(player.role.name);

    const filtered = room.messages.filter((msg) => {
      if (msg.channel === "system") return true;
      if (msg.channel === "system-gm") return false;
      if (msg.channel.startsWith("private:")) {
        return msg.channel === `private:${playerUuid}`;
      }
      if (player.isAlive) {
        return msg.channel === "living" || (canSeeDeadChat && msg.channel === "dead");
      } else {
        return msg.channel === "dead" || (canSeeDeadChat && msg.channel === "living");
      }
    });

    callback(filtered);
  });

  socket.on("kick-player", (data) => {
    const { roomCode, targetUuid, requesterUuid } = data;
    const room = rooms.get(roomCode);
    if (!room || room.hostUuid !== requesterUuid) return;
    if (room.status !== "waiting") return;

    const idx = room.players.findIndex((p) => p.uuid === targetUuid);
    if (idx === -1) return;

    const kicked = room.players.splice(idx, 1)[0];
    addSystemMessage(room, `${kicked.name} đã bị kick khỏi phòng.`);

    if (kicked.socketId) {
      io.to(kicked.socketId).emit("kicked");
      const kickedSocket = io.sockets.sockets.get(kicked.socketId);
      if (kickedSocket) kickedSocket.leave(roomCode);
    }

    if (room.gameMasterUuid === targetUuid) {
      room.gameMasterUuid = null;
    }

    broadcastRoomState(roomCode);
  });

  socket.on("disconnect", () => {
    if (!currentRoom || !currentUuid) return;
    const room = rooms.get(currentRoom);
    if (!room) return;

    const player = room.players.find((p) => p.uuid === currentUuid);
    if (player) {
      player.isConnected = false;
      addSystemMessage(room, `${player.name} đã mất kết nối.`);
      broadcastRoomState(currentRoom);
    }
  });
});

const PORT = process.env.PORT || 3333;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Ma Sói server đang chạy trên port ${PORT} (0.0.0.0)`);
});
