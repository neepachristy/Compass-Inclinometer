/**
 * Azimuth Needle Inclinometer - Phase 20 (2/3): Web Audio System
 * Synthesizes original procedural nautical background music and responsive
 * gameplay sound effects via Web Audio API, with autoplay-safe unlock,
 * per-sound throttling, level-aware mood scaling, and localStorage persistence.
 */

const AUDIO_STORAGE_KEY = "azimuth_inclinometer_audio_v1";

const DEFAULT_AUDIO_PREFS = {
  musicEnabled: true,
  sfxEnabled: true,
  musicVolume: 0.45,
  sfxVolume: 0.7,
  masterMuted: false,
};

const audioState = {
  ctx: null,
  masterGain: null,
  musicGain: null,
  sfxGain: null,
  musicFilter: null,
  unlocked: false,
  initialized: false,
  musicTimerId: null,
  stepIndex: 0,
  currentLevelId: 1,
  onRouteScreen: false,
  inTempestEye: false,
  prefs: { ...DEFAULT_AUDIO_PREFS },
  lastSfxAt: {},
};

// Level-aware nautical pentatonic/modal note frequencies (Hz)
const LEVEL_MUSIC_PROFILES = {
  1: { tempoMs: 620, root: 130.81, scale: [261.63, 293.66, 329.63, 392.0, 440.0], cutoff: 950 }, // Calm C major pentatonic
  2: { tempoMs: 540, root: 146.83, scale: [293.66, 329.63, 349.23, 440.0, 493.88], cutoff: 1100 }, // D Dorian adventure
  3: { tempoMs: 480, root: 130.81, scale: [261.63, 311.13, 349.23, 392.0, 466.16], cutoff: 820 }, // C minor storm tension
  4: { tempoMs: 430, root: 146.83, scale: [293.66, 349.23, 392.0, 440.0, 523.25], cutoff: 1150 }, // D minor forked currents
  5: { tempoMs: 380, root: 110.0, scale: [220.0, 261.63, 293.66, 329.63, 392.0], cutoff: 1250 }, // A minor Tempest Crown
};

const SFX_COOLDOWNS_SEC = {
  moveStart: 0.5,
  moveStop: 0.5,
  collision: 0.45,
  tipping: 0.9,
  warning: 1.6,
  target: 0.15,
  friction: 0.15,
  gust: 3.5,
  branch: 0.15,
  victory: 1.0,
  finalVictory: 1.0,
};

/**
 * Validates and clamps saved audio preferences.
 */
function sanitizeAudioPrefs(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_AUDIO_PREFS };
  }
  const clamp01 = (v, fb) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fb;

  return {
    musicEnabled:
      typeof raw.musicEnabled === "boolean"
        ? raw.musicEnabled
        : DEFAULT_AUDIO_PREFS.musicEnabled,
    sfxEnabled:
      typeof raw.sfxEnabled === "boolean"
        ? raw.sfxEnabled
        : DEFAULT_AUDIO_PREFS.sfxEnabled,
    musicVolume: clamp01(raw.musicVolume, DEFAULT_AUDIO_PREFS.musicVolume),
    sfxVolume: clamp01(raw.sfxVolume, DEFAULT_AUDIO_PREFS.sfxVolume),
    masterMuted:
      typeof raw.masterMuted === "boolean"
        ? raw.masterMuted
        : DEFAULT_AUDIO_PREFS.masterMuted,
  };
}

function loadAudioPrefs() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const rawText = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!rawText) {
      audioState.prefs = { ...DEFAULT_AUDIO_PREFS };
      return;
    }
    audioState.prefs = sanitizeAudioPrefs(JSON.parse(rawText));
  } catch (err) {
    audioState.prefs = { ...DEFAULT_AUDIO_PREFS };
  }
}

function saveAudioPrefs() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(audioState.prefs));
  } catch (err) {
    // Ignore storage errors gracefully
  }
}

/**
 * Lazily creates the Web Audio API context and gain routing graph.
 */
function ensureAudioContext() {
  if (audioState.ctx) {
    return audioState.ctx;
  }
  const AudioCtx =
    typeof window !== "undefined" &&
    (window.AudioContext || window.webkitAudioContext);
  if (!AudioCtx) {
    return null;
  }

  const ctx = new AudioCtx();
  const masterGain = ctx.createGain();
  const musicGain = ctx.createGain();
  const sfxGain = ctx.createGain();
  const musicFilter = ctx.createBiquadFilter();

  musicFilter.type = "lowpass";
  musicFilter.frequency.value = 950;
  musicFilter.Q.value = 0.7;

  musicGain.connect(musicFilter);
  musicFilter.connect(masterGain);
  sfxGain.connect(masterGain);
  masterGain.connect(ctx.destination);

  audioState.ctx = ctx;
  audioState.masterGain = masterGain;
  audioState.musicGain = musicGain;
  audioState.sfxGain = sfxGain;
  audioState.musicFilter = musicFilter;

  applyAudioGains();
  return ctx;
}

/**
 * Smoothly applies current volume, mute, and screen/eye gain levels.
 */
function applyAudioGains() {
  if (!audioState.ctx) return;
  const now = audioState.ctx.currentTime;
  const p = audioState.prefs;

  const master = p.masterMuted ? 0 : 1;
  const musicActive = p.musicEnabled && audioState.onRouteScreen;
  const eyeDuck = audioState.inTempestEye ? 0.65 : 1.0;
  const targetMusic = musicActive ? p.musicVolume * 0.34 * eyeDuck : 0;
  const targetSfx = p.sfxEnabled ? p.sfxVolume * 0.65 : 0;

  audioState.masterGain.gain.setTargetAtTime(master, now, 0.04);
  audioState.musicGain.gain.setTargetAtTime(targetMusic, now, 0.12);
  audioState.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.03);
}

/**
 * Unlocks AudioContext on the player's first user gesture.
 */
function unlockAudioOnGesture() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  audioState.unlocked = true;
  applyAudioGains();
  if (audioState.onRouteScreen && audioState.prefs.musicEnabled) {
    startMusicLoop();
  }
}

/**
 * Schedules a single soft nautical note for the background music loop.
 */
function scheduleMusicStep() {
  if (
    !audioState.ctx ||
    !audioState.unlocked ||
    !audioState.onRouteScreen ||
    !audioState.prefs.musicEnabled ||
    audioState.prefs.masterMuted
  ) {
    return;
  }

  const ctx = audioState.ctx;
  if (ctx.state !== "running") return;

  const profile =
    LEVEL_MUSIC_PROFILES[audioState.currentLevelId] || LEVEL_MUSIC_PROFILES[1];
  const now = ctx.currentTime;
  const step = audioState.stepIndex++;

  if (audioState.musicFilter) {
    const cutoff = audioState.inTempestEye ? profile.cutoff * 0.65 : profile.cutoff;
    audioState.musicFilter.frequency.setTargetAtTime(cutoff, now, 0.2);
  }

  // Soft bass drone every 4 steps
  if (step % 4 === 0) {
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = "triangle";
    bassOsc.frequency.setValueAtTime(profile.root, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(0.24, now + 0.08);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
    bassOsc.connect(bassGain);
    bassGain.connect(audioState.musicGain);
    bassOsc.start(now);
    bassOsc.stop(now + 1.5);
  }

  // Gentle melodic arpeggio note
  const pattern = [0, 2, 1, 3, 2, 4, 3, 1];
  const noteIdx = pattern[step % pattern.length];
  const freq = profile.scale[noteIdx % profile.scale.length];

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
  osc.connect(gain);
  gain.connect(audioState.musicGain);
  osc.start(now);
  osc.stop(now + 0.52);
}

function startMusicLoop() {
  if (audioState.musicTimerId !== null) return;
  const profile =
    LEVEL_MUSIC_PROFILES[audioState.currentLevelId] || LEVEL_MUSIC_PROFILES[1];
  audioState.musicTimerId = window.setInterval(scheduleMusicStep, profile.tempoMs);
}

function stopMusicLoop() {
  if (audioState.musicTimerId !== null) {
    window.clearInterval(audioState.musicTimerId);
    audioState.musicTimerId = null;
  }
}

/**
 * Updates audio mood when changing levels or entering/exiting the Tempest Eye.
 */
function setAudioLevelMood(levelId, options) {
  const nextId = Number.isInteger(levelId) ? levelId : 1;
  const levelChanged = audioState.currentLevelId !== nextId;
  audioState.currentLevelId = nextId;
  audioState.inTempestEye = Boolean(options && options.inTempestEye);

  if (levelChanged && audioState.musicTimerId !== null) {
    stopMusicLoop();
    if (audioState.onRouteScreen && audioState.prefs.musicEnabled) {
      startMusicLoop();
    }
  }
  applyAudioGains();
}

/**
 * Switches between Title Screen (silent) and Route Screen (music active if enabled).
 */
function setAudioScreenState(screenName) {
  const onRoute = screenName === "route";
  audioState.onRouteScreen = onRoute;
  if (!onRoute) {
    audioState.inTempestEye = false;
    stopMusicLoop();
  } else if (audioState.unlocked && audioState.prefs.musicEnabled) {
    startMusicLoop();
  }
  applyAudioGains();
}

/**
 * Helper to play a short synthesized tone envelope.
 */
function playTone(freq, endFreq, duration, type, volume, delaySec = 0) {
  const ctx = audioState.ctx;
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
  }
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain);
  gain.connect(audioState.sfxGain);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/**
 * Plays a throttled, settings-aware sound effect by event name.
 *
 * @param {string} type - SFX identifier.
 */
function playAudioSfx(type) {
  if (
    !audioState.unlocked ||
    !audioState.ctx ||
    audioState.ctx.state !== "running" ||
    !audioState.prefs.sfxEnabled ||
    audioState.prefs.masterMuted
  ) {
    return;
  }

  const now = audioState.ctx.currentTime;
  const cooldown = SFX_COOLDOWNS_SEC[type] || 0.15;
  const last = audioState.lastSfxAt[type] || 0;
  if (now - last < cooldown) {
    return;
  }
  audioState.lastSfxAt[type] = now;

  switch (type) {
    case "moveStart":
      playTone(150, 210, 0.14, "sine", 0.16);
      break;
    case "moveStop":
      playTone(190, 120, 0.16, "sine", 0.14);
      break;
    case "collision":
      playTone(115, 55, 0.22, "triangle", 0.35);
      break;
    case "tipping":
      playTone(320, 180, 0.28, "sawtooth", 0.22);
      break;
    case "warning":
      playTone(587.33, 587.33, 0.11, "sine", 0.18);
      break;
    case "target":
      playTone(523.25, 659.25, 0.16, "triangle", 0.28, 0);
      playTone(783.99, 783.99, 0.22, "sine", 0.24, 0.09);
      break;
    case "friction":
      playTone(420, 620, 0.1, "triangle", 0.2);
      break;
    case "gust":
      playTone(190, 260, 0.45, "sine", 0.15);
      break;
    case "branch":
      playTone(392.0, 493.88, 0.1, "triangle", 0.2);
      break;
    case "victory":
      playTone(392.0, 392.0, 0.18, "triangle", 0.26, 0);
      playTone(493.88, 493.88, 0.18, "triangle", 0.26, 0.13);
      playTone(587.33, 587.33, 0.35, "sine", 0.3, 0.26);
      break;
    case "finalVictory":
      playTone(392.0, 392.0, 0.18, "triangle", 0.26, 0);
      playTone(493.88, 493.88, 0.18, "triangle", 0.26, 0.12);
      playTone(587.33, 587.33, 0.2, "triangle", 0.28, 0.24);
      playTone(783.99, 783.99, 0.45, "sine", 0.32, 0.38);
      break;
    default:
      break;
  }
}

/**
 * Initializes audio preferences, gesture unlock listeners, and Audio Settings UI.
 */
function initAudioSystem() {
  if (audioState.initialized) return;
  audioState.initialized = true;
  loadAudioPrefs();

  const onFirstGesture = () => {
    unlockAudioOnGesture();
  };
  window.addEventListener("pointerdown", onFirstGesture, { once: true });
  window.addEventListener("keydown", onFirstGesture, { once: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopMusicLoop();
      if (audioState.ctx && audioState.ctx.state === "running") {
        audioState.ctx.suspend().catch(() => {});
      }
    } else if (audioState.unlocked) {
      if (audioState.ctx && audioState.ctx.state === "suspended") {
        audioState.ctx.resume().catch(() => {});
      }
      if (audioState.onRouteScreen && audioState.prefs.musicEnabled) {
        startMusicLoop();
      }
    }
  });

  const toggleBtn = document.getElementById("audio-toggle-btn");
  const panel = document.getElementById("audio-panel");
  const musicBtn = document.getElementById("audio-music-btn");
  const sfxBtn = document.getElementById("audio-sfx-btn");
  const muteBtn = document.getElementById("audio-mute-btn");
  const musicSlider = document.getElementById("audio-music-vol");
  const sfxSlider = document.getElementById("audio-sfx-vol");

  const syncAudioUI = () => {
    const p = audioState.prefs;
    if (toggleBtn) {
      toggleBtn.textContent = p.masterMuted ? "\uD83D\uDD07" : "\uD83D\uDD0A";
      toggleBtn.classList.toggle("is-muted", p.masterMuted);
    }
    if (musicBtn) {
      musicBtn.textContent = p.musicEnabled ? "ON" : "OFF";
      musicBtn.classList.toggle("is-on", p.musicEnabled);
    }
    if (sfxBtn) {
      sfxBtn.textContent = p.sfxEnabled ? "ON" : "OFF";
      sfxBtn.classList.toggle("is-on", p.sfxEnabled);
    }
    if (muteBtn) {
      muteBtn.textContent = p.masterMuted ? "UNMUTE ALL" : "MUTE ALL";
      muteBtn.classList.toggle("is-muted", p.masterMuted);
    }
    if (musicSlider) musicSlider.value = String(Math.round(p.musicVolume * 100));
    if (sfxSlider) sfxSlider.value = String(Math.round(p.sfxVolume * 100));
  };

  if (toggleBtn && panel) {
    toggleBtn.addEventListener("click", () => {
      unlockAudioOnGesture();
      panel.classList.toggle("is-hidden");
    });
  }
  if (musicBtn) {
    musicBtn.addEventListener("click", () => {
      unlockAudioOnGesture();
      audioState.prefs.musicEnabled = !audioState.prefs.musicEnabled;
      if (audioState.prefs.musicEnabled && audioState.onRouteScreen) {
        startMusicLoop();
      } else {
        stopMusicLoop();
      }
      applyAudioGains();
      saveAudioPrefs();
      syncAudioUI();
    });
  }
  if (sfxBtn) {
    sfxBtn.addEventListener("click", () => {
      unlockAudioOnGesture();
      audioState.prefs.sfxEnabled = !audioState.prefs.sfxEnabled;
      applyAudioGains();
      saveAudioPrefs();
      syncAudioUI();
    });
  }
  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      unlockAudioOnGesture();
      audioState.prefs.masterMuted = !audioState.prefs.masterMuted;
      applyAudioGains();
      saveAudioPrefs();
      syncAudioUI();
    });
  }
  if (musicSlider) {
    musicSlider.addEventListener("input", () => {
      unlockAudioOnGesture();
      audioState.prefs.musicVolume = Math.max(0, Math.min(1, Number(musicSlider.value) / 100));
      applyAudioGains();
      saveAudioPrefs();
    });
  }
  if (sfxSlider) {
    sfxSlider.addEventListener("input", () => {
      unlockAudioOnGesture();
      audioState.prefs.sfxVolume = Math.max(0, Math.min(1, Number(sfxSlider.value) / 100));
      applyAudioGains();
      saveAudioPrefs();
    });
  }

  syncAudioUI();
}
