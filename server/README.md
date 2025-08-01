# VampScript Multiplayer Server

A simple WebSocket server for VampScript multiplayer functionality.

## Setup

1. Install Node.js if you don't have it
2. Install dependencies:
   ```bash
   npm install ws uuid
   ```

3. Start the server:
   ```bash
   node server.js
   ```

The server will run on `ws://localhost:8080`

## Features

- Real-time player synchronization
- Shared enemy spawning and difficulty scaling
- Room-based multiplayer (all players join the same room)
- Player state persistence
- Automatic cleanup of disconnected players
