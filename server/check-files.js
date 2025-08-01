// File Sync Checker - Verifies Docker container has latest files
const fs = require("fs");
const path = require("path");

function checkFileSync() {
  console.log("📁 VampScript Docker File Sync Checker");
  console.log("=====================================");
  console.log("");

  const filesToCheck = ["docker-server.js", "game-room.js", "test-redis.js", "package.json"];

  const sharedDir = "shared";

  console.log("📋 Checking source files...");

  filesToCheck.forEach((filename) => {
    const filePath = path.join(__dirname, filename);
    if (fs.existsSync(filePath)) {
      const stats = fs.statSync(filePath);
      console.log(`✅ ${filename} - Modified: ${stats.mtime.toISOString()}`);
    } else {
      console.log(`❌ ${filename} - NOT FOUND`);
    }
  });

  console.log("");
  console.log("📁 Checking shared directory...");

  if (fs.existsSync(sharedDir)) {
    const sharedFiles = fs.readdirSync(sharedDir);
    sharedFiles.forEach((filename) => {
      const filePath = path.join(__dirname, sharedDir, filename);
      const stats = fs.statSync(filePath);
      console.log(`✅ shared/${filename} - Modified: ${stats.mtime.toISOString()}`);
    });
  } else {
    console.log(`❌ ${sharedDir} directory - NOT FOUND`);
  }

  console.log("");
  console.log("🐳 Docker Image Info:");
  console.log("Note: If your changes aren't reflected in containers, try:");
  console.log("");
  console.log("1. 🔄 Development Mode (live updates):");
  console.log("   start-docker.bat dev");
  console.log("");
  console.log("2. 🔨 Force Rebuild:");
  console.log("   rebuild-docker.bat");
  console.log("");
  console.log("3. 🧪 Test Redis Connection:");
  console.log("   npm run test:redis");
  console.log("");
}

if (require.main === module) {
  checkFileSync();
}
