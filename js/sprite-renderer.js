// Advanced sprite rendering system for VampScript
// Eliminates blinking and provides efficient, clean sprite drawing

class SpriteRenderer {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.sprites = new Map();
    this.animations = new Map();
    this.loadedImages = new Map();
    this.imageLoadPromises = new Map();

    // Rendering settings for anti-blinking
    this.pixelPerfect = true;
    this.smoothing = false;
    this.enableAntiAlias = false;

    // Configure context for crisp pixel art rendering
    this.setupCanvasContext();

    // Frame consistency tracking
    this.lastClearTime = 0;
    this.frameSkipThreshold = 16; // Skip frames that are too fast (< 16ms)
  }

  setupCanvasContext() {
    // Disable all smoothing for crisp pixel art
    this.ctx.imageSmoothingEnabled = this.smoothing;
    this.ctx.webkitImageSmoothingEnabled = this.smoothing;
    this.ctx.mozImageSmoothingEnabled = this.smoothing;
    this.ctx.msImageSmoothingEnabled = this.smoothing;
    this.ctx.oImageSmoothingEnabled = this.smoothing;

    // Set pixel density for crisp rendering
    const devicePixelRatio = window.devicePixelRatio || 1;
    if (devicePixelRatio > 1 && this.pixelPerfect) {
      const rect = this.canvas.getBoundingClientRect();
      this.canvas.width = rect.width * devicePixelRatio;
      this.canvas.height = rect.height * devicePixelRatio;
      this.ctx.scale(devicePixelRatio, devicePixelRatio);
      this.canvas.style.width = rect.width + "px";
      this.canvas.style.height = rect.height + "px";
    }

    // Anti-aliasing settings
    this.ctx.textBaseline = "top";
    this.ctx.textAlign = "left";
  }

  // Load a single sprite image
  async loadSprite(name, path) {
    if (this.loadedImages.has(name)) {
      return this.loadedImages.get(name);
    }

    if (this.imageLoadPromises.has(name)) {
      return this.imageLoadPromises.get(name);
    }

    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.loadedImages.set(name, img);
        console.log(`✅ Loaded sprite: ${name}`);
        resolve(img);
      };
      img.onerror = () => {
        console.error(`❌ Failed to load sprite: ${name} from ${path}`);
        reject(new Error(`Failed to load sprite: ${name}`));
      };
      img.src = path;
    });

    this.imageLoadPromises.set(name, promise);
    return promise;
  }

  // Load multiple sprites
  async loadSprites(spriteMap) {
    const loadPromises = Object.entries(spriteMap).map(([name, path]) =>
      this.loadSprite(name, path)
    );

    try {
      await Promise.all(loadPromises);
      console.log(`✅ All sprites loaded successfully`);
    } catch (error) {
      console.error(`❌ Error loading sprites:`, error);
    }
  }

  // Check if sprite is loaded and ready
  isSpriteReady(name) {
    const img = this.loadedImages.get(name);
    return img && img.complete && img.naturalWidth > 0;
  }

  // Draw a static sprite with anti-blinking protection
  drawSprite(name, x, y, options = {}) {
    if (!this.isSpriteReady(name)) {
      this.drawPlaceholder(x, y, options);
      return false;
    }

    const img = this.loadedImages.get(name);
    const {
      width = img.naturalWidth,
      height = img.naturalHeight,
      rotation = 0,
      alpha = 1,
      flipX = false,
      flipY = false,
      offsetX = 0,
      offsetY = 0,
      scale = 1,
    } = options;

    // Skip drawing if alpha is too low (prevents flicker)
    if (alpha < 0.01) return true;

    this.ctx.save();

    // Set alpha with anti-flicker protection
    this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Calculate actual draw position with pixel perfect alignment
    const drawX = this.pixelPerfect ? Math.round(x + offsetX) : x + offsetX;
    const drawY = this.pixelPerfect ? Math.round(y + offsetY) : y + offsetY;
    const drawWidth = Math.round(width * scale);
    const drawHeight = Math.round(height * scale);

    // Apply transformations
    this.ctx.translate(drawX + drawWidth / 2, drawY + drawHeight / 2);

    if (rotation !== 0) {
      this.ctx.rotate(rotation);
    }

    if (flipX || flipY) {
      this.ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    }

    // Ensure image is fully loaded before drawing
    if (img.complete && img.naturalWidth > 0) {
      try {
        // Draw the sprite with error handling
        this.ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      } catch (error) {
        console.warn(`Failed to draw sprite ${name}:`, error);
        this.ctx.restore();
        this.drawPlaceholder(x, y, options);
        return false;
      }
    } else {
      // Image not ready, draw placeholder
      this.ctx.restore();
      this.drawPlaceholder(x, y, options);
      return false;
    }

    this.ctx.restore();
    return true;
  }

  // Draw sprite from spritesheet
  drawSpriteFromSheet(name, x, y, srcX, srcY, srcWidth, srcHeight, options = {}) {
    if (!this.isSpriteReady(name)) {
      this.drawPlaceholder(x, y, options);
      return false;
    }

    const img = this.loadedImages.get(name);
    const {
      width = srcWidth,
      height = srcHeight,
      rotation = 0,
      alpha = 1,
      flipX = false,
      flipY = false,
      offsetX = 0,
      offsetY = 0,
      scale = 1,
    } = options;

    this.ctx.save();

    this.ctx.globalAlpha = alpha;

    const drawX = this.pixelPerfect ? Math.round(x + offsetX) : x + offsetX;
    const drawY = this.pixelPerfect ? Math.round(y + offsetY) : y + offsetY;
    const drawWidth = width * scale;
    const drawHeight = height * scale;

    this.ctx.translate(drawX + drawWidth / 2, drawY + drawHeight / 2);

    if (rotation !== 0) {
      this.ctx.rotate(rotation);
    }

    if (flipX || flipY) {
      this.ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    }

    this.ctx.drawImage(
      img,
      srcX,
      srcY,
      srcWidth,
      srcHeight,
      -drawWidth / 2,
      -drawHeight / 2,
      drawWidth,
      drawHeight
    );

    this.ctx.restore();
    return true;
  }

  // Draw placeholder when sprite isn't loaded
  drawPlaceholder(x, y, options = {}) {
    const { width = 32, height = 32, color = "#FF00FF" } = options;

    this.ctx.save();
    this.ctx.fillStyle = color;
    this.ctx.fillRect(
      this.pixelPerfect ? Math.round(x) : x,
      this.pixelPerfect ? Math.round(y) : y,
      width,
      height
    );
    this.ctx.restore();
  }

  // Register an animation
  registerAnimation(name, config) {
    this.animations.set(name, {
      ...config,
      currentFrame: 0,
      lastFrameTime: 0,
    });
  }

  // Update and draw animated sprite
  drawAnimation(name, x, y, deltaTime, options = {}) {
    const animation = this.animations.get(name);
    if (!animation) {
      console.warn(`Animation not found: ${name}`);
      return false;
    }

    // Update animation frame
    animation.lastFrameTime += deltaTime;
    if (animation.lastFrameTime >= animation.frameTime) {
      animation.currentFrame = (animation.currentFrame + 1) % animation.frames.length;
      animation.lastFrameTime = 0;
    }

    const frame = animation.frames[animation.currentFrame];

    return this.drawSpriteFromSheet(
      animation.spriteSheet,
      x,
      y,
      frame.x,
      frame.y,
      frame.width,
      frame.height,
      options
    );
  }

  // Clear the entire canvas with anti-blinking protection
  clear() {
    const now = performance.now();

    // Prevent too frequent clears (anti-blinking)
    if (now - this.lastClearTime < this.frameSkipThreshold) {
      return;
    }

    this.lastClearTime = now;

    // Use fillRect instead of clearRect for better browser compatibility
    this.ctx.save();
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.fillStyle = "#000000"; // Black background
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();
  }

  // Set rendering quality
  setPixelPerfect(enabled) {
    this.pixelPerfect = enabled;
  }

  setSmoothing(enabled) {
    this.smoothing = enabled;
    this.ctx.imageSmoothingEnabled = enabled;
    this.ctx.webkitImageSmoothingEnabled = enabled;
    this.ctx.mozImageSmoothingEnabled = enabled;
    this.ctx.msImageSmoothingEnabled = enabled;
  }
}
