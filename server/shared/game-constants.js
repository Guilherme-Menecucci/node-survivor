// Shared game constants and utilities for game rooms
module.exports = {
  // Enemy types registry (matches client-side)
  ENEMY_TYPES: {
    Zombie: {
      health: 30,
      damage: 8,
      speed: 40,
      radius: 18,
      experienceValue: 1,
      spawnWeight: 100,
    },
    Skeleton: {
      health: 20,
      damage: 12,
      speed: 80,
      radius: 16,
      experienceValue: 2,
      spawnWeight: 50,
    },
    Orc: {
      health: 80,
      damage: 20,
      speed: 30,
      radius: 24,
      experienceValue: 5,
      spawnWeight: 20,
    },
    Bat: {
      health: 15,
      damage: 6,
      speed: 70,
      radius: 12,
      experienceValue: 1,
      spawnWeight: 30,
    },
    Spider: {
      health: 200,
      damage: 30,
      speed: 60,
      radius: 30,
      experienceValue: 20,
      spawnWeight: 5,
    },
    MajinBuu: {
      health: 500,
      damage: 50,
      speed: 40,
      radius: 40,
      experienceValue: 50,
      spawnWeight: 2,
    },
  },

  // Game configuration
  GAME_CONFIG: {
    MAP_SIZE: 6000,
    TICK_RATE: 20, // 20Hz
    DIFFICULTY_INCREASE_INTERVAL: 45, // seconds
    MAX_ENEMIES_BASE: 150,
    SPAWN_RATE_BASE: 1.0,
    AGGRO_RANGE: 400,
    ATTACK_RANGE: 25,
    DESPAWN_DISTANCE: 1500,
    SPAWN_DISTANCE_MIN: 800,
    SPAWN_DISTANCE_MAX: 1200,
  },

  // Experience and pickup system
  PICKUP_TYPES: {
    ExperienceGem: {
      baseValue: 1,
      magnetRange: 100,
      autoPickupRange: 30,
      lifetime: 30000, // 30 seconds
    },
    HealthPickup: {
      healAmount: 25,
      magnetRange: 80,
      autoPickupRange: 25,
      lifetime: 20000, // 20 seconds
    },
    MagnetPickup: {
      duration: 10000, // 10 seconds
      range: 200,
      autoPickupRange: 30,
      lifetime: 15000, // 15 seconds
    },
  },

  // Weapon system
  WEAPON_TYPES: {
    MagicMissile: {
      damage: 15,
      speed: 300,
      range: 600,
      cooldown: 0.8,
      projectileCount: 1,
      piercing: false,
    },
    Fireball: {
      damage: 25,
      speed: 250,
      range: 500,
      cooldown: 1.2,
      projectileCount: 1,
      piercing: false,
      explosionRadius: 80,
    },
    Lightning: {
      damage: 40,
      speed: 0, // Instant
      range: 400,
      cooldown: 2.0,
      projectileCount: 1,
      piercing: true,
      chainCount: 3,
    },
  },

  // Player stats and progression
  PLAYER_CONFIG: {
    BASE_HEALTH: 100,
    BASE_SPEED: 120,
    BASE_CRIT_CHANCE: 0.05, // 5%
    BASE_CRIT_MULTIPLIER: 2.0,
    LEVEL_UP_HEALTH_BONUS: 10,
    EXPERIENCE_CURVE: 100, // Base XP needed for level 2
    EXPERIENCE_MULTIPLIER: 1.5, // Multiplier per level
    REVIVAL_TIME: 30000, // 30 seconds
    REVIVAL_HEALTH_PERCENT: 0.5, // 50% health on revival
  },

  // Utility functions
  utils: {
    // Calculate distance between two points
    distance(x1, y1, x2, y2) {
      return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    },

    // Generate unique ID
    generateId(prefix = "entity") {
      return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    },

    // Clamp value between min and max
    clamp(value, min, max) {
      return Math.min(Math.max(value, min), max);
    },

    // Linear interpolation
    lerp(start, end, factor) {
      return start + (end - start) * factor;
    },

    // Map bounds checking
    clampToMap(x, y, mapSize = 6000) {
      const halfSize = mapSize / 2;
      return {
        x: this.clamp(x, -halfSize + 50, halfSize - 50),
        y: this.clamp(y, -halfSize + 50, halfSize - 50),
      };
    },

    // Random spawn position around target
    getSpawnPosition(targetX, targetY, minDistance = 800, maxDistance = 1200, mapSize = 6000) {
      const halfMapSize = mapSize / 2;
      let attempts = 0;
      let spawnPos;

      do {
        const angle = Math.random() * Math.PI * 2;
        const distance = minDistance + Math.random() * (maxDistance - minDistance);
        spawnPos = {
          x: targetX + Math.cos(angle) * distance,
          y: targetY + Math.sin(angle) * distance,
        };
        attempts++;

        if (attempts > 20) {
          const shorterDistance = 200 + Math.random() * 200;
          spawnPos = {
            x: targetX + Math.cos(angle) * shorterDistance,
            y: targetY + Math.sin(angle) * shorterDistance,
          };
        }
      } while (
        (spawnPos.x < -halfMapSize ||
          spawnPos.x > halfMapSize ||
          spawnPos.y < -halfMapSize ||
          spawnPos.y > halfMapSize) &&
        attempts < 30
      );

      return this.clampToMap(spawnPos.x, spawnPos.y, mapSize);
    },

    // Choose enemy type based on game time and difficulty
    chooseEnemyType(gameTime = 0, difficulty = 1.0) {
      const weights = {
        Zombie: Math.max(0, 100 - gameTime * 2),
        Skeleton: Math.max(0, 50 + gameTime * 0.5),
        Bat: Math.max(0, 30 + gameTime * 0.3),
        Orc: Math.max(0, gameTime > 60 ? 20 + (gameTime - 60) * 0.2 : 0),
        Spider: Math.max(0, gameTime > 120 ? 5 + (gameTime - 120) * 0.1 : 0),
        MajinBuu: Math.max(0, gameTime > 300 ? 2 + (gameTime - 300) * 0.05 : 0),
      };

      // Apply difficulty scaling to weights
      Object.keys(weights).forEach((type) => {
        weights[type] *= difficulty;
      });

      const totalWeight = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
      let random = Math.random() * totalWeight;

      for (const [enemyName, weight] of Object.entries(weights)) {
        random -= weight;
        if (random <= 0) {
          return enemyName;
        }
      }

      return "Zombie"; // fallback
    },

    // Scale enemy stats based on difficulty
    scaleEnemyStats(baseStats, difficulty = 1.0) {
      const healthScale = Math.pow(difficulty, 0.7);
      const damageScale = Math.pow(difficulty, 0.5);
      const experienceScale = Math.sqrt(difficulty);

      return {
        ...baseStats,
        health: Math.floor(baseStats.health * healthScale),
        maxHealth: Math.floor(baseStats.health * healthScale),
        damage: Math.floor(baseStats.damage * damageScale),
        experienceValue: Math.floor(baseStats.experienceValue * experienceScale),
      };
    },

    // Format time for display
    formatTime(seconds) {
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = Math.floor(seconds % 60);
      return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
    },
  },
};
