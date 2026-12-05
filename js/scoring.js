/**
 * Azimuth Needle Inclinometer - Phase 12 (1/3): Scoring Foundation
 * Defines SCORING_CONFIG, shared scoringState, and run lifecycle helpers
 * reused by scoring-logic.js and scoring-renderer.js.
 */

// Configurable scoring & 3-star performance thresholds
const SCORING_CONFIG = {
  basePointsPerSecond: 30,
  comboStepSeconds: 3.0,
  maxComboMultiplier: 5,
  mistakePenaltyPoints: 50,
  routeCompletionBonus: 250,
  finishProgressThreshold: 0.995,
  starThresholds: {
    threeStarMaxTime: 45,
    threeStarMinStability: 80,
    threeStarMaxMistakes: 0,
    twoStarMaxTime: 75,
    twoStarMinStability: 60,
    twoStarMaxMistakes: 2,
  },
};

// Shared scoring & timer state
const scoringState = {
  score: 0,
  scoreAccumulator: 0,
  elapsedRunTime: 0,
  runActive: false,
  runFinished: false,
  comboMultiplier: 1,
  maxComboReached: 1,
  stableMoveStreak: 0,
  mistakes: 0,
  wasColliding: false,
  wasTipped: false,
  stabilitySampleSum: 0,
  stabilitySampleCount: 0,
  averageStability: 100,
  stars: 3,
  feedbackText: "",
  feedbackColor: "#67e8f9",
  feedbackTimer: 0,
};

/**
 * Resets all scoring, timer, combo, and star values for a fresh route run.
 */
function initScoring() {
  scoringState.score = 0;
  scoringState.scoreAccumulator = 0;
  scoringState.elapsedRunTime = 0;
  scoringState.runActive = false;
  scoringState.runFinished = false;
  scoringState.comboMultiplier = 1;
  scoringState.maxComboReached = 1;
  scoringState.stableMoveStreak = 0;
  scoringState.mistakes = 0;
  scoringState.wasColliding = false;
  scoringState.wasTipped = false;
  scoringState.stabilitySampleSum = 0;
  scoringState.stabilitySampleCount = 0;
  scoringState.averageStability = 100;
  scoringState.stars = 3;
  scoringState.feedbackText = "";
  scoringState.feedbackColor = "#67e8f9";
  scoringState.feedbackTimer = 0;
}

/**
 * Starts the route run timer and scoring tracking.
 */
function startScoringRun() {
  initScoring();
  scoringState.runActive = true;
}

/**
 * Stops the route run timer (e.g., when leaving the Route Screen).
 */
function stopScoringRun() {
  scoringState.runActive = false;
}

/**
 * Triggers a temporary HUD feedback message for points, combos, or penalties.
 */
function triggerScoringFeedback(text, color) {
  scoringState.feedbackText = text;
  scoringState.feedbackColor = color;
  scoringState.feedbackTimer = 1.6;
}
