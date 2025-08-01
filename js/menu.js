// Main menu and room management system

class MenuManager {
  constructor() {
    this.currentScreen = "main"; // 'main', 'singleplayer', 'multiplayer', 'roomList', 'createRoom', 'joinRoom'
    this.playerName = localStorage.getItem("vampscript_playerName") || "";
    this.selectedCharacter = localStorage.getItem("vampscript_character") || "goku";
    this.rooms = [];
    this.gameStarted = false;
  }

  showMainMenu() {
    if (this.gameStarted) return;

    this.currentScreen = "main";
    this.hideGame();
    this.createMainMenuUI();
  }

  hideGame() {
    const gameContainer = document.getElementById("gameContainer");
    if (gameContainer) {
      gameContainer.style.display = "none";
    }
  }

  showGame() {
    const gameContainer = document.getElementById("gameContainer");
    if (gameContainer) {
      gameContainer.style.display = "block";
    }
    this.hideMenus();
  }

  hideMenus() {
    const menuContainer = document.getElementById("menuContainer");
    if (menuContainer) {
      menuContainer.remove();
    }
  }

  createMainMenuUI() {
    this.hideMenus();

    const menuContainer = document.createElement("div");
    menuContainer.id = "menuContainer";
    menuContainer.innerHTML = `
      <div id="mainMenu" class="menu-screen">
        <div class="menu-header">
          <h1>🧛 VampScript</h1>
          <p>Vampire Survivors Clone</p>
        </div>

        <div class="player-setup">
          <div class="input-group">
            <label for="playerNameInput">Player Name:</label>
            <input type="text" id="playerNameInput" value="${this.playerName}"
                   placeholder="Enter your name" maxlength="20" />
          </div>

          <div class="character-selection">
            <label>Character:</label>
            <div class="character-grid">
              <div class="character-option ${this.selectedCharacter === "goku" ? "selected" : ""}"
                   data-character="goku">
                <img src="assets/goku.svg" alt="Goku" />
                <span>Goku</span>
              </div>
              <div class="character-option ${this.selectedCharacter === "frieza" ? "selected" : ""}"
                   data-character="frieza">
                <img src="assets/frieza.svg" alt="Frieza" />
                <span>Frieza</span>
              </div>
              <div class="character-option ${this.selectedCharacter === "raditz" ? "selected" : ""}"
                   data-character="raditz">
                <img src="assets/raditz.svg" alt="Raditz" />
                <span>Raditz</span>
              </div>
              <div class="character-option ${
                this.selectedCharacter === "majin_buu" ? "selected" : ""
              }"
                   data-character="majin_buu">
                <img src="assets/majin_buu.svg" alt="Majin Buu" />
                <span>Majin Buu</span>
              </div>
            </div>
          </div>
        </div>

        <div class="menu-buttons">
          <button id="singleplayerBtn" class="menu-button primary">
            🎮 Single Player
          </button>
          <button id="multiplayerBtn" class="menu-button secondary">
            🌐 Multiplayer
          </button>
        </div>

        <div class="menu-footer">
          <p>Press <kbd>Esc</kbd> to return to menu anytime</p>
        </div>
      </div>
    `;

    document.body.appendChild(menuContainer);
    this.attachMainMenuEvents();
  }

  attachMainMenuEvents() {
    // Player name input
    const nameInput = document.getElementById("playerNameInput");
    nameInput.addEventListener("input", (e) => {
      this.playerName = e.target.value;
      localStorage.setItem("vampscript_playerName", this.playerName);
    });

    // Character selection
    document.querySelectorAll(".character-option").forEach((option) => {
      option.addEventListener("click", (e) => {
        document
          .querySelectorAll(".character-option")
          .forEach((opt) => opt.classList.remove("selected"));
        option.classList.add("selected");
        this.selectedCharacter = option.dataset.character;
        localStorage.setItem("vampscript_character", this.selectedCharacter);
      });
    });

    // Menu buttons
    document.getElementById("singleplayerBtn").addEventListener("click", () => {
      this.startSinglePlayer();
    });

    document.getElementById("multiplayerBtn").addEventListener("click", () => {
      this.showMultiplayerMenu();
    });
  }

  startSinglePlayer() {
    this.gameStarted = true;
    this.showGame();

    // Initialize single player game
    if (typeof game !== "undefined") {
      game.playerName = this.playerName || "Player";
      game.selectedCharacter = this.selectedCharacter;
      game.isMultiplayer = false;

      // Apply character selection to player
      if (game.player) {
        game.player.loadSVG(`assets/${this.selectedCharacter}.svg`, 1.6);
      }

      console.log(
        `🎮 Starting single player as ${game.playerName} with character ${this.selectedCharacter}`
      );
    }
  }

  showMultiplayerMenu() {
    this.currentScreen = "multiplayer";

    const menuContainer = document.getElementById("menuContainer");
    menuContainer.innerHTML = `
      <div id="multiplayerMenu" class="menu-screen">
        <div class="menu-header">
          <h2>🌐 Multiplayer</h2>
          <button id="backBtn" class="back-button">← Back</button>
        </div>

        <div class="multiplayer-options">
          <button id="quickJoinBtn" class="menu-button primary">
            ⚡ Quick Join
          </button>
          <button id="browseRoomsBtn" class="menu-button secondary">
            📋 Browse Rooms
          </button>
          <button id="createRoomBtn" class="menu-button secondary">
            ➕ Create Room
          </button>
          <button id="joinRoomIdBtn" class="menu-button secondary">
            🔗 Join by Room ID
          </button>
        </div>

        <div class="server-status">
          <div id="serverStatus" class="status-indicator">
            <span class="status-dot offline"></span>
            Checking server...
          </div>
        </div>
      </div>
    `;

    this.attachMultiplayerMenuEvents();
    this.checkServerStatus();
  }

  attachMultiplayerMenuEvents() {
    document.getElementById("backBtn").addEventListener("click", () => {
      this.showMainMenu();
    });

    document.getElementById("quickJoinBtn").addEventListener("click", () => {
      this.quickJoinMultiplayer();
    });

    document.getElementById("browseRoomsBtn").addEventListener("click", () => {
      this.showRoomBrowser();
    });

    document.getElementById("createRoomBtn").addEventListener("click", () => {
      this.showCreateRoomDialog();
    });

    document.getElementById("joinRoomIdBtn").addEventListener("click", () => {
      this.showJoinRoomDialog();
    });
  }

  async checkServerStatus() {
    const statusElement = document.getElementById("serverStatus");
    if (!statusElement) return;

    try {
      const ws = new WebSocket("ws://localhost:8080");

      ws.onopen = () => {
        statusElement.innerHTML = '<span class="status-dot online"></span> Server Online';
        ws.close();
      };

      ws.onerror = () => {
        statusElement.innerHTML = '<span class="status-dot offline"></span> Server Offline';
      };
    } catch (error) {
      statusElement.innerHTML = '<span class="status-dot offline"></span> Server Offline';
    }
  }

  async quickJoinMultiplayer() {
    const playerName = this.playerName || "Player";

    try {
      // Connect to multiplayer and join the first available room
      const success = await this.connectToMultiplayer(playerName, { quickJoin: true });

      if (success) {
        this.gameStarted = true;
        this.showGame();
      } else {
        alert("Failed to connect to multiplayer server. Please check if the server is running.");
      }
    } catch (error) {
      console.error("Quick join failed:", error);
      alert("Failed to join multiplayer game.");
    }
  }

  showRoomBrowser() {
    this.currentScreen = "roomList";

    const menuContainer = document.getElementById("menuContainer");
    menuContainer.innerHTML = `
      <div id="roomBrowserMenu" class="menu-screen">
        <div class="menu-header">
          <h2>📋 Room Browser</h2>
          <button id="backBtn" class="back-button">← Back</button>
        </div>

        <div class="room-controls">
          <button id="refreshRoomsBtn" class="refresh-button">🔄 Refresh</button>
        </div>

        <div id="roomsList" class="rooms-list">
          <div class="loading">Loading rooms...</div>
        </div>
      </div>
    `;

    this.attachRoomBrowserEvents();
    this.loadRoomsList();
  }

  attachRoomBrowserEvents() {
    document.getElementById("backBtn").addEventListener("click", () => {
      this.showMultiplayerMenu();
    });

    document.getElementById("refreshRoomsBtn").addEventListener("click", () => {
      this.loadRoomsList();
    });
  }

  async loadRoomsList() {
    const roomsList = document.getElementById("roomsList");
    if (!roomsList) return;

    roomsList.innerHTML = '<div class="loading">Loading rooms...</div>';

    try {
      // For now, show a basic implementation
      // In a real implementation, we'd make a separate API call to get room info
      const mockRooms = [
        {
          id: "main",
          name: "Main Room",
          players: 1,
          maxPlayers: 4,
          isPublic: true,
          hasPassword: false,
        },
        {
          id: "room_001",
          name: "Elite Players",
          players: 2,
          maxPlayers: 4,
          isPublic: true,
          hasPassword: true,
        },
        {
          id: "room_002",
          name: "Beginners Welcome",
          players: 1,
          maxPlayers: 4,
          isPublic: true,
          hasPassword: false,
        },
      ];

      setTimeout(() => {
        this.renderRoomsList(mockRooms);
      }, 500); // Simulate network delay
    } catch (error) {
      console.error("Failed to load rooms:", error);
      roomsList.innerHTML = '<div class="error">Failed to load rooms. Server may be offline.</div>';
    }
  }

  handleRoomsList(rooms) {
    this.renderRoomsList(rooms);
  }

  renderRoomsList(rooms) {
    const roomsList = document.getElementById("roomsList");
    if (!roomsList) return;

    if (rooms.length === 0) {
      roomsList.innerHTML = '<div class="no-rooms">No rooms available. Create one!</div>';
      return;
    }

    roomsList.innerHTML = rooms
      .map(
        (room) => `
      <div class="room-item ${room.players >= room.maxPlayers ? "full" : ""}" data-room-id="${
          room.id
        }">
        <div class="room-info">
          <div class="room-name">
            ${room.name}
            ${room.hasPassword ? "🔒" : ""}
          </div>
          <div class="room-details">
            <span class="player-count">${room.players}/${room.maxPlayers} players</span>
            <span class="room-type">${room.isPublic ? "Public" : "Private"}</span>
          </div>
        </div>
        <button class="join-room-btn" ${room.players >= room.maxPlayers ? "disabled" : ""}>
          ${room.players >= room.maxPlayers ? "Full" : "Join"}
        </button>
      </div>
    `
      )
      .join("");

    // Attach join events
    document.querySelectorAll(".join-room-btn:not([disabled])").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const roomItem = e.target.closest(".room-item");
        const roomId = roomItem.dataset.roomId;
        const room = rooms.find((r) => r.id === roomId);

        if (room.hasPassword) {
          this.promptForPassword(room);
        } else {
          this.joinRoom(room);
        }
      });
    });
  }

  promptForPassword(room) {
    const password = prompt(`Enter password for room "${room.name}":`);
    if (password !== null) {
      this.joinRoom(room, password);
    }
  }

  async joinRoom(room, password = null) {
    const playerName = this.playerName || "Player";

    try {
      const success = await this.connectToMultiplayer(playerName, {
        roomId: room.id,
        password: password,
      });

      if (success) {
        this.gameStarted = true;
        this.showGame();
      } else {
        alert("Failed to join room. It may be full or password incorrect.");
      }
    } catch (error) {
      console.error("Failed to join room:", error);
      alert("Failed to join room.");
    }
  }

  showCreateRoomDialog() {
    this.currentScreen = "createRoom";

    const menuContainer = document.getElementById("menuContainer");
    menuContainer.innerHTML = `
      <div id="createRoomMenu" class="menu-screen">
        <div class="menu-header">
          <h2>➕ Create Room</h2>
          <button id="backBtn" class="back-button">← Back</button>
        </div>

        <div class="create-room-form">
          <div class="input-group">
            <label for="roomNameInput">Room Name:</label>
            <input type="text" id="roomNameInput" placeholder="My Awesome Room" maxlength="30" />
          </div>

          <div class="input-group">
            <label for="roomPasswordInput">Password (optional):</label>
            <input type="password" id="roomPasswordInput" placeholder="Leave empty for public room" maxlength="20" />
          </div>

          <div class="input-group">
            <label for="maxPlayersSelect">Max Players:</label>
            <select id="maxPlayersSelect">
              <option value="2">2 Players</option>
              <option value="3">3 Players</option>
              <option value="4" selected>4 Players</option>
            </select>
          </div>

          <div class="checkbox-group">
            <label>
              <input type="checkbox" id="publicRoomCheck" checked />
              Make room public (visible in room browser)
            </label>
          </div>

          <div class="form-buttons">
            <button id="createRoomConfirmBtn" class="menu-button primary">Create Room</button>
            <button id="cancelCreateBtn" class="menu-button secondary">Cancel</button>
          </div>
        </div>
      </div>
    `;

    this.attachCreateRoomEvents();
  }

  attachCreateRoomEvents() {
    document.getElementById("backBtn").addEventListener("click", () => {
      this.showMultiplayerMenu();
    });

    document.getElementById("cancelCreateBtn").addEventListener("click", () => {
      this.showMultiplayerMenu();
    });

    document.getElementById("createRoomConfirmBtn").addEventListener("click", () => {
      this.createRoom();
    });
  }

  async createRoom() {
    const roomName = document.getElementById("roomNameInput").value.trim() || "My Room";
    const password = document.getElementById("roomPasswordInput").value.trim();
    const maxPlayers = parseInt(document.getElementById("maxPlayersSelect").value);
    const isPublic = document.getElementById("publicRoomCheck").checked;
    const playerName = this.playerName || "Player";

    try {
      const success = await this.connectToMultiplayer(playerName, {
        createRoom: true,
        roomName: roomName,
        password: password || null,
        maxPlayers: maxPlayers,
        isPublic: isPublic,
      });

      if (success) {
        this.gameStarted = true;
        this.showGame();
      } else {
        alert("Failed to create room. Server may be unavailable.");
      }
    } catch (error) {
      console.error("Failed to create room:", error);
      alert("Failed to create room.");
    }
  }

  showJoinRoomDialog() {
    const roomId = prompt("Enter Room ID:");
    if (roomId && roomId.trim()) {
      this.joinRoomById(roomId.trim());
    }
  }

  async joinRoomById(roomId) {
    const playerName = this.playerName || "Player";

    try {
      const success = await this.connectToMultiplayer(playerName, { roomId: roomId });

      if (success) {
        this.gameStarted = true;
        this.showGame();
      } else {
        alert("Failed to join room. Room may not exist or be full.");
      }
    } catch (error) {
      console.error("Failed to join room by ID:", error);
      alert("Failed to join room.");
    }
  }

  async connectToMultiplayer(playerName, options = {}) {
    if (typeof game === "undefined") return false;

    try {
      // Set player info
      game.playerName = playerName;
      game.selectedCharacter = this.selectedCharacter;

      // Apply character selection
      if (game.player) {
        game.player.loadSVG(`assets/${this.selectedCharacter}.svg`, 1.6);
      }

      // Connect to multiplayer with room options
      const success = await game.enableMultiplayer(playerName, options);

      if (success) {
        console.log(
          `🌐 Connected to multiplayer as ${playerName} with character ${this.selectedCharacter}`
        );
        return true;
      }

      return false;
    } catch (error) {
      console.error("Multiplayer connection failed:", error);
      return false;
    }
  }

  // Handle ESC key to return to menu
  handleEscapeKey() {
    if (this.gameStarted && typeof game !== "undefined") {
      if (game.isMultiplayer) {
        const confirmLeave = confirm("Leave multiplayer game and return to menu?");
        if (confirmLeave) {
          game.disableMultiplayer();
          this.gameStarted = false;
          this.showMainMenu();
        }
      } else {
        const confirmLeave = confirm("End game and return to menu?");
        if (confirmLeave) {
          this.gameStarted = false;
          this.showMainMenu();
        }
      }
    }
  }
}

// CSS Styles for the menu system
const menuStyles = `
  #menuContainer {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
    z-index: 10000;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: 'Arial', sans-serif;
  }

  .menu-screen {
    background: rgba(0, 0, 0, 0.9);
    border: 2px solid #ffaa00;
    border-radius: 16px;
    padding: 40px;
    max-width: 600px;
    width: 90%;
    max-height: 90vh;
    overflow-y: auto;
    backdrop-filter: blur(10px);
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
  }

  .menu-header {
    text-align: center;
    margin-bottom: 30px;
    position: relative;
  }

  .menu-header h1 {
    color: #ffaa00;
    font-size: 3em;
    margin: 0;
    text-shadow: 0 0 20px rgba(255, 170, 0, 0.5);
  }

  .menu-header h2 {
    color: #ffaa00;
    font-size: 2em;
    margin: 0;
    text-shadow: 0 0 10px rgba(255, 170, 0, 0.3);
  }

  .menu-header p {
    color: #ccc;
    font-size: 1.2em;
    margin: 10px 0 0 0;
  }

  .back-button {
    position: absolute;
    left: 0;
    top: 0;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid #666;
    color: white;
    padding: 8px 16px;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.3s;
  }

  .back-button:hover {
    background: rgba(255, 255, 255, 0.2);
    border-color: #ffaa00;
  }

  .player-setup {
    margin-bottom: 30px;
  }

  .input-group {
    margin-bottom: 20px;
  }

  .input-group label {
    display: block;
    color: #ffaa00;
    font-weight: bold;
    margin-bottom: 8px;
  }

  .input-group input, .input-group select {
    width: 100%;
    padding: 12px;
    background: rgba(255, 255, 255, 0.1);
    border: 2px solid #666;
    border-radius: 8px;
    color: white;
    font-size: 16px;
    transition: border-color 0.3s;
  }

  .input-group input:focus, .input-group select:focus {
    outline: none;
    border-color: #ffaa00;
  }

  .character-selection {
    margin-top: 20px;
  }

  .character-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 15px;
    margin-top: 10px;
  }

  .character-option {
    background: rgba(255, 255, 255, 0.1);
    border: 2px solid #666;
    border-radius: 12px;
    padding: 15px;
    text-align: center;
    cursor: pointer;
    transition: all 0.3s;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .character-option:hover {
    border-color: #ffaa00;
    background: rgba(255, 170, 0, 0.1);
  }

  .character-option.selected {
    border-color: #ffaa00;
    background: rgba(255, 170, 0, 0.2);
    box-shadow: 0 0 20px rgba(255, 170, 0, 0.3);
  }

  .character-option img {
    width: 60px;
    height: 60px;
    object-fit: contain;
    margin-bottom: 8px;
  }

  .character-option span {
    color: white;
    font-weight: bold;
    font-size: 14px;
  }

  .menu-buttons {
    display: flex;
    flex-direction: column;
    gap: 15px;
    margin-bottom: 20px;
  }

  .menu-button {
    padding: 16px 24px;
    border: none;
    border-radius: 10px;
    font-size: 18px;
    font-weight: bold;
    cursor: pointer;
    transition: all 0.3s;
    text-align: center;
  }

  .menu-button.primary {
    background: linear-gradient(135deg, #ff6b35, #f7931e);
    color: white;
    box-shadow: 0 4px 15px rgba(255, 107, 53, 0.3);
  }

  .menu-button.primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(255, 107, 53, 0.4);
  }

  .menu-button.secondary {
    background: linear-gradient(135deg, #4a90e2, #357abd);
    color: white;
    box-shadow: 0 4px 15px rgba(74, 144, 226, 0.3);
  }

  .menu-button.secondary:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(74, 144, 226, 0.4);
  }

  .multiplayer-options {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 30px;
  }

  .server-status {
    text-align: center;
    padding: 15px;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }

  .status-indicator {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: white;
  }

  .status-dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    display: inline-block;
  }

  .status-dot.online {
    background: #51cf66;
    box-shadow: 0 0 10px rgba(81, 207, 102, 0.5);
  }

  .status-dot.offline {
    background: #ff6b6b;
    box-shadow: 0 0 10px rgba(255, 107, 107, 0.5);
  }

  .room-controls {
    margin-bottom: 20px;
    text-align: center;
  }

  .refresh-button {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid #666;
    color: white;
    padding: 10px 20px;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.3s;
  }

  .refresh-button:hover {
    background: rgba(255, 255, 255, 0.2);
    border-color: #ffaa00;
  }

  .rooms-list {
    max-height: 400px;
    overflow-y: auto;
  }

  .room-item {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid #666;
    border-radius: 8px;
    padding: 15px;
    margin-bottom: 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    transition: all 0.3s;
  }

  .room-item:hover:not(.full) {
    border-color: #ffaa00;
    background: rgba(255, 170, 0, 0.1);
  }

  .room-item.full {
    opacity: 0.6;
    background: rgba(255, 255, 255, 0.05);
  }

  .room-info {
    flex: 1;
  }

  .room-name {
    color: white;
    font-weight: bold;
    font-size: 16px;
    margin-bottom: 5px;
  }

  .room-details {
    color: #ccc;
    font-size: 14px;
    display: flex;
    gap: 15px;
  }

  .join-room-btn {
    background: linear-gradient(135deg, #4a90e2, #357abd);
    color: white;
    border: none;
    padding: 10px 20px;
    border-radius: 6px;
    cursor: pointer;
    font-weight: bold;
    transition: all 0.3s;
  }

  .join-room-btn:hover:not([disabled]) {
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(74, 144, 226, 0.3);
  }

  .join-room-btn[disabled] {
    background: #666;
    cursor: not-allowed;
  }

  .create-room-form {
    max-width: 400px;
    margin: 0 auto;
  }

  .checkbox-group {
    margin-bottom: 20px;
  }

  .checkbox-group label {
    display: flex;
    align-items: center;
    color: white;
    cursor: pointer;
  }

  .checkbox-group input[type="checkbox"] {
    margin-right: 10px;
    width: auto;
  }

  .form-buttons {
    display: flex;
    gap: 10px;
  }

  .loading, .error, .no-rooms {
    text-align: center;
    padding: 40px;
    color: #ccc;
    font-style: italic;
  }

  .error {
    color: #ff6b6b;
  }

  .menu-footer {
    text-align: center;
    color: #888;
    font-size: 14px;
    margin-top: 20px;
  }

  .menu-footer kbd {
    background: rgba(255, 255, 255, 0.1);
    padding: 4px 8px;
    border-radius: 4px;
    font-family: monospace;
  }

  /* Responsive design */
  @media (max-width: 768px) {
    .menu-screen {
      padding: 20px;
      margin: 20px;
    }

    .menu-header h1 {
      font-size: 2.5em;
    }

    .character-grid {
      grid-template-columns: repeat(2, 1fr);
    }

    .form-buttons {
      flex-direction: column;
    }
  }
`;

// Add styles to document
const styleSheet = document.createElement("style");
styleSheet.textContent = menuStyles;
document.head.appendChild(styleSheet);

// Export for global use
window.MenuManager = MenuManager;
