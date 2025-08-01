// Skill system for passive upgrades

class Skill {
  constructor(owner) {
    this.owner = owner;
    this.level = 1;
    this.maxLevel = 5;
    this.name = "Base Skill";
    this.description = "A basic skill";
    this.icon = "💎";
    this.affects = "none"; // What stat this skill affects
  }

  upgrade() {
    if (this.level < this.maxLevel) {
      this.level++;
      this.applyEffect();
    }
  }

  applyEffect() {
    // Override in subclasses
  }

  getMultiplier() {
    // Override in subclasses that provide multipliers
    return 1.0;
  }

  getDescription() {
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}`;
  }
}

// Damage boost skill
class DamageBoost extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Kamehameha Training";
    this.description = "Increases damage dealt through intense training";
    this.icon = "💪";
    this.affects = "damage";
    this.damageBonus = 0.2; // 20% per level
  }

  applyEffect() {
    // Damage is applied through getMultiplier
  }

  getMultiplier() {
    return 1.0 + this.damageBonus * this.level;
  }

  getDescription() {
    const bonus = Math.floor(this.damageBonus * this.level * 100);
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${bonus}% Damage`;
  }
}

// Speed boost skill
class SpeedBoost extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Instant Transmission";
    this.description = "Increases movement speed through teleportation techniques";
    this.icon = "⚡";
    this.affects = "speed";
    this.speedBonus = 0.15; // 15% per level
  }

  applyEffect() {
    this.owner.moveSpeed = 1.0 + this.speedBonus * this.level;
  }

  getDescription() {
    const bonus = Math.floor(this.speedBonus * this.level * 100);
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${bonus}% Speed`;
  }
}

// Attack speed boost skill
class AttackSpeedBoost extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Ultra Instinct";
    this.description = "Increases attack speed through divine martial arts";
    this.icon = "🔥";
    this.affects = "attackSpeed";
    this.speedBonus = 0.25; // 25% per level
  }

  applyEffect() {
    this.owner.attackSpeed = 1.0 + this.speedBonus * this.level;
  }

  getDescription() {
    const bonus = Math.floor(this.speedBonus * this.level * 100);
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${bonus}% Attack Speed`;
  }
}

// Health boost skill
class HealthBoost extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Saiyan Physiology";
    this.description = "Increases maximum health through Saiyan genetics";
    this.icon = "💚";
    this.affects = "health";
    this.healthBonus = 20; // 20 HP per level
  }

  applyEffect() {
    const oldMaxHealth = this.owner.maxHealth;
    this.owner.maxHealth = 100 + this.healthBonus * this.level;

    // Heal proportionally if health was full
    if (this.owner.health === oldMaxHealth) {
      this.owner.health = this.owner.maxHealth;
    }
  }

  getDescription() {
    const bonus = this.healthBonus * this.level;
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${bonus} Max Health`;
  }
}

// Health recovery skill
class HealthRecovery extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Senzu Bean Effect";
    this.description = "Recovers health over time like eating senzu beans";
    this.icon = "🍃";
    this.affects = "recovery";
    this.recoveryBonus = 2; // 2 HP per second per level
  }

  applyEffect() {
    this.owner.recovery = this.recoveryBonus * this.level;
  }

  getDescription() {
    const bonus = this.recoveryBonus * this.level;
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${bonus} HP/sec`;
  }
}

// Armor skill
class ArmorBoost extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Saiyan Armor";
    this.description = "Reduces damage taken with advanced battle armor";
    this.icon = "🛡️";
    this.affects = "armor";
    this.armorBonus = 2; // 2 armor per level
  }

  applyEffect() {
    this.owner.armor = this.armorBonus * this.level;
  }

  getDescription() {
    const bonus = this.armorBonus * this.level;
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${bonus} Armor`;
  }
}

// Pickup range skill
class PickupRange extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Dragon Radar";
    this.description = "Increases pickup range for experience using radar technology";
    this.icon = "📡";
    this.affects = "pickup";
    this.rangeBonus = 0.3; // 30% per level
  }

  applyEffect() {
    this.owner.pickup = 1.0 + this.rangeBonus * this.level;
  }

  getDescription() {
    const bonus = Math.floor(this.rangeBonus * this.level * 100);
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${bonus}% Pickup Range`;
  }
}

// Critical hit skill
class CriticalHit extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Spirit Bomb Focus";
    this.description = "Increases critical hit chance and damage through ki concentration";
    this.icon = "🌟";
    this.affects = "critical";
    this.critChanceBonus = 0.05; // 5% per level
    this.critDamageBonus = 0.5; // 50% per level
  }

  applyEffect() {
    this.owner.critChance = 0.05 + this.critChanceBonus * this.level;
    this.owner.critMultiplier = 2.0 + this.critDamageBonus * this.level;
  }

  getDescription() {
    const chanceBonus = Math.floor(this.critChanceBonus * this.level * 100);
    const damageBonus = Math.floor(this.critDamageBonus * this.level * 100);
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${chanceBonus}% Crit Chance\n+${damageBonus}% Crit Damage`;
  }
}

// Experience gain skill
class ExperienceBoost extends Skill {
  constructor(owner) {
    super(owner);
    this.name = "Master Roshi Training";
    this.description = "Increases experience gained through martial arts mastery";
    this.icon = "🥋";
    this.affects = "experience";
    this.expBonus = 0.25; // 25% per level
  }

  applyEffect() {
    // This is applied when gaining experience
  }

  getMultiplier() {
    return 1.0 + this.expBonus * this.level;
  }

  getDescription() {
    const bonus = Math.floor(this.expBonus * this.level * 100);
    return `${this.description}\nLevel: ${this.level}/${this.maxLevel}\n+${bonus}% Experience`;
  }
}

// Skill registry
const SkillTypes = {
  DamageBoost,
  SpeedBoost,
  AttackSpeedBoost,
  HealthBoost,
  HealthRecovery,
  ArmorBoost,
  PickupRange,
  CriticalHit,
  ExperienceBoost,
};

// Skill manager for generating skill options
class SkillManager {
  // Define weapon combinations - when both weapon and skill are at max level
  static weaponCombinations = {
    // Magic Missile + Damage Boost = Homing Spirit Bomb
    MagicMissile_DamageBoost: {
      name: "Homing Spirit Bomb",
      description: "Evolved Magic Missile with massive damage and spirit energy",
      icon: "🌟",
      baseWeapon: "MagicMissile",
      requiredSkill: "DamageBoost",
      evolvedWeaponClass: "HomingSpiritBomb",
    },

    // Fireball + Attack Speed = Rapid Fire Kamehameha
    Fireball_AttackSpeedBoost: {
      name: "Rapid Fire Kamehameha",
      description: "Evolved Fireball with ultra-fast firing rate",
      icon: "🔥",
      baseWeapon: "Fireball",
      requiredSkill: "AttackSpeedBoost",
      evolvedWeaponClass: "RapidKamehameha",
    },

    // Lightning + Critical Hit = Divine Thunder
    Lightning_CriticalHit: {
      name: "Divine Thunder",
      description: "Evolved Lightning with guaranteed critical chains",
      icon: "⚡",
      baseWeapon: "Lightning",
      requiredSkill: "CriticalHit",
      evolvedWeaponClass: "DivineThunder",
    },

    // Ice Shard + Speed Boost = Absolute Zero Flash
    IceShard_SpeedBoost: {
      name: "Absolute Zero Flash",
      description: "Evolved Ice Shard with instant transmission speed",
      icon: "❄️",
      baseWeapon: "IceShard",
      requiredSkill: "SpeedBoost",
      evolvedWeaponClass: "AbsoluteZeroFlash",
    },
  };

  static getAvailableSkills(player) {
    const availableOptions = [];

    // Check for weapon combinations first
    this.checkWeaponCombinations(player, availableOptions);

    // Add weapon options (prioritize existing weapons)
    this.addWeaponOptions(player, availableOptions);

    // Add skill options (prioritize existing skills)
    this.addSkillOptions(player, availableOptions);

    // Apply weighted selection to favor existing items
    const weightedOptions = this.applyWeightedSelection(player, availableOptions);

    // Shuffle and return 3 options
    for (let i = weightedOptions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [weightedOptions[i], weightedOptions[j]] = [weightedOptions[j], weightedOptions[i]];
    }

    return weightedOptions.slice(0, 3);
  }

  static checkWeaponCombinations(player, availableOptions) {
    Object.entries(this.weaponCombinations).forEach(([key, combo]) => {
      // Find the exact weapon and skill by class name
      const baseWeapon = player.weapons.find((w) => w.constructor.name === combo.baseWeapon);
      const requiredSkill = player.skills.find((s) => s.constructor.name === combo.requiredSkill);

      // Only add combination if BOTH requirements are met:
      // 1. Player has the specific weapon at max level
      // 2. Player has the specific skill at max level
      if (
        baseWeapon &&
        requiredSkill &&
        baseWeapon.level >= baseWeapon.maxLevel &&
        requiredSkill.level >= requiredSkill.maxLevel
      ) {
        // Double-check that we haven't already evolved this combination
        const alreadyHasEvolved = player.weapons.some(
          (w) => w.constructor.name === combo.evolvedWeaponClass
        );

        if (!alreadyHasEvolved) {
          availableOptions.push({
            type: "combination",
            combination: combo,
            name: combo.name,
            description:
              combo.description + `\n\nCombines: ${baseWeapon.name} + ${requiredSkill.name}`,
            icon: combo.icon,
            priority: 10, // Highest priority
          });
        }
      }
    });
  }

  static addWeaponOptions(player, availableOptions) {
    // Define which weapons are evolved (should only come from combinations)
    const evolvedWeaponNames = [
      "HomingSpiritBomb",
      "RapidKamehameha",
      "DivineThunder",
      "AbsoluteZeroFlash",
    ];

    Object.values(WeaponTypes).forEach((WeaponClass) => {
      // Skip evolved weapons - they should only come from combinations
      if (evolvedWeaponNames.includes(WeaponClass.name)) {
        return;
      }

      const existingWeapon = player.weapons.find((w) => w.constructor === WeaponClass);

      if (existingWeapon) {
        // Prioritize upgrading existing weapons
        if (existingWeapon.level < existingWeapon.maxLevel) {
          availableOptions.push({
            type: "weapon",
            weaponClass: WeaponClass,
            weapon: existingWeapon,
            name: existingWeapon.name + " Upgrade",
            description: existingWeapon.getDescription(),
            icon: existingWeapon.icon,
            priority: 8, // High priority for existing weapons
          });
        }
      } else if (player.weapons.length < 5) {
        // Add new weapons only if under limit
        const tempWeapon = new WeaponClass(player);
        availableOptions.push({
          type: "weapon",
          weaponClass: WeaponClass,
          weapon: null,
          name: "New " + tempWeapon.name,
          description: tempWeapon.getDescription(),
          icon: tempWeapon.icon,
          priority: 3, // Lower priority for new weapons
        });
      }
    });
  }

  static addSkillOptions(player, availableOptions) {
    Object.values(SkillTypes).forEach((SkillClass) => {
      const existingSkill = player.skills.find((s) => s.constructor === SkillClass);

      if (existingSkill) {
        // Prioritize upgrading existing skills
        if (existingSkill.level < existingSkill.maxLevel) {
          availableOptions.push({
            type: "skill",
            skillClass: SkillClass,
            skill: existingSkill,
            name: existingSkill.name + " Upgrade",
            description: existingSkill.getDescription(),
            icon: existingSkill.icon,
            priority: 7, // High priority for existing skills
          });
        }
      } else if (player.skills.length < 5) {
        // Add new skills only if under limit
        const tempSkill = new SkillClass(player);
        availableOptions.push({
          type: "skill",
          skillClass: SkillClass,
          skill: null,
          name: "New " + tempSkill.name,
          description: tempSkill.getDescription(),
          icon: tempSkill.icon,
          priority: 2, // Lower priority for new skills
        });
      }
    });
  }

  static applyWeightedSelection(player, availableOptions) {
    // Create weighted array based on priority
    const weightedOptions = [];

    availableOptions.forEach((option) => {
      const weight = option.priority || 1;
      // Add the option multiple times based on its weight
      for (let i = 0; i < weight; i++) {
        weightedOptions.push(option);
      }
    });

    // Remove duplicates but keep weighting
    const uniqueOptions = [];
    const seen = new Set();

    weightedOptions.forEach((option) => {
      const key = `${option.type}_${option.name}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueOptions.push(option);
      }
    });

    return uniqueOptions;
  }

  static applyChoice(player, choice) {
    if (choice.type === "combination") {
      this.applyCombination(player, choice.combination);
    } else if (choice.type === "weapon") {
      if (choice.weapon) {
        choice.weapon.upgrade();
      } else {
        player.addWeapon(choice.weaponClass);
      }
    } else if (choice.type === "skill") {
      if (choice.skill) {
        choice.skill.upgrade();
      } else {
        player.addSkill(choice.skillClass);
      }
    }
  }

  static applyCombination(player, combination) {
    // Remove the base weapon and skill
    const baseWeaponIndex = player.weapons.findIndex(
      (w) => w.constructor.name === combination.baseWeapon
    );
    const requiredSkillIndex = player.skills.findIndex(
      (s) => s.constructor.name === combination.requiredSkill
    );

    if (baseWeaponIndex !== -1) {
      player.weapons.splice(baseWeaponIndex, 1);
    }
    if (requiredSkillIndex !== -1) {
      player.skills.splice(requiredSkillIndex, 1);
    }

    // Add the evolved weapon using the WeaponTypes registry
    const EvolvedWeaponClass = WeaponTypes[combination.evolvedWeaponClass];
    if (EvolvedWeaponClass) {
      player.addWeapon(EvolvedWeaponClass);
    }

    console.log(`🌟 Weapon evolution: ${combination.name}!`);
  }
}
