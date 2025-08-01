# Dockerfile for VampScript Multiplayer Server (Docker Orchestrator)
FROM node:18-alpine

# Install Docker CLI for container management
RUN apk add --no-cache docker-cli

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY docker-server.js ./
COPY game-room.js ./
COPY test-redis.js ./
COPY shared/ ./shared/
COPY Dockerfile.gameroom ./

# Copy any additional utility scripts
COPY *.js ./

# Create non-root user and docker group
RUN addgroup -g 1001 -S nodejs
RUN addgroup -g 999 -S docker || true  # Docker group (may already exist)
RUN adduser -S gameserver -u 1001 -G nodejs
RUN adduser gameserver docker || true  # Add user to docker group

# Set ownership
RUN chown -R gameserver:nodejs /app

# Switch to gameserver user but keep docker group access
USER gameserver

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "const WebSocket = require('ws'); const ws = new WebSocket('ws://localhost:8080'); ws.on('open', () => { ws.close(); process.exit(0); }); ws.on('error', () => process.exit(1));"

# Start the Docker orchestrator server
CMD ["npm", "start"]
