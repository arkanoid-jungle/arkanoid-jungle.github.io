# Quick Tuning Guide

Fast reference for common game balance adjustments in `level-generator-config.json`.

## 🎯 Common Adjustments

### Make Regenerating Bricks Slower/Faster

**Location:** `regeneration` section

```json
"regeneration": {
  "baseTime": 6667,            // ⬆️ Increase = slower regeneration
  "minTime": 3333,             // ⬆️ Increase = slower at high levels
  "decrementPerLevel": 167,    // ⬇️ Decrease = slower progression
  "percentageBase": 0.40,      // ⬇️ Decrease = fewer bricks regenerate
  "percentageMax": 0.60,       // ⬇️ Decrease = fewer at high levels
  "percentageIncrementPerLevel": 0.01  // ⬇️ Decrease = slower increase
}
```

**Note:** Actual time is multiplied by 3 in game code.

**How Percentage Works:**
- When a regenerating brick is destroyed, it has X% chance to regenerate
- Level 6: 40% of destroyed bricks will regenerate
- Level 26+: 60% of destroyed bricks will regenerate
- Example: 15 bricks destroyed → only 6-9 will regenerate (manageable!)

**Examples:**
- **Much Slower:** `baseTime: 10000, minTime: 5000, percentageBase: 0.30`
- **Much Faster:** `baseTime: 4000, minTime: 2000, percentageBase: 0.50, percentageMax: 0.80`

---

### Adjust Game Difficulty Curve

**Location:** `progression.gameBalance`

After `lateSpeedAfter` (20), the increment switches to `lateSpeedIncrement` (0.07).

```json
"gameBalance": {
  "ballSpeedIncrement": 0.10,  // ⬇️ Decrease = easier progression
  "maxBallSpeed": 12.0,        // ⬇️ Decrease = easier endgame
  "presentSpawnDecrement": 0.02 // ⬇️ Decrease = more power-ups
}
```

**Presets:**
- **Easy Mode:** `ballSpeedIncrement: 0.10, maxBallSpeed: 10.0`
- **Hard Mode:** `ballSpeedIncrement: 0.20, maxBallSpeed: 15.0`

---

### Change Starting Difficulty

**Location:** `baseLevel.gameBalance`

```json
"gameBalance": {
  "ballSpeed": 4.5,        // ⬇️ Decrease = easier start
  "scoreMultiplier": 1.0,
  "lives": 3               // ⬆️ Increase = more forgiving
}
```

---

### Adjust Power-Up Frequency

**Location:** `baseLevel.presentSystem`

```json
"presentSystem": {
  "spawnProbability": 0.30,  // ⬆️ Increase = more power-ups
  "maxPresents": 3           // ⬆️ Increase = more simultaneous
}
```

**And:** `progression.gameBalance`

```json
"presentSpawnDecrementFrequency": 3  // ⬆️ Increase = stays high longer
```

---

### Change Grid Size Progression

**Location:** `progression.bricks`

```json
"bricks": {
  "rowIncrementFrequency": 2,    // ⬆️ Increase = slower growth
  "columnIncrementFrequency": 3, // ⬆️ Increase = slower growth
  "maxRows": 20,                 // ⬇️ Decrease = smaller endgame
  "maxColumns": 20
}
```

---

### Unlock Special Bricks Earlier/Later

**Location:** `progression.bricks`

```json
"bricks": {
  "unlockMetalAt": 2,        // ⬇️ Decrease = earlier unlock
  "unlockGoldAt": 4,
  "unlockExplosiveAt": 5,
  "unlockRegeneratingAt": 6,
  "unlockDiamondAt": 10
}
```

---

### Adjust Brick Durability

**Location:** `progression.bricks`

```json
"bricks": {
  "durabilityStartLevel": 3,     // ⬆️ Increase = delay tough bricks
  "durabilityIncrement": 7,      // ⬆️ Increase = slower progression
  "maxDurability": 5,            // ⬇️ Decrease = easier endgame
  "maxDurabilityBonusChance": 0.6 // ⬇️ Decrease = fewer bonus bricks
}
```

---

## 🔧 After Making Changes

1. **Save** `level-generator-config.json`
2. **Regenerate levels:**
   ```bash
   bun config/level-generator.js
   ```
3. **Reload game** in browser

---

## 📊 Difficulty Presets

### Casual Mode
```json
"baseLevel.gameBalance.ballSpeed": 3.0,
"baseLevel.presentSystem.spawnProbability": 0.40,
"progression.gameBalance.ballSpeedIncrement": 0.10,
"progression.gameBalance.maxBallSpeed": 10.0,
"regeneration.baseTime": 5000
```

### Normal Mode (Default)
```json
"baseLevel.gameBalance.ballSpeed": 4.5,
"baseLevel.presentSystem.spawnProbability": 0.30,
"progression.gameBalance.ballSpeedIncrement": 0.10,
"progression.gameBalance.maxBallSpeed": 12.0,
"regeneration.baseTime": 3333
```

### Expert Mode
```json
"baseLevel.gameBalance.ballSpeed": 4.0,
"baseLevel.presentSystem.spawnProbability": 0.20,
"progression.gameBalance.ballSpeedIncrement": 0.20,
"progression.gameBalance.maxBallSpeed": 15.0,
"regeneration.baseTime": 2000
```

---

## ⚠️ Important Notes

- **Regeneration Time:** Multiplied by 3 in `Brick.js`
- **Ball Speed:** Capped at `maxBallSpeed`
- **Grid Size:** Capped at `maxRows` × `maxColumns`
- **Present Spawn:** Minimum is `minPresentSpawnProbability` (0.05)

---

## 🐛 Troubleshooting

**Bricks regenerate instantly:**
- Check `regeneration.minTime` isn't too low
- Remember: actual time = config value × 3

**Game too easy/hard:**
- Adjust `ballSpeedIncrement` first (biggest impact)
- Then tweak `presentSpawnProbability`
- Finally adjust `durabilityStartLevel`

**Levels don't change:**
- Run `bun config/level-generator.js` after config changes
- Check console for errors
- Verify JSON syntax is valid

---

## 📖 Full Documentation

See `LEVEL_GENERATOR_CONFIG.md` for complete parameter reference.
