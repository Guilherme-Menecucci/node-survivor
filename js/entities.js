// Base entity class and player implementation

class Entity {
  constructor(x, y, radius = 20) {
    this.position = new Vector2(x, y);
    this.velocity = new Vector2(0, 0);
    this.radius = radius;
    this.health = 100;
    this.maxHealth = 100;
    this.alive = true;
    this.color = Colors.WHITE;
    this.speed = 100; // pixels per second
    this.svgPath = null; // Path to SVG file
    this.svgScale = 1.0; // Scale factor for SVG
  }

  async loadSVG(path, scale = 1.0) {
    this.svgPath = path;
    this.svgScale = scale;
    await svgLoader.loadSVG(path);
  }

  update(deltaTime) {
    // Update position based on velocity
    this.position = this.position.add(this.velocity.multiply(deltaTime));

    // Check if health <= 0
    if (this.health <= 0) {
      this.alive = false;
    }
  }

  render(ctx, camera) {
    if (!this.alive) return;

    // Convert world position to screen position
    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Don't render if off screen
    if (!Utils.isOnScreen(this.position)) return;

    // Try to render SVG first, fallback to enhanced circle
    const svgImage = this.svgPath ? svgLoader.getSVG(this.svgPath) : null;

    if (svgImage) {
      const size = this.radius * 2 * this.svgScale;
      ctx.drawImage(svgImage, screenPos.x - size / 2, screenPos.y - size / 2, size, size);
    } else {
      // Enhanced fallback rendering with better visibility
      // Outer glow
      const gradient = ctx.createRadialGradient(
        screenPos.x,
        screenPos.y,
        0,
        screenPos.x,
        screenPos.y,
        this.radius * 1.5
      );
      gradient.addColorStop(0, this.color);
      gradient.addColorStop(0.7, this.color + "88");
      gradient.addColorStop(1, "transparent");

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(screenPos.x, screenPos.y, this.radius * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Main circle
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(screenPos.x, screenPos.y, this.radius, 0, Math.PI * 2);
      ctx.fill();

      // Inner highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      ctx.beginPath();
      ctx.arc(
        screenPos.x - this.radius * 0.3,
        screenPos.y - this.radius * 0.3,
        this.radius * 0.4,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Health bar for entities that can take damage
    if (this.health < this.maxHealth && this.maxHealth > 0) {
      this.renderHealthBar(ctx, screenPos);
    }
  }

  renderHealthBar(ctx, screenPos) {
    const barWidth = this.radius * 2;
    const barHeight = 4;
    const barX = screenPos.x - barWidth / 2;
    const barY = screenPos.y - this.radius - 10;

    // Background
    ctx.fillStyle = Colors.DARK_GRAY;
    ctx.fillRect(barX, barY, barWidth, barHeight);

    // Health fill
    const healthPercent = this.health / this.maxHealth;
    ctx.fillStyle =
      healthPercent > 0.5 ? Colors.GREEN : healthPercent > 0.25 ? Colors.YELLOW : Colors.RED;
    ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);
  }

  takeDamage(amount) {
    this.health -= amount;
    if (this.health < 0) this.health = 0;
  }

  heal(amount) {
    this.health += amount;
    if (this.health > this.maxHealth) this.health = this.maxHealth;
  }

  collidesWith(other) {
    return Utils.circleCollision(this.position, this.radius, other.position, other.radius);
  }
}

class Player extends Entity {
  constructor(x, y) {
    super(x, y, 25); // Increased radius from 20 to 25
    this.color = Colors.BLUE;
    this.speed = 350; // Increased from 200 to 350
    this.level = 1;
    this.experience = 0;
    this.experienceToNext = 10; // Reduced from 100 to 10 for level 1
    this.killCount = 0;
    this.damageDealt = 0;

    // Player stats
    this.damage = 10;
    this.attackSpeed = 1.0;
    this.critChance = 0.05;
    this.critMultiplier = 2.0;
    this.moveSpeed = 1.0;
    this.pickup = 1.0; // pickup radius multiplier
    this.armor = 0;
    this.recovery = 0; // health recovery per second

    // Equipped weapons and skills
    this.weapons = [];
    this.skills = [];

    // Recovery timer
    this.recoveryTimer = 0;

    // Invincibility frames after taking damage
    this.invincibilityTimer = 0;
    this.invincibilityDuration = 1.0; // seconds

    // Revival system
    this.revivedTime = 0;
    this.revivalDuration = 3.0; // 3 seconds to revive
    this.isReviving = false;
    this.revivingPlayerId = null;
    this.nearbyDeadPlayers = [];
    this.deathTime = 0;
    this.revivalTimeout = 30; // 30 seconds revival window

    // Load Goku SVG with bigger scale and fallback
    this.loadSVG("assets/goku.svg", 1.8); // Increased scale from 1.0 to 1.8
    this.svgLoaded = false;
  }

  update(deltaTime, inputManager) {
    // Handle invincibility
    if (this.invincibilityTimer > 0) {
      this.invincibilityTimer -= deltaTime;
    }

    // Handle revival mechanics in multiplayer
    if (typeof game !== "undefined" && game.isMultiplayer) {
      this.updateRevivalMechanics(deltaTime);
    }

    // Handle movement (dead players can't move)
    if (this.alive) {
      const movement = inputManager.getMovementVector();
      this.velocity = movement.multiply(this.speed * this.moveSpeed);
    } else {
      this.velocity = new Vector2(0, 0);
    }

    // Store old position before updating
    const oldPosition = new Vector2(this.position.x, this.position.y);

    // Update position
    super.update(deltaTime);

    // Apply map boundaries (Namekusei planet boundaries) - only for living players
    if (this.alive) {
      const mapSize = 6000; // 6000x6000 world units (3x larger)
      const halfMapSize = mapSize / 2;

      // Check boundaries and revert if outside
      if (
        this.position.x < -halfMapSize ||
        this.position.x > halfMapSize ||
        this.position.y < -halfMapSize ||
        this.position.y > halfMapSize
      ) {
        this.position = oldPosition;
        this.velocity = new Vector2(0, 0);
      }
    }

    // Health recovery (only for living players)
    if (this.alive && this.recovery > 0) {
      this.recoveryTimer += deltaTime;
      if (this.recoveryTimer >= 1.0) {
        this.heal(this.recovery);
        this.recoveryTimer = 0;
      }
    }

    // Update weapons
    this.weapons.forEach((weapon) => weapon.update(deltaTime, this));
  }

  render(ctx, camera) {
    // Flicker during invincibility
    if (this.invincibilityTimer > 0 && Math.floor(this.invincibilityTimer * 10) % 2 === 0) {
      return;
    }

    // Draw power aura effect around player
    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.ctx.canvas.width / 2;
    screenPos.y += ctx.ctx.canvas.height / 2;

    // Golden aura that pulses
    const pulseFactor = 0.8 + 0.2 * Math.sin(performance.now() * 0.003);
    const auraRadius = this.radius * 2.5 * pulseFactor;

    const gradient = ctx.createRadialGradient(
      screenPos.x,
      screenPos.y,
      0,
      screenPos.x,
      screenPos.y,
      auraRadius
    );
    gradient.addColorStop(0, "rgba(255, 255, 0, 0.1)");
    gradient.addColorStop(0.5, "rgba(255, 215, 0, 0.2)");
    gradient.addColorStop(1, "rgba(255, 255, 0, 0)");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    super.render(ctx, camera);

    // Render weapon effects
    this.weapons.forEach((weapon) => weapon.render(ctx, camera));
  }

  takeDamage(amount) {
    if (this.invincibilityTimer > 0) return;

    // Apply armor reduction
    const finalDamage = Math.max(1, amount - this.armor);
    super.takeDamage(finalDamage);

    // Start invincibility frames
    this.invincibilityTimer = this.invincibilityDuration;
  }

  gainExperience(amount) {
    // Apply experience boost skills
    const expMultiplier = this.getStatMultiplier("experience");
    const finalAmount = Math.floor(amount * expMultiplier);

    this.experience += finalAmount;

    // Check for level up
    if (this.experience >= this.experienceToNext) {
      this.levelUp();
    }
  }

  levelUp() {
    this.level++;
    this.experience -= this.experienceToNext;
    // Enhanced XP progression: slightly higher increases
    this.experienceToNext = Math.floor(this.experienceToNext * 1.25); // Increased from 1.2 to 1.25

    // Trigger skill selection
    if (typeof game !== "undefined" && game.showSkillMenu) {
      game.showSkillMenu();
    }
  }

  addWeapon(weaponClass) {
    if (this.weapons.length < 5) {
      const weapon = new weaponClass(this);
      this.weapons.push(weapon);
      return weapon;
    }
    return null;
  }

  upgradeWeapon(weaponClass) {
    const existingWeapon = this.weapons.find((w) => w.constructor === weaponClass);
    if (existingWeapon && existingWeapon.level < existingWeapon.maxLevel) {
      existingWeapon.upgrade();
      return existingWeapon;
    }
    return null;
  }

  hasWeapon(weaponClass) {
    return this.weapons.some((w) => w.constructor === weaponClass);
  }

  addSkill(skillClass) {
    if (this.skills.length >= 5) return; // Limit to 5 skills

    const existingSkill = this.skills.find((s) => s.constructor === skillClass);
    if (existingSkill && existingSkill.level < existingSkill.maxLevel) {
      existingSkill.upgrade();
    } else if (!existingSkill) {
      const skill = new skillClass(this);
      this.skills.push(skill);
    }
  }

  // Apply passive skill effects
  getStatMultiplier(stat) {
    let multiplier = 1.0;
    this.skills.forEach((skill) => {
      if (skill.affects === stat) {
        multiplier *= skill.getMultiplier();
      }
    });
    return multiplier;
  }

  updateRevivalMechanics(deltaTime) {
    if (!this.alive) {
      // Dead player - check if death timeout has expired
      if (this.deathTimeout && Date.now() > this.deathTimeout) {
        // Call game over if revival window expired
        if (typeof game !== "undefined" && game.handleMultiplayerDeath) {
          game.handleMultiplayerDeath();
        }
      }
      return;
    }

    // Living player - check for nearby dead players to revive
    this.nearbyDeadPlayers = [];
    let foundPlayerToRevive = false;

    if (typeof game !== "undefined" && game.multiplayerClient) {
      // Check each remote player
      game.multiplayerClient.remotePlayers.forEach((remotePlayer, playerId) => {
        if (
          !remotePlayer.alive &&
          remotePlayer.deathTimeout &&
          Date.now() < remotePlayer.deathTimeout
        ) {
          const distance = this.position.distance(remotePlayer.position);
          console.log(`Distance to dead player ${remotePlayer.name}: ${distance.toFixed(1)}`);

          if (distance <= 60) {
            // Revival range
            this.nearbyDeadPlayers.push(remotePlayer);
            foundPlayerToRevive = true;

            // Start or continue revival process
            if (!remotePlayer.revivalTimer) {
              remotePlayer.revivalTimer = Date.now() + 3000; // 3 seconds to revive
              console.log(`Started reviving ${remotePlayer.name}`);
            }

            const timeLeft = (remotePlayer.revivalTimer - Date.now()) / 1000;
            console.log(`Reviving ${remotePlayer.name}: ${(3 - timeLeft).toFixed(1)}/3.0`);

            if (Date.now() >= remotePlayer.revivalTimer) {
              // Revival complete - send to server
              console.log(`Revival complete for ${remotePlayer.name}, sending to server`);
              game.multiplayerClient.send("player_revived", {
                revivedPlayerId: playerId,
                reviverPlayerId: game.multiplayerClient.playerId,
              });

              // Reset revival timer
              remotePlayer.revivalTimer = 0;
            }
            return; // Only revive one player at a time
          } else {
            // Player moved away - cancel revival
            if (remotePlayer.revivalTimer) {
              console.log(`Revival cancelled for ${remotePlayer.name}, moved away`);
              remotePlayer.revivalTimer = 0;
            }
          }
        }
      });
    }

    // Update revival state
    this.isReviving = foundPlayerToRevive;
  }

  revive() {
    console.log("🔄 Player.revive() called - before:", { alive: this.alive, health: this.health });
    this.alive = true;
    this.health = this.maxHealth * 0.5; // Revive with 50% health
    this.revivedTime = 0;
    this.deathTime = 0;
    this.deathTimeout = 0;
    this.revivalTimer = 0;
    this.invincibilityTimer = 3.0; // 3 seconds of invincibility

    // Reset game state if it was set to game over
    if (typeof game !== "undefined" && game.gameState === "gameOver") {
      game.gameState = "playing";
      console.log("🔄 Game state reset to playing");
    }

    // Hide game over screen if showing
    if (typeof ui !== "undefined") {
      ui.hideGameOver();
      console.log("🔄 Game over screen hidden");
    }

    console.log("✨ Player revived! - after:", { alive: this.alive, health: this.health });
  }

  takeDamage(amount) {
    // Don't take damage if dead or invincible
    if (!this.alive || this.invincibilityTimer > 0) return;

    super.takeDamage(amount);
    this.invincibilityTimer = this.invincibilityDuration;

    // If health reaches 0, die
    if (this.health <= 0) {
      this.die();
    }
  }

  die() {
    this.alive = false;
    this.health = 0;
    this.revivedTime = 0;
    this.deathTime = Date.now();
    this.deathTimeout = Date.now() + 30000; // 30 seconds to be revived
    this.revivalTimer = 0; // Will be set when revival starts
    console.log("💀 Player died");
  }

  render(ctx, camera) {
    if (!this.alive) {
      this.renderDeadPlayer(ctx, camera);
      return;
    }

    // Add invincibility flash effect
    if (this.invincibilityTimer > 0) {
      const flash = Math.sin(this.invincibilityTimer * 20) > 0;
      if (!flash) {
        ctx.globalAlpha = 0.5;
      }
    }

    super.render(ctx, camera);

    // Render revival indicator if reviving someone
    if (this.isReviving && this.nearbyDeadPlayers.length > 0) {
      this.renderRevivalIndicator(ctx, camera);
    }

    ctx.globalAlpha = 1.0;
  }

  renderDeadPlayer(ctx, camera) {
    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.ctx.canvas.width / 2;
    screenPos.y += ctx.ctx.canvas.height / 2;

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

    // "DEAD" text
    ctx.fillStyle = this.color;
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText("DEAD", screenPos.x, screenPos.y + this.radius + 20);

    // Revival progress if being revived
    if (this.revivedTime > 0) {
      this.renderRevivalProgress(ctx, camera);
    }
  }

  renderRevivalProgress(ctx, camera) {
    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    const revivalProgress = Math.min(this.revivedTime / this.revivalDuration, 1.0);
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

  renderRevivalIndicator(ctx, camera) {
    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Pulsing revival aura
    const pulseAlpha = 0.3 + 0.3 * Math.sin(Date.now() * 0.01);
    ctx.fillStyle = `rgba(0, 255, 0, ${pulseAlpha})`;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, 60, 0, Math.PI * 2); // Revival range
    ctx.fill();
  }
}

// Camera class for following the player
class Camera {
  constructor() {
    this.position = new Vector2(0, 0);
    this.target = null;
    this.smoothing = 5.0; // How quickly camera follows target
  }

  setTarget(target) {
    this.target = target;
  }

  update(deltaTime) {
    if (this.target) {
      // Smooth camera movement towards target
      const difference = this.target.position.subtract(this.position);
      this.position = this.position.add(difference.multiply(this.smoothing * deltaTime));
    }
  }
}

// Projectile base class
class Projectile extends Entity {
  constructor(x, y, direction, speed, damage, owner) {
    super(x, y, 3);
    this.direction = direction.normalize();
    this.velocity = this.direction.multiply(speed);
    this.damage = damage;
    this.owner = owner;
    this.lifetime = 5.0; // seconds
    this.age = 0;
    this.piercing = 1; // How many enemies it can hit
    this.hitEnemies = new Set(); // Track hit enemies for piercing
  }

  update(deltaTime) {
    super.update(deltaTime);

    this.age += deltaTime;
    if (this.age >= this.lifetime) {
      this.alive = false;
    }
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    ctx.fillStyle = Colors.YELLOW;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  onHit(enemy) {
    if (this.hitEnemies.has(enemy)) return false;

    this.hitEnemies.add(enemy);
    this.piercing--;

    if (this.piercing <= 0) {
      this.alive = false;
    }

    return true;
  }
}

// Experience gem that player can collect
class ExperienceGem extends Entity {
  constructor(x, y, value = 1, isLucky = false) {
    super(x, y, 8);
    this.value = value;
    this.isLucky = isLucky; // For 3x XP drops
    this.attractionDistance = 100;
    this.attractionSpeed = 300;
    this.bobOffset = Math.random() * Math.PI * 2;
    this.bobSpeed = 3;
    this.originalY = y;

    // Dragon Ball colors based on XP value
    this.setDragonBallStyle();

    // Enhanced visual effects for lucky drops
    if (this.isLucky) {
      this.radius = 12; // Larger size
      this.bobSpeed = 6; // Faster bobbing
      this.color = "#FFD700"; // Golden color for lucky drops
    }
  }

  setDragonBallStyle() {
    // Debug log to verify new code is loading
    console.log("🐉 Dragon Ball XP system loaded! Value:", this.value);

    // Set Dragon Ball appearance based on XP value
    // Stars = XP value (1-7 stars for 1-7 XP)
    // this.starCount = Math.min(Math.max(1, this.value), 7);

    if (this.value >= 31) {
      // 7-star Dragon Ball - Special rainbow/crystal
      this.color = "#E0E0E0"; // Crystal white
      this.starColor = "#FF1493"; // Hot pink stars
      this.starCount = 7;
      this.radius = 12;
    } else if (this.value >= 26) {
      // 6-star Dragon Ball - Purple
      this.color = "#8B00FF"; // Purple
      this.starColor = "#FFD700"; // Gold stars
      this.starCount = 6;
      this.radius = 11;
    } else if (this.value >= 21) {
      // 5-star Dragon Ball - Green
      this.color = "#32CD32"; // Lime green
      this.starColor = "#DC143C"; // Crimson stars
      this.starCount = 5;
      this.radius = 10;
    } else if (this.value >= 16) {
      // 4-star Dragon Ball - Red
      this.color = "#DC143C"; // Crimson red
      this.starColor = "#FFD700"; // Gold stars
      this.starCount = 4;
      this.radius = 9;
    } else if (this.value >= 11) {
      // 3-star Dragon Ball - Blue
      this.color = "#4169E1"; // Royal blue
      this.starColor = "#FFD700"; // Gold stars
      this.starCount = 3;
      this.radius = 9;
    } else if (this.value >= 6) {
      // 2-star Dragon Ball - Yellow
      this.color = "#FFD700"; // Gold/yellow
      this.starColor = "#DC143C"; // Crimson stars
      this.starCount = 2;
      this.radius = 8;
    } else {
      // 1-star Dragon Ball - Classic orange
      this.color = "#FF8C00"; // Orange
      this.starColor = "#DC143C"; // Crimson stars
      this.starCount = 1;
      this.radius = 8;
    }
  }

  update(deltaTime, player) {
    // Bobbing animation
    this.position.y =
      this.originalY + Math.sin(performance.now() * 0.001 * this.bobSpeed + this.bobOffset) * 3;

    // Attraction to player
    const distanceToPlayer = this.position.distance(player.position);
    const attractionRange = this.attractionDistance * player.pickup;

    if (distanceToPlayer < attractionRange) {
      const direction = player.position.subtract(this.position).normalize();
      this.velocity = direction.multiply(this.attractionSpeed);
    } else {
      this.velocity = new Vector2(0, 0);
    }

    super.update(deltaTime);

    // Check collection
    if (this.collidesWith(player)) {
      player.gainExperience(this.value);
      this.alive = false;
    }
  }

  render(ctx, camera) {
    if (!this.alive) return;

    // Safety checks
    if (!this.position || !camera || !camera.position) {
      console.error("Dragon Ball render error: Missing position or camera", {
        hasPosition: !!this.position,
        hasCamera: !!camera,
        hasCameraPosition: !!(camera && camera.position),
      });
      return;
    }

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Enhanced glow effect for lucky drops
    if (this.isLucky) {
      // Pulsing golden aura for lucky drops
      const pulseIntensity = 0.7 + 0.3 * Math.sin(performance.now() * 0.01);
      const gradient = ctx.createRadialGradient(
        screenPos.x,
        screenPos.y,
        0,
        screenPos.x,
        screenPos.y,
        this.radius * 3 * pulseIntensity
      );
      gradient.addColorStop(0, "rgba(255, 215, 0, 0.8)");
      gradient.addColorStop(0.5, "rgba(255, 215, 0, 0.4)");
      gradient.addColorStop(1, "transparent");

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(screenPos.x, screenPos.y, this.radius * 3 * pulseIntensity, 0, Math.PI * 2);
      ctx.fill();

      // Sparkle particles around lucky gems
      for (let i = 0; i < 8; i++) {
        const angle = (performance.now() * 0.002 + (i * Math.PI * 2) / 8) % (Math.PI * 2);
        const sparkleDistance = this.radius * 2.5;
        const sparkleX = screenPos.x + Math.cos(angle) * sparkleDistance;
        const sparkleY = screenPos.y + Math.sin(angle) * sparkleDistance;

        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.beginPath();
        ctx.arc(sparkleX, sparkleY, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Dragon Ball-style glowing aura
      const gradient = ctx.createRadialGradient(
        screenPos.x,
        screenPos.y,
        0,
        screenPos.x,
        screenPos.y,
        this.radius * 2.2
      );
      gradient.addColorStop(0, this.color + "AA");
      gradient.addColorStop(0.6, this.color + "66");
      gradient.addColorStop(1, "transparent");

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(screenPos.x, screenPos.y, this.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main Dragon Ball sphere with 3D effect
    const ballGradient = ctx.createRadialGradient(
      screenPos.x - this.radius * 0.3,
      screenPos.y - this.radius * 0.3,
      0,
      screenPos.x,
      screenPos.y,
      this.radius
    );
    ballGradient.addColorStop(0, this.isLucky ? "#FFFF99" : this.getLighterColor());
    ballGradient.addColorStop(0.7, this.isLucky ? "#FFD700" : this.color);
    ballGradient.addColorStop(1, this.isLucky ? "#B8860B" : this.getDarkerColor());

    ctx.fillStyle = ballGradient;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Add shine effect
    ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
    ctx.beginPath();
    ctx.arc(
      screenPos.x - this.radius * 0.4,
      screenPos.y - this.radius * 0.4,
      this.radius * 0.3,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Draw Dragon Ball stars
    this.drawDragonBallStars(ctx, screenPos);

    // Display XP value for high-value or lucky drops
    if (this.isLucky || this.value >= 5) {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `bold ${Math.floor(this.radius * 0.7)}px Arial`;
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 2;
      const text = this.isLucky ? `${this.value}x` : `${this.value}`;
      ctx.strokeText(text, screenPos.x, screenPos.y - this.radius - 6);
      ctx.fillText(text, screenPos.x, screenPos.y - this.radius - 6);
    }

    // DEBUG: Green border for lucky gems
    if (this.isLucky) {
      ctx.strokeStyle = "#00FF00"; // Bright green
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(screenPos.x, screenPos.y, this.radius + 5, 0, Math.PI * 2);
      ctx.stroke();

      // Add "LUCKY" text for debugging
      ctx.fillStyle = "#00FF00";
      ctx.font = "bold 10px Arial";
      ctx.textAlign = "center";
      ctx.fillText("LUCKY", screenPos.x, screenPos.y + this.radius + 20);
    }
  }

  drawDragonBallStars(ctx, screenPos) {
    const starColor = this.isLucky ? "#FF6B35" : this.starColor;

    // Draw stars in classic Dragon Ball pattern
    for (let i = 0; i < this.starCount; i++) {
      let starX, starY;

      if (this.starCount <= 4) {
        // Classic 1-4 star arrangement (centered or in a line)
        if (this.starCount === 1) {
          starX = screenPos.x;
          starY = screenPos.y;
        } else {
          const spacing = (this.radius * 1.2) / Math.max(1, this.starCount - 1);
          const startX = screenPos.x - (spacing * (this.starCount - 1)) / 2;
          starX = startX + i * spacing;
          starY = screenPos.y;
        }
      } else {
        // Circular pattern for 5-7 stars
        const angle = (i / this.starCount) * Math.PI * 2 - Math.PI / 2;
        const radius = this.radius * 0.5;
        starX = screenPos.x + Math.cos(angle) * radius;
        starY = screenPos.y + Math.sin(angle) * radius;
      }

      this.drawStar(ctx, starX, starY, this.radius * 0.15, starColor);
    }
  }

  drawStar(ctx, x, y, size, color) {
    ctx.fillStyle = color;
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1;

    // Draw 4-pointed star
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * 0.3, y - size * 0.3);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x + size * 0.3, y + size * 0.3);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size * 0.3, y + size * 0.3);
    ctx.lineTo(x - size, y);
    ctx.lineTo(x - size * 0.3, y - size * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  getLighterColor() {
    // Return a lighter version of the main color
    const colorMap = {
      "#FF8C00": "#FFA500", // Orange -> Light Orange
      "#4169E1": "#6495ED", // Blue -> Light Blue
      "#8B00FF": "#9932CC", // Purple -> Light Purple
      "#E0E0E0": "#F5F5F5", // Crystal -> Brighter Crystal
    };
    return colorMap[this.color] || this.color;
  }

  getDarkerColor() {
    // Return a darker version of the main color
    const colorMap = {
      "#FF8C00": "#FF6600", // Orange -> Dark Orange
      "#4169E1": "#2E4BC7", // Blue -> Dark Blue
      "#8B00FF": "#6A0DAD", // Purple -> Dark Purple
      "#E0E0E0": "#C0C0C0", // Crystal -> Dark Crystal
    };
    return colorMap[this.color] || this.color;
  }
}
