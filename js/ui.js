// UI management and updates

class UIManager {
  constructor() {
    this.elements = {
      healthBar: document.getElementById("healthBar"),
      healthFill: document.getElementById("healthFill"),
      expBar: document.getElementById("expBar"),
      expFill: document.getElementById("expFill"),
      level: document.getElementById("level"),
      timer: document.getElementById("timer"),
      weaponSlots: document.getElementById("weaponSlots"),
      skillSlots: document.getElementById("skillSlots"),
      skillMenu: document.getElementById("skillMenu"),
      skillOptions: document.getElementById("skillOptions"),
      gameOver: document.getElementById("gameOver"),
      killCount: document.getElementById("killCount"),
      damageDealt: document.getElementById("damageDealt"),
      playerLevel: document.getElementById("playerLevel"),
      finalTime: document.getElementById("finalTime"),
      finalKills: document.getElementById("finalKills"),
      stats: document.getElementById("stats"),
    };

    this.skillMenuVisible = false;
    this.availableSkills = [];
    this.multiplayerUICreated = false;
    this.playerListUICreated = false;
    this.revivalUICreated = false;

    // Custom tooltip system
    this.tooltip = null;
    this.tooltipVisible = false;
    this.initializeTooltipSystem();
  }

  initializeTooltipSystem() {
    // Create tooltip element
    this.tooltip = document.createElement("div");
    this.tooltip.className = "custom-tooltip";
    document.body.appendChild(this.tooltip);

    // Hide tooltip only on window resize (which might affect positioning)
    window.addEventListener("resize", () => this.hideTooltip());
  }

  showTooltip(element, content, type = "item", itemObject = null) {
    if (!content || content.trim() === "") return;

    this.tooltipVisible = true;

    // Parse content from getDescription()
    const lines = content
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line);

    let name = "Unknown";
    let description = "";
    let level = "";
    let stats = [];

    // Get name directly from the weapon/skill object if available
    if (itemObject && itemObject.name) {
      name = itemObject.name;
    }

    // Parse the content based on the expected format
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (i === 0 && !line.includes(":") && !line.includes("Level")) {
        // First line is usually the description for weapons/skills
        description = line;
      } else if (line.includes("Level:")) {
        const levelMatch = line.match(/Level: (\d+)\/(\d+)/);
        if (levelMatch) {
          level = `${levelMatch[1]}/${levelMatch[2]}`;
        }
      } else if (line.includes("Damage:") && line.match(/Damage: \d+/)) {
        const damageMatch = line.match(/Damage: (\d+)/);
        if (damageMatch) {
          stats.push({ label: "Damage", value: damageMatch[1] });
        }
      } else if (line.includes("%") || line.includes("+")) {
        // This is likely a stat line
        if (line.includes(":")) {
          const parts = line.split(":");
          stats.push({ label: parts[0].trim(), value: parts[1].trim() });
        } else {
          stats.push({ label: "", value: line });
        }
      }
    }

    // Get icon from element or item object
    const icon =
      element.textContent.charAt(0) ||
      (itemObject && itemObject.icon) ||
      (type === "weapon" ? "⚔️" : "💎");

    // If we still don't have a name, try to get it from the item object's description
    if (name === "Unknown" && itemObject && itemObject.description) {
      description = itemObject.description;
    }

    // Determine type display
    const tooltipType = type === "weapon" ? "WEAPON" : "SKILL";

    // Build tooltip HTML
    let tooltipHTML = `
      <div class="tooltip-header">
        <span class="tooltip-icon">${icon}</span>
        <span class="tooltip-title">${name}</span>
        <span class="tooltip-type">${tooltipType}</span>
      </div>
    `;

    if (description) {
      tooltipHTML += `<div class="tooltip-description">${description}</div>`;
    }

    if (stats.length > 0) {
      tooltipHTML += '<div class="tooltip-stats">';
      stats.forEach((stat) => {
        if (stat.label) {
          tooltipHTML += `
            <div class="tooltip-stat">
              <span class="tooltip-stat-label">${stat.label}</span>
              <span class="tooltip-stat-value">${stat.value}</span>
            </div>
          `;
        } else {
          tooltipHTML += `
            <div class="tooltip-stat">
              <span class="tooltip-stat-value">${stat.value}</span>
            </div>
          `;
        }
      });
      tooltipHTML += "</div>";
    }

    if (level) {
      tooltipHTML += `<div class="tooltip-level">Level: ${level}</div>`;
    }

    this.tooltip.innerHTML = tooltipHTML;

    // Position tooltip
    this.positionTooltip(element);

    // Show tooltip with animation
    requestAnimationFrame(() => {
      this.tooltip.classList.add("show");
    });
  }

  hideTooltip() {
    if (!this.tooltipVisible) return;

    this.tooltipVisible = false;
    this.tooltip.classList.remove("show");
  }

  positionTooltip(element) {
    const rect = element.getBoundingClientRect();
    const tooltipRect = this.tooltip.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = rect.left + rect.width / 2 - tooltipRect.width / 2;
    let top = rect.top - tooltipRect.height - 10;
    let arrowClass = "bottom";

    // Adjust horizontal position if tooltip goes off-screen
    if (left < 10) {
      left = 10;
    } else if (left + tooltipRect.width > viewportWidth - 10) {
      left = viewportWidth - tooltipRect.width - 10;
    }

    // If tooltip goes above viewport, show below element
    if (top < 10) {
      top = rect.bottom + 10;
      arrowClass = "top";
    }

    // If tooltip still goes off bottom, try left or right
    if (top + tooltipRect.height > viewportHeight - 10) {
      // Try to the left
      if (rect.left - tooltipRect.width - 10 > 0) {
        left = rect.left - tooltipRect.width - 10;
        top = rect.top + rect.height / 2 - tooltipRect.height / 2;
        arrowClass = "right";
      }
      // Try to the right
      else if (rect.right + tooltipRect.width + 10 < viewportWidth) {
        left = rect.right + 10;
        top = rect.top + rect.height / 2 - tooltipRect.height / 2;
        arrowClass = "left";
      }
      // Otherwise, just clamp to viewport
      else {
        top = Math.max(10, viewportHeight - tooltipRect.height - 10);
      }
    }

    this.tooltip.style.left = left + "px";
    this.tooltip.style.top = top + "px";

    // Add arrow
    const existingArrow = this.tooltip.querySelector(".tooltip-arrow");
    if (existingArrow) {
      existingArrow.remove();
    }

    const arrow = document.createElement("div");
    arrow.className = `tooltip-arrow ${arrowClass}`;
    this.tooltip.appendChild(arrow);
  }

  update(player, gameTime) {
    this.updateHealthBar(player);
    this.updateExperienceBar(player);
    this.updateLevel(player);
    this.updateTimer(gameTime);
    this.updateWeaponSlots(player);
    this.updateSkillSlots(player);
    this.updateStats(player);
    this.createMultiplayerUI();
    if (typeof game !== "undefined" && game.isMultiplayer) {
      this.createPlayerListUI();
      this.updatePlayerList();
      this.updateRevivalUI(player);
    }
  }

  updateHealthBar(player) {
    const healthPercent = (player.health / player.maxHealth) * 100;
    this.elements.healthFill.style.width = `${healthPercent}%`;

    // Change color based on health
    if (healthPercent > 60) {
      this.elements.healthFill.style.background = "linear-gradient(90deg, #44ff44, #88ff88)";
    } else if (healthPercent > 30) {
      this.elements.healthFill.style.background = "linear-gradient(90deg, #ffaa00, #ffcc44)";
    } else {
      this.elements.healthFill.style.background = "linear-gradient(90deg, #ff0000, #ff4444)";
    }
  }

  updateExperienceBar(player) {
    const expPercent = (player.experience / player.experienceToNext) * 100;
    this.elements.expFill.style.width = `${expPercent}%`;
  }

  updateLevel(player) {
    this.elements.level.textContent = `Level: ${player.level}`;
    this.elements.playerLevel.textContent = player.level;
  }

  updateTimer(gameTime) {
    this.elements.timer.textContent = Utils.formatTime(gameTime);
  }

  updateWeaponSlots(player) {
    const slots = this.elements.weaponSlots.querySelectorAll(".weapon-slot");

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];

      // Remove existing event listeners
      slot.onmouseenter = null;
      slot.onmouseleave = null;

      if (i < player.weapons.length) {
        const weapon = player.weapons[i];
        slot.innerHTML = `
          ${weapon.icon}
          <div class="weapon-level">${weapon.level}</div>
        `;
        slot.classList.add("active");

        // Add custom tooltip event listeners
        slot.onmouseenter = () => {
          this.showTooltip(slot, weapon.getDescription(), "weapon", weapon);
        };
        slot.onmouseleave = () => {
          this.hideTooltip();
        };
      } else {
        slot.innerHTML = "";
        slot.classList.remove("active");
      }
    }
  }

  updateSkillSlots(player) {
    const slots = this.elements.skillSlots.querySelectorAll(".skill-slot");

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];

      // Remove existing event listeners
      slot.onmouseenter = null;
      slot.onmouseleave = null;

      if (i < player.skills.length) {
        const skill = player.skills[i];
        slot.innerHTML = `
          ${skill.icon}
          <div class="skill-level">${skill.level}</div>
        `;
        slot.classList.add("active");

        // Add custom tooltip event listeners
        slot.onmouseenter = () => {
          this.showTooltip(slot, skill.getDescription(), "skill", skill);
        };
        slot.onmouseleave = () => {
          this.hideTooltip();
        };
      } else {
        slot.innerHTML = "";
        slot.classList.remove("active");
      }
    }
  }

  updateStats(player) {
    this.elements.killCount.textContent = player.killCount;
    this.elements.damageDealt.textContent = Math.floor(player.damageDealt);
  }

  createMultiplayerUI() {
    if (this.multiplayerUICreated) return;

    this.multiplayerUICreated = true;

    // Create multiplayer connection panel
    const multiplayerPanel = document.createElement("div");
    multiplayerPanel.id = "multiplayerPanel";
    multiplayerPanel.innerHTML = `
      <div style="
        position: absolute;
        top: 20px;
        right: 20px;
        background: rgba(0, 0, 0, 0.8);
        padding: 15px;
        border-radius: 8px;
        border: 2px solid #4a90e2;
        min-width: 200px;
        font-family: Arial, sans-serif;
        color: white;
        z-index: 1000;
      ">
        <h3 style="margin: 0 0 10px 0; color: #4a90e2;">Multiplayer</h3>
        <div id="multiplayerStatus" style="margin-bottom: 10px;">
          <span style="color: #ff6b6b;">●</span> Offline
        </div>
        <div style="margin-bottom: 10px;">
          <input
            type="text"
            id="playerNameInput"
            placeholder="Enter your name"
            maxlength="20"
            style="
              width: 100%;
              padding: 5px;
              margin-bottom: 5px;
              border: 1px solid #555;
              background: #222;
              color: white;
              border-radius: 3px;
            "
          />
          <button
            id="connectBtn"
            onclick="ui.toggleMultiplayer()"
            style="
              width: 100%;
              padding: 8px;
              background: #4a90e2;
              color: white;
              border: none;
              border-radius: 3px;
              cursor: pointer;
              font-weight: bold;
            "
          >
            Connect
          </button>
        </div>
        <div id="multiplayerInfo" style="font-size: 12px; color: #aaa;">
          <div>Players: <span id="playerCount">1</span></div>
          <div>Ping: <span id="pingDisplay">-</span>ms</div>
          <div>Room: <span id="roomDisplay">-</span></div>
        </div>
      </div>
    `;

    document.body.appendChild(multiplayerPanel);

    // Add key handler for quick connect
    document.addEventListener("keydown", (event) => {
      if (event.key === "M" || event.key === "m") {
        this.toggleMultiplayer();
      }
    });
  }

  createPlayerListUI() {
    if (this.playerListUICreated) return;

    this.playerListUICreated = true;

    const playerListPanel = document.createElement("div");
    playerListPanel.id = "playerListPanel";
    playerListPanel.innerHTML = `
      <div style="
        position: absolute;
        top: 120px;
        left: 20px;
        background: rgba(0, 0, 0, 0.85);
        padding: 15px;
        border-radius: 8px;
        border: 2px solid #4a90e2;
        min-width: 280px;
        max-width: 350px;
        font-family: Arial, sans-serif;
        color: white;
        z-index: 1000;
      ">
        <h3 style="margin: 0 0 10px 0; color: #4a90e2; text-align: center;">Players</h3>
        <div id="playerList" style="max-height: 300px; overflow-y: auto;">
          <!-- Player entries will be populated here -->
        </div>
      </div>
    `;

    document.body.appendChild(playerListPanel);
  }

  updatePlayerList() {
    if (typeof game === "undefined" || !game.isMultiplayer || !this.playerListUICreated) return;

    const playerListElement = document.getElementById("playerList");
    if (!playerListElement) return;

    // Collect all players
    const allPlayers = [];

    // Add local player
    if (typeof game !== "undefined" && game.player) {
      allPlayers.push({
        id: game.multiplayerClient.playerId || "local",
        name: "You",
        color: game.player.color,
        health: game.player.health,
        maxHealth: game.player.maxHealth,
        level: game.player.level,
        experience: game.player.experience,
        experienceToNext: game.player.experienceToNext,
        alive: game.player.alive,
        isLocal: true,
      });
    }

    // Add remote players
    if (typeof game !== "undefined" && game.multiplayerClient) {
      game.multiplayerClient.remotePlayers.forEach((player, playerId) => {
        allPlayers.push({
          id: playerId,
          name: player.name,
          color: player.color,
          health: player.health,
          maxHealth: player.maxHealth,
          level: player.level,
          experience: player.experience || 0,
          experienceToNext: player.experienceToNext || 10, // Updated default from 100 to 10
          alive: player.alive,
          isLocal: false,
        });
      });
    }

    // Generate HTML for player list
    playerListElement.innerHTML = allPlayers
      .map((player) => {
        const healthPercent = (player.health / player.maxHealth) * 100;
        const expPercent = (player.experience / player.experienceToNext) * 100;
        const statusColor = player.alive ? "#51cf66" : "#ff6b6b";
        const statusText = player.alive ? "ALIVE" : "DEAD";

        return `
        <div style="
          margin-bottom: 12px;
          padding: 10px;
          background: rgba(255, 255, 255, 0.05);
          border-radius: 6px;
          border-left: 4px solid ${player.color};
          ${!player.alive ? "opacity: 0.7;" : ""}
        ">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="
              font-weight: bold;
              color: ${player.color};
              ${player.isLocal ? "text-decoration: underline;" : ""}
            ">${player.name}</span>
            <span style="
              font-size: 11px;
              padding: 2px 6px;
              background: ${statusColor};
              color: white;
              border-radius: 3px;
              font-weight: bold;
            ">${statusText}</span>
          </div>

          <div style="margin-bottom: 6px;">
            <div style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
              <span>Health</span>
              <span>${Math.floor(player.health)}/${player.maxHealth}</span>
            </div>
            <div style="
              background: #333;
              height: 8px;
              border-radius: 4px;
              overflow: hidden;
            ">
              <div style="
                background: linear-gradient(90deg,
                  ${healthPercent > 60 ? "#44ff44" : healthPercent > 30 ? "#ffaa00" : "#ff4444"},
                  ${healthPercent > 60 ? "#88ff88" : healthPercent > 30 ? "#ffcc44" : "#ff6666"});
                height: 100%;
                width: ${healthPercent}%;
                transition: width 0.3s ease;
              "></div>
            </div>
          </div>

          <div style="margin-bottom: 6px;">
            <div style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
              <span>Level ${player.level}</span>
              <span>${Math.floor(player.experience)}/${player.experienceToNext} XP</span>
            </div>
            <div style="
              background: #333;
              height: 6px;
              border-radius: 3px;
              overflow: hidden;
            ">
              <div style="
                background: linear-gradient(90deg, #ffd700, #ffed4e);
                height: 100%;
                width: ${expPercent}%;
                transition: width 0.3s ease;
              "></div>
            </div>
          </div>

          ${
            !player.alive
              ? `
            <div style="
              font-size: 10px;
              color: #ff6b6b;
              text-align: center;
              margin-top: 6px;
              font-style: italic;
            ">
              💀 Get close to revive!
            </div>
          `
              : ""
          }
        </div>
      `;
      })
      .join("");
  }

  updateRevivalUI(player) {
    let revivalOverlay = document.getElementById("revivalOverlay");

    // Create overlay if it doesn't exist
    if (!revivalOverlay) {
      this.createRevivalOverlay();
      revivalOverlay = document.getElementById("revivalOverlay");
    }

    if (player.alive) {
      revivalOverlay.style.display = "none";
      return;
    }

    if (!player.deathTimeout || Date.now() > player.deathTimeout) {
      revivalOverlay.style.display = "none";
      return;
    }

    const revivalTime = Math.ceil((player.revivalTimer - Date.now()) / 1000);
    const deathTime = Math.max(0, Math.ceil((player.deathTimeout - Date.now()) / 1000));

    // Debug only when player is dead and has timeout
    if (!player.alive && player.deathTimeout) {
      console.log("Revival UI debug:", {
        deathTimeRemaining: deathTime,
        revivalTimeRemaining: revivalTime,
      });
    }

    if (revivalTime <= 0 && deathTime > 0) {
      // Show revival timer
      revivalOverlay.innerHTML = `
        <div style="
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(0, 0, 0, 0.9);
          border: 2px solid #ff6b6b;
          border-radius: 10px;
          padding: 30px;
          text-align: center;
          color: white;
          font-family: Arial, sans-serif;
          z-index: 1000;
        ">
          <h2 style="margin: 0 0 20px 0; color: #ff6b6b;">YOU DIED</h2>
          <p style="margin: 0 0 15px 0; font-size: 18px;">
            Waiting for revival...
          </p>
          <div style="
            background: #333;
            height: 20px;
            border-radius: 10px;
            overflow: hidden;
            margin: 10px 0;
          ">
            <div style="
              background: linear-gradient(90deg, #ff6b6b, #ff8e8e);
              height: 100%;
              width: ${(deathTime / 30) * 100}%;
              transition: width 1s ease;
            "></div>
          </div>
          <p style="margin: 10px 0 0 0; color: #ccc;">
            Time remaining: ${deathTime}s
          </p>
        </div>
      `;
      revivalOverlay.style.display = "block";
    } else if (revivalTime > 0) {
      // Show revival in progress
      revivalOverlay.innerHTML = `
        <div style="
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(0, 100, 0, 0.9);
          border: 2px solid #4CAF50;
          border-radius: 10px;
          padding: 30px;
          text-align: center;
          color: white;
          font-family: Arial, sans-serif;
          z-index: 1000;
        ">
          <h2 style="margin: 0 0 20px 0; color: #4CAF50;">REVIVAL IN PROGRESS</h2>
          <p style="margin: 0 0 15px 0; font-size: 18px;">
            Someone is reviving you!
          </p>
          <div style="
            background: #333;
            height: 20px;
            border-radius: 10px;
            overflow: hidden;
            margin: 10px 0;
          ">
            <div style="
              background: linear-gradient(90deg, #4CAF50, #81C784);
              height: 100%;
              width: ${((3 - revivalTime) / 3) * 100}%;
              transition: width 0.1s ease;
            "></div>
          </div>
          <p style="margin: 10px 0 0 0; color: #ccc;">
            Reviving in: ${revivalTime}s
          </p>
        </div>
      `;
      revivalOverlay.style.display = "block";
    } else {
      revivalOverlay.style.display = "none";
    }
  }

  createRevivalOverlay() {
    if (document.getElementById("revivalOverlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "revivalOverlay";
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.5);
      z-index: 999;
      display: none;
    `;
    document.body.appendChild(overlay);
  }

  async toggleMultiplayer() {
    if (!game.isMultiplayer) {
      const nameInput = document.getElementById("playerNameInput");
      const playerName = nameInput.value.trim() || "Player";

      const connectBtn = document.getElementById("connectBtn");
      connectBtn.textContent = "Connecting...";
      connectBtn.disabled = true;

      const success = await game.enableMultiplayer(playerName);

      if (success) {
        this.updateMultiplayerStatus(true);
        connectBtn.textContent = "Disconnect";
      } else {
        connectBtn.textContent = "Connect";
        alert("Failed to connect to multiplayer server. Make sure the server is running.");
      }

      connectBtn.disabled = false;
    } else {
      game.disableMultiplayer();
      this.updateMultiplayerStatus(false);
      const connectBtn = document.getElementById("connectBtn");
      connectBtn.textContent = "Connect";
    }
  }

  updateMultiplayerStatus(connected) {
    const statusElement = document.getElementById("multiplayerStatus");
    const playerCountElement = document.getElementById("playerCount");
    const pingElement = document.getElementById("pingDisplay");
    const roomElement = document.getElementById("roomDisplay");

    if (connected) {
      statusElement.innerHTML = '<span style="color: #51cf66;">●</span> Online';

      // Update info periodically
      const updateInfo = () => {
        if (game.isMultiplayer) {
          playerCountElement.textContent = game.multiplayerClient.getPlayerCount();
          pingElement.textContent = game.multiplayerClient.ping;
          roomElement.textContent = game.multiplayerClient.roomId || "-";
          setTimeout(updateInfo, 1000);
        }
      };
      updateInfo();
    } else {
      statusElement.innerHTML = '<span style="color: #ff6b6b;">●</span> Offline';
      playerCountElement.textContent = "1";
      pingElement.textContent = "-";
      roomElement.textContent = "-";
    }
  }

  showSkillMenu(player) {
    if (this.skillMenuVisible) return;

    this.skillMenuVisible = true;
    this.availableSkills = SkillManager.getAvailableSkills(player);

    // Create skill options
    this.elements.skillOptions.innerHTML = "";

    this.availableSkills.forEach((choice, index) => {
      const option = document.createElement("div");
      option.className = "skill-option";

      // Add type-specific styling
      let typeClass = "";
      let typeLabel = "";
      let priorityIndicator = "";

      if (choice.type === "combination") {
        typeClass = "combination-option";
        typeLabel = "⭐ EVOLUTION";
        priorityIndicator = "🌟";
      } else if (choice.type === "weapon") {
        typeClass = "weapon-option";
        typeLabel = choice.weapon ? "🔧 WEAPON UPGRADE" : "⚔️ NEW WEAPON";
        priorityIndicator = choice.weapon ? "📈" : "🆕";
      } else if (choice.type === "skill") {
        typeClass = "skill-option";
        typeLabel = choice.skill ? "📈 SKILL UPGRADE" : "💎 NEW SKILL";
        priorityIndicator = choice.skill ? "📈" : "🆕";
      }

      option.className += " " + typeClass;
      option.innerHTML = `
        <div class="skill-number">${index + 1}</div>
        <div class="skill-content">
          <div class="choice-header">
            <span class="choice-icon">${choice.icon}</span>
            <span class="choice-type">${typeLabel}</span>
            <span class="priority-indicator">${priorityIndicator}</span>
          </div>
          <div class="skill-name">${choice.name}</div>
          <div class="skill-description">${choice.description}</div>
          ${
            choice.type === "weapon"
              ? `<div class="slots-info">Weapons: ${player.weapons.length}/5</div>`
              : ""
          }
          ${
            choice.type === "skill"
              ? `<div class="slots-info">Skills: ${player.skills.length}/5</div>`
              : ""
          }
        </div>
      `;
      option.onclick = () => this.selectSkill(index);
      this.elements.skillOptions.appendChild(option);
    });

    // Show menu
    this.elements.skillMenu.style.display = "flex";
    game.paused = true;
  }

  selectSkill(index) {
    if (index >= 0 && index < this.availableSkills.length) {
      const selectedSkill = this.availableSkills[index];
      // Fixed: Use SkillManager.applyChoice instead of selectedSkill.apply
      SkillManager.applyChoice(game.player, selectedSkill);
      this.hideSkillMenu();
    }
  }

  hideSkillMenu() {
    this.skillMenuVisible = false;
    this.elements.skillMenu.style.display = "none";
    game.paused = false;
  }

  handleKeyInput(event) {
    if (this.skillMenuVisible) {
      const key = event.key;

      // Handle number keys for skill selection
      if (key >= "1" && key <= "3") {
        const index = parseInt(key) - 1;
        this.selectSkill(index);
        event.preventDefault();
      }

      // Handle Enter key
      if (key === "Enter" || key === " ") {
        this.selectSkill(0); // Select first skill by default
        event.preventDefault();
      }

      // Handle Escape key
      if (key === "Escape") {
        this.hideSkillMenu();
        event.preventDefault();
      }
    }
  }

  showGameOver(gameTime, killCount) {
    this.elements.finalTime.textContent = Utils.formatTime(gameTime);
    this.elements.finalKills.textContent = killCount;
    this.elements.gameOver.style.display = "flex";
  }

  hideGameOver() {
    this.elements.gameOver.style.display = "none";
  }

  showLevelUpEffect() {
    // Create level up effect
    const effect = document.createElement("div");
    effect.innerHTML = "LEVEL UP!";
    effect.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      font-size: 48px;
      font-weight: bold;
      color: #FFD700;
      text-shadow: 2px 2px 4px #000;
      z-index: 9999;
      pointer-events: none;
      animation: levelUpPulse 2s ease-out forwards;
    `;

    // Add CSS animation
    const style = document.createElement("style");
    style.textContent = `
      @keyframes levelUpPulse {
        0% { opacity: 0; transform: translate(-50%, -50%) scale(0.5); }
        20% { opacity: 1; transform: translate(-50%, -50%) scale(1.2); }
        100% { opacity: 0; transform: translate(-50%, -50%) scale(1.5); }
      }
    `;
    document.head.appendChild(style);

    document.body.appendChild(effect);

    // Remove effect after animation
    let progress = 0;
    const interval = setInterval(() => {
      progress += 50;
      if (progress >= 2000) {
        clearInterval(interval);
        document.body.removeChild(effect);
      }
    }, 50);
  }
}

// Initialize UI manager
const ui = new UIManager();

// Setup keyboard event listener for skill menu
document.addEventListener("keydown", (event) => {
  ui.handleKeyInput(event);
});
