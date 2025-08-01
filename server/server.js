// VampScript Multiplayer Server
// WebSocket server for real-time multiplayer functionality

const WebSocket = require("ws");
const { v4: uuidv4 } = require("uuid");

class GameServer {
  constructor(port = 8080) {
    this.port = port;
    this.wss = null;
    this.players = new Map();
    this.rooms = new Map();
    this.roomMetadata = new Map(); // Enhanced room info
    this.gameState = {
      difficulty: 1.0,
      globalGameTime: 0,
      enemies: new Map(),
    };

    // Enhanced room system
    this.roomIdCounter = 1;
    this.defaultRoomId = "main";

    // Enemy spawning system
    this.enemySpawner = {
      spawnRate: 1.0,
      lastSpawn: 0,
      maxEnemies: 150,
      difficultyTimer: 0,
      difficultyIncrease: 45,
    };

    // Enemy types registry (matches client-side)
    this.enemyTypes = {
      Zombie: { health: 30, damage: 8, speed: 40, radius: 18, experienceValue: 1 },
      Skeleton: { health: 20, damage: 12, speed: 80, radius: 16, experienceValue: 2 },
      Orc: { health: 80, damage: 20, speed: 30, radius: 24, experienceValue: 5 },
      Bat: { health: 15, damage: 6, speed: 70, radius: 12, experienceValue: 1 },
      Spider: { health: 200, damage: 30, speed: 60, radius: 30, experienceValue: 20 },
      MajinBuu: { health: 500, damage: 50, speed: 40, radius: 40, experienceValue: 50 },
    };

    // Colors for players
    this.playerColors = [
      "#4a90e2", // Blue
      "#f5a623", // Orange
      "#7ed321", // Green
      "#d0021b", // Red
      "#9013fe", // Purple
      "#50e3c2", // Teal
      "#bd10e0", // Magenta
      "#b8e986", // Light green
    ];
    this.usedColors = new Set();

    this.startServer();
    this.startGameLoop();
  }

  startServer() {
    this.wss = new WebSocket.Server({
      port: this.port,
      perMessageDeflate: false,
    });

    console.log(`🚀 VampScript Multiplayer Server running on port ${this.port}`);

    this.wss.on("connection", (ws, request) => {
      console.log("👤 New client connected");
      this.handleConnection(ws);
    });

    this.wss.on("error", (error) => {
      console.error("❌ WebSocket server error:", error);
    });
  }

  handleConnection(ws) {
    const playerId = uuidv4();
    const playerColor = this.assignPlayerColor();

    const player = {
      id: playerId,
      ws: ws,
      name: `Player_${playerId.slice(0, 8)}`,
      color: playerColor,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      health: 100,
      maxHealth: 100,
      level: 1,
      alive: true,
      lastUpdate: Date.now(),
      roomId: null, // Will be set when joining a room
    };

    this.players.set(playerId, player);

    // // Create default room if it doesn't exist
    // this.ensureDefaultRoom();

    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data);
        this.handleMessage(playerId, message);
      } catch (error) {
        console.error("❌ Invalid message from client:", error);
      }
    });

    ws.on("close", () => {
      console.log(`👋 Player ${player.name} disconnected`);
      this.handleDisconnection(playerId);
    });

    ws.on("error", (error) => {
      console.error("❌ WebSocket error:", error);
      this.handleDisconnection(playerId);
    });
  }

  handleMessage(playerId, message) {
    const player = this.players.get(playerId);
    if (!player) return;

    const { type, data } = message;

    switch (type) {
      case "join":
        this.handleJoin(playerId, data);
        break;

      case "player_update":
        this.handlePlayerUpdate(playerId, data);
        break;

      case "player_revived":
        this.handlePlayerRevived(playerId, data);
        break;

      case "enemy_died":
        this.handleEnemyDied(playerId, data);
        break;

      case "ping":
        this.handlePing(playerId, data);
        break;

      case "list_rooms":
        this.handleListRooms(playerId, data);
        break;

      case "create_room":
        this.handleCreateRoom(playerId, data);
        break;

      case "join_room":
        this.handleJoinRoom(playerId, data);
        break;

      default:
        console.warn(`⚠️ Unknown message type: ${type}`);
    }
  }

  handleJoin(playerId, data) {
    const player = this.players.get(playerId);
    if (!player) return;

    if (data.name) {
      player.name = data.name.slice(0, 20); // Limit name length
    }

    // Handle different join options
    let targetRoomId = this.defaultRoomId;

    if (data.options) {
      if (data.options.createRoom) {
        targetRoomId = this.createRoom(data.options);
      } else if (data.options.roomId) {
        targetRoomId = data.options.roomId;
      } else if (data.options.quickJoin) {
        targetRoomId = this.findAvailableRoom() || this.defaultRoomId;
      }
    }

    // Try to join the target room
    const joinSuccess = this.addPlayerToRoom(playerId, targetRoomId, data.options?.password);

    if (!joinSuccess) {
      this.sendToPlayer(playerId, "error", {
        message: "Failed to join room. Room may be full, require password, or not exist.",
      });
      return;
    }

    // Send join confirmation with current game state
    this.sendToPlayer(playerId, "joined", {
      playerId: playerId,
      color: player.color,
      roomId: player.roomId,
      players: this.getRoomPlayers(player.roomId),
      roomInfo: this.roomMetadata.get(player.roomId),
    });

    // Notify other players
    this.broadcastToRoom(
      player.roomId,
      "player_joined",
      {
        id: playerId,
        name: player.name,
        color: player.color,
        x: player.x,
        y: player.y,
        level: player.level,
      },
      playerId
    );

    console.log(`✅ Player ${player.name} joined room ${player.roomId}`);
  }

  handlePlayerUpdate(playerId, data) {
    const player = this.players.get(playerId);
    if (!player) return;

    // Check if player just died
    const wasDead = !player.alive;
    const isDead = data.alive === false;

    // Update player state
    player.x = data.x || 0;
    player.y = data.y || 0;
    player.vx = data.vx || 0;
    player.vy = data.vy || 0;
    player.health = Math.max(0, data.health || 100);
    player.maxHealth = data.maxHealth || 100;
    player.level = data.level || 1;
    player.experience = data.experience || 0;
    player.experienceToNext = data.experienceToNext || 100;
    player.alive = data.alive !== false;
    player.revivedTime = data.revivedTime || 0;
    player.isReviving = data.isReviving || false;
    player.revivingPlayerId = data.revivingPlayerId || null;
    player.revivalTimer = data.revivalTimer || 0;

    // Set death timeout when player dies
    if (!wasDead && isDead) {
      player.deathTime = Date.now();
      player.deathTimeout = Date.now() + 30000; // 30 seconds to be revived
      player.revivalTimer = 0;
      console.log(`💀 Player ${player.name} died, setting 30s revival timeout`);
    }

    player.lastUpdate = Date.now();

    // Broadcast to other players in room
    this.broadcastToRoom(
      player.roomId,
      "player_update",
      {
        playerId: playerId,
        x: player.x,
        y: player.y,
        vx: player.vx,
        vy: player.vy,
        health: player.health,
        maxHealth: player.maxHealth,
        level: player.level,
        experience: player.experience,
        experienceToNext: player.experienceToNext,
        alive: player.alive,
        revivedTime: player.revivedTime,
        isReviving: player.isReviving,
        revivingPlayerId: player.revivingPlayerId,
        deathTime: player.deathTime || 0,
        deathTimeout: player.deathTimeout || 0,
        revivalTimer: player.revivalTimer || 0,
      },
      playerId
    );
  }

  handlePlayerRevived(playerId, data) {
    const revivedPlayerId = data.revivedPlayerId;
    const revivedPlayer = this.players.get(revivedPlayerId);

    if (revivedPlayer) {
      revivedPlayer.alive = true;
      revivedPlayer.health = revivedPlayer.maxHealth * 0.5; // 50% health
      revivedPlayer.revivedTime = 0;
      revivedPlayer.deathTime = 0;
      revivedPlayer.deathTimeout = 0;
      revivedPlayer.revivalTimer = 0;

      console.log(
        `🔄 Player ${revivedPlayer.name} was revived by ${this.players.get(playerId)?.name}`
      );

      // Broadcast revival to all players in room
      this.broadcastToRoom(revivedPlayer.roomId, "player_revived", {
        revivedPlayerId: revivedPlayerId,
        reviverPlayerId: playerId,
        revivedPlayerName: revivedPlayer.name,
        reviverPlayerName: this.players.get(playerId)?.name,
      });
    }
  }

  handlePing(playerId, data) {
    this.sendToPlayer(playerId, "pong", { timestamp: data.timestamp });
  }

  handleEnemyDied(playerId, data) {
    const enemyId = data.enemyId;
    const enemy = this.gameState.enemies.get(enemyId);

    if (enemy) {
      // Remove enemy from server state
      this.gameState.enemies.delete(enemyId);

      // Broadcast enemy death to all players in room
      const player = this.players.get(playerId);
      if (player) {
        this.broadcastToRoom(player.roomId, "enemy_died", {
          id: enemyId,
        });
      }

      console.log(`💀 Enemy ${enemyId} killed by ${this.players.get(playerId)?.name}`);
    }
  }

  // Enhanced room management methods
  ensureDefaultRoom() {
    if (!this.rooms.has(this.defaultRoomId)) {
      this.rooms.set(this.defaultRoomId, new Set());
      this.roomMetadata.set(this.defaultRoomId, {
        id: this.defaultRoomId,
        name: "Main Room",
        maxPlayers: 4,
        isPublic: true,
        hasPassword: false,
        password: null,
        createdAt: Date.now(),
        createdBy: null,
      });
    }
  }

  generateRoomId() {
    return `room_${(this.roomIdCounter++).toString().padStart(3, "0")}`;
  }

  createRoom(options) {
    const roomId = this.generateRoomId();
    const roomInfo = {
      id: roomId,
      name: options.roomName || `Room ${roomId}`,
      maxPlayers: options.maxPlayers || 4,
      isPublic: options.isPublic !== false,
      hasPassword: !!options.password,
      password: options.password || null,
      createdAt: Date.now(),
      createdBy: options.createdBy || null,
    };

    this.rooms.set(roomId, new Set());
    this.roomMetadata.set(roomId, roomInfo);

    console.log(`🏠 Created room ${roomId} (${roomInfo.name})`);
    return roomId;
  }

  findAvailableRoom() {
    for (const [roomId, players] of this.rooms) {
      const roomInfo = this.roomMetadata.get(roomId);
      if (
        roomInfo &&
        roomInfo.isPublic &&
        !roomInfo.hasPassword &&
        players.size < roomInfo.maxPlayers
      ) {
        return roomId;
      }
    }
    return null;
  }

  addPlayerToRoom(playerId, roomId, password = null) {
    const player = this.players.get(playerId);
    if (!player) return false;

    // Remove from current room if any
    if (player.roomId) {
      this.removePlayerFromRoom(playerId);
    }

    // Check if room exists
    if (!this.rooms.has(roomId)) {
      return false;
    }

    const room = this.rooms.get(roomId);
    const roomInfo = this.roomMetadata.get(roomId);

    // Check room capacity
    if (room.size >= roomInfo.maxPlayers) {
      return false;
    }

    // Check password if required
    if (roomInfo.hasPassword && roomInfo.password !== password) {
      return false;
    }

    // Add player to room
    room.add(playerId);
    player.roomId = roomId;

    return true;
  }

  removePlayerFromRoom(playerId) {
    const player = this.players.get(playerId);
    if (!player || !player.roomId) return;

    const room = this.rooms.get(player.roomId);
    if (room) {
      room.delete(playerId);

      // Clean up empty rooms (except default room)
      if (room.size === 0 && player.roomId !== this.defaultRoomId) {
        this.rooms.delete(player.roomId);
        this.roomMetadata.delete(player.roomId);
        console.log(`🧹 Deleted empty room ${player.roomId}`);
      }
    }

    player.roomId = null;
  }

  handleListRooms(playerId, data) {
    const publicRooms = [];

    for (const [roomId, players] of this.rooms) {
      const roomInfo = this.roomMetadata.get(roomId);
      if (roomInfo && roomInfo.isPublic) {
        publicRooms.push({
          id: roomId,
          name: roomInfo.name,
          players: players.size,
          maxPlayers: roomInfo.maxPlayers,
          hasPassword: roomInfo.hasPassword,
          isPublic: roomInfo.isPublic,
        });
      }
    }

    this.sendToPlayer(playerId, "rooms_list", { rooms: publicRooms });
  }

  handleCreateRoom(playerId, data) {
    const player = this.players.get(playerId);
    if (!player) return;

    const roomId = this.createRoom({
      ...data,
      createdBy: playerId,
    });

    const joinSuccess = this.addPlayerToRoom(playerId, roomId, data.password);

    if (joinSuccess) {
      this.sendToPlayer(playerId, "room_created", {
        roomId: roomId,
        roomInfo: this.roomMetadata.get(roomId),
      });
    } else {
      this.sendToPlayer(playerId, "error", {
        message: "Failed to create and join room",
      });
    }
  }

  handleJoinRoom(playerId, data) {
    const joinSuccess = this.addPlayerToRoom(playerId, data.roomId, data.password);

    if (joinSuccess) {
      const player = this.players.get(playerId);
      this.sendToPlayer(playerId, "room_joined", {
        roomId: data.roomId,
        roomInfo: this.roomMetadata.get(data.roomId),
        players: this.getRoomPlayers(data.roomId),
      });

      // Notify other players in room
      this.broadcastToRoom(
        data.roomId,
        "player_joined",
        {
          id: playerId,
          name: player.name,
          color: player.color,
          x: player.x,
          y: player.y,
          level: player.level,
        },
        playerId
      );
    } else {
      this.sendToPlayer(playerId, "error", {
        message: "Failed to join room. Room may be full, require password, or not exist.",
      });
    }
  }

  handleDisconnection(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;

    // Remove from room using the new method
    this.removePlayerFromRoom(playerId);

    // Notify other players in the room (if any)
    if (player.roomId) {
      this.broadcastToRoom(player.roomId, "player_left", {
        playerId: playerId,
        name: player.name,
      });
    }

    // Return color to pool
    this.usedColors.delete(player.color);

    // Remove player
    this.players.delete(playerId);
  }

  startGameLoop() {
    setInterval(() => {
      this.updateGameState();
      this.updateEnemySpawning();
      this.updateEnemies();
    }, 1000 / 20); // 20Hz game loop

    setInterval(() => {
      this.updateDifficulty();
    }, 5000); // Update difficulty every 5 seconds

    setInterval(() => {
      this.cleanupInactivePlayers();
    }, 30000); // Cleanup every 30 seconds
  }

  updateGameState() {
    this.gameState.globalGameTime += 1 / 20; // 20Hz

    // Calculate multiplayer difficulty based on players actually in rooms
    const playersInRooms = Array.from(this.players.values()).filter((p) => p.roomId);
    const playerCount = playersInRooms.length;
    const baseDifficulty = 1.0 + this.gameState.globalGameTime / 300; // Difficulty increases over time
    const playerMultiplier = Math.pow(1.3, Math.max(0, playerCount - 1)); // 30% increase per additional player

    this.gameState.difficulty = baseDifficulty * playerMultiplier;

    // Broadcast game state to players in rooms periodically
    if (Math.floor(this.gameState.globalGameTime * 20) % 100 === 0 && playerCount > 0) {
      // Every 5 seconds, only if there are players in rooms
      this.broadcastToAll("game_state", {
        difficulty: this.gameState.difficulty,
        playerCount: playerCount,
        gameTime: this.gameState.globalGameTime,
      });
    }
  }

  updateEnemySpawning() {
    // Only spawn enemies if there are active players actually in game rooms
    const playersInRooms = Array.from(this.players.values()).filter((p) => p.roomId && p.alive);
    if (playersInRooms.length === 0) return;

    this.enemySpawner.lastSpawn += 1 / 20; // 20Hz
    this.enemySpawner.difficultyTimer += 1 / 20;

    // Increase difficulty over time
    if (this.enemySpawner.difficultyTimer >= this.enemySpawner.difficultyIncrease) {
      this.enemySpawner.spawnRate *= 1.05;
      this.enemySpawner.maxEnemies += 5;
      this.enemySpawner.difficultyTimer = 0;
    }

    // Apply multiplayer difficulty scaling
    const currentSpawnRate = this.enemySpawner.spawnRate * this.gameState.difficulty;
    const currentMaxEnemies = Math.floor(this.enemySpawner.maxEnemies * this.gameState.difficulty);

    // Spawn enemies
    if (
      this.enemySpawner.lastSpawn >= 1.0 / currentSpawnRate &&
      this.gameState.enemies.size < currentMaxEnemies
    ) {
      this.spawnEnemy();
      this.enemySpawner.lastSpawn = 0;
    }
  }

  spawnEnemy() {
    // Get a random active player in a room to spawn near
    const playersInRooms = Array.from(this.players.values()).filter((p) => p.roomId && p.alive);
    if (playersInRooms.length === 0) return;

    const targetPlayer = playersInRooms[Math.floor(Math.random() * playersInRooms.length)];
    const spawnPos = this.getSpawnPosition(targetPlayer.x, targetPlayer.y);
    const enemyType = this.chooseEnemyType();

    const enemyId = this.generateEnemyId();
    const enemyStats = this.enemyTypes[enemyType];

    // Scale enemy stats based on difficulty
    const healthScale = Math.pow(this.gameState.difficulty, 0.7);
    const damageScale = Math.pow(this.gameState.difficulty, 0.5);

    const enemy = {
      id: enemyId,
      type: enemyType,
      // Position as coords
      position: {
        x: spawnPos.x,
        y: spawnPos.y,
      },
      playerId: targetPlayer.id,
      health: Math.floor(enemyStats.health * healthScale),
      maxHealth: Math.floor(enemyStats.health * healthScale),
      damage: Math.floor(enemyStats.damage * damageScale),
      speed: enemyStats.speed,
      radius: enemyStats.radius,
      experienceValue: Math.floor(
        enemyStats.experienceValue * Math.sqrt(this.gameState.difficulty)
      ),
      spawnTime: Date.now(),
    };

    this.gameState.enemies.set(enemyId, enemy);

    // Broadcast enemy spawn only to players in the same room as the target player
    this.broadcastToRoom(targetPlayer.roomId, "enemy_spawned", enemy);

    console.log(
      `👹 Spawned ${enemyType} (${enemyId}) near ${targetPlayer.name} in room ${targetPlayer.roomId}`
    );
  }

  chooseEnemyType() {
    const gameTime = this.gameState.globalGameTime;
    const weights = {
      Zombie: Math.max(0, 100 - gameTime * 2),
      Skeleton: Math.max(0, 50 + gameTime * 0.5),
      Bat: Math.max(0, 30 + gameTime * 0.3),
      Orc: Math.max(0, gameTime > 60 ? 20 + (gameTime - 60) * 0.2 : 0),
      Spider: Math.max(0, gameTime > 120 ? 5 + (gameTime - 120) * 0.1 : 0),
      MajinBuu: Math.max(0, gameTime > 300 ? 2 + (gameTime - 300) * 0.05 : 0),
    };

    const totalWeight = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
    let random = Math.random() * totalWeight;

    for (const [enemyName, weight] of Object.entries(weights)) {
      random -= weight;
      if (random <= 0) {
        return enemyName;
      }
    }

    return "Zombie"; // fallback
  }

  getSpawnPosition(playerX, playerY, minDistance = 800, maxDistance = 1200) {
    const mapSize = 6000;
    const halfMapSize = mapSize / 2;
    let attempts = 0;
    let spawnPos;

    do {
      const angle = Math.random() * Math.PI * 2;
      const distance = minDistance + Math.random() * (maxDistance - minDistance);
      spawnPos = {
        x: playerX + Math.cos(angle) * distance,
        y: playerY + Math.sin(angle) * distance,
      };
      attempts++;

      if (attempts > 20) {
        const shorterDistance = 200 + Math.random() * 200;
        spawnPos = {
          x: playerX + Math.cos(angle) * shorterDistance,
          y: playerY + Math.sin(angle) * shorterDistance,
        };
      }
    } while (
      (spawnPos.x < -halfMapSize ||
        spawnPos.x > halfMapSize ||
        spawnPos.y < -halfMapSize ||
        spawnPos.y > halfMapSize) &&
      attempts < 30
    );

    // Clamp to boundaries
    spawnPos.x = Math.max(-halfMapSize + 50, Math.min(halfMapSize - 50, spawnPos.x));
    spawnPos.y = Math.max(-halfMapSize + 50, Math.min(halfMapSize - 50, spawnPos.y));

    return spawnPos;
  }

  generateEnemyId() {
    return `enemy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  updateEnemies() {
    const deltaTime = 1 / 20; // 20Hz
    const playersInRooms = Array.from(this.players.values()).filter((p) => p.roomId && p.alive);

    // If no players in rooms, don't update enemies
    if (playersInRooms.length === 0) return;

    // Track enemies that need updates
    const enemyUpdates = [];
    const enemiesToRemove = [];

    this.gameState.enemies.forEach((enemy, enemyId) => {
      // Find closest player for AI targeting
      let closestPlayer = null;
      let closestDistance = Infinity;

      playersInRooms.forEach((player) => {
        const distance = Math.sqrt(
          Math.pow(player.x - enemy.x, 2) + Math.pow(player.y - enemy.y, 2)
        );
        if (distance < closestDistance) {
          closestDistance = distance;
          closestPlayer = player;
        }
      });

      if (closestPlayer && closestDistance < 400) {
        // 400 unit aggro range
        // Move towards closest player
        const dx = closestPlayer.x - enemy.x;
        const dy = closestPlayer.y - enemy.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > 0) {
          const directionX = dx / distance;
          const directionY = dy / distance;

          // Update enemy position
          const oldX = enemy.x;
          const oldY = enemy.y;

          enemy.x += directionX * enemy.speed * deltaTime;
          enemy.y += directionY * enemy.speed * deltaTime;

          // Clamp to map boundaries
          const mapSize = 6000;
          const halfMapSize = mapSize / 2;
          enemy.x = Math.max(-halfMapSize, Math.min(halfMapSize, enemy.x));
          enemy.y = Math.max(-halfMapSize, Math.min(halfMapSize, enemy.y));

          // Only send update if enemy moved significantly
          const moveDistance = Math.sqrt(Math.pow(enemy.x - oldX, 2) + Math.pow(enemy.y - oldY, 2));

          if (moveDistance > 5) {
            // Only update if moved more than 5 units
            enemyUpdates.push({
              id: enemyId,
              x: enemy.x,
              y: enemy.y,
              health: enemy.health,
              targetPlayerId: closestPlayer.id,
            });
          }
        }

        // Handle enemy attacks
        if (closestDistance <= 25) {
          // Attack range
          enemy.lastAttack = enemy.lastAttack || 0;
          enemy.lastAttack += deltaTime;

          if (enemy.lastAttack >= 1.0) {
            // 1 second attack cooldown
            // Deal damage to player
            closestPlayer.health = Math.max(0, closestPlayer.health - enemy.damage);
            enemy.lastAttack = 0;

            // Broadcast player damage
            this.broadcastToRoom(closestPlayer.roomId, "player_damaged", {
              playerId: closestPlayer.id,
              damage: enemy.damage,
              newHealth: closestPlayer.health,
              attackerId: enemyId,
            });

            console.log(
              `⚔️ Enemy ${enemyId} attacked ${closestPlayer.name} for ${enemy.damage} damage`
            );
          }
        }
      }

      // Remove enemies that are too far from all players in rooms
      let tooFar = true;
      playersInRooms.forEach((player) => {
        const distance = Math.sqrt(
          Math.pow(player.x - enemy.x, 2) + Math.pow(player.y - enemy.y, 2)
        );
        if (distance < 1500) {
          // Keep enemies within 1500 units of any player
          tooFar = false;
        }
      });

      if (tooFar) {
        enemiesToRemove.push(enemyId);
      }
    });

    // Remove distant enemies
    enemiesToRemove.forEach((enemyId) => {
      this.gameState.enemies.delete(enemyId);

      // Broadcast enemy death to all rooms that have players
      this.rooms.forEach((players, roomId) => {
        if (players.size > 0) {
          this.broadcastToRoom(roomId, "enemy_died", { id: enemyId });
        }
      });
    });

    // Send enemy updates to specific rooms based on enemy locations
    if (enemyUpdates.length > 0) {
      // Group updates by room based on target players
      const updatesByRoom = new Map();

      enemyUpdates.forEach((update) => {
        const targetPlayer = this.players.get(update.targetPlayerId);
        if (targetPlayer && targetPlayer.roomId) {
          if (!updatesByRoom.has(targetPlayer.roomId)) {
            updatesByRoom.set(targetPlayer.roomId, []);
          }
          updatesByRoom.get(targetPlayer.roomId).push(update);
        }
      });

      // Send room-specific updates
      updatesByRoom.forEach((updates, roomId) => {
        this.broadcastToRoom(roomId, "enemies_update", { enemies: updates });
      });
    }
  }

  updateDifficulty() {
    // Send difficulty updates to all rooms
    this.rooms.forEach((players, roomId) => {
      if (players.size > 0) {
        this.broadcastToRoom(roomId, "game_state", {
          difficulty: this.gameState.difficulty,
          playerCount: players.size,
          gameTime: this.gameState.globalGameTime,
        });
      }
    });
  }

  cleanupInactivePlayers() {
    const now = Date.now();
    const timeout = 60000; // 60 seconds timeout

    this.players.forEach((player, playerId) => {
      if (now - player.lastUpdate > timeout) {
        console.log(`🧹 Cleaning up inactive player: ${player.name}`);
        this.handleDisconnection(playerId);
      }
    });
  }

  assignPlayerColor() {
    for (const color of this.playerColors) {
      if (!this.usedColors.has(color)) {
        this.usedColors.add(color);
        return color;
      }
    }

    // If all colors are used, return a random one
    const randomIndex = Math.floor(Math.random() * this.playerColors.length);
    return this.playerColors[randomIndex];
  }

  getRoomPlayers(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return [];

    return Array.from(room).map((playerId) => {
      const player = this.players.get(playerId);
      return {
        id: player.id,
        name: player.name,
        color: player.color,
        x: player.x,
        y: player.y,
        level: player.level,
        alive: player.alive,
      };
    });
  }

  sendToPlayer(playerId, type, data) {
    const player = this.players.get(playerId);
    if (!player || player.ws.readyState !== WebSocket.OPEN) return;

    try {
      player.ws.send(
        JSON.stringify({
          type,
          data,
          timestamp: Date.now(),
        })
      );
    } catch (error) {
      console.error(`❌ Failed to send message to player ${playerId}:`, error);
    }
  }

  broadcastToRoom(roomId, type, data, excludePlayerId = null) {
    const room = this.rooms.get(roomId);
    if (!room) return;

    room.forEach((playerId) => {
      if (playerId !== excludePlayerId) {
        this.sendToPlayer(playerId, type, data);
      }
    });
  }

  broadcastToAll(type, data) {
    this.players.forEach((player, playerId) => {
      this.sendToPlayer(playerId, type, data);
    });
  }

  getServerStats() {
    const playersInRooms = Array.from(this.players.values()).filter((p) => p.roomId);
    return {
      totalConnections: this.players.size,
      playersInGame: playersInRooms.length,
      roomCount: this.rooms.size,
      activeEnemies: this.gameState.enemies.size,
      uptime: process.uptime(),
      difficulty: this.gameState.difficulty,
      gameTime: this.gameState.globalGameTime,
    };
  }
}

// Create and start server
const gameServer = new GameServer(8080);

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("\n🛑 Shutting down server...");
  if (gameServer.wss) {
    gameServer.wss.close(() => {
      console.log("✅ Server closed gracefully");
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});

// Log server stats every minute
setInterval(() => {
  const stats = gameServer.getServerStats();
  console.log(
    `📊 Server Stats - Connected: ${stats.totalConnections}, In Game: ${
      stats.playersInGame
    }, Rooms: ${stats.roomCount}, Enemies: ${
      stats.activeEnemies
    }, Difficulty: ${stats.difficulty.toFixed(2)}, Uptime: ${Math.floor(stats.uptime)}s`
  );
}, 60000);
