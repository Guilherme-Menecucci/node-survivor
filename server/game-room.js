// Game Room Container Service
// Manages a single game room with all game logic isolated

const WebSocket = require("ws");
const { v4: uuidv4 } = require("uuid");
const gameConstants = require("./shared/game-constants");

class GameRoom {
  constructor(roomId, options = {}) {
    this.roomId = roomId;
    this.port = options.port || 8081;
    this.maxPlayers = options.maxPlayers || 4;
    this.isPublic = options.isPublic !== false;
    this.hasPassword = !!options.password;
    this.password = options.password || null;
    this.createdAt = Date.now();
    this.createdBy = options.createdBy || null;

    // Game state
    this.gameTime = 0;
    this.difficulty = 1.0;
    this.lastDifficultyIncrease = 0;

    // Entities
    this.players = new Map();
    this.enemies = new Map();
    this.projectiles = new Map();
    this.experienceGems = new Map();
    this.pickups = new Map();
    this.effects = new Map();

    // Enemy spawning system
    this.enemySpawner = {
      spawnRate: gameConstants.GAME_CONFIG.SPAWN_RATE_BASE,
      lastSpawn: 0,
      maxEnemies: gameConstants.GAME_CONFIG.MAX_ENEMIES_BASE,
      difficultyTimer: 0,
    };

    // WebSocket server for this room
    this.wss = null;
    this.running = false;

    // Performance monitoring
    this.stats = {
      tickCount: 0,
      lastStatsTime: Date.now(),
      avgTickTime: 0,
      totalTickTime: 0,
    };

    this.init();
  }

  init() {
    console.log(`🏠 Initializing Game Room ${this.roomId} on port ${this.port}`);
    this.startServer();
    this.startGameLoop();
  }

  startServer() {
    this.wss = new WebSocket.Server({
      port: this.port,
      perMessageDeflate: false,
    });

    console.log(`🚀 Game Room ${this.roomId} WebSocket server running on port ${this.port}`);

    this.wss.on("connection", (ws, request) => {
      console.log(`👤 New client connected to room ${this.roomId}`);
      this.handleConnection(ws);
    });

    this.wss.on("error", (error) => {
      console.error(`❌ WebSocket server error in room ${this.roomId}:`, error);
    });

    this.running = true;
  }

  handleConnection(ws) {
    const playerId = uuidv4();

    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data);
        this.handleMessage(playerId, message, ws);
      } catch (error) {
        console.error(`❌ Invalid message from client in room ${this.roomId}:`, error);
      }
    });

    ws.on("close", () => {
      console.log(`👋 Player ${playerId} disconnected from room ${this.roomId}`);
      this.handleDisconnection(playerId);
    });

    ws.on("error", (error) => {
      console.error(`❌ WebSocket error in room ${this.roomId}:`, error);
      this.handleDisconnection(playerId);
    });

    // Store WebSocket reference
    ws.playerId = playerId;
  }

  handleMessage(playerId, message, ws) {
    const { type, data } = message;

    switch (type) {
      case "join_room":
        this.handlePlayerJoin(playerId, data, ws);
        break;

      case "player_update":
        this.handlePlayerUpdate(playerId, data);
        break;

      case "player_skill_used":
        this.handlePlayerSkillUsed(playerId, data);
        break;

      case "player_weapon_fired":
        this.handlePlayerWeaponFired(playerId, data);
        break;

      case "player_revived":
        this.handlePlayerRevived(playerId, data);
        break;

      case "enemy_damaged":
        this.handleEnemyDamaged(playerId, data);
        break;

      case "pickup_collected":
        this.handlePickupCollected(playerId, data);
        break;

      case "ping":
        this.handlePing(playerId, data);
        break;

      default:
        console.warn(`⚠️ Unknown message type in room ${this.roomId}: ${type}`);
    }
  }

  handlePlayerJoin(playerId, data, ws) {
    // Check if room is full
    if (this.players.size >= this.maxPlayers) {
      this.sendToPlayer(playerId, ws, "join_failed", { reason: "Room is full" });
      ws.close();
      return;
    }

    // Check password if required
    if (this.hasPassword && this.password !== data.password) {
      this.sendToPlayer(playerId, ws, "join_failed", { reason: "Invalid password" });
      ws.close();
      return;
    }

    // Create player
    const player = {
      id: playerId,
      ws: ws,
      name: data.name || `Player_${playerId.slice(0, 8)}`,
      color: this.assignPlayerColor(),
      x: data.x || 0,
      y: data.y || 0,
      vx: 0,
      vy: 0,
      health: gameConstants.PLAYER_CONFIG.BASE_HEALTH,
      maxHealth: gameConstants.PLAYER_CONFIG.BASE_HEALTH,
      level: 1,
      experience: 0,
      experienceToNext: gameConstants.PLAYER_CONFIG.EXPERIENCE_CURVE,
      alive: true,
      weapons: data.weapons || [],
      skills: data.skills || [],
      stats: {
        killCount: 0,
        damageDealt: 0,
        experienceGained: 0,
        timePlayed: 0,
      },
      lastUpdate: Date.now(),
      joinedAt: Date.now(),
    };

    this.players.set(playerId, player);

    // Send join confirmation
    this.sendToPlayer(playerId, ws, "room_joined", {
      roomId: this.roomId,
      playerId: playerId,
      color: player.color,
      gameTime: this.gameTime,
      difficulty: this.difficulty,
      players: this.getPlayersData(),
      enemies: this.getEnemiesData(),
      pickups: this.getPickupsData(),
    });

    // Notify other players
    this.broadcastToRoom(
      "player_joined",
      {
        player: this.getPlayerData(player),
      },
      playerId
    );

    console.log(
      `✅ Player ${player.name} joined room ${this.roomId} (${this.players.size}/${this.maxPlayers})`
    );
  }

  handlePlayerUpdate(playerId, data) {
    const player = this.players.get(playerId);
    if (!player) return;

    // Update player state
    const wasAlive = player.alive;
    player.x = data.x || player.x;
    player.y = data.y || player.y;
    player.vx = data.vx || 0;
    player.vy = data.vy || 0;
    player.health = Math.max(0, data.health !== undefined ? data.health : player.health);
    player.level = data.level || player.level;
    player.experience = data.experience || player.experience;
    player.experienceToNext = data.experienceToNext || player.experienceToNext;
    player.alive = data.alive !== false;
    player.weapons = data.weapons || player.weapons;
    player.skills = data.skills || player.skills;
    player.lastUpdate = Date.now();

    // Handle death
    if (wasAlive && !player.alive) {
      player.deathTime = Date.now();
      player.deathTimeout = Date.now() + gameConstants.PLAYER_CONFIG.REVIVAL_TIME;
      console.log(`💀 Player ${player.name} died in room ${this.roomId}`);
    }

    // Broadcast update to other players
    this.broadcastToRoom(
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
        alive: player.alive,
        deathTime: player.deathTime || 0,
        deathTimeout: player.deathTimeout || 0,
      },
      playerId
    );
  }

  handlePlayerSkillUsed(playerId, data) {
    const player = this.players.get(playerId);
    if (!player || !player.alive) return;

    // Process skill effect based on type
    const skill = data.skill;
    console.log(`🎯 Player ${player.name} used skill: ${skill.type}`);

    // Broadcast skill usage to all players
    this.broadcastToRoom("player_skill_used", {
      playerId: playerId,
      skill: skill,
      x: data.x || player.x,
      y: data.y || player.y,
    });
  }

  handlePlayerWeaponFired(playerId, data) {
    const player = this.players.get(playerId);
    if (!player || !player.alive) return;

    // Create projectile
    const projectileId = gameConstants.utils.generateId("projectile");
    const projectile = {
      id: projectileId,
      type: data.weaponType,
      ownerId: playerId,
      x: data.x || player.x,
      y: data.y || player.y,
      vx: data.vx || 0,
      vy: data.vy || 0,
      damage: data.damage || 15,
      speed: data.speed || 300,
      range: data.range || 600,
      piercing: data.piercing || false,
      lifetime: data.lifetime || 3.0,
      createdAt: Date.now(),
    };

    this.projectiles.set(projectileId, projectile);

    // Broadcast projectile spawn
    this.broadcastToRoom("projectile_spawned", projectile);

    console.log(`🏹 Player ${player.name} fired ${data.weaponType}`);
  }

  handlePlayerRevived(playerId, data) {
    const revivedPlayerId = data.revivedPlayerId;
    const revivedPlayer = this.players.get(revivedPlayerId);

    if (revivedPlayer && !revivedPlayer.alive) {
      revivedPlayer.alive = true;
      revivedPlayer.health = Math.floor(
        revivedPlayer.maxHealth * gameConstants.PLAYER_CONFIG.REVIVAL_HEALTH_PERCENT
      );
      revivedPlayer.deathTime = 0;
      revivedPlayer.deathTimeout = 0;

      console.log(
        `🔄 Player ${revivedPlayer.name} was revived by ${
          this.players.get(playerId)?.name
        } in room ${this.roomId}`
      );

      // Broadcast revival
      this.broadcastToRoom("player_revived", {
        revivedPlayerId: revivedPlayerId,
        reviverPlayerId: playerId,
        newHealth: revivedPlayer.health,
      });
    }
  }

  handleEnemyDamaged(playerId, data) {
    const enemy = this.enemies.get(data.enemyId);
    const player = this.players.get(playerId);

    if (!enemy || !player) return;

    const damage = data.damage || 0;
    enemy.health = Math.max(0, enemy.health - damage);
    player.stats.damageDealt += damage;

    if (enemy.health <= 0) {
      // Enemy died
      this.handleEnemyDeath(enemy, player);
    } else {
      // Broadcast enemy damage
      this.broadcastToRoom("enemy_damaged", {
        enemyId: data.enemyId,
        damage: damage,
        newHealth: enemy.health,
        playerId: playerId,
      });
    }
  }

  handleEnemyDeath(enemy, killerPlayer) {
    // Remove enemy
    this.enemies.delete(enemy.id);

    // Give experience to killer
    const expGained = enemy.experienceValue || 1;
    killerPlayer.stats.killCount++;
    killerPlayer.stats.experienceGained += expGained;

    // Create experience gem
    this.createExperienceGem(enemy.x, enemy.y, expGained);

    // Possibly create other pickups
    if (Math.random() < 0.1) {
      // 10% chance
      this.createRandomPickup(enemy.x, enemy.y);
    }

    console.log(`💀 Enemy ${enemy.id} killed by ${killerPlayer.name} (+${expGained} exp)`);

    // Broadcast enemy death
    this.broadcastToRoom("enemy_died", {
      enemyId: enemy.id,
      killedBy: killerPlayer.id,
      experienceGained: expGained,
    });
  }

  handlePickupCollected(playerId, data) {
    const pickup = this.experienceGems.get(data.pickupId) || this.pickups.get(data.pickupId);
    const player = this.players.get(playerId);

    if (!pickup || !player) return;

    // Apply pickup effect
    this.applyPickupEffect(player, pickup);

    // Remove pickup
    this.experienceGems.delete(data.pickupId);
    this.pickups.delete(data.pickupId);

    // Broadcast pickup collection
    this.broadcastToRoom("pickup_collected", {
      pickupId: data.pickupId,
      playerId: playerId,
      type: pickup.type,
      value: pickup.value || 0,
    });
  }

  handlePing(playerId, data) {
    const player = this.players.get(playerId);
    if (player) {
      this.sendToPlayer(playerId, player.ws, "pong", { timestamp: data.timestamp });
    }
  }

  handleDisconnection(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;

    this.players.delete(playerId);

    // Notify other players
    this.broadcastToRoom("player_left", {
      playerId: playerId,
      name: player.name,
    });

    console.log(
      `👋 Player ${player.name} left room ${this.roomId} (${this.players.size}/${this.maxPlayers})`
    );

    // Check if room is empty
    if (this.players.size === 0) {
      console.log(`🧹 Room ${this.roomId} is empty, scheduling cleanup...`);
      setTimeout(() => {
        if (this.players.size === 0) {
          this.shutdown();
        }
      }, 30000); // 30 second grace period
    }
  }

  startGameLoop() {
    const tickInterval = 1000 / gameConstants.GAME_CONFIG.TICK_RATE;

    this.gameLoopInterval = setInterval(() => {
      if (this.players.size > 0) {
        const startTime = Date.now();
        this.updateGameState();
        const endTime = Date.now();

        // Update performance stats
        this.stats.tickCount++;
        this.stats.totalTickTime += endTime - startTime;
        this.stats.avgTickTime = this.stats.totalTickTime / this.stats.tickCount;
      }
    }, tickInterval);

    // Stats logging
    setInterval(() => {
      if (this.players.size > 0) {
        console.log(
          `📊 Room ${this.roomId} - Players: ${this.players.size}, Enemies: ${
            this.enemies.size
          }, Avg Tick: ${this.stats.avgTickTime.toFixed(2)}ms`
        );
      }
    }, 30000);
  }

  updateGameState() {
    const deltaTime = 1 / gameConstants.GAME_CONFIG.TICK_RATE;
    this.gameTime += deltaTime;

    // Update difficulty
    this.updateDifficulty(deltaTime);

    // Update entities
    this.updateEnemySpawning(deltaTime);
    this.updateEnemies(deltaTime);
    this.updateProjectiles(deltaTime);
    this.updatePickups(deltaTime);

    // Cleanup dead entities
    this.cleanup();

    // Send periodic updates
    if (this.stats.tickCount % 100 === 0) {
      // Every 5 seconds
      this.sendGameStateUpdate();
    }
  }

  updateDifficulty(deltaTime) {
    this.enemySpawner.difficultyTimer += deltaTime;

    if (
      this.enemySpawner.difficultyTimer >= gameConstants.GAME_CONFIG.DIFFICULTY_INCREASE_INTERVAL
    ) {
      this.enemySpawner.spawnRate *= 1.05;
      this.enemySpawner.maxEnemies += 5;
      this.enemySpawner.difficultyTimer = 0;

      // Calculate overall difficulty
      const baseDifficulty = 1.0 + this.gameTime / 300;
      const playerMultiplier = Math.pow(1.3, Math.max(0, this.players.size - 1));
      this.difficulty = baseDifficulty * playerMultiplier;

      console.log(`📈 Room ${this.roomId} difficulty increased to ${this.difficulty.toFixed(2)}`);
    }
  }

  updateEnemySpawning(deltaTime) {
    if (this.players.size === 0) return;

    this.enemySpawner.lastSpawn += deltaTime;

    const currentSpawnRate = this.enemySpawner.spawnRate * this.difficulty;
    const currentMaxEnemies = Math.floor(this.enemySpawner.maxEnemies * this.difficulty);

    if (
      this.enemySpawner.lastSpawn >= 1.0 / currentSpawnRate &&
      this.enemies.size < currentMaxEnemies
    ) {
      this.spawnEnemy();
      this.enemySpawner.lastSpawn = 0;
    }
  }

  spawnEnemy() {
    // Get random active player to spawn near
    const alivePlayers = Array.from(this.players.values()).filter((p) => p.alive);
    if (alivePlayers.length === 0) return;

    const targetPlayer = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
    const spawnPos = gameConstants.utils.getSpawnPosition(
      targetPlayer.x,
      targetPlayer.y,
      gameConstants.GAME_CONFIG.SPAWN_DISTANCE_MIN,
      gameConstants.GAME_CONFIG.SPAWN_DISTANCE_MAX
    );

    const enemyType = gameConstants.utils.chooseEnemyType(this.gameTime, this.difficulty);
    const baseStats = gameConstants.ENEMY_TYPES[enemyType];
    const scaledStats = gameConstants.utils.scaleEnemyStats(baseStats, this.difficulty);

    const enemyId = gameConstants.utils.generateId("enemy");
    const enemy = {
      id: enemyId,
      type: enemyType,
      x: spawnPos.x,
      y: spawnPos.y,
      ...scaledStats,
      targetPlayerId: targetPlayer.id,
      lastAttack: 0,
      spawnTime: Date.now(),
    };

    this.enemies.set(enemyId, enemy);

    // Broadcast enemy spawn
    this.broadcastToRoom("enemy_spawned", enemy);

    console.log(`👹 Spawned ${enemyType} in room ${this.roomId} near ${targetPlayer.name}`);
  }

  updateEnemies(deltaTime) {
    const alivePlayers = Array.from(this.players.values()).filter((p) => p.alive);
    if (alivePlayers.length === 0) return;

    const enemyUpdates = [];

    this.enemies.forEach((enemy, enemyId) => {
      // Find closest player
      let closestPlayer = null;
      let closestDistance = Infinity;

      alivePlayers.forEach((player) => {
        const distance = gameConstants.utils.distance(player.x, player.y, enemy.x, enemy.y);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestPlayer = player;
        }
      });

      if (closestPlayer && closestDistance < gameConstants.GAME_CONFIG.AGGRO_RANGE) {
        // Move towards closest player
        const dx = closestPlayer.x - enemy.x;
        const dy = closestPlayer.y - enemy.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > 0) {
          const directionX = dx / distance;
          const directionY = dy / distance;

          const oldX = enemy.x;
          const oldY = enemy.y;

          enemy.x += directionX * enemy.speed * deltaTime;
          enemy.y += directionY * enemy.speed * deltaTime;

          // Clamp to map boundaries
          const clamped = gameConstants.utils.clampToMap(enemy.x, enemy.y);
          enemy.x = clamped.x;
          enemy.y = clamped.y;

          // Track movement for updates
          const moveDistance = gameConstants.utils.distance(oldX, oldY, enemy.x, enemy.y);
          if (moveDistance > 5) {
            enemyUpdates.push({
              id: enemyId,
              x: enemy.x,
              y: enemy.y,
              health: enemy.health,
              targetPlayerId: closestPlayer.id,
            });
          }
        }

        // Handle attacks
        if (closestDistance <= gameConstants.GAME_CONFIG.ATTACK_RANGE) {
          enemy.lastAttack += deltaTime;
          if (enemy.lastAttack >= 1.0) {
            // 1 second cooldown
            this.handleEnemyAttack(enemy, closestPlayer);
            enemy.lastAttack = 0;
          }
        }
      }
    });

    // Send enemy updates
    if (enemyUpdates.length > 0) {
      this.broadcastToRoom("enemies_update", { enemies: enemyUpdates });
    }
  }

  handleEnemyAttack(enemy, targetPlayer) {
    const damage = enemy.damage || 10;
    targetPlayer.health = Math.max(0, targetPlayer.health - damage);

    // Check if player died
    if (targetPlayer.health <= 0 && targetPlayer.alive) {
      targetPlayer.alive = false;
      targetPlayer.deathTime = Date.now();
      targetPlayer.deathTimeout = Date.now() + gameConstants.PLAYER_CONFIG.REVIVAL_TIME;
    }

    // Broadcast attack
    this.broadcastToRoom("player_attacked", {
      playerId: targetPlayer.id,
      attackerId: enemy.id,
      damage: damage,
      newHealth: targetPlayer.health,
      playerDied: !targetPlayer.alive,
    });

    console.log(`⚔️ Enemy ${enemy.id} attacked ${targetPlayer.name} for ${damage} damage`);
  }

  updateProjectiles(deltaTime) {
    const projectileUpdates = [];
    const projectilesToRemove = [];

    this.projectiles.forEach((projectile, projectileId) => {
      // Update position
      projectile.x += projectile.vx * deltaTime;
      projectile.y += projectile.vy * deltaTime;
      projectile.lifetime -= deltaTime;

      // Check lifetime
      if (projectile.lifetime <= 0) {
        projectilesToRemove.push(projectileId);
        return;
      }

      // Check collision with enemies
      this.enemies.forEach((enemy, enemyId) => {
        const distance = gameConstants.utils.distance(projectile.x, projectile.y, enemy.x, enemy.y);
        if (distance <= enemy.radius) {
          // Hit!
          this.handleEnemyDamaged(projectile.ownerId, {
            enemyId: enemyId,
            damage: projectile.damage,
          });

          if (!projectile.piercing) {
            projectilesToRemove.push(projectileId);
          }
        }
      });

      projectileUpdates.push({
        id: projectileId,
        x: projectile.x,
        y: projectile.y,
      });
    });

    // Remove dead projectiles
    projectilesToRemove.forEach((id) => {
      this.projectiles.delete(id);
    });

    // Send updates
    if (projectileUpdates.length > 0) {
      this.broadcastToRoom("projectiles_update", { projectiles: projectileUpdates });
    }

    if (projectilesToRemove.length > 0) {
      this.broadcastToRoom("projectiles_removed", { projectileIds: projectilesToRemove });
    }
  }

  updatePickups(deltaTime) {
    const now = Date.now();
    const pickupsToRemove = [];

    // Update experience gems
    this.experienceGems.forEach((gem, gemId) => {
      if (now - gem.createdAt > gameConstants.PICKUP_TYPES.ExperienceGem.lifetime) {
        pickupsToRemove.push(gemId);
      }
    });

    // Update other pickups
    this.pickups.forEach((pickup, pickupId) => {
      const pickupType = gameConstants.PICKUP_TYPES[pickup.type];
      if (pickupType && now - pickup.createdAt > pickupType.lifetime) {
        pickupsToRemove.push(pickupId);
      }
    });

    // Remove expired pickups
    pickupsToRemove.forEach((id) => {
      this.experienceGems.delete(id);
      this.pickups.delete(id);
    });

    if (pickupsToRemove.length > 0) {
      this.broadcastToRoom("pickups_removed", { pickupIds: pickupsToRemove });
    }
  }

  cleanup() {
    const alivePlayers = Array.from(this.players.values()).filter((p) => p.alive);
    const enemiesToRemove = [];

    // Remove enemies that are too far from all players
    this.enemies.forEach((enemy, enemyId) => {
      let tooFar = true;
      alivePlayers.forEach((player) => {
        const distance = gameConstants.utils.distance(player.x, player.y, enemy.x, enemy.y);
        if (distance < gameConstants.GAME_CONFIG.DESPAWN_DISTANCE) {
          tooFar = false;
        }
      });

      if (tooFar) {
        enemiesToRemove.push(enemyId);
      }
    });

    // Remove distant enemies
    enemiesToRemove.forEach((enemyId) => {
      this.enemies.delete(enemyId);
    });

    if (enemiesToRemove.length > 0) {
      this.broadcastToRoom("enemies_removed", { enemyIds: enemiesToRemove });
    }
  }

  createExperienceGem(x, y, value) {
    const gemId = gameConstants.utils.generateId("gem");
    const gem = {
      id: gemId,
      type: "ExperienceGem",
      x: x,
      y: y,
      value: value,
      createdAt: Date.now(),
    };

    this.experienceGems.set(gemId, gem);

    this.broadcastToRoom("pickup_spawned", gem);
  }

  createRandomPickup(x, y) {
    const pickupTypes = ["HealthPickup", "MagnetPickup"];
    const randomType = pickupTypes[Math.floor(Math.random() * pickupTypes.length)];

    const pickupId = gameConstants.utils.generateId("pickup");
    const pickup = {
      id: pickupId,
      type: randomType,
      x: x,
      y: y,
      createdAt: Date.now(),
    };

    this.pickups.set(pickupId, pickup);

    this.broadcastToRoom("pickup_spawned", pickup);
  }

  applyPickupEffect(player, pickup) {
    switch (pickup.type) {
      case "ExperienceGem":
        player.experience += pickup.value;
        player.stats.experienceGained += pickup.value;
        break;

      case "HealthPickup":
        const healAmount = gameConstants.PICKUP_TYPES.HealthPickup.healAmount;
        player.health = Math.min(player.maxHealth, player.health + healAmount);
        break;

      case "MagnetPickup":
        // Apply magnet effect (handled client-side mostly)
        break;
    }
  }

  assignPlayerColor() {
    const colors = [
      "#4a90e2",
      "#f5a623",
      "#7ed321",
      "#d0021b",
      "#9013fe",
      "#50e3c2",
      "#bd10e0",
      "#b8e986",
    ];

    const usedColors = Array.from(this.players.values()).map((p) => p.color);
    const availableColors = colors.filter((color) => !usedColors.includes(color));

    if (availableColors.length > 0) {
      return availableColors[0];
    }

    // Return random color if all used
    return colors[Math.floor(Math.random() * colors.length)];
  }

  sendGameStateUpdate() {
    this.broadcastToRoom("game_state_update", {
      gameTime: this.gameTime,
      difficulty: this.difficulty,
      playerCount: this.players.size,
      enemyCount: this.enemies.size,
    });
  }

  getPlayersData() {
    return Array.from(this.players.values()).map((player) => this.getPlayerData(player));
  }

  getPlayerData(player) {
    return {
      id: player.id,
      name: player.name,
      color: player.color,
      x: player.x,
      y: player.y,
      level: player.level,
      health: player.health,
      maxHealth: player.maxHealth,
      alive: player.alive,
      deathTime: player.deathTime || 0,
      deathTimeout: player.deathTimeout || 0,
    };
  }

  getEnemiesData() {
    return Array.from(this.enemies.values());
  }

  getPickupsData() {
    return {
      experienceGems: Array.from(this.experienceGems.values()),
      pickups: Array.from(this.pickups.values()),
    };
  }

  sendToPlayer(playerId, ws, type, data) {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(
          JSON.stringify({
            type,
            data,
            timestamp: Date.now(),
          })
        );
      } catch (error) {
        console.error(
          `❌ Failed to send message to player ${playerId} in room ${this.roomId}:`,
          error
        );
      }
    }
  }

  broadcastToRoom(type, data, excludePlayerId = null) {
    this.players.forEach((player, playerId) => {
      if (playerId !== excludePlayerId && player.ws.readyState === WebSocket.OPEN) {
        this.sendToPlayer(playerId, player.ws, type, data);
      }
    });
  }

  getRoomInfo() {
    return {
      id: this.roomId,
      players: this.players.size,
      maxPlayers: this.maxPlayers,
      isPublic: this.isPublic,
      hasPassword: this.hasPassword,
      gameTime: this.gameTime,
      difficulty: this.difficulty,
      createdAt: this.createdAt,
      uptime: Date.now() - this.createdAt,
    };
  }

  shutdown() {
    console.log(`🛑 Shutting down Game Room ${this.roomId}`);

    this.running = false;

    // Clear intervals
    if (this.gameLoopInterval) {
      clearInterval(this.gameLoopInterval);
    }

    // Close all connections
    this.players.forEach((player) => {
      if (player.ws.readyState === WebSocket.OPEN) {
        player.ws.close();
      }
    });

    // Close WebSocket server
    if (this.wss) {
      this.wss.close();
    }

    console.log(`✅ Game Room ${this.roomId} shut down successfully`);
  }
}

// Start game room if run directly
if (require.main === module) {
  const roomId = process.env.ROOM_ID || "test-room";
  const port = parseInt(process.env.ROOM_PORT) || 8081;
  const maxPlayers = parseInt(process.env.MAX_PLAYERS) || 4;
  const isPublic = process.env.IS_PUBLIC !== "false";
  const password = process.env.ROOM_PASSWORD || null;

  const gameRoom = new GameRoom(roomId, {
    port,
    maxPlayers,
    isPublic,
    password,
  });

  // Graceful shutdown
  process.on("SIGINT", () => {
    console.log("\n🛑 Shutting down game room...");
    gameRoom.shutdown();
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    console.log("\n🛑 Received SIGTERM, shutting down game room...");
    gameRoom.shutdown();
    process.exit(0);
  });
}

module.exports = GameRoom;
