// Theme Configuration for VampScript
// Jogo do Bicho Anime Girls Theme

const THEMES = {
  JOGO_DO_BICHO: {
    name: "Jogo do Bicho Anime Girls",
    player: {
      sprite: "assets/aguia_chan.svg",
      name: "Águia-chan",
      auraColor: "#87CEEB", // Sky blue
    },
    enemies: {
      zombie: {
        sprite: "assets/jacare_chan.svg",
        name: "Jacaré-chan",
        color: "#228B22", // Forest green
        description: "Alligator Girl - Persistent and strong",
      },
      skeleton: {
        sprite: "assets/cavalo_chan.svg",
        name: "Cavalo-chan",
        color: "#8B4513", // Saddle brown
        description: "Horse Girl - Fast racing spirit",
      },
      orc: {
        sprite: "assets/elefante_chan.svg",
        name: "Elefante-chan",
        color: "#708090", // Slate gray
        description: "Elephant Girl - Gentle giant with strength",
      },
      bat: {
        sprite: "assets/borboleta_chan.svg",
        name: "Borboleta-chan",
        color: "#FF69B4", // Hot pink
        description: "Butterfly Girl - Graceful aerial dancer",
      },
      spider: {
        sprite: "assets/cobra_chan.svg",
        name: "Cobra-chan",
        color: "#9ACD32", // Yellow green
        description: "Snake Girl - Flexible and venomous",
      },
      majinbuu: {
        sprite: "assets/leao_chan.svg",
        name: "Leão-chan",
        color: "#FFD700", // Gold
        description: "Lion Girl - Majestic queen of the carnival",
      },
    },
    environment: {
      backgroundColor: "#00FF7F", // Spring green
      accentColor: "#FFD700", // Gold
      particleColors: ["#FF1493", "#00CED1", "#FFD700", "#32CD32"], // Carnival colors
      theme: "Brazilian Carnival",
    },
    ui: {
      primaryColor: "#228B22", // Forest green (Brazil flag)
      secondaryColor: "#FFD700", // Yellow (Brazil flag)
      accentColor: "#4169E1", // Royal blue (Brazil flag)
      fontFamily: "Arial, sans-serif",
    },
  },
};

// Current active theme - Jogo do Bicho is now the main theme
let ACTIVE_THEME = THEMES.JOGO_DO_BICHO;

// Theme switching function (simplified for single theme)
function switchTheme(themeName) {
  if (THEMES[themeName]) {
    ACTIVE_THEME = THEMES[themeName];
    console.log(`Switched to theme: ${ACTIVE_THEME.name}`);

    // Reload sprites if game is running
    if (typeof game !== "undefined" && game.renderer) {
      game.renderer.reloadThemeAssets();
    }

    return true;
  }
  console.error(`Theme ${themeName} not found`);
  return false;
}

// Get current theme data
function getCurrentTheme() {
  return ACTIVE_THEME;
}

// Get sprite path for entity type
function getThemeSprite(entityType) {
  const theme = getCurrentTheme();

  if (entityType === "player") {
    return theme.player.sprite;
  }

  if (theme.enemies[entityType]) {
    return theme.enemies[entityType].sprite;
  }

  // Fallback to colored rectangle
  return null;
}

// Get theme colors
function getThemeColors() {
  return getCurrentTheme().ui || {};
}

// Get environment theme
function getEnvironmentTheme() {
  return getCurrentTheme().environment || {};
}

// Export for use in other files
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    THEMES,
    switchTheme,
    getCurrentTheme,
    getThemeSprite,
    getThemeColors,
    getEnvironmentTheme,
  };
}
