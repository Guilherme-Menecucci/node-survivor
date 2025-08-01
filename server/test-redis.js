// Quick Redis Connection Test
const redis = require("redis");

async function testRedis() {
  console.log("🔴 Testing Redis Connection...");
  console.log("===============================");

  const redisHost = process.env.REDIS_HOST || "127.0.0.1"; // Force IPv4
  const redisPort = process.env.REDIS_PORT || 6379;

  console.log(`📍 Connecting to: ${redisHost}:${redisPort}`);

  try {
    const client = redis.createClient({
      socket: {
        host: redisHost,
        port: redisPort,
        family: 4, // Force IPv4
        connectTimeout: 5000,
      },
    });

    client.on("error", (error) => {
      console.error("❌ Redis Error:", error.message);
    });

    client.on("connect", () => {
      console.log("📡 Connected to Redis");
    });

    client.on("ready", () => {
      console.log("✅ Redis is ready");
    });

    await client.connect();

    // Test basic operations
    console.log("🧪 Testing basic operations...");

    await client.set("test:connection", "VampScript Redis Test");
    const value = await client.get("test:connection");

    if (value === "VampScript Redis Test") {
      console.log("✅ Redis read/write test passed");
    } else {
      console.log("❌ Redis read/write test failed");
    }

    // Test room data structure
    await client.hSet("test:room:123", {
      roomId: "123",
      playerCount: "2",
      status: "active",
    });

    const roomData = await client.hGetAll("test:room:123");
    console.log("📋 Room data test:", roomData);

    // Cleanup
    await client.del("test:connection");
    await client.del("test:room:123");

    await client.quit();

    console.log("");
    console.log("🎉 Redis connection test completed successfully!");
    console.log("✅ Your Redis setup is working perfectly for VampScript");
  } catch (error) {
    console.log("");
    console.error("❌ Redis connection failed:", error.message);
    console.log("");
    console.log("🔧 Troubleshooting:");
    console.log("1. Make sure Redis is running");
    console.log("2. Check if port 6379 is open");
    console.log("3. Try: docker run -d -p 6379:6379 redis:alpine");
    console.log("4. Or use: setup-redis.bat");
  }

  process.exit(0);
}

testRedis();
