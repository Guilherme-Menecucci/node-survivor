// Enemy types and AI behavior

// Calculate enhanced XP based on base value, time progression, and luck
function calculateExperienceReward(baseXP, gameTime = 0) {
  // Calculate XP based on time progression (every 1 minute increases base XP)
  const gameTimeMinutes = Math.floor(gameTime / 60);
  const timeBonus = Math.floor(gameTimeMinutes * 0.5); // +0.5 XP per minute
  let finalXP = baseXP + timeBonus;

  // Very rare chance (2%) for 3x XP bonus
  const isLuckyDrop = Math.random() < 0.02;
  if (isLuckyDrop) {
    finalXP *= 3;
  }

  return {
    amount: finalXP,
    isLucky: isLuckyDrop,
  };
}

class Enemy extends Entity {
  constructor(x, y, radius = 15, target = null) {
    super(x, y, radius);
    this.color = Colors.RED;
    this.speed = 50;
    this.damage = 10;
    this.attackCooldown = 1.0;
    this.lastAttack = 0;
    this.experienceValue = 1;
    this.enemyType = "basic";

    // Status effects
    this.frozen = false;
    this.freezeTimer = 0;
    this.originalSpeed = this.speed;

    // AI behavior
    this.target = target; // Player target
    this.aggroRange = 400;
    this.attackRange = 25;
  }

  update(deltaTime) {
    // Update status effects
    this.updateStatusEffects(deltaTime);

    // Handle interpolation for server-controlled enemies (multiplayer)
    if (this.serverControlled) {
      if (this.targetPosition && this.interpolationSpeed) {
        // Smooth interpolation to server position
        const posDiff = this.targetPosition.subtract(this.position);
        const moveSpeed = Math.min(this.interpolationSpeed * deltaTime, 1.0);

        // Only interpolate if there's a meaningful distance
        if (posDiff.length() > 1) {
          this.position = this.position.add(posDiff.multiply(moveSpeed));
          // Set velocity for visual smoothness
          this.velocity = posDiff.multiply(this.interpolationSpeed);
        } else {
          // Close enough, snap to target
          this.position = new Vector2(this.targetPosition.x, this.targetPosition.y);
          this.velocity = new Vector2(0, 0);
        }
      }

      super.update(deltaTime);
      return;
    }

    // Basic AI - move towards player (single-player only)
    if (player) {
      this.target = player;
      const direction = player.position.subtract(this.position).normalize();

      if (!this.frozen) {
        this.velocity = direction.multiply(this.speed);
      } else {
        this.velocity = direction.multiply(this.speed * 0.1); // Very slow when frozen
      }

      // Attack if in range
      this.lastAttack += deltaTime;
      const distanceToPlayer = this.position.distance(player.position);
      if (distanceToPlayer <= this.attackRange && this.lastAttack >= this.attackCooldown) {
        this.attack(player);
        this.lastAttack = 0;
      }
    }

    super.update(deltaTime);
  }

  updateStatusEffects(deltaTime) {
    if (this.frozen) {
      this.freezeTimer -= deltaTime;
      if (this.freezeTimer <= 0) {
        this.frozen = false;
        this.speed = this.originalSpeed;
      }
    }
  }

  attack(player) {
    // Don't attack if this enemy is server-controlled (attacks are handled server-side)
    if (this.serverControlled) {
      return;
    }

    player.takeDamage(this.damage);
  }

  applyFreeze(duration) {
    this.frozen = true;
    this.freezeTimer = duration;
    this.speed = this.originalSpeed * 0.1;
  }

  takeDamage(amount) {
    super.takeDamage(amount);

    // Damage number effect
    game.effects.push(new DamageNumberEffect(this.position.x, this.position.y - 20, amount));
  }

  onDeath() {
    // Calculate enhanced XP with time progression and luck
    const xpReward = calculateExperienceReward(this.experienceValue, game.gameTime || 0);

    // Drop experience gem
    const gem = new ExperienceGem(
      this.position.x + Utils.random(-20, 20),
      this.position.y + Utils.random(-20, 20),
      xpReward.amount,
      xpReward.isLucky // Pass lucky status for visual effect
    );
    game.experienceGems.push(gem);
  }

  render(ctx, camera) {
    if (!this.alive) return;

    // Add frozen effect
    if (this.frozen) {
      const screenPos = this.position.subtract(camera.position).toIsometric();
      screenPos.x += ctx.canvas.width / 2;
      screenPos.y += ctx.canvas.height / 2;

      // Ice overlay
      ctx.fillStyle = Colors.BLUE + "44";
      ctx.beginPath();
      ctx.arc(screenPos.x, screenPos.y, this.radius + 3, 0, Math.PI * 2);
      ctx.fill();
    }

    super.render(ctx, camera);
  }
}

// Basic zombie enemy
class Zombie extends Enemy {
  constructor(x, y) {
    super(x, y, 18); // Increased from 12 to 18
    this.color = "#4a5d23";
    this.health = 30;
    this.maxHealth = 30;
    this.speed = 40;
    this.damage = 8;
    this.experienceValue = 1;
    this.enemyType = "zombie";

    // Load Saibaman SVG with bigger scale
    this.loadSVG("assets/saibaman.svg", 1.4); // Increased from 0.8 to 1.4
  }

  render(ctx, camera) {
    super.render(ctx, camera);

    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Draw zombie details
    ctx.fillStyle = Colors.RED;
    ctx.beginPath();
    ctx.arc(screenPos.x - 3, screenPos.y - 3, 2, 0, Math.PI * 2);
    ctx.arc(screenPos.x + 3, screenPos.y - 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Fast skeleton enemy
class Skeleton extends Enemy {
  constructor(x, y) {
    super(x, y, 16); // Increased from 10 to 16
    this.color = "#e8e8e8";
    this.health = 20;
    this.maxHealth = 20;
    this.speed = 80;
    this.damage = 12;
    this.experienceValue = 2;
    this.enemyType = "skeleton";

    // Load Raditz SVG with bigger scale
    this.loadSVG("assets/raditz.svg", 1.2); // Increased from 0.7 to 1.2
  }

  render(ctx, camera) {
    super.render(ctx, camera);

    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Draw skeleton bones
    ctx.strokeStyle = Colors.WHITE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(screenPos.x, screenPos.y - 8);
    ctx.lineTo(screenPos.x, screenPos.y + 8);
    ctx.moveTo(screenPos.x - 6, screenPos.y - 3);
    ctx.lineTo(screenPos.x + 6, screenPos.y - 3);
    ctx.stroke();
  }
}

// Tanky orc enemy
class Orc extends Enemy {
  constructor(x, y) {
    super(x, y, 24); // Increased from 18 to 24
    this.color = "#2d5016";
    this.health = 80;
    this.maxHealth = 80;
    this.speed = 30;
    this.damage = 20;
    this.experienceValue = 5;
    this.enemyType = "orc";

    // Load Android 19 SVG with bigger scale
    this.loadSVG("assets/android19.svg", 1.5); // Increased from 0.9 to 1.5
  }

  render(ctx, camera) {
    super.render(ctx, camera);

    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Draw orc features
    ctx.fillStyle = Colors.DARK_GRAY;
    ctx.fillRect(screenPos.x - 2, screenPos.y - 8, 4, 6);

    ctx.fillStyle = Colors.RED;
    ctx.beginPath();
    ctx.arc(screenPos.x - 4, screenPos.y - 5, 1, 0, Math.PI * 2);
    ctx.arc(screenPos.x + 4, screenPos.y - 5, 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Flying bat enemy
class Bat extends Enemy {
  constructor(x, y) {
    super(x, y, 14); // Increased from 8 to 14
    this.color = "#3d2914";
    this.health = 15;
    this.maxHealth = 15;
    this.speed = 120;
    this.damage = 6;
    this.experienceValue = 2;
    this.enemyType = "bat";

    // Load Cell SVG with bigger scale
    this.loadSVG("assets/cell.svg", 1.3); // Added SVG loading

    // Flying behavior
    this.flyHeight = Utils.random(20, 40);
    this.bobSpeed = Utils.random(3, 6);
    this.bobOffset = Math.random() * Math.PI * 2;

    // Load Cell SVG
    this.loadSVG("assets/cell.svg", 0.6);
  }

  update(deltaTime, player) {
    // Bobbing flight pattern
    this.position.y += Math.sin(performance.now() * 0.001 * this.bobSpeed + this.bobOffset) * 0.5;

    super.update(deltaTime, player);
  }

  render(ctx, camera) {
    super.render(ctx, camera);

    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2 - this.flyHeight;

    // Draw bat wings
    const wingFlap = Math.sin(performance.now() * 0.01) * 0.5 + 0.5;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.ellipse(screenPos.x - 6, screenPos.y, 4, 2 + wingFlap * 2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(screenPos.x + 6, screenPos.y, 4, 2 + wingFlap * 2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Boss spider enemy
class Spider extends Enemy {
  constructor(x, y) {
    super(x, y, 30); // Increased from 25 to 30
    this.color = "#1a0d0d";
    this.health = 200;
    this.maxHealth = 200;
    this.speed = 60;
    this.damage = 30;
    this.experienceValue = 20;
    this.enemyType = "spider";

    // Load Frieza SVG with bigger scale
    this.loadSVG("assets/frieza.svg", 1.8); // Increased from 1.2 to 1.8

    // Special abilities
    this.webCooldown = 5.0;
    this.lastWeb = 0;
    this.poisonDamage = 5;
  }

  update(deltaTime, player) {
    super.update(deltaTime, player);

    // Web attack
    this.lastWeb += deltaTime;
    if (this.lastWeb >= this.webCooldown && this.position.distance(player.position) < 200) {
      this.shootWeb(player);
      this.lastWeb = 0;
    }
  }

  shootWeb(player) {
    // Create web projectile that slows player
    const direction = player.position.subtract(this.position).normalize();
    const webProjectile = new WebProjectile(
      this.position.x,
      this.position.y,
      direction,
      150,
      0,
      this
    );
    game.projectiles.push(webProjectile);
  }

  attack(player) {
    super.attack(player);
    // Apply poison effect
    player.takeDamage(this.poisonDamage);
  }

  render(ctx, camera) {
    super.render(ctx, camera);

    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Draw spider legs
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const legLength = 20;
      ctx.beginPath();
      ctx.moveTo(screenPos.x, screenPos.y);
      ctx.lineTo(
        screenPos.x + Math.cos(angle) * legLength,
        screenPos.y + Math.sin(angle) * legLength
      );
      ctx.stroke();
    }
  }
}

// Web projectile for spider
class WebProjectile extends Projectile {
  constructor(x, y, direction, speed, damage, owner) {
    super(x, y, direction, speed, damage, owner);
    this.color = Colors.WHITE;
    this.slowDuration = 3.0;
    this.slowAmount = 0.5;
  }

  onHit(target) {
    if (target === this.owner.target) {
      // Slow the player
      target.moveSpeed *= this.slowAmount;
      setTimeout(() => {
        target.moveSpeed /= this.slowAmount;
      }, this.slowDuration * 1000);

      this.alive = false;
      return true;
    }
    return false;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Draw web strands
    ctx.strokeStyle = Colors.WHITE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const length = 8;
      ctx.moveTo(screenPos.x, screenPos.y);
      ctx.lineTo(screenPos.x + Math.cos(angle) * length, screenPos.y + Math.sin(angle) * length);
    }
    ctx.stroke();
  }
}

// Ultimate boss - Majin Buu
class MajinBuu extends Enemy {
  constructor(x, y) {
    super(x, y, 40); // Increased from 35 to 40
    this.color = "#ff69b4";
    this.health = 500;
    this.maxHealth = 500;
    this.speed = 40;
    this.damage = 50;
    this.experienceValue = 50;
    this.enemyType = "majinbuu";

    // Load Majin Buu SVG with bigger scale
    this.loadSVG("assets/majin_buu.svg", 2.0); // Increased from 1.5 to 2.0

    // Special abilities
    this.healCooldown = 8.0;
    this.lastHeal = 0;
    this.regenerationAmount = 20;
  }

  update(deltaTime, player) {
    super.update(deltaTime, player);

    // Regeneration ability
    this.lastHeal += deltaTime;
    if (this.lastHeal >= this.healCooldown) {
      this.heal(this.regenerationAmount);
      this.lastHeal = 0;

      // Visual effect for healing
      game.effects.push(new HealEffect(this.position.x, this.position.y));
    }
  }

  attack(player) {
    super.attack(player);
    // Create shockwave effect
    game.effects.push(new ShockwaveEffect(this.position.x, this.position.y, 100));
  }
}

// Healing visual effect
class HealEffect extends Effect {
  constructor(x, y) {
    super(x, y, 1.0);
    this.maxRadius = 30;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    const progress = this.age / this.duration;
    const radius = this.maxRadius * progress;
    const alpha = 1 - progress;

    const gradient = ctx.createRadialGradient(
      screenPos.x,
      screenPos.y,
      0,
      screenPos.x,
      screenPos.y,
      radius
    );
    gradient.addColorStop(0, `rgba(0, 255, 0, ${alpha})`);
    gradient.addColorStop(0.5, `rgba(0, 255, 0, ${alpha * 0.5})`);
    gradient.addColorStop(1, "transparent");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Shockwave visual effect
class ShockwaveEffect extends Effect {
  constructor(x, y, maxRadius) {
    super(x, y, 0.8);
    this.maxRadius = maxRadius;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    const progress = this.age / this.duration;
    const radius = this.maxRadius * progress;
    const alpha = 1 - progress;

    ctx.strokeStyle = `rgba(255, 100, 255, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// Enemy types registry
const EnemyTypes = {
  Zombie,
  Skeleton,
  Orc,
  Bat,
  Spider,
  MajinBuu,
};

// Enemy spawner
class EnemySpawner {
  constructor() {
    this.spawnRate = 1.0; // Reduced from 2.0 to 1.0 enemies per second
    this.lastSpawn = 0;
    this.maxEnemies = 150; // Reduced from 200 to 150
    this.difficultyTimer = 0;
    this.difficultyIncrease = 45; // Increased from 30 to 45 seconds between difficulty increases

    // Multiplayer scaling
    this.multiplayerDifficulty = 1.0;
    this.baseSpawnRate = 1.0;
    this.baseMaxEnemies = 150;
  }

  update(deltaTime, player) {
    this.lastSpawn += deltaTime;
    this.difficultyTimer += deltaTime;

    // Increase difficulty over time (more gradual in single player)
    if (this.difficultyTimer >= this.difficultyIncrease) {
      if (!game.isMultiplayer) {
        this.spawnRate *= 1.05; // Reduced from 1.1 to 1.05 for more gradual increase
        this.maxEnemies += 5; // Reduced from 10 to 5
      }
      this.difficultyTimer = 0;
    }

    // Apply multiplayer difficulty scaling
    const currentSpawnRate = this.spawnRate * this.multiplayerDifficulty;
    const currentMaxEnemies = Math.floor(this.maxEnemies * this.multiplayerDifficulty);

    // Spawn enemies
    if (this.lastSpawn >= 1.0 / currentSpawnRate && game.enemies.length < currentMaxEnemies) {
      this.spawnEnemy(player);
      this.lastSpawn = 0;
    }
  }

  applyMultiplayerDifficulty(difficulty) {
    this.multiplayerDifficulty = difficulty;
    console.log(`🎯 Difficulty scaling applied: ${difficulty.toFixed(2)}x`);
  }

  spawnEnemy(player) {
    const spawnPos = Utils.getSpawnPosition(player.position);
    const enemyType = this.chooseEnemyType();
    const enemy = new enemyType(spawnPos.x, spawnPos.y);

    // Scale enemy stats in multiplayer
    if (game.isMultiplayer && this.multiplayerDifficulty > 1.0) {
      const healthScale = Math.pow(this.multiplayerDifficulty, 0.7); // Health scales slower
      const damageScale = Math.pow(this.multiplayerDifficulty, 0.5); // Damage scales even slower

      enemy.maxHealth = Math.floor(enemy.maxHealth * healthScale);
      enemy.health = enemy.maxHealth;
      enemy.damage = Math.floor(enemy.damage * damageScale);
      enemy.experienceValue = Math.floor(
        enemy.experienceValue * Math.sqrt(this.multiplayerDifficulty)
      );
    }

    game.enemies.push(enemy);
  }

  chooseEnemyType() {
    // Weight enemies based on game time
    const gameTime = game.gameTime;
    const weights = {
      Zombie: Math.max(0, 100 - gameTime * 2),
      Skeleton: Math.max(0, 50 + gameTime * 0.5),
      Bat: Math.max(0, 30 + gameTime * 0.3),
      Orc: Math.max(0, gameTime > 60 ? 20 + (gameTime - 60) * 0.2 : 0),
      Spider: Math.max(0, gameTime > 120 ? 5 + (gameTime - 120) * 0.1 : 0),
      MajinBuu: Math.max(0, gameTime > 300 ? 2 + (gameTime - 300) * 0.05 : 0), // Rare boss after 5 minutes
    };

    // Weighted random selection
    const totalWeight = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
    let random = Math.random() * totalWeight;

    for (const [enemyName, weight] of Object.entries(weights)) {
      random -= weight;
      if (random <= 0) {
        return EnemyTypes[enemyName];
      }
    }

    return EnemyTypes.Zombie; // fallback
  }
}

// Damage number effect
class DamageNumberEffect extends Effect {
  constructor(x, y, damage) {
    super(x, y, 1.0);
    this.damage = Math.floor(damage);
    this.velocity = new Vector2(Utils.random(-20, 20), -50);
    this.alpha = 1.0;
  }

  update(deltaTime) {
    super.update(deltaTime);
    this.position = this.position.add(this.velocity.multiply(deltaTime));
    this.velocity.y += 100 * deltaTime; // gravity
    this.alpha = 1.0 - this.age / this.duration;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    ctx.fillStyle = `rgba(255, 255, 100, ${this.alpha})`;
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";
    ctx.fillText(this.damage.toString(), screenPos.x, screenPos.y);
  }
}
