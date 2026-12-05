(function (ns) {
  const { LEVELS } = ns;

  const STORAGE_KEY = 'geode_shift_progress_v1';

  /**
   * Tracks unlocked levels, completed levels, and best scores,
   * persisting progress to localStorage with safe fallback.
   */
  class ProgressTracker {
  constructor() {
    this.unlockedLevel = 0;
    this.completedLevels = new Array(LEVELS.length).fill(false);
    this.bestScores = new Array(LEVELS.length).fill(0);
    this._load();
  }

  _load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.unlockedLevel === 'number') {
        this.unlockedLevel = Math.max(
          0,
          Math.min(LEVELS.length - 1, parsed.unlockedLevel)
        );
      }
      if (Array.isArray(parsed.completedLevels)) {
        for (let i = 0; i < LEVELS.length; i++) {
          this.completedLevels[i] = Boolean(parsed.completedLevels[i]);
        }
      }
      if (Array.isArray(parsed.bestScores)) {
        for (let i = 0; i < LEVELS.length; i++) {
          this.bestScores[i] = Number(parsed.bestScores[i]) || 0;
        }
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  _save() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          unlockedLevel: this.unlockedLevel,
          completedLevels: this.completedLevels,
          bestScores: this.bestScores,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  isUnlocked(index) {
    return index >= 0 && index <= this.unlockedLevel;
  }

  isCompleted(index) {
    return Boolean(this.completedLevels[index]);
  }

  /**
   * Mark a level completed, unlock the next level, and update best score.
   * @param {number} index
   * @param {number} totalScore
   */
  markCompleted(index, totalScore) {
    if (index < 0 || index >= LEVELS.length) return;
    this.completedLevels[index] = true;
    if (totalScore > this.bestScores[index]) {
      this.bestScores[index] = totalScore;
    }
    if (index + 1 < LEVELS.length) {
      this.unlockedLevel = Math.max(this.unlockedLevel, index + 1);
    }
    this._save();
  }

  getSummary() {
    return LEVELS.map((lvl, idx) => ({
      index: idx,
      numeral: lvl.numeral,
      name: lvl.name,
      unlocked: this.isUnlocked(idx),
      completed: this.isCompleted(idx),
      bestScore: this.bestScores[idx],
    }));
  }
}

  ns.ProgressTracker = ProgressTracker;
})((window.GeodeShift = window.GeodeShift || {}));
