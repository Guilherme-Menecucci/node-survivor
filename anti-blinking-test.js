// Anti-Blinking Test Script for VampScript
// Run this in browser console to test sprite rendering stability

console.log("🔍 VampScript Anti-Blinking Test Starting...");

function runAntiBlinkingTests() {
  const tests = [];

  // Test 1: Check if new renderer is active
  tests.push({
    name: "New Renderer Active",
    test: () => {
      return game && game.renderer && game.renderer.spriteRenderer;
    },
  });

  // Test 2: Check sprite loading
  tests.push({
    name: "Sprites Loaded",
    test: () => {
      if (!game.renderer.spriteRenderer.loadedImages) return false;
      const loadedCount = game.renderer.spriteRenderer.loadedImages.size;
      console.log(`📊 Loaded sprites: ${loadedCount}`);
      return loadedCount > 0;
    },
  });

  // Test 3: Check frame rate consistency
  tests.push({
    name: "Frame Rate Consistency",
    test: () => {
      const fps = game.renderer.fps;
      console.log(`📊 Current FPS: ${fps}`);
      return fps > 30; // Should be at least 30 FPS
    },
  });

  // Test 4: Check canvas context settings
  tests.push({
    name: "Canvas Anti-Aliasing Disabled",
    test: () => {
      const ctx = game.renderer.ctx;
      return !ctx.imageSmoothingEnabled;
    },
  });

  // Test 5: Check pixel perfect rendering
  tests.push({
    name: "Pixel Perfect Enabled",
    test: () => {
      return game.renderer.spriteRenderer.pixelPerfect === true;
    },
  });

  // Test 6: Check frame timing protection
  tests.push({
    name: "Frame Skip Protection",
    test: () => {
      return game.renderer.spriteRenderer.frameSkipThreshold === 16;
    },
  });

  // Run all tests
  console.log("\n🧪 Running Anti-Blinking Tests:");
  let passed = 0;
  let total = tests.length;

  tests.forEach((test, index) => {
    try {
      const result = test.test();
      const status = result ? "✅ PASS" : "❌ FAIL";
      console.log(`${index + 1}. ${test.name}: ${status}`);
      if (result) passed++;
    } catch (error) {
      console.log(`${index + 1}. ${test.name}: ❌ ERROR - ${error.message}`);
    }
  });

  console.log(`\n📊 Test Results: ${passed}/${total} tests passed`);

  if (passed === total) {
    console.log("🎉 All anti-blinking features are working correctly!");
  } else {
    console.log("⚠️ Some anti-blinking features may not be working properly.");
  }

  // Additional diagnostic info
  console.log("\n🔧 Diagnostic Information:");
  if (game && game.renderer) {
    console.log(`- Renderer Type: ${game.renderer.constructor.name}`);
    console.log(`- Canvas Size: ${game.canvas.width}x${game.canvas.height}`);
    console.log(`- Device Pixel Ratio: ${window.devicePixelRatio || 1}`);
    console.log(
      `- Loaded Sprites: ${Array.from(game.renderer.spriteRenderer.loadedImages.keys()).join(", ")}`
    );
  }
}

// Auto-run tests if game is loaded
if (typeof game !== "undefined") {
  runAntiBlinkingTests();
} else {
  console.log("⏳ Waiting for game to load...");
  setTimeout(() => {
    if (typeof game !== "undefined") {
      runAntiBlinkingTests();
    } else {
      console.log("❌ Game not found. Please ensure the game is loaded.");
    }
  }, 2000);
}

// Add to global scope for manual testing
window.runAntiBlinkingTests = runAntiBlinkingTests;

console.log(
  "\n💡 You can run 'runAntiBlinkingTests()' at any time to check the anti-blinking system."
);
