/**
 * Central configuration for GEODE SHIFT.
 * Keeps visual palette, logical dimensions, and gameplay tuning in one place.
 */

(function (ns) {
  const CONFIG = {
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  MAX_DELTA_SECONDS: 0.05,

  CAVERN_BOUNDS: {
    LEFT: 122,
    RIGHT: 1158,
    TOP: 64,
    BOTTOM: 626,
  },

  PLAYER: {
    WIDTH: 40,
    HEIGHT: 52,
    RADIUS: 22,
    MAX_SPEED: 355,
    MOVE_ACCEL: 2600,
    AIR_ACCEL: 1950,
    GROUND_FRICTION: 2300,
    GRAVITY: 1450,
    MAX_FALL_SPEED: 740,
    JUMP_FORCE: 645,
    COYOTE_TIME: 0.12,
    JUMP_BUFFER: 0.12,
    PULSE_COOLDOWN: 2.0,
    PULSE_RADIUS: 195,
    MAX_INTEGRITY: 3,
  },

  SHARDS: {
    SPAWN_INTERVAL_START: 1.35,
    SPAWN_INTERVAL_MIN: 0.48,
    BASE_SPEED: 115,
    SPEED_PER_DEPTH: 18,
    RADIUS_MIN: 13,
    RADIUS_MAX: 21,
  },

  AMBIENT: {
    MOTE_COUNT: 48,
    BURST_PARTICLES: 14,
  },

  CHAINS: {
    INTERACT_RADIUS: 88,
    REEL_SPEED: 150,
    RELEASE_SPEED: 200,
    SEGMENTS: 18,
  },

  FACETS: [
    {
      id: 'amethyst',
      name: 'Amethyst',
      primary: '#a855f7',
      glow: 'rgba(168, 85, 247, 0.55)',
      core: '#f3e8ff',
    },
    {
      id: 'ember',
      name: 'Ember',
      primary: '#f59e0b',
      glow: 'rgba(245, 158, 11, 0.55)',
      core: '#fef3c7',
    },
    {
      id: 'aether',
      name: 'Aether',
      primary: '#38bdf8',
      glow: 'rgba(56, 189, 248, 0.55)',
      core: '#e0f2fe',
    },
  ],

  PALETTE: {
    BG_INNER: '#171128',
    BG_OUTER: '#06040a',
    RUNE_LINE: 'rgba(212, 166, 90, 0.12)',
    RUNE_RING: 'rgba(168, 85, 247, 0.16)',
    INTEGRITY_FILL: '#e8b966',
    INTEGRITY_EMPTY: 'rgba(255, 255, 255, 0.12)',
  },
};

  const DEPTH_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  ns.CONFIG = CONFIG;
  ns.DEPTH_NUMERALS = DEPTH_NUMERALS;
})((window.GeodeShift = window.GeodeShift || {}));
