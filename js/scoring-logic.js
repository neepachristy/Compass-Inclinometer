/**
 * Azimuth Needle Inclinometer - Phase 12 (2/3): Scoring Logic
 * Implements timer updates, stable-movement point accumulation, combo streaks,
 * edge-detected mistake penalties, 3-star evaluation, and completion bonus.
 */

/**
 * Evaluates a 1–3 star rating using elapsed time, average stability, and mistakes.
 *
 * @returns {number} Star count (1 to 3).
 */
function evaluateStarRating() {
  const levelCfg =
    typeof getActiveLevelConfig === "function" ? getActiveLevelConfig() : null;
  const cfg =
    levelCfg && levelCfg.starThresholds
      ? levelCfg.starThresholds
      : SCORING_CONFIG.starThresholds;
  const time = scoringState.elapsedRunTime;
  const avgStab = scoringState.averageStability;
  const mistakes = scoringState.mistakes;

  if (
    time <= cfg.threeStarMaxTime &&
    avgStab >= cfg.threeStarMinStability &&
    mistakes <= cfg.threeStarMaxMistakes
  ) {
    return 3;
  }

  if (
    time <= cfg.twoStarMaxTime &&
    avgStab >= cfg.twoStarMinStability &&
    mistakes <= cfg.twoStarMaxMistakes
  ) {
    return 2;
  }

  return 1;
}

/**
 * Applies a single mistake penalty and resets the combo multiplier.
 *
 * @param {string} reasonText - Short label explaining the mistake.
 */
function registerMistakePenalty(reasonText) {
  scoringState.mistakes += 1;
  scoringState.stableMoveStreak = 0;
  scoringState.comboMultiplier = 1;
  scoringState.scoreAccumulator = 0;
  scoringState.score = Math.max(
    0,
    scoringState.score - SCORING_CONFIG.mistakePenaltyPoints
  );
  triggerScoringFeedback(
    `${reasonText} (-${SCORING_CONFIG.mistakePenaltyPoints})`,
    "#f87171"
  );
  if (typeof playAudioSfx === "function") {
    playAudioSfx("collision");
  }
}

/**
 * Updates elapsed time, stable-movement points, combo streaks, mistake penalties,
 * star rating, and route completion using deltaTime.
 *
 * @param {number} deltaTime - Elapsed frame time in seconds.
 * @param {Object} load - Current loadState.
 * @param {Object} balance - Current balanceState.
 * @param {Object} collision - Current collisionState.
 * @param {Object} tipping - Current tippingState.
 */
function updateScoring(deltaTime, load, balance, collision, tipping) {
  if (!scoringState.runActive || scoringState.runFinished) {
    return;
  }

  const safeDelta = Number.isFinite(deltaTime) && deltaTime > 0 ? deltaTime : 0;
  if (safeDelta <= 0) {
    return;
  }

  // Decay temporary HUD feedback timer
  if (scoringState.feedbackTimer > 0) {
    scoringState.feedbackTimer = Math.max(0, scoringState.feedbackTimer - safeDelta);
  }

  // 1. Advance run timer
  scoringState.elapsedRunTime += safeDelta;

  // 2. Track running average stability
  const stability =
    balance && Number.isFinite(balance.stabilityPercent)
      ? balance.stabilityPercent
      : 100;
  scoringState.stabilitySampleSum += stability;
  scoringState.stabilitySampleCount += 1;
  scoringState.averageStability = Math.round(
    scoringState.stabilitySampleSum / scoringState.stabilitySampleCount
  );

  // 3. Edge-detected mistake penalties (never penalize repeatedly per frame)
  const isColliding = Boolean(collision && collision.isColliding);
  const isTipped = Boolean(tipping && tipping.tipState === "tipped");

  if (isColliding && !scoringState.wasColliding) {
    registerMistakePenalty("BOUNDARY HIT");
  } else if (isTipped && !scoringState.wasTipped) {
    registerMistakePenalty("CARGO TIPPED");
  }

  scoringState.wasColliding = isColliding;
  scoringState.wasTipped = isTipped;

  // 4. Award points & build combo only during controlled, stable cargo movement
  const isMoving = Boolean(load && load.status === "MOVING");
  const isStable = Boolean(balance && balance.balanceStatus === "STABLE");
  const isUpright = !isColliding && (!tipping || tipping.tipState === "stable");

  if (isMoving && isStable && isUpright) {
    scoringState.stableMoveStreak += safeDelta;

    const newCombo = Math.min(
      SCORING_CONFIG.maxComboMultiplier,
      1 + Math.floor(scoringState.stableMoveStreak / SCORING_CONFIG.comboStepSeconds)
    );
    if (newCombo > scoringState.comboMultiplier) {
      scoringState.comboMultiplier = newCombo;
      if (newCombo > scoringState.maxComboReached) {
        scoringState.maxComboReached = newCombo;
      }
      triggerScoringFeedback(`COMBO x${newCombo}!`, "#fde047");
    }

    const earned =
      SCORING_CONFIG.basePointsPerSecond *
      scoringState.comboMultiplier *
      safeDelta;
    scoringState.scoreAccumulator += earned;
    if (scoringState.scoreAccumulator >= 1) {
      const wholePoints = Math.floor(scoringState.scoreAccumulator);
      scoringState.score += wholePoints;
      scoringState.scoreAccumulator -= wholePoints;
    }
  } else if (!isStable || isColliding || (tipping && tipping.tipState !== "stable")) {
    // Unstable or warning state gently breaks the active combo streak
    scoringState.stableMoveStreak = 0;
    if (scoringState.comboMultiplier > 1) {
      scoringState.comboMultiplier = 1;
    }
  }

  // 5. Update projected star rating
  scoringState.stars = evaluateStarRating();

  // 6. Detect route completion at FINISH (only if level target is reached)
  if (
    load &&
    Number.isFinite(load.progress) &&
    load.progress >= SCORING_CONFIG.finishProgressThreshold &&
    !isTipped
  ) {
    const targetSatisfied =
      typeof levelState === "undefined" || Boolean(levelState.targetReached);

    if (!targetSatisfied) {
      if (typeof levelState !== "undefined") {
        levelState.finishBlockedMessageTimer = 2.0;
      }
      return;
    }

    scoringState.runFinished = true;
    scoringState.runActive = false;
    scoringState.score += SCORING_CONFIG.routeCompletionBonus;
    scoringState.stars = evaluateStarRating();

    const completedCfg =
      typeof getActiveLevelConfig === "function" ? getActiveLevelConfig() : null;
    if (
      typeof markLevelCompleted === "function" &&
      completedCfg &&
      Number.isInteger(completedCfg.id)
    ) {
      markLevelCompleted(completedCfg.id);
    }

    if (typeof playAudioSfx === "function") {
      playAudioSfx(
        completedCfg && completedCfg.id === 5 ? "finalVictory" : "victory"
      );
    }

    triggerScoringFeedback(
      `ROUTE COMPLETE +${SCORING_CONFIG.routeCompletionBonus}`,
      "#34d399"
    );
  }
}
