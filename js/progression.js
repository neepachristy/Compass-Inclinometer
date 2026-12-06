/**
 * Azimuth Needle Inclinometer - Phase 20 (1/3): Sequential Level Progression
 * Manages sequential level unlocking (1 -> 2 -> 3 -> 4 -> 5), localStorage
 * persistence under a dedicated key, safe fallback on invalid data, and replay safety.
 */

const PROGRESSION_STORAGE_KEY = "azimuth_inclinometer_progress_v1";
const TOTAL_GAME_LEVELS = 5;

const progressionState = {
  highestUnlockedLevel: 1,
  completedLevels: [],
  gameCompleted: false,
};

/**
 * Validates and normalizes saved progression data, falling back safely to Level 1.
 *
 * @param {*} raw - Parsed JSON value from localStorage.
 * @returns {{highestUnlockedLevel: number, completedLevels: number[], gameCompleted: boolean}}
 */
function sanitizeProgressionData(raw) {
  if (!raw || typeof raw !== "object") {
    return {
      highestUnlockedLevel: 1,
      completedLevels: [],
      gameCompleted: false,
    };
  }

  const completedSet = new Set();
  if (Array.isArray(raw.completedLevels)) {
    for (let i = 0; i < raw.completedLevels.length; i++) {
      const id = Number(raw.completedLevels[i]);
      if (Number.isInteger(id) && id >= 1 && id <= TOTAL_GAME_LEVELS) {
        completedSet.add(id);
      }
    }
  }

  // Derive minimum unlocked level from sequential completions (Level 1 always unlocked)
  let derivedHighest = 1;
  for (let lvl = 1; lvl < TOTAL_GAME_LEVELS; lvl++) {
    if (completedSet.has(lvl)) {
      derivedHighest = Math.max(derivedHighest, lvl + 1);
    } else {
      break;
    }
  }

  const rawHighest = Number(raw.highestUnlockedLevel);
  const clampedHighest = Number.isInteger(rawHighest)
    ? Math.max(1, Math.min(TOTAL_GAME_LEVELS, rawHighest))
    : 1;

  const highestUnlockedLevel = Math.max(derivedHighest, clampedHighest);
  const completedLevels = Array.from(completedSet).sort((a, b) => a - b);
  const gameCompleted =
    completedSet.has(TOTAL_GAME_LEVELS) || raw.gameCompleted === true;

  return {
    highestUnlockedLevel,
    completedLevels,
    gameCompleted,
  };
}

/**
 * Loads player progression from localStorage using the dedicated storage key.
 */
function loadProgression() {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }
    const rawText = window.localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!rawText) {
      const fallback = sanitizeProgressionData(null);
      progressionState.highestUnlockedLevel = fallback.highestUnlockedLevel;
      progressionState.completedLevels = fallback.completedLevels;
      progressionState.gameCompleted = fallback.gameCompleted;
      return;
    }
    const parsed = JSON.parse(rawText);
    const clean = sanitizeProgressionData(parsed);
    progressionState.highestUnlockedLevel = clean.highestUnlockedLevel;
    progressionState.completedLevels = clean.completedLevels;
    progressionState.gameCompleted = clean.gameCompleted;
  } catch (err) {
    const fallback = sanitizeProgressionData(null);
    progressionState.highestUnlockedLevel = fallback.highestUnlockedLevel;
    progressionState.completedLevels = fallback.completedLevels;
    progressionState.gameCompleted = fallback.gameCompleted;
  }
}

/**
 * Persists current progression state to localStorage without touching other keys.
 */
function saveProgression() {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(
      PROGRESSION_STORAGE_KEY,
      JSON.stringify({
        highestUnlockedLevel: progressionState.highestUnlockedLevel,
        completedLevels: progressionState.completedLevels,
        gameCompleted: progressionState.gameCompleted,
      })
    );
  } catch (err) {
    // Ignore storage quota / privacy mode errors gracefully
  }
}

/**
 * Initializes the progression system from saved localStorage state.
 */
function initProgression() {
  loadProgression();
}

/**
 * Returns true when the given level ID is currently unlocked for play.
 *
 * @param {number} levelId - Level ID (1..5).
 * @returns {boolean}
 */
function isLevelUnlocked(levelId) {
  return (
    Number.isInteger(levelId) &&
    levelId >= 1 &&
    levelId <= progressionState.highestUnlockedLevel
  );
}

/**
 * Returns true when the given level ID has been successfully completed.
 *
 * @param {number} levelId - Level ID (1..5).
 * @returns {boolean}
 */
function isLevelCompleted(levelId) {
  return progressionState.completedLevels.includes(levelId);
}

/**
 * Records a genuine successful level completion, unlocks the next sequential
 * level (preserving any later unlocked levels), and persists to localStorage.
 *
 * @param {number} levelId - Completed level ID (1..5).
 */
function markLevelCompleted(levelId) {
  if (
    !Number.isInteger(levelId) ||
    levelId < 1 ||
    levelId > TOTAL_GAME_LEVELS
  ) {
    return;
  }

  if (!progressionState.completedLevels.includes(levelId)) {
    progressionState.completedLevels.push(levelId);
    progressionState.completedLevels.sort((a, b) => a - b);
  }

  if (levelId < TOTAL_GAME_LEVELS) {
    progressionState.highestUnlockedLevel = Math.max(
      progressionState.highestUnlockedLevel,
      levelId + 1
    );
  } else {
    progressionState.highestUnlockedLevel = TOTAL_GAME_LEVELS;
    progressionState.gameCompleted = true;
  }

  saveProgression();
}
