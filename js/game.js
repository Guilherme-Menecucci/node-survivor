// Main game class and game loop

class Game {
  constructor() {
    this.canvas = document.getElementById("gameCanvas");
    this.ctx = this.canvas.getContext("2d");

    // Set canvas size
    this.resizeCanvas();
    window.addEventListener("resize", () => this.resizeCanvas());

    // New rendering system
    this.renderer = new GameRenderer(this.canvas);

    // Game state
    this.gameState = "playing"; // 'playing', 'paused', 'gameOver'
    this.paused = false;
    this.gameTime = 0;
    this.lastTime = performance.now();

    // Game objects
    this.player = new Player(0, 0);
    this.camera = new Camera();
    this.inputManager = new InputManager();
    this.enemySpawner = new EnemySpawner();
    this.performanceMonitor = new PerformanceMonitor();

    // Multiplayer
    this.multiplayerClient = new MultiplayerClient(this);
    this.isMultiplayer = false;

    // Entity arrays
    this.enemies = [];
    this.projectiles = [];
    this.experienceGems = [];
    this.effects = [];

    // Initialize game
    this.init();
  }

  async init() {
    // Initialize new rendering system
    console.log("🎮 Initializing VampScript...");

    try {
      await this.renderer.initialize();
      console.log("✅ Renderer initialized successfully");
    } catch (error) {
      console.warn("⚠️ Renderer initialization failed, using fallback:", error);
    }

    // Preload SVG assets (for fallback compatibility)
    this.preloadAssets();

    // Set camera target
    this.camera.setTarget(this.player);

    // Give player starting weapon
    this.player.addWeapon(WeaponTypes.MagicMissile);

    // Start game loop
    this.gameLoop();
  }

  async preloadAssets() {
    const svgPaths = [
      "assets/goku.svg",
      "assets/saibaman.svg",
      "assets/raditz.svg",
      "assets/android19.svg",
      "assets/cell.svg",
      "assets/frieza.svg",
      "assets/majin_buu.svg",
    ];

    console.log("🔄 Preloading SVG assets...");

    // Load all SVGs
    const loadPromises = svgPaths.map((path) => svgLoader.loadSVG(path));

    try {
      await Promise.all(loadPromises);
      console.log("✅ All SVG assets loaded successfully!");
    } catch (error) {
      console.warn("⚠️ Some SVG assets failed to load, using fallback graphics");
    }
  }

  resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  gameLoop(currentTime = performance.now()) {
    // More precise delta time calculation with anti-blinking protection
    const rawDeltaTime = (currentTime - this.lastTime) / 1000;
    const deltaTime = Math.min(Math.max(rawDeltaTime, 0.008), 0.1); // Clamp between 8ms and 100ms
    this.lastTime = currentTime;

    if ((this.isMultiplayer || !this.paused) && this.gameState === "playing") {
      this.update(deltaTime);
    }

    // Always render, even when paused
    this.render(deltaTime);
    this.performanceMonitor.update();

    requestAnimationFrame((time) => this.gameLoop(time));
  }

  update(deltaTime) {
    this.gameTime += deltaTime;
    this.lastDeltaTime = deltaTime; // Store for use in death handler

    // Update player
    this.player.update(deltaTime, this.inputManager);

    // Update camera for new renderer
    if (this.player.alive) {
      this.renderer.updateCamera(this.player.position.x, this.player.position.y, deltaTime);
    }

    // Update multiplayer
    if (this.isMultiplayer) {
      this.multiplayerClient.update(deltaTime);
    }

    // Check if player is dead
    if (!this.player.alive) {
      if (this.isMultiplayer) {
        // In multiplayer, don't show game over immediately - wait for revival or timeout
        this.handleMultiplayerDeath();
      } else {
        // In single player, show game over immediately
        this.gameOver();
        return;
      }
    }

    // Update camera (original system for compatibility)
    this.camera.update(deltaTime);

    // Spawn enemies (only in single player mode)
    if (!this.isMultiplayer) {
      this.enemySpawner.update(deltaTime, this.player);
    }

    // Update enemies
    this.enemies.forEach((enemy) => {
      enemy.update(deltaTime);
    });

    // Update projectiles
    this.projectiles.forEach((projectile) => {
      projectile.update(deltaTime);
    });

    // Update experience gems
    this.experienceGems.forEach((gem) => {
      gem.update(deltaTime, this.player);
    });

    // Update effects
    this.effects.forEach((effect) => {
      effect.update(deltaTime);
    });

    // Handle collisions
    this.handleCollisions();

    // Clean up dead entities
    this.cleanup();

    // Update UI
    ui.update(this.player, this.gameTime);
  }

  handleCollisions() {
    // Projectile vs Enemy collisions
    this.projectiles.forEach((projectile) => {
      if (!projectile.alive || projectile.owner !== this.player) return;

      this.enemies.forEach((enemy) => {
        if (!enemy.alive) return;

        if (projectile.collidesWith(enemy)) {
          if (projectile.onHit && projectile.onHit(enemy)) {
            // Calculate damage with critical hits
            let damage = projectile.damage;
            let isCritical = false;

            if (Math.random() < this.player.critChance) {
              damage *= this.player.critMultiplier;
              isCritical = true;
            }

            enemy.takeDamage(damage);
            this.player.damageDealt += damage;

            if (enemy.health <= 0) {
              this.player.killCount++;
              enemy.onDeath();

              // Notify server about enemy death in multiplayer
              if (this.isMultiplayer && enemy.networkId) {
                this.multiplayerClient.sendEnemyDied(enemy.networkId);
              }
            }
          }
        }
      });
    });

    // Web projectile vs Player collisions (for spider webs)
    this.projectiles.forEach((projectile) => {
      if (!projectile.alive || projectile.owner === this.player) return;

      if (projectile.collidesWith && projectile.collidesWith(this.player)) {
        projectile.onHit(this.player);
      }
    });
  }

  cleanup() {
    // Remove dead entities
    this.enemies = this.enemies.filter((enemy) => {
      if (!enemy.alive) {
        return false;
      }

      // In multiplayer, don't remove server-managed enemies based on distance
      if (this.isMultiplayer && enemy.networkId) {
        return true;
      }

      // Remove enemies that are too far from player (single player only)
      const distance = enemy.position.distance(this.player.position);
      return distance < 1500;
    });

    this.projectiles = this.projectiles.filter((projectile) => projectile.alive);
    this.experienceGems = this.experienceGems.filter((gem) => gem.alive);
    this.effects = this.effects.filter((effect) => effect.alive);
  }

  render(deltaTime) {
    // Use new rendering system with delta time

    // Prepare game state for renderer
    const renderState = {
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      experienceGems: this.experienceGems,
      effects: this.effects,
      remotePlayers: this.isMultiplayer
        ? Array.from(this.multiplayerClient.remotePlayers.values())
        : [],
      gameTime: this.gameTime,
      enemyCount: this.enemies.length,
      isMultiplayer: this.isMultiplayer,
      playerCount: this.isMultiplayer ? this.multiplayerClient.getPlayerCount() : 1,
      difficulty: this.isMultiplayer ? this.multiplayerClient.difficulty || 1 : 1,
    };

    // Use new renderer with proper delta time
    this.renderer.render(renderState, deltaTime);

    // Draw debug info (keep original for compatibility)
    this.drawDebugInfo();
  }

  drawNamekuseiTerrain() {
    const gridSize = 100;
    const screenCenter = new Vector2(this.canvas.width / 2, this.canvas.height / 2);
    const mapSize = 6000; // 6000x6000 world units (3x larger)
    const halfMapSize = mapSize / 2;

    // Draw map boundary
    this.drawMapBoundary();

    // Draw organic Namekusei grid pattern
    this.ctx.strokeStyle = "#2d5a3d";
    this.ctx.lineWidth = 1;

    // Calculate grid offset based on camera position
    const cameraOffset = this.camera.position.toIsometric();

    // Draw flowing, organic grid lines (like Namekusei landscape)
    for (let x = -10; x <= 10; x++) {
      for (let y = -10; y <= 10; y++) {
        const worldPos = new Vector2(x * gridSize, y * gridSize);
        const screenPos = worldPos.subtract(this.camera.position).toIsometric();
        screenPos.x += screenCenter.x;
        screenPos.y += screenCenter.y;

        // Only draw if on screen
        if (
          screenPos.x > -50 &&
          screenPos.x < this.canvas.width + 50 &&
          screenPos.y > -50 &&
          screenPos.y < this.canvas.height + 50
        ) {
          // Draw organic hexagonal patterns (like Namekusei terrain)
          const time = performance.now() * 0.001;
          const wave = Math.sin(time + x * 0.5 + y * 0.3) * 5;

          this.ctx.beginPath();
          this.ctx.moveTo(screenPos.x + gridSize * 0.4 + wave, screenPos.y);
          this.ctx.lineTo(screenPos.x + wave, screenPos.y + gridSize * 0.3);
          this.ctx.lineTo(screenPos.x - gridSize * 0.4 + wave, screenPos.y);
          this.ctx.lineTo(screenPos.x + wave, screenPos.y - gridSize * 0.3);
          this.ctx.closePath();
          this.ctx.stroke();

          // Add some scattered "grass" patterns
          if (Math.random() < 0.1) {
            this.ctx.strokeStyle = "#4a7c59";
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(screenPos.x + wave - 10, screenPos.y + 5);
            this.ctx.lineTo(screenPos.x + wave - 5, screenPos.y - 5);
            this.ctx.moveTo(screenPos.x + wave + 5, screenPos.y + 3);
            this.ctx.lineTo(screenPos.x + wave + 10, screenPos.y - 7);
            this.ctx.stroke();
            this.ctx.strokeStyle = "#2d5a3d";
            this.ctx.lineWidth = 1;
          }
        }
      }
    }
  }

  drawMapBoundary() {
    const mapSize = 6000; // 6000x6000 world units (3x larger)
    const halfMapSize = mapSize / 2;
    const screenCenter = new Vector2(this.canvas.width / 2, this.canvas.height / 2);

    // Calculate boundary corners in screen space
    const topLeft = new Vector2(-halfMapSize, -halfMapSize)
      .subtract(this.camera.position)
      .toIsometric();
    const topRight = new Vector2(halfMapSize, -halfMapSize)
      .subtract(this.camera.position)
      .toIsometric();
    const bottomLeft = new Vector2(-halfMapSize, halfMapSize)
      .subtract(this.camera.position)
      .toIsometric();
    const bottomRight = new Vector2(halfMapSize, halfMapSize)
      .subtract(this.camera.position)
      .toIsometric();

    topLeft.x += screenCenter.x;
    topLeft.y += screenCenter.y;
    topRight.x += screenCenter.x;
    topRight.y += screenCenter.y;
    bottomLeft.x += screenCenter.x;
    bottomLeft.y += screenCenter.y;
    bottomRight.x += screenCenter.x;
    bottomRight.y += screenCenter.y;

    // Draw glowing boundary
    this.ctx.strokeStyle = "#6fb374";
    this.ctx.lineWidth = 3;
    this.ctx.setLineDash([10, 5]);

    this.ctx.beginPath();
    this.ctx.moveTo(topLeft.x, topLeft.y);
    this.ctx.lineTo(topRight.x, topRight.y);
    this.ctx.lineTo(bottomRight.x, bottomRight.y);
    this.ctx.lineTo(bottomLeft.x, bottomLeft.y);
    this.ctx.closePath();
    this.ctx.stroke();

    this.ctx.setLineDash([]); // Reset line dash
  }

  drawDebugInfo() {
    if (!window.DEBUG) return;

    // Debug info
    this.ctx.fillStyle = Colors.WHITE;
    this.ctx.font = "12px Arial";
    this.ctx.textAlign = "left";

    const debugInfo = [
      `FPS: ${this.performanceMonitor.getFPS()}`,
      `Enemies: ${this.enemies.length}`,
      `Projectiles: ${this.projectiles.length}`,
      `Effects: ${this.effects.length}`,
      `Player Pos: ${Math.floor(this.player.position.x)}, ${Math.floor(this.player.position.y)}`,
      `Game Time: ${Utils.formatTime(this.gameTime)}`,
    ];

    // Add multiplayer info
    if (this.isMultiplayer) {
      debugInfo.push(`Multiplayer: ON`);
      debugInfo.push(`Players: ${this.multiplayerClient.getPlayerCount()}`);
      debugInfo.push(`Ping: ${this.multiplayerClient.ping}ms`);
      debugInfo.push(`Room: ${this.multiplayerClient.roomId || "None"}`);
    } else {
      debugInfo.push(`Multiplayer: OFF`);
    }

    debugInfo.forEach((info, index) => {
      this.ctx.fillText(info, 10, 20 + index * 15);
    });
  }

  showSkillMenu() {
    ui.showSkillMenu(this.player);
    ui.showLevelUpEffect();
  }

  gameOver() {
    this.gameState = "gameOver";
    ui.showGameOver(this.gameTime, this.player.killCount);
  }

  // Debug methods
  spawnTestEnemies() {
    const types = Object.values(EnemyTypes);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const distance = 200;
      const x = this.player.position.x + Math.cos(angle) * distance;
      const y = this.player.position.y + Math.sin(angle) * distance;

      const EnemyClass = types[i % types.length];
      this.enemies.push(new EnemyClass(x, y, 15, this.player));
    }
  }

  giveExperience(amount) {
    this.player.gainExperience(amount);
  }

  handleMultiplayerDeath() {
    // In multiplayer, check if revival timeout has expired
    if (this.player.deathTimeout && Date.now() > this.player.deathTimeout) {
      console.log("⏰ Revival timeout expired - Game Over");
      this.gameOver();
      return;
    }

    // Otherwise, let the revival system handle it (player is waiting for revival)
  }

  // Multiplayer methods
  async enableMultiplayer(playerName = "Player", options = {}) {
    try {
      console.log("🌐 Enabling multiplayer mode...");
      const connected = await this.multiplayerClient.connect(playerName, options);

      if (connected) {
        this.isMultiplayer = true;

        // Clear ALL client-side entities (they will now be server-managed)
        this.enemies = [];
        this.experienceGems = [];
        this.projectiles = [];
        this.effects = [];
        console.log("🧹 Cleared all client-side entities for server synchronization");

        // Reset player state for multiplayer
        this.player.health = this.player.maxHealth;
        this.player.alive = true;

        console.log("✅ Multiplayer enabled!");
        return true;
      } else {
        console.warn("⚠️ Failed to connect to multiplayer server");
        return false;
      }
    } catch (error) {
      console.error("❌ Multiplayer connection error:", error);
      return false;
    }
  }

  disableMultiplayer() {
    if (this.isMultiplayer) {
      this.multiplayerClient.disconnect();
      this.isMultiplayer = false;

      // Clear all server-managed enemies and restart client-side spawning
      this.enemies = [];
      console.log("🔄 Restarting client-side enemy spawning");

      console.log("🔌 Multiplayer disabled");
    }
  }
}

// Global canvas reference for utilities
let canvas, game, menuManager;

// Start the game when page loads
window.addEventListener("load", () => {
  canvas = document.getElementById("gameCanvas");
  game = new Game();
  menuManager = new MenuManager();

  // Show main menu instead of starting game directly
  menuManager.showMainMenu();

  // Add ESC key handler for returning to menu
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      menuManager.handleEscapeKey();
    }
  });

  // Make menuManager globally accessible
  window.menuManager = menuManager;

  // Debug mode
  window.DEBUG = true;

  // Expose debug functions
  window.debugToggle = () => (window.DEBUG = !window.DEBUG);
  window.toggleRendererDebug = () => game.renderer.toggleDebug();
  window.testSprites = () => {
    console.log("Testing sprite system...");
    console.log("Loaded sprites:", Array.from(game.renderer.spriteRenderer.loadedImages.keys()));
  };
  window.spawnEnemies = () => game.spawnTestEnemies();
  window.giveExp = (amount = 100) => game.giveExperience(amount);
  window.healPlayer = () => game.player.heal(9999);
  window.killAllEnemies = () => {
    game.enemies.forEach((enemy) => enemy.takeDamage(9999));
  };

  // Multiplayer debug functions
  window.enableMultiplayer = (name) => game.enableMultiplayer(name);
  window.disableMultiplayer = () => game.disableMultiplayer();

  // Theme switching functions
  window.reloadTheme = () => {
    if (game.renderer) {
      game.renderer.reloadThemeAssets();
    }
    console.log("🎭 Theme reloaded!");
  };

  window.getCurrentThemeInfo = () => {
    const theme = getCurrentTheme();
    console.log(`Current theme: ${theme.name}`);
    console.log("Characters:");
    console.log(`- Player: ${theme.player.name}`);
    Object.keys(theme.enemies).forEach((key) => {
      console.log(`- ${key}: ${theme.enemies[key].name}`);
    });
  };

  console.log("🎮 VampScript loaded! Debug commands:");
  console.log("- debugToggle(): Toggle debug info");
  console.log("- toggleRendererDebug(): Toggle new renderer debug");
  console.log("- testSprites(): Show loaded sprites");
  console.log("- spawnEnemies(): Spawn test enemies");
  console.log("- giveExp(amount): Give experience");
  console.log("- healPlayer(): Heal player to full");
  console.log("- killAllEnemies(): Kill all enemies");
  console.log("- enableMultiplayer(name): Connect to multiplayer server");
  console.log("- disableMultiplayer(): Disconnect from multiplayer");
  console.log("🎭 THEME COMMANDS:");
  console.log("- reloadTheme(): Reload current theme assets");
  console.log("- getCurrentThemeInfo(): Show current theme details");
});

// Handle page visibility changes
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !game.isMultiplayer) {
    game.paused = true;
  } else {
    game.paused = false;
    game.lastTime = performance.now(); // Reset time to prevent large delta
  }
});
