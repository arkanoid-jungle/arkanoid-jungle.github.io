# Level Generator Configuration Guide

This document explains the structure and purpose of `level-generator-config.json`.

## Overview

The level generator configuration file centralizes all tunable parameters for procedural level generation. This makes it easy to adjust game balance without modifying code.

## Configuration Sections

### 1. Base Level (`baseLevel`)

Defines the starting template for Level 1. All subsequent levels build upon this foundation.

**Key Parameters:**
- `brickSystem.rows/columns`: Initial grid size (4x8)
- `brickSystem.oneShotPercentage`: Ratio of 1-hit bricks (0.90 = 90%)
- `presentSystem.spawnProbability`: Chance of power-up drop (0.30 = 30%)
- `gameBalance.ballSpeed`: Starting ball speed (4.5 canvas pixels per step)

### 2. Progression Rules (`progression`)

Controls how difficulty scales across levels.

#### Brick Progression (`progression.bricks`)
- `rowIncrement/columnIncrement`: Grid growth per level
- `rowIncrementFrequency`: Add row every N levels (default: 2)
- `columnIncrementFrequency`: Add column every N levels (default: 3)
- `maxRows/maxColumns`: Maximum grid size (20x20)
- `durabilityStartLevel`: When 2-hit bricks appear (level 3)
- `durabilityIncrement`: Levels between durability increases (7)
- `unlockMetalAt/unlockGoldAt/etc.`: When special brick types unlock

#### Game Balance (`progression.gameBalance`)
- `ballSpeedIncrement`: Speed increase per level (0.10 through level 20, then 0.07 from `lateSpeedIncrement`)
- `speedIncrementFrequency`: How often speed increases (every level)
- `maxBallSpeed`: Speed cap (12.0)
- `presentSpawnDecrement`: Reduce power-up chance by this amount (0.02)
- `presentSpawnDecrementFrequency`: Every N levels (3)

#### Patterns (`progression.patterns`)
Array defining which brick pattern unlocks at each level:
- Level 1: `solid` - Simple grid
- Level 2: `checkerboard` - Alternating pattern
- Level 3: `moving_rows` - Dynamic bricks
- Level 4: `fortress` - Defensive layout
- Level 5+: Advanced patterns

#### Special Effects (`progression.specialEffects`)
Array of gameplay modifiers that unlock at specific levels:
- Level 3: Row movement, regenerating bricks
- Level 4: Explosive chains, reinforced corners
- Level 5+: Boss bricks, time pressure, gravity zones

### 3. Regeneration Config (`regeneration`)

Controls how regenerating bricks behave using a percentage-based system.

**Parameters:**
- `baseTime`: Starting regeneration time in ms (6667)
- `minTime`: Minimum regeneration time (3333)
- `decrementPerLevel`: Time reduction per level (167)
- `startLevel`: When regenerating bricks first appear (6)
- `percentageBase`: Starting percentage of bricks that can regenerate (0.40 = 40%)
- `percentageMax`: Maximum percentage that can regenerate (0.60 = 60%)
- `percentageIncrementPerLevel`: Percentage increase per level (0.01 = 1%)

**How it works:**
When a regenerating brick is destroyed, the game randomly determines if it can regenerate based on the level's percentage. For example:
- Level 6: 40% of destroyed regenerating bricks will regenerate
- Level 26: 60% of destroyed regenerating bricks will regenerate
- If 15 regenerating bricks are destroyed, only 6-9 will actually regenerate

**Formula:**
```
regenerationTime = max(minTime, baseTime - (level - startLevel) * decrementPerLevel) × 3
regenerationPercentage = min(percentageMax, percentageBase + (level - startLevel) * percentageIncrementPerLevel)
```

**Note:** The actual regeneration time is multiplied by 3 in `Brick.js` to slow down recovery.

**Example:**
- Level 6: 40% regenerate in 20 seconds
- Level 15: 49% regenerate in 15.5 seconds
- Level 26+: 60% regenerate in 10 seconds

### 4. Color Themes (`colorThemes`)

Visual themes that change as player progresses.

Each theme defines:
- `level`: When this theme activates
- `bg`: Background color (hex)
- `theme`: Accent color (hex)
- `difficulty`: Difficulty label shown to player

Themes progress from green jungle (levels 1-5) to purple/pink (6-9) to red ultimate (10+).

### 5. Global Defaults (`globalDefaults`)

System-wide constants that don't change per level.

#### Present System
- `spawnDelay`: Delay before power-up spawns (800ms)
- `maxPresentsBase`: Base max simultaneous power-ups (3)
- `durationRefreshEnabled`: Whether collecting same power-up extends duration

#### Brick System
- `durabilityBonusChance`: Chance for extra durability (0.3 = 30%)
- `maxDurabilityBonus`: Maximum bonus hits (+2)
- `specialBrickBonusMultiplier`: Extra points for special bricks (50)

#### Energy System
- `baseConsumptionRate`: Energy drain per movement (0.08)
- `maxRecoveryRate`: Energy recovery rate (0.12)
- `speedPenaltyThreshold`: Energy level where speed penalty starts (0.30)
- `speedPenaltyAmount`: Speed reduction when tired (0.50 = 50%)

#### Game Balance
- `baseBallSpeed`: Default ball speed (4.0)
- `paddleBaseWidth`: Starting paddle width (120px)
- `paddleExpansionFactor`: Size increase from power-up (1.4x)
- `baseLives`: Starting lives (3)

## Tuning Tips

### Making the Game Easier
- Increase `baseLevel.presentSystem.spawnProbability` (more power-ups)
- Decrease `progression.gameBalance.ballSpeedIncrement` (slower progression)
- Increase `progression.gameBalance.presentSpawnDecrementFrequency` (power-ups stay common longer)
- Increase `regeneration.baseTime` and `regeneration.minTime` (slower brick recovery)

### Making the Game Harder
- Decrease `baseLevel.brickSystem.oneShotPercentage` (more multi-hit bricks)
- Increase `progression.gameBalance.ballSpeedIncrement` (faster ball sooner)
- Decrease `progression.bricks.durabilityIncrement` (tougher bricks appear sooner)
- Decrease `regeneration.minTime` (bricks regenerate faster)

### Adjusting Level Length
- Change `progression.bricks.rowIncrementFrequency` (more/fewer rows)
- Change `progression.bricks.columnIncrementFrequency` (more/fewer columns)
- Adjust `progression.bricks.maxRows/maxColumns` (grid size cap)

## File Location

`/config/level-generator-config.json`

## Usage

The level generator script (`level-generator.js`) automatically loads this configuration on startup. After modifying values, regenerate levels by running:

```bash
bun config/level-generator.js
```

This will update `config/level-difficulty.json` with new procedurally generated levels.
