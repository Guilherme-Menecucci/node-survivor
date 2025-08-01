// Weapon system for the game

class Weapon {
  constructor(owner) {
    this.owner = owner;
    this.level = 1;
    this.maxLevel = 8;
    this.cooldown = 1.0; // seconds
    this.lastFired = 0;
    this.damage = 10;
    this.projectileSpeed = 400;
    this.name = "Base Weapon";
    this.description = "A basic weapon";
    this.icon = "⚔️";
  }

  update(deltaTime, player) {
    this.lastFired += deltaTime;

    if (this.canFire()) {
      this.fire(player);
      this.lastFired = 0;
    }
  }

  canFire() {
    return this.lastFired >= this.getCooldown();
  }

  getCooldown() {
    return this.cooldown / this.owner.attackSpeed;
  }

  fire(player) {
    // Override in subclasses
  }

  render(ctx, camera) {
    // Override in subclasses for special effects
  }

  upgrade() {
    if (this.level < this.maxLevel) {
      this.level++;
      this.onUpgrade();
    }
  }

  onUpgrade() {
    // Override in subclasses
    this.damage *= 1.2;
  }

  getDescription() {
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\nDamage: ${Math.floor(
      this.damage
    )}`;
  }
}

// Magic Missile - Targets nearest enemy
class MagicMissile extends Weapon {
  constructor(owner) {
    super(owner);
    this.name = "Magic Missile";
    this.description = "Automatically targets the nearest enemy";
    this.icon = "🔮";
    this.cooldown = 1.5;
    this.damage = 15;
    this.projectileSpeed = 300;
    this.projectileCount = 1;
  }

  fire(player) {
    // Find nearest enemy
    let nearestEnemy = null;
    let nearestDistance = Infinity;

    game.enemies.forEach((enemy) => {
      const distance = player.position.distance(enemy.position);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestEnemy = enemy;
      }
    });

    if (nearestEnemy) {
      for (let i = 0; i < this.projectileCount; i++) {
        const direction = nearestEnemy.position.subtract(player.position).normalize();
        const spread = (i - (this.projectileCount - 1) / 2) * 0.2;
        const finalDirection = new Vector2(
          direction.x * Math.cos(spread) - direction.y * Math.sin(spread),
          direction.x * Math.sin(spread) + direction.y * Math.cos(spread)
        );

        const projectile = new MagicMissileProjectile(
          player.position.x,
          player.position.y,
          finalDirection,
          this.projectileSpeed,
          this.damage * player.damage,
          player
        );
        game.projectiles.push(projectile);
      }
    }
  }

  onUpgrade() {
    super.onUpgrade();
    if (this.level === 3) this.projectileCount = 2;
    if (this.level === 5) this.projectileCount = 3;
    if (this.level === 7) this.cooldown *= 0.8;
  }
}

class MagicMissileProjectile extends Projectile {
  constructor(x, y, direction, speed, damage, owner) {
    super(x, y, direction, speed, damage, owner);
    this.color = Colors.PURPLE;
    this.piercing = 1;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Trail effect
    ctx.strokeStyle = Colors.PURPLE + "88";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const trailStart = this.position
      .subtract(this.velocity.normalize().multiply(20))
      .subtract(camera.position)
      .toIsometric();
    trailStart.x += ctx.canvas.width / 2;
    trailStart.y += ctx.canvas.height / 2;
    ctx.moveTo(trailStart.x, trailStart.y);
    ctx.lineTo(screenPos.x, screenPos.y);
    ctx.stroke();

    // Projectile
    ctx.fillStyle = Colors.PURPLE;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Fireball - Shoots in player's facing direction
class Fireball extends Weapon {
  constructor(owner) {
    super(owner);
    this.name = "Fireball";
    this.description = "Shoots fireballs that explode on impact";
    this.icon = "🔥";
    this.cooldown = 2.0;
    this.damage = 25;
    this.projectileSpeed = 250;
    this.explosionRadius = 50;
  }

  fire(player) {
    // Find nearest enemy for direction
    let direction = new Vector2(1, 0); // Default direction

    if (game.enemies.length > 0) {
      let nearestEnemy = game.enemies[0];
      let nearestDistance = player.position.distance(nearestEnemy.position);

      game.enemies.forEach((enemy) => {
        const distance = player.position.distance(enemy.position);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestEnemy = enemy;
        }
      });

      direction = nearestEnemy.position.subtract(player.position).normalize();
    }

    const projectile = new FireballProjectile(
      player.position.x,
      player.position.y,
      direction,
      this.projectileSpeed,
      this.damage * player.damage,
      player,
      this.explosionRadius
    );
    game.projectiles.push(projectile);
  }

  onUpgrade() {
    super.onUpgrade();
    if (this.level === 3) this.explosionRadius += 20;
    if (this.level === 5) this.explosionRadius += 20;
    if (this.level === 7) this.cooldown *= 0.7;
  }
}

class FireballProjectile extends Projectile {
  constructor(x, y, direction, speed, damage, owner, explosionRadius) {
    super(x, y, direction, speed, damage, owner);
    this.color = Colors.ORANGE;
    this.radius = 5;
    this.explosionRadius = explosionRadius;
    this.piercing = 999; // Doesn't get destroyed on hit
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Fire trail
    const gradient = ctx.createRadialGradient(
      screenPos.x,
      screenPos.y,
      0,
      screenPos.x,
      screenPos.y,
      this.radius * 3
    );
    gradient.addColorStop(0, Colors.ORANGE);
    gradient.addColorStop(0.5, Colors.RED + "88");
    gradient.addColorStop(1, "transparent");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius * 3, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = Colors.ORANGE;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  onHit(enemy) {
    // Explode on first hit
    this.explode();
    return true;
  }

  explode() {
    // Damage all enemies in explosion radius
    game.enemies.forEach((enemy) => {
      const distance = this.position.distance(enemy.position);
      if (distance <= this.explosionRadius) {
        enemy.takeDamage(this.damage);
        if (enemy.health <= 0) {
          this.owner.killCount++;
          this.owner.damageDealt += this.damage;
        }
      }
    });

    // Create explosion effect
    game.effects.push(new ExplosionEffect(this.position.x, this.position.y, this.explosionRadius));

    this.alive = false;
  }
}

// Lightning - Chain lightning that jumps between enemies
class Lightning extends Weapon {
  constructor(owner) {
    super(owner);
    this.name = "Lightning";
    this.description = "Chain lightning that jumps between enemies";
    this.icon = "⚡";
    this.cooldown = 2.5;
    this.damage = 20;
    this.chainCount = 3;
    this.chainRange = 150;
  }

  fire(player) {
    // Find nearest enemy
    let nearestEnemy = null;
    let nearestDistance = Infinity;

    game.enemies.forEach((enemy) => {
      const distance = player.position.distance(enemy.position);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestEnemy = enemy;
      }
    });

    if (nearestEnemy) {
      this.createLightningChain(player.position, nearestEnemy, this.chainCount, new Set());
    }
  }

  createLightningChain(startPos, targetEnemy, chainsLeft, hitEnemies) {
    if (chainsLeft <= 0 || !targetEnemy || hitEnemies.has(targetEnemy)) return;

    // Damage the target
    targetEnemy.takeDamage(this.damage * this.owner.damage);
    if (targetEnemy.health <= 0) {
      this.owner.killCount++;
      this.owner.damageDealt += this.damage * this.owner.damage;
    }

    hitEnemies.add(targetEnemy);

    // Create lightning effect
    game.effects.push(new LightningEffect(startPos, targetEnemy.position));

    // Find next target in range
    let nextTarget = null;
    let nextDistance = Infinity;

    game.enemies.forEach((enemy) => {
      if (hitEnemies.has(enemy)) return;

      const distance = targetEnemy.position.distance(enemy.position);
      if (distance <= this.chainRange && distance < nextDistance) {
        nextDistance = distance;
        nextTarget = enemy;
      }
    });

    // Continue chain
    if (nextTarget) {
      setTimeout(() => {
        this.createLightningChain(targetEnemy.position, nextTarget, chainsLeft - 1, hitEnemies);
      }, 100);
    }
  }

  onUpgrade() {
    super.onUpgrade();
    if (this.level === 3) this.chainCount += 1;
    if (this.level === 5) this.chainRange += 50;
    if (this.level === 7) this.chainCount += 2;
  }
}

// Ice Shard - Freezes enemies
class IceShard extends Weapon {
  constructor(owner) {
    super(owner);
    this.name = "Ice Shard";
    this.description = "Shoots ice shards that slow enemies";
    this.icon = "❄️";
    this.cooldown = 1.0;
    this.damage = 12;
    this.projectileSpeed = 350;
    this.projectileCount = 1;
    this.freezeDuration = 2.0;
  }

  fire(player) {
    // Shoot in multiple directions
    const angleStep = (Math.PI * 2) / Math.max(1, this.projectileCount);

    for (let i = 0; i < this.projectileCount; i++) {
      const angle = angleStep * i;
      const direction = new Vector2(Math.cos(angle), Math.sin(angle));

      const projectile = new IceShardProjectile(
        player.position.x,
        player.position.y,
        direction,
        this.projectileSpeed,
        this.damage * player.damage,
        player,
        this.freezeDuration
      );
      game.projectiles.push(projectile);
    }
  }

  onUpgrade() {
    super.onUpgrade();
    if (this.level === 3) this.projectileCount = 3;
    if (this.level === 5) this.projectileCount = 5;
    if (this.level === 7) this.freezeDuration += 1.0;
  }
}

class IceShardProjectile extends Projectile {
  constructor(x, y, direction, speed, damage, owner, freezeDuration) {
    super(x, y, direction, speed, damage, owner);
    this.color = Colors.BLUE;
    this.piercing = 2;
    this.freezeDuration = freezeDuration;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Ice crystal shape
    ctx.fillStyle = Colors.BLUE;
    ctx.strokeStyle = Colors.WHITE;
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const x = screenPos.x + Math.cos(angle) * this.radius;
      const y = screenPos.y + Math.sin(angle) * this.radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  onHit(enemy) {
    if (super.onHit(enemy)) {
      // Apply freeze effect
      enemy.applyFreeze(this.freezeDuration);
      return true;
    }
    return false;
  }
}

// Visual effects
class Effect {
  constructor(x, y, duration = 1.0) {
    this.position = new Vector2(x, y);
    this.age = 0;
    this.duration = duration;
    this.alive = true;
  }

  update(deltaTime) {
    this.age += deltaTime;
    if (this.age >= this.duration) {
      this.alive = false;
    }
  }

  render(ctx, camera) {
    // Override in subclasses
  }
}

class ExplosionEffect extends Effect {
  constructor(x, y, radius) {
    super(x, y, 0.5);
    this.radius = radius;
    this.maxRadius = radius;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    const progress = this.age / this.duration;
    const currentRadius = this.maxRadius * (1 - progress);
    const alpha = 1 - progress;

    // Explosion circle
    const gradient = ctx.createRadialGradient(
      screenPos.x,
      screenPos.y,
      0,
      screenPos.x,
      screenPos.y,
      currentRadius
    );
    gradient.addColorStop(0, `rgba(255, 100, 0, ${alpha})`);
    gradient.addColorStop(0.5, `rgba(255, 200, 0, ${alpha * 0.5})`);
    gradient.addColorStop(1, "transparent");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, currentRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

class LightningEffect extends Effect {
  constructor(start, end) {
    super(start.x, start.y, 0.2);
    this.start = start;
    this.end = end;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const startScreen = this.start.subtract(camera.position).toIsometric();
    startScreen.x += ctx.canvas.width / 2;
    startScreen.y += ctx.canvas.height / 2;

    const endScreen = this.end.subtract(camera.position).toIsometric();
    endScreen.x += ctx.canvas.width / 2;
    endScreen.y += ctx.canvas.height / 2;

    const alpha = 1 - this.age / this.duration;

    // Lightning bolt with some randomness
    ctx.strokeStyle = `rgba(100, 200, 255, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(startScreen.x, startScreen.y);

    // Add some jagged segments
    const segments = 5;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const x = Utils.lerp(startScreen.x, endScreen.x, t) + (Math.random() - 0.5) * 20;
      const y = Utils.lerp(startScreen.y, endScreen.y, t) + (Math.random() - 0.5) * 20;
      ctx.lineTo(x, y);
    }

    ctx.stroke();
  }
}

// ============ EVOLVED WEAPONS ============
// These are created by combining max-level weapons with max-level skills

// Evolved Magic Missile + Damage Boost
class HomingSpiritBomb extends Weapon {
  constructor(owner) {
    super(owner);
    this.name = "Homing Spirit Bomb";
    this.description = "Massive spirit energy orbs that home in on enemies";
    this.icon = "🌟";
    this.cooldown = 2.0;
    this.damage = 100; // Much higher base damage
    this.projectileSpeed = 200;
    this.projectileCount = 1;
    this.maxLevel = 5; // Evolved weapons have fewer levels but are more powerful
    this.spiritRadius = 50; // Area of effect
  }

  fire(player) {
    // Find nearest enemy
    let nearestEnemy = null;
    let nearestDistance = Infinity;

    game.enemies.forEach((enemy) => {
      const distance = player.position.distance(enemy.position);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestEnemy = enemy;
      }
    });

    if (nearestEnemy) {
      for (let i = 0; i < this.projectileCount; i++) {
        const projectile = new SpiritBombProjectile(
          player.position.x,
          player.position.y,
          nearestEnemy,
          this.projectileSpeed,
          this.damage * player.damage,
          player,
          this.spiritRadius
        );
        game.projectiles.push(projectile);
      }
    }
  }

  onUpgrade() {
    super.onUpgrade();
    if (this.level === 2) this.projectileCount = 2;
    if (this.level === 3) this.spiritRadius += 20;
    if (this.level === 4) this.projectileCount = 3;
    if (this.level === 5) this.cooldown *= 0.5;
  }
}

// Evolved Fireball + Attack Speed
class RapidKamehameha extends Weapon {
  constructor(owner) {
    super(owner);
    this.name = "Rapid Fire Kamehameha";
    this.description = "Ultra-fast energy beams in all directions";
    this.icon = "🔥";
    this.cooldown = 0.3; // Very fast
    this.damage = 40;
    this.projectileSpeed = 600;
    this.beamCount = 8;
    this.maxLevel = 5;
  }

  fire(player) {
    const angleStep = (Math.PI * 2) / this.beamCount;

    for (let i = 0; i < this.beamCount; i++) {
      const angle = angleStep * i;
      const direction = new Vector2(Math.cos(angle), Math.sin(angle));

      const projectile = new KamehamehaBeamProjectile(
        player.position.x,
        player.position.y,
        direction,
        this.projectileSpeed,
        this.damage * player.damage,
        player
      );
      game.projectiles.push(projectile);
    }
  }

  onUpgrade() {
    super.onUpgrade();
    if (this.level === 2) this.beamCount += 2;
    if (this.level === 3) this.cooldown *= 0.8;
    if (this.level === 4) this.beamCount += 2;
    if (this.level === 5) this.damage *= 1.5;
  }
}

// Evolved Lightning + Critical Hit
class DivineThunder extends Weapon {
  constructor(owner) {
    super(owner);
    this.name = "Divine Thunder";
    this.description = "Lightning that always crits and chains infinitely";
    this.icon = "⚡";
    this.cooldown = 3.0;
    this.damage = 60;
    this.chainCount = 99; // Nearly infinite chains
    this.chainRange = 200;
    this.critMultiplier = 3.0; // Always critical
    this.maxLevel = 5;
  }

  fire(player) {
    // Find all enemies and hit them with divine lightning
    game.enemies.forEach((enemy) => {
      const distance = player.position.distance(enemy.position);
      if (distance <= 400) {
        // Large initial range
        this.createDivineChain(player.position, enemy, this.chainCount, new Set());
      }
    });
  }

  createDivineChain(startPos, targetEnemy, chainsLeft, hitEnemies) {
    if (chainsLeft <= 0 || !targetEnemy || hitEnemies.has(targetEnemy)) return;

    // Always critical damage
    const critDamage = this.damage * this.critMultiplier * this.owner.damage;
    targetEnemy.takeDamage(critDamage);

    if (targetEnemy.health <= 0) {
      this.owner.killCount++;
      this.owner.damageDealt += critDamage;
    }

    hitEnemies.add(targetEnemy);

    // Create enhanced lightning effect
    game.effects.push(new DivineLightningEffect(startPos, targetEnemy.position));

    // Chain to ALL nearby enemies
    game.enemies.forEach((enemy) => {
      if (!hitEnemies.has(enemy)) {
        const distance = targetEnemy.position.distance(enemy.position);
        if (distance <= this.chainRange) {
          setTimeout(() => {
            this.createDivineChain(targetEnemy.position, enemy, chainsLeft - 1, hitEnemies);
          }, 50);
        }
      }
    });
  }

  onUpgrade() {
    super.onUpgrade();
    if (this.level === 2) this.chainRange += 50;
    if (this.level === 3) this.critMultiplier += 0.5;
    if (this.level === 4) this.chainRange += 50;
    if (this.level === 5) this.cooldown *= 0.6;
  }
}

// Evolved Ice Shard + Speed Boost
class AbsoluteZeroFlash extends Weapon {
  constructor(owner) {
    super(owner);
    this.name = "Absolute Zero Flash";
    this.description = "Instant teleporting ice shards that freeze entire areas";
    this.icon = "❄️";
    this.cooldown = 1.5;
    this.damage = 35;
    this.projectileSpeed = 1000; // Extremely fast
    this.freezeDuration = 5.0; // Long freeze
    this.flashCount = 12;
    this.maxLevel = 5;
  }

  fire(player) {
    // Create ice shards that instantly appear around enemies
    game.enemies.forEach((enemy, index) => {
      if (index < this.flashCount) {
        // Instant teleporting projectiles
        const projectile = new AbsoluteZeroProjectile(
          enemy.position.x + Utils.random(-30, 30),
          enemy.position.y + Utils.random(-30, 30),
          enemy.position.subtract(player.position).normalize(),
          this.projectileSpeed,
          this.damage * player.damage,
          player,
          this.freezeDuration
        );
        game.projectiles.push(projectile);
      }
    });
  }

  onUpgrade() {
    super.onUpgrade();
    if (this.level === 2) this.flashCount += 3;
    if (this.level === 3) this.freezeDuration += 2;
    if (this.level === 4) this.flashCount += 3;
    if (this.level === 5) this.damage *= 1.8;
  }
}

// ============ EVOLVED PROJECTILES ============

class SpiritBombProjectile extends Projectile {
  constructor(x, y, target, speed, damage, owner, radius) {
    super(x, y, target.position.subtract(new Vector2(x, y)).normalize(), speed, damage, owner);
    this.target = target;
    this.radius = 15; // Larger projectile
    this.explosionRadius = radius;
    this.lifetime = 8.0;
    this.color = "#FFD700"; // Golden
  }

  update(deltaTime) {
    // Home in on target
    if (this.target && this.target.alive) {
      const direction = this.target.position.subtract(this.position).normalize();
      this.velocity = direction.multiply(this.velocity.length());
    }

    super.update(deltaTime);

    // Check collision with any enemy
    game.enemies.forEach((enemy) => {
      if (this.collidesWith(enemy) && this.onHit(enemy)) {
        // Area of effect damage
        this.explode();
      }
    });
  }

  explode() {
    // Damage all enemies in explosion radius
    game.enemies.forEach((enemy) => {
      const distance = this.position.distance(enemy.position);
      if (distance <= this.explosionRadius) {
        enemy.takeDamage(this.damage);
      }
    });

    // Create explosion effect
    game.effects.push(new SpiritExplosionEffect(this.position, this.explosionRadius));
    this.alive = false;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Glowing spirit orb
    const gradient = ctx.createRadialGradient(
      screenPos.x,
      screenPos.y,
      0,
      screenPos.x,
      screenPos.y,
      this.radius * 2
    );
    gradient.addColorStop(0, "rgba(255, 215, 0, 1)");
    gradient.addColorStop(0.5, "rgba(255, 255, 0, 0.8)");
    gradient.addColorStop(1, "rgba(255, 215, 0, 0)");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius * 2, 0, Math.PI * 2);
    ctx.fill();

    // Inner core
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

class KamehamehaBeamProjectile extends Projectile {
  constructor(x, y, direction, speed, damage, owner) {
    super(x, y, direction, speed, damage, owner);
    this.radius = 8;
    this.color = "#00BFFF"; // Blue energy
    this.lifetime = 3.0;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Energy beam with trail
    ctx.strokeStyle = this.color;
    ctx.lineWidth = this.radius * 2;
    ctx.lineCap = "round";
    ctx.beginPath();

    const trailLength = 50;
    const trailStart = this.position.subtract(this.velocity.normalize().multiply(trailLength));
    const trailStartScreen = trailStart.subtract(camera.position).toIsometric();
    trailStartScreen.x += ctx.canvas.width / 2;
    trailStartScreen.y += ctx.canvas.height / 2;

    ctx.moveTo(trailStartScreen.x, trailStartScreen.y);
    ctx.lineTo(screenPos.x, screenPos.y);
    ctx.stroke();

    // Bright core
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

class AbsoluteZeroProjectile extends IceShardProjectile {
  constructor(x, y, direction, speed, damage, owner, freezeDuration) {
    super(x, y, direction, speed, damage, owner, freezeDuration);
    this.color = "#E0FFFF"; // Pale ice blue
    this.radius = 10;
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    // Crystalline ice effect
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    ctx.fillStyle = "rgba(224, 255, 255, 0.7)";

    // Draw crystal shape
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const x = screenPos.x + Math.cos(angle) * this.radius;
      const y = screenPos.y + Math.sin(angle) * this.radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ice trail
    const trailLength = 30;
    const trailStart = this.position.subtract(this.velocity.normalize().multiply(trailLength));
    const trailStartScreen = trailStart.subtract(camera.position).toIsometric();
    trailStartScreen.x += ctx.canvas.width / 2;
    trailStartScreen.y += ctx.canvas.height / 2;

    ctx.strokeStyle = "rgba(224, 255, 255, 0.5)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(trailStartScreen.x, trailStartScreen.y);
    ctx.lineTo(screenPos.x, screenPos.y);
    ctx.stroke();
  }
}

// ============ EVOLVED EFFECTS ============

class SpiritExplosionEffect extends Effect {
  constructor(position, radius) {
    super(position, 1.0);
    this.explosionRadius = radius;
    this.maxRadius = radius;
    this.currentRadius = 0;
  }

  update(deltaTime) {
    super.update(deltaTime);
    this.currentRadius = this.maxRadius * (1 - this.age / this.lifetime);
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const screenPos = this.position.subtract(camera.position).toIsometric();
    screenPos.x += ctx.canvas.width / 2;
    screenPos.y += ctx.canvas.height / 2;

    const alpha = 1 - this.age / this.lifetime;

    // Expanding golden explosion
    const gradient = ctx.createRadialGradient(
      screenPos.x,
      screenPos.y,
      0,
      screenPos.x,
      screenPos.y,
      this.currentRadius
    );
    gradient.addColorStop(0, `rgba(255, 215, 0, ${alpha})`);
    gradient.addColorStop(0.5, `rgba(255, 255, 0, ${alpha * 0.8})`);
    gradient.addColorStop(1, `rgba(255, 165, 0, 0)`);

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, this.currentRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

class DivineLightningEffect extends LightningEffect {
  constructor(startPos, endPos) {
    super(startPos, endPos);
    this.lifetime = 0.8; // Longer lasting
  }

  render(ctx, camera) {
    if (!this.alive) return;

    const startScreen = this.startPos.subtract(camera.position).toIsometric();
    startScreen.x += ctx.canvas.width / 2;
    startScreen.y += ctx.canvas.height / 2;

    const endScreen = this.endPos.subtract(camera.position).toIsometric();
    endScreen.x += ctx.canvas.width / 2;
    endScreen.y += ctx.canvas.height / 2;

    const alpha = 1 - this.age / this.lifetime;

    // Divine golden lightning
    ctx.strokeStyle = `rgba(255, 215, 0, ${alpha})`;
    ctx.lineWidth = 5;
    ctx.shadowColor = "gold";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(startScreen.x, startScreen.y);

    // More elaborate jagged pattern
    const segments = 8;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const x = Utils.lerp(startScreen.x, endScreen.x, t) + (Math.random() - 0.5) * 30;
      const y = Utils.lerp(startScreen.y, endScreen.y, t) + (Math.random() - 0.5) * 30;
      ctx.lineTo(x, y);
    }

    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

// Weapon registry for easy access (must be at the end after all classes are defined)
const WeaponTypes = {
  MagicMissile,
  Fireball,
  Lightning,
  IceShard,
  // Evolved weapons
  HomingSpiritBomb,
  RapidKamehameha,
  DivineThunder,
  AbsoluteZeroFlash,
};
