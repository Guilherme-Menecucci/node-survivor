// Multiplayer networking client
// Handles WebSocket communication with the game server

class MultiplayerClient {
  constructor(game) {
    this.game = game;
    this.socket = null;
    this.connected = false;
    this.playerId = null;
    this.playerColor = null;
    this.roomId = null;
    this.remotePlayers = new Map(); // playerId -> RemotePlayer
    this.lastSyncTime = 0;
    this.syncInterval = 1000 / 60; // 60Hz sync rate

    // Network stats
    this.ping = 0;
    this.lastPingTime = 0;

    // Server info
    this.serverUrl = "ws://localhost:8080";
  }

  async connect(playerName = "Player", options = {}) {
    try {
      console.log("🌐 Connecting to multiplayer orchestrator...");
      this.socket = new WebSocket(this.serverUrl);

      return new Promise((resolve, reject) => {
        this.socket.onopen = () => {
          console.log("✅ Connected to orchestrator");
          this.connected = true;

          // Send join request with enhanced options
          this.send("join", {
            name: playerName,
            version: "2.0.0",
            options: options,
          });

          // Set up connection timeout
          const timeout = setTimeout(() => {
            reject(new Error("Connection timeout"));
          }, 10000);

          // Wait for successful join confirmation
          const originalHandler = this.handleMessage.bind(this);
          this.handleMessage = (message) => {
            if (message.type === "joined") {
              clearTimeout(timeout);
              this.handleMessage = originalHandler;
              this.handleJoined(message.data);

              // If we have container port, connect to game room
              if (message.data.containerPort) {
                this.connectToGameRoom(message.data.containerPort, playerName)
                  .then(() => resolve(true))
                  .catch(reject);
              } else {
                resolve(true);
              }
            } else if (message.type === "error") {
              clearTimeout(timeout);
              this.handleMessage = originalHandler;
              reject(new Error(message.data.message));
            } else {
              originalHandler(message);
            }
          };
        };

        this.socket.onmessage = (event) => {
          this.handleMessage(JSON.parse(event.data));
        };

        this.socket.onclose = () => {
          console.log("🔌 Disconnected from orchestrator");
          this.connected = false;
          this.cleanup();
        };

        this.socket.onerror = (error) => {
          console.error("❌ WebSocket error:", error);
          this.connected = false;
          reject(error);
        };
      });
    } catch (error) {
      console.error("❌ Failed to connect:", error);
      return false;
    }
  }

  async connectToGameRoom(port, playerName) {
    try {
      console.log(`🎮 Connecting to game room on port ${port}...`);

      // Close orchestrator connection and connect to game room
      if (this.socket) {
        this.socket.close();
      }

      this.gameRoomSocket = new WebSocket(`ws://localhost:${port}`);
      this.gameRoomPort = port;

      return new Promise((resolve, reject) => {
        this.gameRoomSocket.onopen = () => {
          console.log(`✅ Connected to game room on port ${port}`);
          this.connected = true;

          // Join the game room
          this.sendToGameRoom("join_room", {
            name: playerName,
            playerId: this.playerId,
            x: this.game.player.position.x,
            y: this.game.player.position.y,
            weapons: this.game.player.weapons.map((w) => w.type),
            skills: this.game.player.skills || [],
          });

          resolve();
        };

        this.gameRoomSocket.onmessage = (event) => {
          this.handleGameRoomMessage(JSON.parse(event.data));
        };

        this.gameRoomSocket.onclose = () => {
          console.log("🔌 Disconnected from game room");
          this.connected = false;
          this.cleanup();
        };

        this.gameRoomSocket.onerror = (error) => {
          console.error("❌ Game room WebSocket error:", error);
          this.connected = false;
          reject(error);
        };
      });
    } catch (error) {
      console.error("❌ Failed to connect to game room:", error);
      throw error;
    }
  }

  disconnect() {
    if (this.gameRoomSocket) {
      this.gameRoomSocket.close();
    }
    if (this.socket) {
      this.socket.close();
    }
    this.cleanup();
  }

  cleanup() {
    this.connected = false;
    this.playerId = null;
    this.roomId = null;
    this.gameRoomPort = null;
    this.remotePlayers.clear();
  }

  send(type, data = {}) {
    if (!this.connected || !this.socket) return;

    const message = {
      type,
      data,
      timestamp: Date.now(),
    };

    try {
      this.socket.send(JSON.stringify(message));
    } catch (error) {
      console.error("❌ Failed to send message to orchestrator:", error);
    }
  }

  sendToGameRoom(type, data = {}) {
    if (!this.connected || !this.gameRoomSocket) return;

    const message = {
      type,
      data,
      timestamp: Date.now(),
    };

    try {
      this.gameRoomSocket.send(JSON.stringify(message));
    } catch (error) {
      console.error("❌ Failed to send message to game room:", error);
    }
  }

  handleMessage(message) {
    const { type, data } = message;

    switch (type) {
      case "joined":
        this.handleJoined(data);
        break;

      case "rooms_list":
        this.handleRoomsList(data);
        break;

      case "room_created":
        this.handleRoomCreated(data);
        break;

      case "room_joined":
        this.handleRoomJoined(data);
        break;

      case "pong":
        this.handlePong(data);
        break;

      case "error":
        console.error("❌ Orchestrator error:", data.message);
        break;

      default:
        console.warn("⚠️ Unknown orchestrator message type:", type);
    }
  }

  handleGameRoomMessage(message) {
    const { type, data } = message;

    switch (type) {
      case "room_joined":
        this.handleGameRoomJoined(data);
        break;

      case "player_joined":
        this.handlePlayerJoined(data);
        break;

      case "player_left":
        this.handlePlayerLeft(data);
        break;

      case "player_update":
        this.handlePlayerUpdate(data);
        break;

      case "game_state_update":
        this.handleGameStateUpdate(data);
        break;

      case "enemy_spawned":
        this.handleEnemySpawned(data);
        break;

      case "enemy_died":
        this.handleEnemyDied(data);
        break;

      case "enemies_update":
        this.handleEnemiesUpdate(data);
        break;

      case "enemies_removed":
        this.handleEnemiesRemoved(data);
        break;

      case "projectile_spawned":
        this.handleProjectileSpawned(data);
        break;

      case "projectiles_update":
        this.handleProjectilesUpdate(data);
        break;

      case "projectiles_removed":
        this.handleProjectilesRemoved(data);
        break;

      case "pickup_spawned":
        this.handlePickupSpawned(data);
        break;

      case "pickup_collected":
        this.handlePickupCollected(data);
        break;

      case "pickups_removed":
        this.handlePickupsRemoved(data);
        break;

      case "player_attacked":
        this.handlePlayerAttacked(data);
        break;

      case "player_revived":
        this.handlePlayerRevived(data);
        break;

      case "player_skill_used":
        this.handlePlayerSkillUsed(data);
        break;

      case "pong":
        this.handlePong(data);
        break;

      case "error":
        console.error("❌ Game room error:", data.message);
        break;

      default:
        console.warn("⚠️ Unknown game room message type:", type);
    }
  }

  handleJoined(data) {
    this.playerId = data.playerId;
    this.playerColor = data.color;
    this.roomId = data.roomId;

    console.log(`🎮 Assigned to room ${this.roomId} as player ${this.playerId}`);

    // Set player color
    if (this.game.player) {
      this.game.player.color = this.playerColor;
      this.game.player.multiplayerId = this.playerId;
    }
  }

  handleGameRoomJoined(data) {
    console.log(`🏠 Successfully joined game room ${data.roomId}`);

    // Initialize existing players in the room
    if (data.players) {
      data.players.forEach((playerData) => {
        if (playerData.id !== this.playerId) {
          this.addRemotePlayer(playerData);
        }
      });
    }

    // Initialize existing enemies
    if (data.enemies) {
      data.enemies.forEach((enemyData) => {
        this.handleEnemySpawned(enemyData);
      });
    }

    // Initialize existing pickups
    if (data.pickups) {
      if (data.pickups.experienceGems) {
        data.pickups.experienceGems.forEach((gem) => {
          this.handlePickupSpawned(gem);
        });
      }
      if (data.pickups.pickups) {
        data.pickups.pickups.forEach((pickup) => {
          this.handlePickupSpawned(pickup);
        });
      }
    }
  }

  handlePlayerJoined(data) {
    console.log(`👤 Player ${data.name} joined`);
    this.addRemotePlayer(data);
  }

  handlePlayerLeft(data) {
    console.log(`👋 Player ${data.name} left`);
    this.remotePlayers.delete(data.playerId);
  }

  handlePlayerUpdate(data) {
    const remotePlayer = this.remotePlayers.get(data.playerId);
    if (remotePlayer) {
      remotePlayer.updateFromNetwork(data);
    }
  }

  handleGameState(data) {
    // Handle global game state updates (difficulty, etc.)
    if (data.difficulty) {
      this.game.enemySpawner.applyMultiplayerDifficulty(data.difficulty);
    }
  }

  handleEnemySpawned(data) {
    // Spawn enemy from server data for synchronization
    const enemyType = EnemyTypes[data.type];
    if (enemyType) {
      const enemy = new enemyType(data.position.x, data.position.y);
      enemy.networkId = data.id;
      enemy.health = data.health;
      enemy.maxHealth = data.maxHealth;
      enemy.damage = data.damage;
      enemy.speed = data.speed;
      enemy.experienceValue = data.experienceValue;
      enemy.serverControlled = true; // Mark as server-controlled

      enemy.target = data.playerId;

      // Initialize interpolation for smooth movement
      enemy.targetPosition = new Vector2(data.position.x, data.position.y);
      enemy.interpolationSpeed = 8;

      this.game.enemies.push(enemy);
      console.log(
        `👹 Server spawned ${data.type} at (${Math.round(data.position.x)}, ${Math.round(
          data.position.y
        )})`
      );
    }
  }

  handleEnemyDied(data) {
    // Remove enemy by network ID
    const enemyIndex = this.game.enemies.findIndex((e) => e.networkId === data.id);
    if (enemyIndex !== -1) {
      const enemy = this.game.enemies[enemyIndex];
      console.log(`💀 Server removed ${enemy.enemyType || "enemy"} (${data.id})`);
      this.game.enemies.splice(enemyIndex, 1);
    }
  }

  handlePong(data) {
    this.ping = Date.now() - this.lastPingTime;
  }

  handlePlayerRevived(data) {
    console.log(`🔄 ${data.revivedPlayerName} was revived by ${data.reviverPlayerName}`);
    console.log(`Revival data:`, {
      revivedPlayerId: data.revivedPlayerId,
      myPlayerId: this.playerId,
      isMe: data.revivedPlayerId === this.playerId,
    });

    // Update local player if they were revived
    if (data.revivedPlayerId === this.playerId && this.game.player) {
      console.log(`🔄 Reviving local player!`);
      this.game.player.revive();
    }

    // Update remote player
    const remotePlayer = this.remotePlayers.get(data.revivedPlayerId);
    if (remotePlayer) {
      console.log(`🔄 Reviving remote player: ${remotePlayer.name}`);
      remotePlayer.revive();
    }
  }

  addRemotePlayer(playerData) {
    const remotePlayer = new RemotePlayer(
      playerData.x || 0,
      playerData.y || 0,
      playerData.name,
      playerData.color
    );
    remotePlayer.networkId = playerData.id;
    remotePlayer.level = playerData.level || 1;
    this.remotePlayers.set(playerData.id, remotePlayer);
  }

  update(deltaTime) {
    if (!this.connected) return;

    // Send player updates to game room
    this.lastSyncTime += deltaTime * 1000;
    if (this.lastSyncTime >= this.syncInterval) {
      this.sendPlayerUpdate();
      this.lastSyncTime = 0;
    }

    // Send ping every 5 seconds
    if (Date.now() - this.lastPingTime > 5000) {
      this.sendPing();
    }

    // Update remote players
    this.remotePlayers.forEach((player) => {
      player.update(deltaTime);
    });
  }

  sendPlayerUpdate() {
    if (!this.game.player) return;

    const player = this.game.player;
    this.sendToGameRoom("player_update", {
      x: player.position.x,
      y: player.position.y,
      vx: player.velocity.x,
      vy: player.velocity.y,
      health: player.health,
      maxHealth: player.maxHealth,
      level: player.level,
      experience: player.experience,
      experienceToNext: player.experienceToNext,
      alive: player.alive,
      weapons: player.weapons.map((w) => ({ type: w.type, level: w.level })),
      skills: player.skills || [],
      revivedTime: player.revivedTime || 0,
      isReviving: player.isReviving || false,
      revivingPlayerId: player.revivingPlayerId || null,
      deathTime: player.deathTime || 0,
      deathTimeout: player.deathTimeout || 0,
      revivalTimer: player.revivalTimer || 0,
    });
  }

  sendPing() {
    this.lastPingTime = Date.now();
    this.sendToGameRoom("ping", { timestamp: this.lastPingTime });
  }

  // Send enemy death notification to game room
  sendEnemyDied(enemyId) {
    this.sendToGameRoom("enemy_damaged", { enemyId, damage: 9999 }); // Let server handle death
  }

  // Send weapon fired notification to game room
  sendWeaponFired(weaponType, x, y, vx, vy, damage, options = {}) {
    this.sendToGameRoom("player_weapon_fired", {
      weaponType,
      x,
      y,
      vx,
      vy,
      damage,
      ...options,
    });
  }

  // Send skill used notification to game room
  sendSkillUsed(skill, x, y) {
    this.sendToGameRoom("player_skill_used", {
      skill,
      x,
      y,
    });
  }

  // Send pickup collected notification to game room
  sendPickupCollected(pickupId) {
    this.sendToGameRoom("pickup_collected", { pickupId });
  }

  // Send player revived notification to game room
  sendPlayerRevived(revivedPlayerId) {
    this.sendToGameRoom("player_revived", { revivedPlayerId });
  }

  handleGameStateUpdate(data) {
    // Handle game state updates from the room container
    if (data.difficulty) {
      this.difficulty = data.difficulty;
    }
    if (data.gameTime) {
      this.gameTime = data.gameTime;
    }
    if (data.playerCount) {
      this.playerCount = data.playerCount;
    }
    if (data.enemyCount) {
      this.enemyCount = data.enemyCount;
    }
  }

  handleEnemiesRemoved(data) {
    // Remove enemies by network IDs
    data.enemyIds.forEach((enemyId) => {
      const enemyIndex = this.game.enemies.findIndex((e) => e.networkId === enemyId);
      if (enemyIndex !== -1) {
        this.game.enemies.splice(enemyIndex, 1);
      }
    });
  }

  handleProjectileSpawned(data) {
    // Create projectile from server data
    const projectile = new Projectile(
      data.x,
      data.y,
      data.vx,
      data.vy,
      data.damage,
      null // owner will be set by ID lookup
    );
    projectile.networkId = data.id;
    projectile.type = data.type;
    projectile.speed = data.speed;
    projectile.range = data.range;
    projectile.piercing = data.piercing;
    projectile.serverControlled = true;

    this.game.projectiles.push(projectile);
  }

  handleProjectilesUpdate(data) {
    // Update projectile positions from server
    data.projectiles.forEach((update) => {
      const projectile = this.game.projectiles.find((p) => p.networkId === update.id);
      if (projectile) {
        projectile.position.x = update.x;
        projectile.position.y = update.y;
      }
    });
  }

  handleProjectilesRemoved(data) {
    // Remove projectiles by network IDs
    data.projectileIds.forEach((projectileId) => {
      const projectileIndex = this.game.projectiles.findIndex((p) => p.networkId === projectileId);
      if (projectileIndex !== -1) {
        this.game.projectiles.splice(projectileIndex, 1);
      }
    });
  }

  handlePickupSpawned(data) {
    // Create pickup from server data
    let pickup;
    if (data.type === "ExperienceGem") {
      pickup = new ExperienceGem(data.x, data.y, data.value || 1);
    } else if (data.type === "HealthPickup") {
      pickup = new HealthPickup(data.x, data.y);
    } else if (data.type === "MagnetPickup") {
      pickup = new MagnetPickup(data.x, data.y);
    }

    if (pickup) {
      pickup.networkId = data.id;
      pickup.serverControlled = true;
      this.game.experienceGems.push(pickup);
    }
  }

  handlePickupCollected(data) {
    // Remove pickup from local game state
    const pickupIndex = this.game.experienceGems.findIndex((p) => p.networkId === data.pickupId);
    if (pickupIndex !== -1) {
      this.game.experienceGems.splice(pickupIndex, 1);
    }

    // Apply effect if it was collected by local player
    if (data.playerId === this.playerId && this.game.player) {
      if (data.type === "ExperienceGem") {
        this.game.player.gainExperience(data.value || 1);
      } else if (data.type === "HealthPickup") {
        this.game.player.heal(25);
      }
    }
  }

  handlePickupsRemoved(data) {
    // Remove pickups by network IDs (expired pickups)
    data.pickupIds.forEach((pickupId) => {
      const pickupIndex = this.game.experienceGems.findIndex((p) => p.networkId === pickupId);
      if (pickupIndex !== -1) {
        this.game.experienceGems.splice(pickupIndex, 1);
      }
    });
  }

  handlePlayerAttacked(data) {
    // Handle player being attacked by enemy
    if (data.playerId === this.playerId && this.game.player) {
      this.game.player.takeDamage(data.damage);

      if (data.playerDied) {
        this.game.player.die();
      }

      console.log(`💔 Attacked by enemy ${data.attackerId} for ${data.damage} damage`);
    }

    // Update remote player health
    const remotePlayer = this.remotePlayers.get(data.playerId);
    if (remotePlayer) {
      remotePlayer.health = data.newHealth;
      if (data.playerDied) {
        remotePlayer.alive = false;
        remotePlayer.deathTime = Date.now();
      }
    }
  }

  handlePlayerSkillUsed(data) {
    // Handle skill effects from other players
    const remotePlayer = this.remotePlayers.get(data.playerId);
    if (remotePlayer) {
      // Visual effects for skill usage
      console.log(`✨ Player ${remotePlayer.name} used skill: ${data.skill.type}`);

      // Create visual effect at skill location
      if (this.game.effects) {
        // Add skill effect visualization
        const effect = new Effect(data.x, data.y, data.skill.type);
        this.game.effects.push(effect);
      }
    }
  }

  handlePlayerDamaged(data) {
    // Update local player health if they were damaged
    if (data.playerId === this.playerId && this.game.player) {
      this.game.player.health = data.newHealth;
      console.log(`💔 Took ${data.damage} damage from server enemy, health: ${data.newHealth}`);
    }

    // Update remote player health
    const remotePlayer = this.remotePlayers.get(data.playerId);
    if (remotePlayer) {
      remotePlayer.health = data.newHealth;
    }
  }

  handleEnemiesUpdate(data) {
    // Update enemy positions from server
    data.enemies.forEach((update) => {
      const enemy = this.game.enemies.find((e) => e.networkId === update.id);
      if (enemy) {
        // Store target position for smooth interpolation
        if (!enemy.targetPosition) {
          enemy.targetPosition = new Vector2(update.x, update.y);
        } else {
          enemy.targetPosition.x = update.x;
          enemy.targetPosition.y = update.y;
        }

        // Update health immediately
        enemy.health = update.health;

        // Disable client-side AI for server-managed enemies
        enemy.serverControlled = true;

        // Set interpolation speed if not already set
        if (!enemy.interpolationSpeed) {
          enemy.interpolationSpeed = 8; // Smooth movement speed
        }
      }
    });
  }

  // Get all players for rendering
  getAllPlayers() {
    const players = Array.from(this.remotePlayers.values());
    if (this.game.player) {
      players.push(this.game.player);
    }
    return players;
  }

  getPlayerCount() {
    return this.remotePlayers.size + (this.game.player ? 1 : 0);
  }

  isHost() {
    // First player in room is considered host for some decisions
    return this.playerId && this.playerId.endsWith("_1");
  }

  // Room management methods
  requestRoomsList() {
    this.send("list_rooms", {});
  }

  createRoom(roomOptions) {
    this.send("create_room", roomOptions);
  }

  joinRoom(roomId, password = null) {
    this.send("join_room", { roomId, password });
  }

  handleRoomsList(data) {
    // This will be handled by the MenuManager
    if (window.menuManager) {
      window.menuManager.handleRoomsList(data.rooms);
    }
  }

  handleRoomCreated(data) {
    console.log(`🏠 Room created: ${data.roomInfo.name} (${data.roomId})`);
    // Room creation successful, handleJoined will be called next
  }

  handleRoomJoined(data) {
    console.log(`🚪 Joined room: ${data.roomInfo.name} (${data.roomId})`);
    // Room join successful, handleJoined will be called next
  }
}

// Remote player representation
class RemotePlayer extends Entity {
  constructor(x, y, name, color) {
    super(x, y, 25);
    this.name = name;
    this.color = color;
    this.networkId = null;
    this.level = 1;
    this.experience = 0;
    this.experienceToNext = 100;
    this.revivedTime = 0;
    this.isReviving = false;
    this.revivingPlayerId = null;

    // Network interpolation
    this.targetPosition = new Vector2(x, y);
    this.targetVelocity = new Vector2(0, 0);
    this.interpolationSpeed = 10;

    // Visual effects
    this.nameTag = true;
    this.lastUpdateTime = Date.now();

    // Load different SVG or use fallback
    this.loadSVG("assets/goku.svg", 1.6);
  }

  updateFromNetwork(data) {
    this.targetPosition = new Vector2(data.x, data.y);
    this.targetVelocity = new Vector2(data.vx || 0, data.vy || 0);
    this.health = data.health;
    this.maxHealth = data.maxHealth;
    this.level = data.level || 1;
    this.experience = data.experience || 0;
    this.experienceToNext = data.experienceToNext || 100;
    this.alive = data.alive;
    this.revivedTime = data.revivedTime || 0;
    this.isReviving = data.isReviving || false;
    this.revivingPlayerId = data.revivingPlayerId || null;
    this.deathTime = data.deathTime || 0;
    this.deathTimeout = data.deathTimeout || 0;
    this.revivalTimer = data.revivalTimer || 0;
    this.lastUpdateTime = Date.now();
  }

  update(deltaTime) {
    // Interpolate to target position for smooth movement
    const posDiff = this.targetPosition.subtract(this.position);
    const moveSpeed = Math.min(this.interpolationSpeed * deltaTime, 1.0);

    this.position = this.position.add(posDiff.multiply(moveSpeed));
    this.velocity = this.velocity.add(
      this.targetVelocity.subtract(this.velocity).multiply(moveSpeed)
    );

    // Fade out if no updates received (player might be lagging)
    const timeSinceUpdate = Date.now() - this.lastUpdateTime;
    this.alpha = timeSinceUpdate > 3000 ? 0.5 : 1.0;

    super.update(deltaTime);
  }

  revive() {
    this.alive = true;
    this.health = this.maxHealth * 0.5;
    this.revivedTime = 0;
    this.deathTime = 0;
    this.deathTimeout = 0;
    this.revivalTimer = 0;
  }

  render(ctx, camera) {
    // Set alpha for disconnected players
    ctx.globalAlpha = this.alpha || 1.0;

    // Render player (different appearance if dead)
    if (!this.alive) {
      this.renderDeadPlayer(ctx, camera);
    } else {
      super.render(ctx, camera);
    }

    // Render name tag
    if (this.nameTag) {
      this.renderNameTag(ctx, camera);
    }

    // Render revival progress if being revived
    if (!this.alive && this.revivalTimer > 0) {
      this.renderRevivalProgress(ctx, camera);
    }

    ctx.globalAlpha = 1.0;
  }

  renderDeadPlayer(ctx, camera) {
    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Dead player appearance - gray cross
    ctx.strokeStyle = this.color + "66"; // Semi-transparent
    ctx.lineWidth = 4;
    ctx.lineCap = "round";

    const size = this.radius;
    ctx.beginPath();
    ctx.moveTo(screenPos.x - size, screenPos.y - size);
    ctx.lineTo(screenPos.x + size, screenPos.y + size);
    ctx.moveTo(screenPos.x + size, screenPos.y - size);
    ctx.lineTo(screenPos.x - size, screenPos.y + size);
    ctx.stroke();

    // Outline circle
    ctx.strokeStyle = this.color + "99";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  renderRevivalProgress(ctx, camera) {
    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    const timeLeft = Math.max(0, (this.revivalTimer - Date.now()) / 1000);
    const revivalProgress = Math.min((3 - timeLeft) / 3.0, 1.0); // 3 second revival
    const radius = this.radius + 10;

    // Revival circle background
    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Revival progress arc
    ctx.strokeStyle = "#00ff00";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(
      screenPos.x,
      screenPos.y,
      radius,
      -Math.PI / 2,
      -Math.PI / 2 + revivalProgress * Math.PI * 2
    );
    ctx.stroke();

    // Revival text
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText("REVIVING...", screenPos.x, screenPos.y - radius - 15);
  }

  renderNameTag(ctx, camera) {
    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Name background
    const nameWidth = ctx.measureText(this.name).width + 8;
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillRect(screenPos.x - nameWidth / 2, screenPos.y - this.radius - 25, nameWidth, 16);

    // Name text
    ctx.fillStyle = this.color;
    ctx.font = "12px Arial";
    ctx.textAlign = "center";
    ctx.fillText(this.name, screenPos.x, screenPos.y - this.radius - 12);

    // Level indicator
    ctx.fillStyle = "gold";
    ctx.font = "bold 10px Arial";
    ctx.fillText(`Lv.${this.level}`, screenPos.x, screenPos.y + this.radius + 15);
  }
}

// Export for use in game
window.MultiplayerClient = MultiplayerClient;
window.RemotePlayer = RemotePlayer;
