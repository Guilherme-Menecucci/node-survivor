// Utility functions for the game

class Vector2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  add(other) {
    return new Vector2(this.x + other.x, this.y + other.y);
  }

  subtract(other) {
    return new Vector2(this.x - other.x, this.y - other.y);
  }

  multiply(scalar) {
    return new Vector2(this.x * scalar, this.y * scalar);
  }

  normalize() {
    const length = this.length();
    if (length === 0) return new Vector2(0, 0);
    return new Vector2(this.x / length, this.y / length);
  }

  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y);
  }

  distance(other) {
    return this.subtract(other).length();
  }

  // Convert world coordinates to isometric screen coordinates
  toIsometric() {
    return new Vector2((this.x - this.y) * 0.5, (this.x + this.y) * 0.25);
  }

  // Convert isometric screen coordinates to world coordinates
  fromIsometric() {
    return new Vector2(this.x + this.y * 2, this.y * 2 - this.x);
  }
}

// Utility functions
const Utils = {
  // Random number between min and max
  random(min, max) {
    return Math.random() * (max - min) + min;
  },

  // Random integer between min and max (inclusive)
  randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },

  // Choose random element from array
  randomChoice(array) {
    return array[Math.floor(Math.random() * array.length)];
  },

  // Clamp value between min and max
  clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  },

  // Linear interpolation
  lerp(a, b, t) {
    return a + (b - a) * t;
  },

  // Check if two circles collide
  circleCollision(pos1, radius1, pos2, radius2) {
    const distance = pos1.distance(pos2);
    return distance < radius1 + radius2;
  },

  // Get angle between two points
  angleBetween(from, to) {
    return Math.atan2(to.y - from.y, to.x - from.x);
  },

  // Format time in MM:SS format
  formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  },

  // Generate random spawn position around the player
  getSpawnPosition(playerPos, minDistance = 800, maxDistance = 1200) {
    const mapSize = 6000; // 6000x6000 world units (3x larger)
    const halfMapSize = mapSize / 2;
    let attempts = 0;
    let spawnPos;

    do {
      const angle = Math.random() * Math.PI * 2;
      const distance = Utils.random(minDistance, maxDistance);
      spawnPos = new Vector2(
        playerPos.x + Math.cos(angle) * distance,
        playerPos.y + Math.sin(angle) * distance
      );
      attempts++;

      // If we can't find a valid position after many attempts, spawn closer to player
      if (attempts > 20) {
        const shorterDistance = Utils.random(200, 400);
        spawnPos = new Vector2(
          playerPos.x + Math.cos(angle) * shorterDistance,
          playerPos.y + Math.sin(angle) * shorterDistance
        );
      }
    } while (
      (spawnPos.x < -halfMapSize ||
        spawnPos.x > halfMapSize ||
        spawnPos.y < -halfMapSize ||
        spawnPos.y > halfMapSize) &&
      attempts < 30
    );

    // Clamp to boundaries if still outside
    spawnPos.x = Math.max(-halfMapSize + 50, Math.min(halfMapSize - 50, spawnPos.x));
    spawnPos.y = Math.max(-halfMapSize + 50, Math.min(halfMapSize - 50, spawnPos.y));

    return spawnPos;
  },

  // Check if position is on screen (with margin)
  isOnScreen(pos, margin = 100) {
    const screenPos = pos.toIsometric();
    return (
      screenPos.x > -margin &&
      screenPos.x < canvas.width + margin &&
      screenPos.y > -margin &&
      screenPos.y < canvas.height + margin
    );
  },
};

// Color utilities
const Colors = {
  RED: "#ff4444",
  GREEN: "#44ff44",
  BLUE: "#4444ff",
  YELLOW: "#ffff44",
  ORANGE: "#ffaa44",
  PURPLE: "#aa44ff",
  WHITE: "#ffffff",
  BLACK: "#000000",
  GRAY: "#888888",
  DARK_GRAY: "#333333",
};

// Input handling
class InputManager {
  constructor() {
    this.keys = {};
    this.mouse = new Vector2(0, 0);
    this.mouseDown = false;

    this.setupEventListeners();
  }

  setupEventListeners() {
    // Keyboard events
    window.addEventListener("keydown", (e) => {
      this.keys[e.code] = true;
    });

    window.addEventListener("keyup", (e) => {
      this.keys[e.code] = false;
    });

    // Mouse events
    canvas.addEventListener("mousemove", (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });

    canvas.addEventListener("mousedown", () => {
      this.mouseDown = true;
    });

    canvas.addEventListener("mouseup", () => {
      this.mouseDown = false;
    });
  }

  isKeyPressed(keyCode) {
    return !!this.keys[keyCode];
  }

  getMovementVector() {
    let movement = new Vector2(0, 0);

    if (this.isKeyPressed("KeyW") || this.isKeyPressed("ArrowUp")) {
      movement.y -= 1;
    }
    if (this.isKeyPressed("KeyS") || this.isKeyPressed("ArrowDown")) {
      movement.y += 1;
    }
    if (this.isKeyPressed("KeyA") || this.isKeyPressed("ArrowLeft")) {
      movement.x -= 1;
    }
    if (this.isKeyPressed("KeyD") || this.isKeyPressed("ArrowRight")) {
      movement.x += 1;
    }

    return movement.normalize();
  }
}

// SVG Image loader and cache
class SVGLoader {
  constructor() {
    this.cache = new Map();
    this.loading = new Map();
  }

  async loadSVG(path) {
    if (this.cache.has(path)) {
      return this.cache.get(path);
    }

    if (this.loading.has(path)) {
      return this.loading.get(path);
    }

    const promise = this.fetchSVG(path);
    this.loading.set(path, promise);

    try {
      const image = await promise;
      this.cache.set(path, image);
      this.loading.delete(path);
      return image;
    } catch (error) {
      this.loading.delete(path);
      console.error(`Failed to load SVG: ${path}`, error);
      return null;
    }
  }

  async fetchSVG(path) {
    const response = await fetch(path);
    const svgText = await response.text();

    // Create an image from the SVG
    const blob = new Blob([svgText], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(`Failed to load image from ${path}`));
      };
      img.src = url;
    });
  }

  getSVG(path) {
    return this.cache.get(path) || null;
  }
}

// Global SVG loader instance
const svgLoader = new SVGLoader();

// Performance monitoring
class PerformanceMonitor {
  constructor() {
    this.fps = 60;
    this.frameCount = 0;
    this.lastTime = performance.now();
    this.fpsUpdateInterval = 1000; // Update FPS every second
  }

  update() {
    this.frameCount++;
    const currentTime = performance.now();

    if (currentTime - this.lastTime >= this.fpsUpdateInterval) {
      this.fps = Math.round((this.frameCount * 1000) / (currentTime - this.lastTime));
      this.frameCount = 0;
      this.lastTime = currentTime;
    }
  }

  getFPS() {
    return this.fps;
  }
}
