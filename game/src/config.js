// Ember Coast Soccer — shared constants: pitch geometry, teams, match length.
// Every number here is a design choice for a fast, readable 5-a-side match.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch rectangle, in canvas pixels. Stands and the scoreboard live outside it.
export const PITCH = {
  x: 120,
  y: 96,
  w: 1040,
  h: 528,
  line: '#e8f5e9',
  stripeA: '#3d9e4d',
  stripeB: '#358f45',
};

export const GOAL = {
  depth: 26,
  halfHeight: 62, // half the mouth height, in pitch pixels
};

// A full match lasts three real minutes; the clock shows it as a 90-minute game.
export const MATCH_SECONDS = 180;
export const MATCH_MINUTES = 90;

// How fast things move, in pitch pixels per second.
export const SPEEDS = {
  walk: 175,
  sprint: 268,
  tired: 132,
  ballPass: 560,
  ballShot: 760,
  ballDribble: 0.94, // ball keeps this share of the carrier's speed
};

export const STAMINA = {
  max: 100,
  sprintDrain: 26, // per second while sprinting
  regen: 15, // per second while not sprinting
  tiredBelow: 22, // under this, a player is gassed and slow
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Coast United',
    short: 'ECU',
    shirt: '#e8590c',
    shorts: '#343a40',
    socks: '#e8590c',
    skin: '#f2c89b',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Tidepool Athletic',
    short: 'TID',
    shirt: '#0b7285',
    shorts: '#f8f9fa',
    socks: '#0b7285',
    skin: '#8d5a2b',
    attackDir: -1, // attacks the left-hand goal
  },
};

// The five roles on each side: one keeper and four outfielders in a diamond.
export const FORMATION = [
  { role: 'GK', hx: 0.03, hy: 0.5 },
  { role: 'DF', hx: 0.24, hy: 0.28 },
  { role: 'DF', hx: 0.24, hy: 0.72 },
  { role: 'MF', hx: 0.48, hy: 0.5 },
  { role: 'FW', hx: 0.68, hy: 0.5 },
];

export const BALL_R = 9;

// Staged scenes for screenshots (?scene=cover|pass|shot|goal). The game still
// plays normally with no query parameter; a scene only freezes a composed moment.
export const SCENES = ['cover', 'pass', 'shot', 'goal'];
