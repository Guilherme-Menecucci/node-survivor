// Docker-based VampScript Multiplayer Server
// Orchestrates game room containers for isolated game sessions

const WebSocket = require("ws");
const { v4: uuidv4 } = require("uuid");
const Docker = require("dockerode");
const redis = require("redis");

class DockerGameServer {
  constructor(port = 8080) {
    this.port = port;
    this.wss = null;
    this.docker = new Docker();
    this.redis = null;
    this.players = new Map();
    this.rooms = new Map(); // Local room metadata
    this.containers = new Map(); // Container instances
    this.roomIdCounter = 1;
    this.defaultRoomId = "main";
    this.networkName = process.env.GAME_ROOM_NETWORK || "vampscript-network";

    // Redis availability flag
    this.redisAvailable = false;

    // Container configuration
    this.containerConfig = {
      image: "vampscript-gameroom:latest",
      network: this.networkName,
      restartPolicy: { Name: "unless-stopped" },
      resources: {
        Memory: 256 * 1024 * 1024, // 256MB
        CpuShares: 512, // 50% of a CPU
      },
    };

    // Player colors
    this.playerColors = [
      "#4a90e2",
      "#f5a623",
      "#7ed321",
      "#d0021b",
      "#9013fe",
      "#50e3c2",
      "#bd10e0",
      "#b8e986",
    ];
    this.usedColors = new Set();

    this.init();
  }

  async init() {
    console.log("🐳 Initializing Docker-based VampScript Multiplayer Server...");

    try {
      // Initialize Redis connection
      await this.initRedis();

      // Clean up any leftover containers from previous runs
      await this.cleanupLeftoverContainers();

      // Ensure Docker network exists
      await this.ensureNetwork();

      // Build game room image if needed
      await this.ensureGameRoomImage();

      // Start WebSocket server
      this.startServer();

      // Start monitoring and cleanup routines
      this.startMonitoring();

      // // Create default room
      // await this.ensureDefaultRoom();

      console.log("✅ Docker Game Server initialized successfully!");
    } catch (error) {
      console.error("❌ Failed to initialize Docker Game Server:", error);
      process.exit(1);
    }
  }

  async initRedis() {
    try {
      // Check if Redis is explicitly disabled
      if (process.env.REDIS_HOST === "none" || process.env.REDIS_HOST === "disabled") {
        console.log("📊 Redis disabled by configuration, continuing without Redis");
        this.redis = null;
        this.redisAvailable = false;
        return;
      }

      // Determine Redis host based on environment
      let redisHost = process.env.REDIS_HOST;

      if (!redisHost) {
        // Auto-detect based on environment
        if (process.env.NODE_ENV === "production") {
          redisHost = "redis"; // Docker service name
        } else {
          redisHost = "127.0.0.1"; // Force IPv4 localhost for development
        }
      }

      const redisPort = process.env.REDIS_PORT || 6379;

      console.log(`📊 Attempting to connect to Redis at ${redisHost}:${redisPort}...`);

      this.redis = redis.createClient({
        socket: {
          host: redisHost,
          port: redisPort,
          family: 4, // Force IPv4
          connectTimeout: 5000,
        },
        legacyMode: false,
      });

      // this.redis = redis.createClient({
      //   url: `redis://${redisHost}:${redisPort}`,
      // });

      this.redis.on("error", (error) => {
        console.warn("⚠️ Redis error:", error.message);
      });

      this.redis.on("connect", () => {
        console.log("📊 Connected to Redis");
      });

      this.redis.on("ready", () => {
        console.log("✅ Redis is ready for operations");
      });

      // Try to connect with timeout
      await Promise.race([
        this.redis.connect(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Redis connection timeout")), 10000)
        ),
      ]);

      // Test the connection
      await this.redis.ping();

      this.redisAvailable = true;
      console.log("✅ Redis connection successful and tested");
    } catch (error) {
      console.warn("⚠️ Redis connection failed, continuing without Redis:", error.message);
      console.log("📝 Note: Room persistence and some features will be disabled");
      this.redis = null;
      this.redisAvailable = false;
    }
  }

  async cleanupLeftoverContainers() {
    // Skip cleanup if Docker is disabled
    if (process.env.DOCKER_MODE === "disabled") {
      console.log("🐳 Docker mode disabled, skipping container cleanup");
      return;
    }

    try {
      console.log("🧹 Cleaning up leftover VampScript containers...");

      // List all containers with vampscript-room prefix
      const containers = await this.docker.listContainers({
        all: true,
        filters: {
          name: ["vampscript-room-"],
        },
      });

      for (const containerInfo of containers) {
        const containerName = containerInfo.Names[0].replace("/", "");
        console.log(`🧹 Found leftover container: ${containerName}`);

        try {
          const container = this.docker.getContainer(containerInfo.Id);

          // Stop if running
          if (containerInfo.State === "running") {
            console.log(`🛑 Stopping container: ${containerName}`);
            await container.stop();
          }

          // Remove container
          console.log(`🗑️ Removing container: ${containerName}`);
          await container.remove();
        } catch (cleanupError) {
          console.warn(`⚠️ Failed to cleanup container ${containerName}:`, cleanupError.message);
        }
      }

      console.log("✅ Container cleanup completed");
    } catch (error) {
      console.warn("⚠️ Failed to cleanup leftover containers:", error.message);
    }
  }

  async ensureNetwork() {
    // Skip Docker operations if disabled
    if (process.env.DOCKER_MODE === "disabled") {
      console.log("🐳 Docker mode disabled, skipping network setup");
      this.networkName = "host"; // Use host network
      return;
    }

    try {
      const networks = await this.docker.listNetworks({
        filters: { name: [this.networkName] },
      });

      if (networks.length === 0) {
        console.log(`🌐 Creating Docker network: ${this.networkName}`);
        try {
          await this.docker.createNetwork({
            Name: this.networkName,
            Driver: "bridge",
            IPAM: {
              Config: [
                {
                  Subnet: "172.25.0.0/16",
                },
              ],
            },
          });
        } catch (networkError) {
          console.warn(
            `⚠️ Failed to create custom network, using default: ${networkError.message}`
          );
          this.networkName = "bridge"; // Fall back to default bridge network
        }
      } else {
        console.log(`✅ Docker network ${this.networkName} already exists`);
      }
    } catch (error) {
      console.warn("⚠️ Failed to ensure Docker network, using default bridge:", error.message);
      this.networkName = "bridge"; // Fall back to default bridge network
    }
  }

  async ensureGameRoomImage() {
    // Skip Docker operations if disabled
    if (process.env.DOCKER_MODE === "disabled") {
      console.log("🐳 Docker mode disabled, game rooms will run in-process");
      return;
    }

    try {
      const images = await this.docker.listImages({
        filters: { reference: ["vampscript-gameroom:latest"] },
      });

      if (images.length === 0) {
        console.log("🔨 Building game room Docker image...");

        // Build the image
        const buildStream = await this.docker.buildImage(
          {
            context: __dirname,
            src: ["Dockerfile.gameroom", "game-room.js", "shared/", "package.json"],
          },
          {
            t: "vampscript-gameroom:latest",
          }
        );

        await new Promise((resolve, reject) => {
          this.docker.modem.followProgress(
            buildStream,
            (err, res) => (err ? reject(err) : resolve(res)),
            (event) => {
              if (event.stream) {
                console.log("🔨", event.stream.trim());
              }
            }
          );
        });

        console.log("✅ Game room image built successfully");
      } else {
        console.log("✅ Game room image already exists");
      }
    } catch (error) {
      console.warn("⚠️ Failed to ensure game room image:", error);
      console.log(
        "🔧 Please build the image manually: docker build -f Dockerfile.gameroom -t vampscript-gameroom:latest ."
      );
    }
  }

  startServer() {
    this.wss = new WebSocket.Server({
      port: this.port,
      host: "0.0.0.0", // Bind to all interfaces for Docker
      perMessageDeflate: false,
    });

    console.log(`🚀 Docker Game Server running on port ${this.port} (binding to all interfaces)`);

    this.wss.on("connection", (ws, request) => {
      console.log("👤 New client connected to orchestrator");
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
      roomId: null,
      lastUpdate: Date.now(),
    };

    this.players.set(playerId, player);

    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data);
        this.handleMessage(playerId, message);
      } catch (error) {
        console.error("❌ Invalid message from client:", error);
      }
    });

    ws.on("close", () => {
      console.log(`👋 Player ${player.name} disconnected from orchestrator`);
      this.handleDisconnection(playerId);
    });

    ws.on("error", (error) => {
      console.error("❌ WebSocket error:", error);
      this.handleDisconnection(playerId);
    });
  }

  async handleMessage(playerId, message) {
    const player = this.players.get(playerId);
    if (!player) return;

    const { type, data } = message;

    try {
      switch (type) {
        case "join":
          await this.handleJoin(playerId, data);
          break;

        case "list_rooms":
          await this.handleListRooms(playerId, data);
          break;

        case "create_room":
          await this.handleCreateRoom(playerId, data);
          break;

        case "join_room":
          await this.handleJoinRoom(playerId, data);
          break;

        case "ping":
          this.handlePing(playerId, data);
          break;

        default:
          console.warn(`⚠️ Unknown message type: ${type}`);
      }
    } catch (error) {
      console.error(`❌ Error handling message ${type}:`, error);
      this.sendToPlayer(playerId, "error", {
        message: "Server error occurred while processing request",
      });
    }
  }

  async handleJoin(playerId, data) {
    const player = this.players.get(playerId);
    if (!player) return;

    if (data.name) {
      player.name = data.name.slice(0, 20);
    }

    let targetRoomId = this.defaultRoomId;

    if (data.options) {
      if (data.options.createRoom) {
        targetRoomId = await this.createRoom(data.options);
      } else if (data.options.roomId) {
        targetRoomId = data.options.roomId;
      } else if (data.options.quickJoin) {
        targetRoomId = (await this.findAvailableRoom()) || this.defaultRoomId;
      }
    }

    const joinSuccess = await this.addPlayerToRoom(playerId, targetRoomId, data.options?.password);

    if (joinSuccess) {
      this.sendToPlayer(playerId, "joined", {
        playerId: playerId,
        color: player.color,
        roomId: player.roomId,
        roomInfo: this.rooms.get(player.roomId),
        containerPort: this.containers.get(player.roomId)?.port,
      });

      console.log(`✅ Player ${player.name} joined room ${player.roomId}`);
    } else {
      this.sendToPlayer(playerId, "error", {
        message: "Failed to join room. Room may be full, require password, or not exist.",
      });
    }
  }

  async handleListRooms(playerId, data) {
    const publicRooms = [];

    for (const [roomId, roomInfo] of this.rooms) {
      if (roomInfo.isPublic) {
        const containerInfo = this.containers.get(roomId);
        publicRooms.push({
          id: roomId,
          name: roomInfo.name,
          players: roomInfo.currentPlayers || 0,
          maxPlayers: roomInfo.maxPlayers,
          hasPassword: roomInfo.hasPassword,
          isPublic: roomInfo.isPublic,
          status: containerInfo?.status || "stopped",
          port: containerInfo?.port,
        });
      }
    }

    this.sendToPlayer(playerId, "rooms_list", { rooms: publicRooms });
  }

  async handleCreateRoom(playerId, data) {
    const player = this.players.get(playerId);
    if (!player) return;

    try {
      const roomId = await this.createRoom({
        ...data,
        createdBy: playerId,
      });

      const joinSuccess = await this.addPlayerToRoom(playerId, roomId, data.password);

      if (joinSuccess) {
        const containerInfo = this.containers.get(roomId);
        this.sendToPlayer(playerId, "room_created", {
          roomId: roomId,
          roomInfo: this.rooms.get(roomId),
          containerPort: containerInfo?.port,
        });
      } else {
        this.sendToPlayer(playerId, "error", {
          message: "Failed to create and join room",
        });
      }
    } catch (error) {
      console.error("❌ Failed to create room:", error);
      this.sendToPlayer(playerId, "error", {
        message: "Failed to create room",
      });
    }
  }

  async handleJoinRoom(playerId, data) {
    try {
      const joinSuccess = await this.addPlayerToRoom(playerId, data.roomId, data.password);

      if (joinSuccess) {
        const player = this.players.get(playerId);
        const containerInfo = this.containers.get(data.roomId);

        this.sendToPlayer(playerId, "room_joined", {
          roomId: data.roomId,
          roomInfo: this.rooms.get(data.roomId),
          containerPort: containerInfo?.port,
        });
      } else {
        this.sendToPlayer(playerId, "error", {
          message: "Failed to join room. Room may be full, require password, or not exist.",
        });
      }
    } catch (error) {
      console.error("❌ Failed to join room:", error);
      this.sendToPlayer(playerId, "error", {
        message: "Failed to join room",
      });
    }
  }

  handlePing(playerId, data) {
    this.sendToPlayer(playerId, "pong", { timestamp: data.timestamp });
  }

  async handleDisconnection(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;

    // Remove player from room
    if (player.roomId) {
      await this.removePlayerFromRoom(playerId);
    }

    // Return color to pool
    this.usedColors.delete(player.color);

    // Remove player
    this.players.delete(playerId);
  }

  async ensureDefaultRoom() {
    if (!this.rooms.has(this.defaultRoomId)) {
      console.log("🏠 Creating default room...");
      await this.createRoom({
        roomId: this.defaultRoomId,
        roomName: "Main Room",
        maxPlayers: 8,
        isPublic: true,
        hasPassword: false,
      });
    }
  }

  generateRoomId() {
    return `room_${(this.roomIdCounter++).toString().padStart(3, "0")}`;
  }

  async createRoom(options) {
    const roomId = options.roomId || this.generateRoomId();
    const roomPort = await this.findAvailablePort();

    const roomInfo = {
      id: roomId,
      name: options.roomName || `Room ${roomId}`,
      maxPlayers: options.maxPlayers || 4,
      currentPlayers: 0,
      isPublic: options.isPublic !== false,
      hasPassword: !!options.password,
      password: options.password || null,
      createdAt: Date.now(),
      createdBy: options.createdBy || null,
      port: roomPort,
    };

    // Store room info
    this.rooms.set(roomId, roomInfo);

    // Create and start container
    try {
      const container = await this.createRoomContainer(roomId, roomInfo);
      console.log(`🐳 Created container for room ${roomId} on port ${roomPort}`);

      // Store container info
      this.containers.set(roomId, {
        container: container,
        port: roomPort,
        status: "running",
        createdAt: Date.now(),
      });

      // Store in Redis for persistence (if available)
      if (this.redisAvailable) {
        try {
          await this.redis.hSet(`room:${roomId}`, {
            info: JSON.stringify(roomInfo),
            containerId: container.id,
            port: roomPort.toString(),
            status: "running",
          });
        } catch (error) {
          console.warn("⚠️ Failed to store room info in Redis:", error.message);
        }
      }

      console.log(`🏠 Created room ${roomId} (${roomInfo.name}) on port ${roomPort}`);
    } catch (error) {
      console.error(`❌ Failed to create container for room ${roomId}:`, error);
      this.rooms.delete(roomId);
      throw error;
    }

    return roomId;
  }

  async createRoomContainer(roomId, roomInfo) {
    // If Docker is disabled, simulate a container with in-process room
    if (process.env.DOCKER_MODE === "disabled") {
      console.log(`🎮 Creating in-process game room for ${roomId} on port ${roomInfo.port}`);

      // Create a mock container object
      const mockContainer = {
        id: `mock-${roomId}`,
        start: async () => {
          console.log(`✅ Mock container ${roomId} started`);
        },
        stop: async () => {
          console.log(`🛑 Mock container ${roomId} stopped`);
        },
        remove: async () => {
          console.log(`🗑️ Mock container ${roomId} removed`);
        },
        inspect: async () => ({ State: { Running: true } }),
      };

      return mockContainer;
    }

    const containerName = `vampscript-room-${roomId}`;
    const port = roomInfo.port;

    // Check if container already exists and remove it
    try {
      const existingContainer = this.docker.getContainer(containerName);
      const containerInfo = await existingContainer.inspect();
      console.log(`🧹 Found existing container ${containerName}, removing it...`);

      // Stop if running
      if (containerInfo.State.Running) {
        await existingContainer.stop();
      }

      // Remove container
      await existingContainer.remove();
      console.log(`✅ Removed existing container ${containerName}`);
    } catch (error) {
      // Container doesn't exist, which is fine
      if (!error.message.includes("No such container")) {
        console.warn(`⚠️ Error checking existing container: ${error.message}`);
      }
    }

    const containerConfig = {
      Image: this.containerConfig.image,
      name: containerName,
      Env: [
        `ROOM_ID=${roomId}`,
        `ROOM_PORT=${port}`,
        `MAX_PLAYERS=${roomInfo.maxPlayers}`,
        `IS_PUBLIC=${roomInfo.isPublic}`,
        `ROOM_PASSWORD=${roomInfo.password || ""}`,
      ],
      ExposedPorts: {
        [`${port}/tcp`]: {},
      },
      HostConfig: {
        PortBindings: {
          [`${port}/tcp`]: [{ HostPort: port.toString() }],
        },
        Memory: this.containerConfig.resources.Memory,
        CpuShares: this.containerConfig.resources.CpuShares,
        RestartPolicy: this.containerConfig.restartPolicy,
        NetworkMode: this.networkName,
      },
      Labels: {
        "vampscript.room.id": roomId,
        "vampscript.room.type": "gameroom",
        "vampscript.server.version": "2.0.0",
      },
    };

    const container = await this.docker.createContainer(containerConfig);
    await container.start();

    // Wait for container to be ready
    await this.waitForContainer(container, port);

    return container;
  }

  async waitForContainer(container, port, maxWaitTime = 30000) {
    // Skip waiting for mock containers
    if (container.id && container.id.startsWith("mock-")) {
      console.log(`✅ Mock container for port ${port} is ready`);
      return;
    }

    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      try {
        const containerInfo = await container.inspect();
        if (containerInfo.State.Running) {
          // Get container name for internal Docker network connection
          const containerName = containerInfo.Name.replace("/", "");

          // Try to connect to the container's WebSocket using container name
          const WebSocket = require("ws");
          const ws = new WebSocket(`ws://${containerName}:${port}`);

          await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error("Timeout")), 2000);
            ws.on("open", () => {
              clearTimeout(timeout);
              ws.close();
              resolve();
            });
            ws.on("error", reject);
          });

          console.log(`✅ Container for port ${port} is ready`);
          return;
        }
      } catch (error) {
        // Container not ready yet, continue waiting
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    throw new Error(`Container failed to start within ${maxWaitTime}ms`);
  }

  async findAvailablePort() {
    const startPort = 8100;
    const maxPort = 8999;

    for (let port = startPort; port <= maxPort; port++) {
      if (!(await this.isPortInUse(port))) {
        return port;
      }
    }

    throw new Error("No available ports found");
  }

  async isPortInUse(port) {
    // Check if any container is using this port
    for (const containerInfo of this.containers.values()) {
      if (containerInfo.port === port) {
        return true;
      }
    }

    // Check if port is in use by the system
    const net = require("net");
    return new Promise((resolve) => {
      const server = net.createServer();
      server.listen(port, (err) => {
        if (err) {
          resolve(true); // Port in use
        } else {
          server.close(() => resolve(false)); // Port available
        }
      });
    });
  }

  async findAvailableRoom() {
    for (const [roomId, roomInfo] of this.rooms) {
      if (
        roomInfo.isPublic &&
        !roomInfo.hasPassword &&
        roomInfo.currentPlayers < roomInfo.maxPlayers
      ) {
        return roomId;
      }
    }
    return null;
  }

  async addPlayerToRoom(playerId, roomId, password = null) {
    const player = this.players.get(playerId);
    if (!player) return false;

    // Remove from current room if any
    if (player.roomId) {
      await this.removePlayerFromRoom(playerId);
    }

    // Check if room exists
    if (!this.rooms.has(roomId)) {
      return false;
    }

    const roomInfo = this.rooms.get(roomId);

    // Check room capacity
    if (roomInfo.currentPlayers >= roomInfo.maxPlayers) {
      return false;
    }

    // Check password if required
    if (roomInfo.hasPassword && roomInfo.password !== password) {
      return false;
    }

    // Ensure container is running
    const containerInfo = this.containers.get(roomId);
    if (!containerInfo || containerInfo.status !== "running") {
      console.log(`🔄 Starting container for room ${roomId}`);
      try {
        await this.startRoomContainer(roomId);
      } catch (error) {
        console.error(`❌ Failed to start container for room ${roomId}:`, error);
        return false;
      }
    }

    // Add player to room
    player.roomId = roomId;
    roomInfo.currentPlayers++;

    // Update Redis (if available)
    if (this.redisAvailable) {
      try {
        await this.redis.hSet(
          `room:${roomId}`,
          "currentPlayers",
          roomInfo.currentPlayers.toString()
        );
      } catch (error) {
        console.warn("⚠️ Failed to update player count in Redis:", error.message);
      }
    }

    return true;
  }

  async removePlayerFromRoom(playerId) {
    const player = this.players.get(playerId);
    if (!player || !player.roomId) return;

    const roomInfo = this.rooms.get(player.roomId);
    if (roomInfo) {
      roomInfo.currentPlayers = Math.max(0, roomInfo.currentPlayers - 1);

      // Update Redis (if available)
      if (this.redisAvailable) {
        try {
          await this.redis.hSet(
            `room:${player.roomId}`,
            "currentPlayers",
            roomInfo.currentPlayers.toString()
          );
        } catch (error) {
          console.warn("⚠️ Failed to update player count in Redis:", error.message);
        }
      }

      // Clean up empty rooms (except default room)
      if (roomInfo.currentPlayers === 0 && player.roomId !== this.defaultRoomId) {
        console.log(`🧹 Scheduling cleanup for empty room ${player.roomId}`);
        setTimeout(() => this.cleanupEmptyRoom(player.roomId), 30000); // 30 second grace period
      }
    }

    player.roomId = null;
  }

  async cleanupEmptyRoom(roomId) {
    const roomInfo = this.rooms.get(roomId);
    const containerInfo = this.containers.get(roomId);

    if (roomInfo && roomInfo.currentPlayers === 0 && roomId !== this.defaultRoomId) {
      console.log(`🧹 Cleaning up empty room ${roomId}`);

      try {
        // Stop and remove container
        if (containerInfo) {
          await containerInfo.container.stop();
          await containerInfo.container.remove();
          this.containers.delete(roomId);
        }

        // Remove from Redis (if available)
        if (this.redisAvailable) {
          try {
            await this.redis.del(`room:${roomId}`);
          } catch (error) {
            console.warn("⚠️ Failed to remove room from Redis:", error.message);
          }
        }

        // Remove from local storage
        this.rooms.delete(roomId);

        console.log(`✅ Cleaned up room ${roomId}`);
      } catch (error) {
        console.error(`❌ Failed to cleanup room ${roomId}:`, error);
      }
    }
  }

  async startRoomContainer(roomId) {
    const containerInfo = this.containers.get(roomId);
    if (containerInfo) {
      try {
        await containerInfo.container.start();
        containerInfo.status = "running";

        // Wait for container to be ready
        await this.waitForContainer(containerInfo.container, containerInfo.port);

        console.log(`✅ Started container for room ${roomId}`);
      } catch (error) {
        console.error(`❌ Failed to start container for room ${roomId}:`, error);
        throw error;
      }
    }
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

  startMonitoring() {
    // Monitor containers every 30 seconds
    setInterval(async () => {
      await this.monitorContainers();
    }, 30000);

    // Log server stats every minute
    setInterval(() => {
      this.logServerStats();
    }, 60000);

    // Cleanup inactive players every 2 minutes
    setInterval(() => {
      this.cleanupInactivePlayers();
    }, 120000);
  }

  async monitorContainers() {
    for (const [roomId, containerInfo] of this.containers) {
      try {
        const container = containerInfo.container;
        const inspection = await container.inspect();

        if (!inspection.State.Running) {
          console.warn(`⚠️ Container for room ${roomId} is not running, attempting restart...`);
          containerInfo.status = "stopped";

          // Try to restart if room has players
          const roomInfo = this.rooms.get(roomId);
          if (roomInfo && roomInfo.currentPlayers > 0) {
            await this.startRoomContainer(roomId);
          }
        }
      } catch (error) {
        console.error(`❌ Failed to monitor container for room ${roomId}:`, error);
      }
    }
  }

  logServerStats() {
    const totalConnections = this.players.size;
    const activeRooms = this.rooms.size;
    const runningContainers = Array.from(this.containers.values()).filter(
      (c) => c.status === "running"
    ).length;
    const totalPlayers = Array.from(this.rooms.values()).reduce(
      (sum, room) => sum + room.currentPlayers,
      0
    );

    console.log(
      `📊 Server Stats - Connected: ${totalConnections}, Active Rooms: ${activeRooms}, Running Containers: ${runningContainers}, Players in Game: ${totalPlayers}`
    );
  }

  cleanupInactivePlayers() {
    const now = Date.now();
    const timeout = 120000; // 2 minutes timeout

    this.players.forEach((player, playerId) => {
      if (now - player.lastUpdate > timeout) {
        console.log(`🧹 Cleaning up inactive player: ${player.name}`);
        this.handleDisconnection(playerId);
      }
    });
  }

  async getServerStats() {
    const totalConnections = this.players.size;
    const activeRooms = this.rooms.size;
    const runningContainers = Array.from(this.containers.values()).filter(
      (c) => c.status === "running"
    ).length;
    const totalPlayers = Array.from(this.rooms.values()).reduce(
      (sum, room) => sum + room.currentPlayers,
      0
    );

    return {
      totalConnections,
      totalPlayers,
      activeRooms,
      runningContainers,
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      version: "2.0.0",
    };
  }

  async shutdown() {
    console.log("🛑 Shutting down Docker Game Server...");

    // Close WebSocket server
    if (this.wss) {
      this.wss.close();
    }

    // Stop all room containers
    for (const [roomId, containerInfo] of this.containers) {
      try {
        console.log(`🛑 Stopping container for room ${roomId}`);
        await containerInfo.container.stop();
        await containerInfo.container.remove();
      } catch (error) {
        console.error(`❌ Failed to stop container for room ${roomId}:`, error);
      }
    }

    // Close Redis connection (if available)
    if (this.redis && this.redisAvailable) {
      try {
        await this.redis.quit();
      } catch (error) {
        console.warn("⚠️ Error closing Redis connection:", error.message);
      }
    }

    console.log("✅ Docker Game Server shut down successfully");
  }
}

// Create and start server
const gameServer = new DockerGameServer(8080);

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\n🛑 Shutting down server...");
  await gameServer.shutdown();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n🛑 Received SIGTERM, shutting down server...");
  await gameServer.shutdown();
  process.exit(0);
});

// Handle uncaught exceptions
process.on("uncaughtException", (error) => {
  console.error("❌ Uncaught Exception:", error);
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("❌ Unhandled Rejection at:", promise, "reason:", reason);
  process.exit(1);
});

module.exports = DockerGameServer;
