#!/usr/bin/env bun

/**
 * Level Generator Script for Jungle Arkanoid
 * Generates procedural levels from a single base configuration
 */

const fs = require('fs');
const path = require('path');

// Load configuration
const CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, 'level-generator-config.json'), 'utf8'));

// Extract configuration sections for easy access
const BASE_LEVEL_CONFIG = CONFIG.baseLevel;
const GLOBAL_DEFAULTS = CONFIG.globalDefaults;
const PROGRESSION_RULES = CONFIG.progression;
const COLOR_THEMES = CONFIG.colorThemes;
const REGENERATION_CONFIG = CONFIG.regeneration;
const CONFIG_DIR = __dirname;

// Legacy constant for backward compatibility (now from config)
const _BASE_LEVEL_CONFIG_LEGACY = BASE_LEVEL_CONFIG;

class LevelGenerator {
  constructor() {
    this.maxLevel = 50;
    this.generatedLevels = {};
  }

  /**
   * Deep clone an object
   */
  deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /**
   * Get available brick types for a given level
   */
  getBrickTypesForLevel(level) {
    const types = ["standard"];

    if (level >= PROGRESSION_RULES.bricks.unlockMetalAt) types.push("metal");
    if (level >= PROGRESSION_RULES.bricks.unlockGoldAt) types.push("gold");
    if (level >= PROGRESSION_RULES.bricks.unlockExplosiveAt) types.push("explosive");
    if (level >= PROGRESSION_RULES.bricks.unlockRegeneratingAt) types.push("regenerating");
    if (level >= PROGRESSION_RULES.bricks.unlockDiamondAt) types.push("diamond");

    return types;
  }

  /**
   * Get pattern for a given level
   */
  getPatternForLevel(level) {
    const remix = PROGRESSION_RULES.remixPatterns;
    if (level > 10 && remix?.length) return remix[(level - 11) % remix.length];
    for (let i = PROGRESSION_RULES.patterns.length - 1; i >= 0; i--) {
      if (level >= PROGRESSION_RULES.patterns[i].level) {
        return PROGRESSION_RULES.patterns[i].pattern;
      }
    }
    return "solid";
  }

  /**
   * Get special effects for a given level
   */
  getSpecialEffectsForLevel(level) {
    const effects = [];

    PROGRESSION_RULES.specialEffects.forEach(unlock => {
      if (level >= unlock.level) {
        effects.push(...unlock.effects);
      }
    });

    // Remove duplicates
    return [...new Set(effects)];
  }

  /**
   * Get color theme for a given level
   */
  getColorThemeForLevel(level) {
    for (let i = COLOR_THEMES.length - 1; i >= 0; i--) {
      if (level >= COLOR_THEMES[i].level) {
        return COLOR_THEMES[i];
      }
    }
    return COLOR_THEMES[0];
  }

  /**
   * Calculate brick dimensions based on canvas size and grid
   */
  calculateBrickDimensions(rows, columns) {
    const canvasWidth = 800;
    const canvasHeight = 800;
    const availableWidth = canvasWidth - 40; // Account for walls
    const maxBrickWidth = 175;
    const brickHeight = 25;
    const padding = 4;

    // Calculate brick width to fit canvas
    const totalPadding = (columns - 1) * padding;
    const brickWidth = Math.min(maxBrickWidth, Math.floor((availableWidth - totalPadding) / columns));

    return { width: brickWidth, height: brickHeight, padding };
  }

  /**
   * Generate a level based on the previous level
   */
  generateLevel(levelNumber, previousLevel = null) {
    if (levelNumber === 1) {
      return this.deepClone(BASE_LEVEL_CONFIG);
    }

    // Start with previous level or base config
    const level = previousLevel ? this.deepClone(previousLevel) : this.deepClone(BASE_LEVEL_CONFIG);

    // Update level name and description
    level.name = `Level ${levelNumber}`;
    const colorTheme = this.getColorThemeForLevel(levelNumber);
    level.difficulty = colorTheme.difficulty;
    level.description = this.generateLevelDescription(levelNumber, colorTheme.difficulty);

    // Update brick system
    this.updateBrickSystem(level, levelNumber);

    // Update game balance
    this.updateGameBalance(level, levelNumber);

    // Update present system
    this.updatePresentSystem(level, levelNumber);

    // Update energy system
    this.updateEnergySystem(level, levelNumber);

    // Update visual theme
    this.updateVisualTheme(level, levelNumber, colorTheme);

    return level;
  }

  /**
   * Update brick system for a level
   */
  updateBrickSystem(level, levelNumber) {
    const rules = PROGRESSION_RULES.bricks;

    // Increment rows
    if (levelNumber % rules.rowIncrementFrequency === 0 && level.brickSystem.rows < rules.maxRows) {
      level.brickSystem.rows = Math.min(level.brickSystem.rows + rules.rowIncrement, rules.maxRows);
    }

    // Increment columns
    if (levelNumber % rules.columnIncrementFrequency === 0 && level.brickSystem.columns < rules.maxColumns) {
      level.brickSystem.columns = Math.min(level.brickSystem.columns + rules.columnIncrement, rules.maxColumns);
    }

    // Update brick types
    level.brickSystem.types = this.getBrickTypesForLevel(levelNumber);

    // Update pattern
    level.brickSystem.pattern = this.getPatternForLevel(levelNumber);

    // Increase difficulty slightly
    level.brickSystem.oneShotPercentage = Math.max(0.5, level.brickSystem.oneShotPercentage - 0.01);

    // Calculate durability using mathematical progression
    const durabilityStep = Math.max(0, Math.floor((levelNumber - rules.durabilityStartLevel) / rules.durabilityIncrement));
    level.brickSystem.maxDurability = Math.min(rules.maxDurability, 1 + durabilityStep);

    // Calculate durability bonus chance with gradual increase
    const bonusChanceProgress = Math.min(1, (levelNumber - 1) / 40); // Normalize to 0-1 over 40 levels
    level.brickSystem.durabilityBonusChance = Math.min(
      rules.maxDurabilityBonusChance,
      rules.baseDurabilityBonusChance + (rules.maxDurabilityBonusChance - rules.baseDurabilityBonusChance) * bonusChanceProgress
    );

    delete level.brickSystem.explosiveRadius;
    // Add special brick properties
    if (levelNumber >= 5 && level.brickSystem.pattern.includes("fortress")) {
      level.brickSystem.explosiveRadius = 80 + (levelNumber - 5) * 5;
    }

    if (levelNumber >= REGENERATION_CONFIG.startLevel && level.brickSystem.types.includes("regenerating")) {
      level.brickSystem.regenerationTime = Math.max(
        REGENERATION_CONFIG.minTime,
        REGENERATION_CONFIG.baseTime - (levelNumber - REGENERATION_CONFIG.startLevel) * REGENERATION_CONFIG.decrementPerLevel
      );
      
      level.brickSystem.regenerationPercentage = Math.min(
        REGENERATION_CONFIG.percentageMax,
        REGENERATION_CONFIG.percentageBase + (levelNumber - REGENERATION_CONFIG.startLevel) * REGENERATION_CONFIG.percentageIncrementPerLevel
      );
    }

    delete level.brickSystem.bossBrickPosition;
    // Boss brick position for certain patterns
    if (level.brickSystem.pattern === "boss_fortress" || level.brickSystem.pattern === "ultimate_fortress") {
      level.brickSystem.bossBrickPosition = {
        row: Math.floor(level.brickSystem.rows / 2),
        column: Math.floor(level.brickSystem.columns / 2)
      };
    }

    // Recalculate brick dimensions
    const dimensions = this.calculateBrickDimensions(level.brickSystem.rows, level.brickSystem.columns);
    level.brickSystem.width = dimensions.width;
    level.brickSystem.height = dimensions.height;
    level.brickSystem.padding = dimensions.padding;
  }

  /**
   * Update game balance for a level
   */
  updateGameBalance(level, levelNumber) {
    const rules = PROGRESSION_RULES.gameBalance;

    // Increase ball speed
    if (levelNumber % rules.speedIncrementFrequency === 0) {
      const increment = levelNumber > rules.lateSpeedAfter ? rules.lateSpeedIncrement : rules.ballSpeedIncrement;
      level.gameBalance.ballSpeed = Math.min(rules.maxBallSpeed,
        Number((level.gameBalance.ballSpeed + increment).toFixed(2)));
    }

    // Increase score multiplier
    if (levelNumber % rules.scoreIncrementFrequency === 0) {
      level.gameBalance.scoreMultiplier = Math.min(
        5.0,
        level.gameBalance.scoreMultiplier + rules.scoreMultiplierIncrement
      );
    }
  }

  /**
   * Update present system for a level
   */
  updatePresentSystem(level, levelNumber) {
    const rules = PROGRESSION_RULES.gameBalance;

    // Decrease spawn probability
    if (levelNumber % rules.presentSpawnDecrementFrequency === 0) {
      level.presentSystem.spawnProbability = Math.max(
        rules.minPresentSpawnProbability,
        level.presentSystem.spawnProbability - rules.presentSpawnDecrement
      );
    }

    // Increase max presents slightly
    level.presentSystem.maxPresents = Math.min(30, level.presentSystem.maxPresents + 1);

    // Adjust rarity modifiers to make good presents slightly rarer over time
    Object.keys(level.presentSystem.rarityModifiers).forEach(present => {
      if (["EXPAND_PADDLE", "SLOW_BALL", "SHIELD"].includes(present)) {
        level.presentSystem.rarityModifiers[present] = Math.max(
          0.3,
          level.presentSystem.rarityModifiers[present] - 0.01
        );
      }
    });

    // Reduce effect durations slightly for higher levels
    if (levelNumber > 5) {
      const durationReduction = (levelNumber - 5) * 200;
      Object.keys(level.presentSystem.effectDurations).forEach(effect => {
        level.presentSystem.effectDurations[effect] = Math.max(
          5000,
          level.presentSystem.effectDurations[effect] - durationReduction
        );
      });
    }
  }

  /**
   * Update energy system for a level
   */
  updateEnergySystem(level, levelNumber) {
    // Make energy consumption slightly harder over time
    level.energySystem.consumptionRateMultiplier = Math.min(
      2.0,
      level.energySystem.consumptionRateMultiplier + 0.02
    );

    // Slightly reduce recovery rate
    level.energySystem.recoveryRateMultiplier = Math.max(
      0.5,
      level.energySystem.recoveryRateMultiplier - 0.01
    );

    // Make thresholds slightly stricter
    level.energySystem.thresholds.speedPenalty = Math.min(
      0.4,
      level.energySystem.thresholds.speedPenalty + 0.005
    );

    level.energySystem.thresholds.consumptionReduction = Math.min(
      0.8,
      level.energySystem.thresholds.consumptionReduction + 0.005
    );
  }

  /**
   * Update visual theme for a level
   */
  updateVisualTheme(level, levelNumber, colorTheme) {
    level.visualTheme.backgroundColor = colorTheme.bg;
    level.visualTheme.themeColor = colorTheme.theme;
    level.visualTheme.specialEffects = this.getSpecialEffectsForLevel(levelNumber);
  }

  /**
   * Generate a description for a level
   */
  generateLevelDescription(levelNumber, difficulty) {
    const descriptions = {
      beginner: "Learn the basics with simple bricks and helpful presents",
      easy: "Mixed brick types introduce strategy",
      medium: "Moving targets and regenerating bricks challenge your skills",
      hard: "Fortress patterns with explosive chain reactions",
      extreme: "Boss level with diamond core and multiple phases",
      procedural_1: "Procedural generation begins with complex patterns",
      procedural_2: "Time pressure mechanics and faster regeneration",
      procedural_3: "Gravity zones affect ball physics",
      procedural_4: "Strategic multi-ball challenges",
      ultimate: "The ultimate challenge with all mechanics combined"
    };

    return descriptions[difficulty] || "Increasing difficulty with new challenges";
  }

  /**
   * Generate all levels
   */
  generateAllLevels() {
    const levels = {};
    let previousLevel = null;

    console.log(`Generating levels 1 to ${this.maxLevel}...`);

    for (let i = 1; i <= this.maxLevel; i++) {
      const level = this.generateLevel(i, previousLevel);
      levels[i] = level;
      previousLevel = level;

      if (i % 10 === 0) {
        console.log(`Generated level ${i}...`);
      }
    }

    return levels;
  }

  /**
   * Save generated levels to JSON file
   */
  saveLevels(levels, filename) {
    const output = {
      "_comment": "Generated level configurations for Jungle Arkanoid game",
      "_version": "2.0.0",
      "_generated": new Date().toISOString(),
      "_generator": "level-generator.js",

      "global": {
        "description": "Global defaults and validation rules",
        "defaults": GLOBAL_DEFAULTS,
        "validation": {
          "maxLevel": this.maxLevel,
          "maxRows": 20,
          "maxColumns": 20,
          "maxBallSpeed": 20.0,
          "maxPresentSpawnRate": 1.0,
          "maxPresents": 50,
          "maxDurability": 10,
          "maxScoreMultiplier": 5.0
        }
      },

      "levels": levels,

      "proceduralTemplate": {
        "description": "Template for generating levels beyond maxLevel",
        "baseLevel": this.maxLevel,
        "progression": {
          "rows": {
            "base": levels[this.maxLevel].brickSystem.rows,
            "increment": 0.05,
            "max": 3
          },
          "columns": {
            "base": levels[this.maxLevel].brickSystem.columns,
            "increment": 1,
            "max": 20
          },
          "ballSpeed": {
            "base": levels[this.maxLevel].gameBalance.ballSpeed,
            "increment": 0.2,
            "max": 15.0
          },
          "maxDurability": {
            "base": levels[this.maxLevel].brickSystem.maxDurability,
            "increment": 0.1,
            "max": 3
          },
          "oneShotPercentage": {
            "base": levels[this.maxLevel].brickSystem.oneShotPercentage,
            "decrement": 0.01,
            "min": 0.50
          },
          "presentSpawnRate": {
            "base": levels[this.maxLevel].presentSystem.spawnProbability,
            "decrement": 0.005,
            "min": 0.05
          },
          "maxPresents": {
            "base": levels[this.maxLevel].presentSystem.maxPresents,
            "increment": 1,
            "max": 50
          },
          "scoreMultiplier": {
            "base": levels[this.maxLevel].gameBalance.scoreMultiplier,
            "increment": 0.1,
            "max": 5.0
          },
          "energyConsumptionMultiplier": {
            "base": levels[this.maxLevel].energySystem.consumptionRateMultiplier,
            "increment": 0.02,
            "max": 2.0
          },
          "effectDurationReduction": {
            "base": 1.0,
            "decrement": 0.02,
            "min": 0.5
          }
        }
      }
    };

    const jsonString = JSON.stringify(output, null, 2);
    const outputPath = path.resolve(CONFIG_DIR, filename);
    fs.writeFileSync(outputPath, jsonString, 'utf8');
    console.log(`Levels saved to ${path.relative(process.cwd(), outputPath)}`);
  }

  /**
   * Save base level configuration (template)
   */
  saveBaseLevel(filename) {
    const output = {
      "_comment": "Base level configuration for Jungle Arkanoid - level-generator.js",
      "_version": "2.0.0",
      "_description": "This file contains only the starting level. All other levels are generated procedurally.",
      "_generator": "level-generator.js",

      "baseLevel": BASE_LEVEL_CONFIG,
      "globalDefaults": GLOBAL_DEFAULTS,
      "progressionRules": PROGRESSION_RULES,
      "colorThemes": COLOR_THEMES
    };

    const jsonString = JSON.stringify(output, null, 2);
    const outputPath = path.resolve(CONFIG_DIR, filename);
    fs.writeFileSync(outputPath, jsonString, 'utf8');
    console.log(`Base level configuration saved to ${path.relative(process.cwd(), outputPath)}`);
  }
}

// Main execution
function main() {
  const generator = new LevelGenerator();

  console.log("🎮 Jungle Arkanoid Level Generator");
  console.log("=====================================");

  // Generate all levels
  const levels = generator.generateAllLevels();

  // Save generated levels
  generator.saveLevels(levels, "level-difficulty.json");

  console.log("\n✅ Level generation complete!");
  console.log(`📁 Generated ${generator.maxLevel} levels`);
  console.log("📄 File created:");
  console.log("   - level-difficulty.json (full level set)");

  // Show some statistics
  console.log("\n📊 Generation Statistics:");
  console.log(`   Level 1 ball speed: ${levels[1].gameBalance.ballSpeed}`);
  console.log(`   Level ${generator.maxLevel} ball speed: ${levels[generator.maxLevel].gameBalance.ballSpeed}`);
  console.log(`   Level 1 bricks: ${levels[1].brickSystem.rows}x${levels[1].brickSystem.columns}`);
  console.log(`   Level ${generator.maxLevel} bricks: ${levels[generator.maxLevel].brickSystem.rows}x${levels[generator.maxLevel].brickSystem.columns}`);
}

// Run the generator
if (require.main === module) {
  main();
}

module.exports = LevelGenerator;
