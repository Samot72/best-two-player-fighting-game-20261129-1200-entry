// Tuning for Sawah Duel: one place for every number the rules use, so a
// balance change never means hunting through the fighter or the world.
export const VIEW = { width: 960, height: 540 };
export const GROUND_Y = 452;
export const ARENA = { left: 56, right: 904 };
export const STEP = 1 / 60;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const JURUS_COST = 50;
export const WALK_SPEED = 235;
export const JUMP_SPEED = 640;
export const GRAVITY = 1850;

export const FIGHTERS = {
  raka: {
    key: 'raka',
    name: 'RAKA',
    title: 'Pendekar Bara',
    body: '#c33d1e',
    dark: '#7e2410',
    trim: '#ffb347',
    skin: '#8a5a3b',
    accent: '#ff6b35',
    width: 62,
    height: 138,
    walk: 235,
    jump: 640,
    jabDamage: 5,
    kickDamage: 9,
    sweepDamage: 7,
    airDamage: 7,
    jurusDamage: 13,
  },
  kirana: {
    key: 'kirana',
    name: 'KIRANA',
    title: 'Penari Badai',
    body: '#0f7d8c',
    dark: '#0a4a56',
    trim: '#7fe7dc',
    skin: '#c98d5f',
    accent: '#2fd4c4',
    width: 54,
    height: 132,
    walk: 258,
    jump: 665,
    jabDamage: 5,
    kickDamage: 8,
    sweepDamage: 7,
    airDamage: 7,
    jurusDamage: 12,
  },
};

// Frames are 1/60 s. startup = frames before the hitbox turns on,
// active = frames the hitbox stays on, recovery = frames before the
// fighter can act again. reach = pixels from the fighter's centre.
export const MOVES = {
  jab:    { startup: 4,  active: 3,  recovery: 8,  reach: 78,  height: 34, hitstun: 11, blockstun: 7,  push: 90,  meter: 10 },
  kick:   { startup: 8,  active: 4,  recovery: 14, reach: 112, height: 30, hitstun: 15, blockstun: 10, push: 170, meter: 10 },
  sweep:  { startup: 12, active: 4,  recovery: 20, reach: 100, height: 20, hitstun: 0,  blockstun: 0,  push: 220, meter: 10, knockdown: true, unblockable: true },
  airKick:{ startup: 3,  active: 8,  recovery: 6,  reach: 96,  height: 30, hitstun: 14, blockstun: 9,  push: 150, meter: 10 },
  jurus:  { startup: 14, active: 2,  recovery: 24, reach: 70,  height: 40, hitstun: 18, blockstun: 12, push: 200, meter: 0 },
};

export const PROJECTILE = { speed: 430, width: 46, height: 30, life: 1.6 };
export const HITSTOP = { light: 4, medium: 6, heavy: 9, ko: 26 };
export const SHAKE = { light: 3, medium: 6, heavy: 10 };
