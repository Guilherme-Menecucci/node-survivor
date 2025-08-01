# VampScript - Jogo do Bicho Anime Girls

A JavaScript implementation of a Vampire Survivors-like game with isometric vision, featuring adorable Brazilian anime girls inspired by the traditional Jogo do Bicho (Brazilian animal lottery). Now with **real-time multiplayer support**!

## Features

### Core Gameplay
- **Isometric 2.5D perspective** - Top-down view with depth
- **Jogo do Bicho Theme** - Play as Águia-chan fighting cute anime animal girls
- **Automatic combat** - Weapons fire automatically at nearby enemies
- **Experience and leveling** - Gain XP from defeated enemies to level up
- **Skill progression** - Choose upgrades when leveling up
- **SVG Character Graphics** - High-quality vector graphics for all characters
- **🎮 Real-time Multiplayer** - Play with friends in the same room with increased difficulty

### Multiplayer Features
- **Shared game world** - All players fight in the same arena
- **Dynamic difficulty scaling** - Game becomes harder with more players (30% increase per additional player)
- **Player synchronization** - See other players' movements and actions in real-time
- **Colored player indicators** - Each player gets a unique color
- **Name tags and levels** - See other players' names and levels
- **Enhanced enemy spawning** - More enemies spawn to match the increased player count
- **👥 Player list UI** - Shows all active players with health, level, and XP bars
- **💀 Revival system** - Dead players can be revived by living teammates
  - Stand near a dead player for 3 seconds to revive them
  - Revived players start with 50% health and 3 seconds of invincibility
  - Visual revival progress indicators and range display

### Characters & Enemies
- **Player: Águia-chan** 🦅 - Eagle Girl with sky blue aura and brave spirit
- **Jacaré-chan** 🐊 (Basic) - Alligator Girl with green scales and persistent nature
- **Cavalo-chan** 🐎 (Fast) - Horse Girl with racing spirit and flowing mane
- **Elefante-chan** 🐘 (Tank) - Elephant Girl with gentle strength and golden anklets
- **Borboleta-chan** 🦋 (Flying) - Butterfly Girl with colorful wings and graceful movements
- **Cobra-chan** 🐍 (Elite) - Snake Girl with hypnotic charm and venomous attacks
- **Leão-chan** 🦁 (Boss) - Lion Girl with royal crown and majestic presence (appears after 5 minutes)

### Weapons
- **Magic Missile** 🔮 - Auto-targets nearest enemy
- **Fireball** 🔥 - Explosive projectiles with area damage
- **Lightning** ⚡ - Chain lightning that jumps between enemies
- **Ice Shard** ❄️ - Projectiles that freeze enemies

### Skills (Passive Upgrades)
- **Power Up** 💪 - Increases damage dealt
- **Swift Feet** 👟 - Increases movement speed
- **Rapid Fire** 🏹 - Increases attack speed
- **Vitality** ❤️ - Increases maximum health
- **Regeneration** 🔄 - Recovers health over time
- **Thick Skin** 🛡️ - Reduces damage taken
- **Magnetism** 🧲 - Increases experience pickup range
- **Lucky Strike** ⭐ - Increases critical hit chance and damage
- **Knowledge** 📚 - Increases experience gained

## Controls

- **WASD** or **Arrow Keys** - Move Águia-chan
- **1-3** - Select skill options during level up
- **Enter/Space** - Confirm skill selection
- **M** - Toggle multiplayer connection

### Multiplayer Controls
- **Stay near dead players** - Automatically start reviving them (3 second timer)
- **Move away** - Cancel revival process
- **Player List** - Displays in top-left showing all players' health, level, and XP

## How to Play

### Single Player
1. Open `index.html` in a web browser
2. Use WASD or arrow keys to move Águia-chan (eagle girl with sky blue outfit)
3. Your weapons will automatically fire at nearby anime girl enemies
4. Collect green experience gems dropped by defeated enemies
5. When you level up, choose a weapon upgrade or passive skill
6. Survive as long as possible against increasing waves of cute but dangerous anime girls

## Game Mechanics

### Experience and Leveling
- Defeat enemies to gain experience points
- Level up to access new weapons and skills
- Each level requires more experience than the previous

### Weapon System
- Start with Magic Missile
- Unlock new weapons through level-up choices
- Upgrade existing weapons to increase damage and add special effects
- Maximum of 6 active weapons

### Multiplayer Setup
1. **Start the Server** (Node.js required):
   ```bash
   # Windows
   start_server.bat

   # Or manually
   cd server
   npm install
   node server.js
   ```

2. **Connect Players**:
   - Open `index.html` in multiple browser tabs/windows
   - Press **M** or click the Connect button in the multiplayer panel
   - Enter your player name
   - All players will join the same room automatically

3. **Enjoy Cooperative Play**:
   - Fight together against increasingly difficult enemies
   - Share experience and coordinate movements
   - Difficulty scales with player count for balanced challenge

### Difficulty Scaling
- **Single Player**: Enemy spawn rate increases over time
- **Multiplayer**: Base difficulty + 30% increase per additional player
- **Enemy Stats**: Health and damage scale with multiplayer difficulty
- **Enemy Count**: More enemies spawn to match player count
- New enemy types appear as the game progresses
- Maximum enemy count increases periodically

## Technical Details

### File Structure
```
/
├── index.html          # Main HTML file with UI
├── start_server.bat    # Windows server launcher
├── assets/             # Character SVG files
│   ├── aguia_chan.svg      # Player character (Eagle Girl)
│   ├── jacare_chan.svg     # Basic enemy (Alligator Girl)
│   ├── cavalo_chan.svg     # Fast enemy (Horse Girl)
│   ├── elefante_chan.svg   # Tank enemy (Elephant Girl)
│   ├── borboleta_chan.svg  # Flying enemy (Butterfly Girl)
│   ├── cobra_chan.svg      # Elite enemy (Snake Girl)
│   └── leao_chan.svg       # Boss enemy (Lion Girl)
├── js/
│   ├── utils.js        # Utility functions and SVG loader
│   ├── theme-config.js # Theme configuration system
│   ├── entities.js     # Player, Entity, Projectile classes
│   ├── multiplayer.js  # WebSocket client and remote player handling
│   ├── weapons.js      # Weapon system and implementations
│   ├── skills.js       # Skill system and passive upgrades
│   ├── enemies.js      # Enemy types and AI behavior
│   ├── ui.js          # UI management and updates
│   └── game.js        # Main game loop and orchestration
├── server/
│   ├── server.js       # Node.js WebSocket multiplayer server
│   ├── package.json    # Server dependencies
│   └── README.md       # Server setup instructions
```

### Multiplayer Architecture
- **WebSocket Communication**: Real-time 20Hz synchronization
- **Client-Server Model**: Authoritative server for game state
- **Player Interpolation**: Smooth movement between network updates
- **Automatic Reconnection**: Handles connection drops gracefully
- **Room-based**: All players join the same shared game room

### Performance
- Optimized rendering with isometric depth sorting
- SVG caching system for smooth character animations
- Entity cleanup for off-screen objects
- Capped delta time to prevent physics issues
- Performance monitoring with FPS display (debug mode)
- Network optimization with delta compression

## Debug Commands

Open browser console and use these commands:
- `debugToggle()` - Toggle debug information display
- `spawnEnemies()` - Spawn test anime girl enemies around player
- `giveExp(amount)` - Give experience points
- `healPlayer()` - Heal Águia-chan to full health
- `killAllEnemies()` - Instantly defeat all anime girl enemies
- `enableMultiplayer(name)` - Connect to multiplayer server
- `disableMultiplayer()` - Disconnect from multiplayer
- `getCurrentThemeInfo()` - Show current theme details
- `reloadTheme()` - Reload theme assets

## Browser Compatibility

Works in all modern browsers that support:
- HTML5 Canvas
- ES6 Classes
- RequestAnimationFrame
- WebSocket (for multiplayer)

## Future Enhancements

Potential improvements:
- Sound effects and music
- More weapon types and combinations
- Procedurally generated maps
- Save/load game state
- High score tracking
- Mobile touch controls
