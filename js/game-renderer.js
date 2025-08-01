// Game rendering system for VampScript
// Handles all game rendering with anti-blinking sprite system

class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.spriteRenderer = new SpriteRenderer(canvas, this.ctx);

    // Camera system
    this.camera = {
      x: 0,
      y: 0,
      zoom: 1,
      targetX: 0,
      targetY: 0,
      smoothing: 0.1,
    };

    // Render layers
    this.layers = {
      background: [],
      ground: [],
      entities: [],
      effects: [],
      ui: [],
    };

    // Performance tracking
    this.lastFrameTime = 0;
    this.fps = 0;
    this.frameCount = 0;
    this.showDebug = false;
  }

  async initialize() {
    // Load sprites based on current theme
    await this.loadThemeAssets();
  }

  async loadThemeAssets() {
    const theme = getCurrentTheme();
    const sprites = {};

    // Load player sprite
    sprites[theme.player.name.toLowerCase().replace(/[^a-z]/g, "")] = theme.player.sprite;

    // Load enemy sprites
    Object.keys(theme.enemies).forEach((enemyType) => {
      const enemy = theme.enemies[enemyType];
      sprites[enemy.name.toLowerCase().replace(/[^a-z]/g, "")] = enemy.sprite;
    });

    // Load fallback sprites for backward compatibility
    sprites.aguiachan = theme.player.sprite;
    sprites.jacarechan = theme.enemies.zombie.sprite;
    sprites.cavalochan = theme.enemies.skeleton.sprite;
    sprites.elefantechan = theme.enemies.orc.sprite;
    sprites.borboletachan = theme.enemies.bat.sprite;
    sprites.cobrachan = theme.enemies.spider.sprite;
    sprites.leaochan = theme.enemies.majinbuu.sprite;

    // Environment sprites (theme-based)
    sprites.namek_crystal = "assets/namek_crystal.svg";
    sprites.health_pickup = "assets/health_pickup.svg";
    sprites.magnet_pickup = "assets/magnet_pickup.svg";

    console.log(`Loading ${theme.name} theme assets:`, sprites);

    await this.spriteRenderer.loadSprites(sprites);
  }

  async reloadThemeAssets() {
    await this.loadThemeAssets();
    console.log("✅ GameRenderer theme reloaded");
  }

  // Update camera position
  updateCamera(targetX, targetY, deltaTime) {
    this.camera.targetX = targetX;
    this.camera.targetY = targetY;

    // Smooth camera following
    const lerpFactor = 1 - Math.pow(1 - this.camera.smoothing, deltaTime * 60);
    this.camera.x += (this.camera.targetX - this.camera.x) * lerpFactor;
    this.camera.y += (this.camera.targetY - this.camera.y) * lerpFactor;
  }

  // Convert world coordinates to screen coordinates
  worldToScreen(worldX, worldY) {
    // Use isometric conversion like original game
    const worldPos = new Vector2(worldX, worldY);
    const cameraOffset = new Vector2(this.camera.x, this.camera.y);
    const screenPos = worldPos.subtract(cameraOffset).toIsometric();

    return {
      x: screenPos.x + this.canvas.width / 2,
      y: screenPos.y + this.canvas.height / 2,
    };
  }

  // Check if object is visible on screen
  isVisible(worldX, worldY, width = 32, height = 32) {
    const screen = this.worldToScreen(worldX, worldY);
    const margin = 100; // Extra margin for smooth entry/exit

    return (
      screen.x + width > -margin &&
      screen.x < this.canvas.width + margin &&
      screen.y + height > -margin &&
      screen.y < this.canvas.height + margin
    );
  }

  // Render a player
  renderPlayer(player, deltaTime) {
    if (!this.isVisible(player.position.x, player.position.y, player.radius * 2, player.radius * 2))
      return;

    const screen = this.worldToScreen(player.position.x, player.position.y);
    const isMoving = Math.abs(player.velocity.x) > 1 || Math.abs(player.velocity.y) > 1;

    // Determine sprite flip based on movement
    const flipX = player.velocity.x < 0;

    const options = {
      flipX: flipX,
      alpha: player.alive ? 1 : 0.5,
      offsetX: -player.radius, // Center the sprite
      offsetY: -player.radius,
      width: player.radius * 2,
      height: player.radius * 2,
    };

    // Draw player sprite (using Águia-chan sprite)
    this.spriteRenderer.drawSprite("aguiachan", screen.x, screen.y, options);

    // Draw player name and health bar
    this.drawPlayerUI(player, screen.x, screen.y);
  }

  // Render an enemy
  renderEnemy(enemy, deltaTime) {
    if (!this.isVisible(enemy.position.x, enemy.position.y, enemy.radius * 2, enemy.radius * 2))
      return;

    const screen = this.worldToScreen(enemy.position.x, enemy.position.y);

    // Map enemy types to sprite names
    const spriteMap = {
      Zombie: "jacarechan",
      Skeleton: "cavalochan",
      Orc: "elefantechan",
      Bat: "borboletachan",
      Spider: "cobrachan",
      MajinBuu: "leaochan",
    };

    const spriteName = spriteMap[enemy.constructor.name] || "jacarechan";

    const options = {
      offsetX: -enemy.radius,
      offsetY: -enemy.radius,
      width: enemy.radius * 2,
      height: enemy.radius * 2,
      alpha: enemy.alive ? 1 : 0.3,
    };

    // Draw enemy sprite
    this.spriteRenderer.drawSprite(spriteName, screen.x, screen.y, options);

    // Draw health bar for damaged enemies
    if (enemy.health < enemy.maxHealth) {
      this.drawHealthBar(
        screen.x,
        screen.y - enemy.radius - 10,
        enemy.health,
        enemy.maxHealth,
        30,
        4
      );
    }
  }

  // Render experience gems and pickups
  renderPickup(pickup, deltaTime) {
    if (!this.isVisible(pickup.position.x, pickup.position.y, 20, 20)) return;

    const screen = this.worldToScreen(pickup.position.x, pickup.position.y);

    // Determine sprite based on pickup type
    let spriteName = "namek_crystal"; // Default for experience gems
    if (pickup.type === "health") {
      spriteName = "health_pickup";
    } else if (pickup.type === "magnet") {
      spriteName = "magnet_pickup";
    }

    const options = {
      offsetX: -10,
      offsetY: -10,
      width: 20,
      height: 20,
      alpha: 0.9,
    };

    this.spriteRenderer.drawSprite(spriteName, screen.x, screen.y, options);
  }

  // Draw player UI elements
  drawPlayerUI(player, screenX, screenY) {
    this.ctx.save();

    // Player name
    this.ctx.fillStyle = player.color || "#FFFFFF";
    this.ctx.font = "12px Arial";
    this.ctx.textAlign = "center";
    this.ctx.fillText(player.name || "Player", screenX, screenY - 25);

    // Health bar
    if (player.health < player.maxHealth) {
      this.drawHealthBar(screenX - 20, screenY - 20, player.health, player.maxHealth, 40, 6);
    }

    // Level indicator
    this.ctx.fillStyle = "#FFD700";
    this.ctx.font = "10px Arial";
    this.ctx.fillText(`Lv.${player.level || 1}`, screenX, screenY + 25);

    this.ctx.restore();
  }

  // Draw health bar
  drawHealthBar(x, y, health, maxHealth, width, height) {
    this.ctx.save();

    // Background
    this.ctx.fillStyle = "#333";
    this.ctx.fillRect(x, y, width, height);

    // Health fill
    const healthPercent = Math.max(0, health / maxHealth);
    const healthWidth = width * healthPercent;

    if (healthPercent > 0.6) {
      this.ctx.fillStyle = "#4CAF50"; // Green
    } else if (healthPercent > 0.3) {
      this.ctx.fillStyle = "#FF9800"; // Orange
    } else {
      this.ctx.fillStyle = "#F44336"; // Red
    }

    this.ctx.fillRect(x, y, healthWidth, height);

    // Border
    this.ctx.strokeStyle = "#000";
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(x, y, width, height);

    this.ctx.restore();
  }

  // Main render loop with anti-blinking protection
  render(gameState, deltaTime) {
    // Ensure consistent frame timing (prevent too fast rendering that causes flicker)
    const minFrameTime = 1000 / 120; // Cap at 120 FPS max
    const now = performance.now();

    if (now - this.lastFrameTime < minFrameTime) {
      return; // Skip this frame
    }

    this.lastFrameTime = now;

    // Calculate FPS
    this.frameCount++;
    if (this.frameCount % 60 === 0) {
      this.fps = Math.round(1 / deltaTime);
    }

    // Clear canvas ONCE per frame
    this.spriteRenderer.clear();

    // Draw background
    this.drawBackground();

    // Render all game objects in proper Z-order (back to front)
    if (gameState.experienceGems) {
      gameState.experienceGems.forEach((gem) => {
        // Use the gem's own Dragon Ball render method instead of sprite rendering
        // Create camera object with position property that ExperienceGem.render expects
        const cameraForGem = {
          position: new Vector2(this.camera.x, this.camera.y),
        };

        try {
          gem.render(this.ctx, cameraForGem);
        } catch (error) {
          console.error("Error rendering Dragon Ball gem:", error);
          console.log("Camera object:", cameraForGem);
          console.log("Gem position:", gem.position);
          // Fallback to sprite rendering if Dragon Ball rendering fails
          this.renderPickup(gem, deltaTime);
        }
      });
    }

    if (gameState.enemies) {
      gameState.enemies.forEach((enemy) => {
        this.renderEnemy(enemy, deltaTime);
      });
    }

    if (gameState.player) {
      this.renderPlayer(gameState.player, deltaTime);
    }

    if (gameState.remotePlayers) {
      gameState.remotePlayers.forEach((player) => {
        this.renderPlayer(player, deltaTime);
      });
    }

    // Draw effects and projectiles (keep original rendering for now)
    if (gameState.effects) {
      gameState.effects.forEach((effect) => {
        if (effect.render) {
          effect.render(this.ctx, { position: new Vector2(this.camera.x, this.camera.y) });
        }
      });
    }

    if (gameState.projectiles) {
      gameState.projectiles.forEach((projectile) => {
        if (projectile.render) {
          projectile.render(this.ctx, { position: new Vector2(this.camera.x, this.camera.y) });
        }
      });
    }

    // Draw UI last (on top)
    this.drawUI(gameState);

    // Debug information
    if (this.showDebug) {
      this.drawDebugInfo(deltaTime);
    }
  }

  // Draw Brazilian carnival themed background
  drawBackground() {
    // Create carnival-inspired gradient background
    const gradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    gradient.addColorStop(0, "#00FF7F"); // Spring green at top
    gradient.addColorStop(0.3, "#32CD32"); // Lime green
    gradient.addColorStop(0.6, "#FFD700"); // Gold
    gradient.addColorStop(1, "#FF69B4"); // Hot pink at bottom

    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw carnival grid pattern
    this.drawCarnivalGrid();
  }

  // Draw Brazilian carnival grid pattern
  drawCarnivalGrid() {
    const gridSize = 100;
    const screenCenter = { x: this.canvas.width / 2, y: this.canvas.height / 2 };

    this.ctx.strokeStyle = "#FFD700"; // Gold carnival lines
    this.ctx.lineWidth = 1;

    // Draw festive carnival grid lines with some sparkle
    for (let x = -10; x <= 10; x++) {
      for (let y = -10; y <= 10; y++) {
        const worldPos = { x: x * gridSize, y: y * gridSize };
        const screen = this.worldToScreen(worldPos.x, worldPos.y);

        // Only draw if on screen
        if (
          screen.x > -50 &&
          screen.x < this.canvas.width + 50 &&
          screen.y > -50 &&
          screen.y < this.canvas.height + 50
        ) {
          // Draw carnival confetti-like pattern
          this.ctx.fillStyle = "#FF69B4";
          this.ctx.fillRect(screen.x - 1, screen.y - 1, 2, 2);

          // Add some Brazilian flag colored dots
          if ((x + y) % 3 === 0) {
            this.ctx.fillStyle = "#228B22"; // Green
            this.ctx.fillRect(screen.x + 20, screen.y + 20, 3, 3);
          }
          if ((x + y) % 4 === 0) {
            this.ctx.fillStyle = "#FFD700"; // Yellow
            this.ctx.fillRect(screen.x - 20, screen.y - 20, 3, 3);
          }
        }
      }
    }
  }

  // Draw game UI
  drawUI(gameState) {
    this.ctx.save();

    // Game stats
    this.ctx.fillStyle = "#FFF";
    this.ctx.font = "14px Arial";
    this.ctx.fillText(`Enemies: ${gameState.enemyCount || 0}`, 10, 30);
    this.ctx.fillText(`Time: ${Math.floor(gameState.gameTime || 0)}s`, 10, 50);

    if (gameState.isMultiplayer) {
      this.ctx.fillText(`Players: ${gameState.playerCount || 0}`, 10, 70);
      this.ctx.fillText(`Difficulty: ${(gameState.difficulty || 1).toFixed(1)}`, 10, 90);
    }

    this.ctx.restore();
  }

  // Draw debug information
  drawDebugInfo(deltaTime) {
    this.ctx.save();
    this.ctx.fillStyle = "#00FF00";
    this.ctx.font = "12px monospace";

    const debugInfo = [
      `FPS: ${this.fps}`,
      `Frame Time: ${(deltaTime * 1000).toFixed(2)}ms`,
      `Camera: (${Math.round(this.camera.x)}, ${Math.round(this.camera.y)})`,
      `Zoom: ${this.camera.zoom.toFixed(2)}`,
    ];

    debugInfo.forEach((text, index) => {
      this.ctx.fillText(text, this.canvas.width - 200, 30 + index * 20);
    });

    this.ctx.restore();
  }

  // Toggle debug display
  toggleDebug() {
    this.showDebug = !this.showDebug;
  }

  // Resize canvas
  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
  }
}
