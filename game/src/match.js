// Ember Coast Soccer — the match itself: the clock, the score, kickoffs,
// goals, the full-time whistle, and the states in between.

import { MATCH_SECONDS, MATCH_MINUTES, PITCH, TEAMS } from './config.js';

export const PHASE = {
  TITLE: 'title', // press Enter / click to kick off
  PLAY: 'play',
  GOAL: 'goal', // celebration freeze after a goal
  FULLTIME: 'fulltime',
};

export class Match {
  constructor(ball, teams, crowd, sounds) {
    this.ball = ball;
    this.teams = teams;
    this.crowd = crowd;
    this.sounds = sounds;
    this.phase = PHASE.TITLE;
    this.score = { home: 0, away: 0 };
    this.elapsed = 0; // real seconds of play
    this.phaseT = 0; // seconds spent in the current phase
    this.lastGoal = null; // { team, scorer } for the banner
    this.kickoffTeam = 'home';
    this.frozen = false; // a staged scene freezes the clock
  }

  // The clock as a football minute: 3 real minutes stand in for 90.
  get minute() {
    return Math.min(MATCH_MINUTES, Math.floor((this.elapsed / MATCH_SECONDS) * MATCH_MINUTES) + 1);
  }

  get timeLeft() {
    return Math.max(0, MATCH_SECONDS - this.elapsed);
  }

  get clockText() {
    return `${this.minute}'`;
  }

  get clockSub() {
    const left = Math.ceil(this.timeLeft);
    return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  }

  startMatch() {
    this.phase = PHASE.PLAY;
    this.phaseT = 0;
    this.sounds.ensure();
    this.sounds.whistle(1);
    this.resetKickoff('home');
  }

  resetKickoff(teamKey) {
    // Everyone back to their formation; the ball on the spot for the team
    // that concedes... no: the team that conceded kicks off.
    const ball = this.ball;
    ball.reset();
    for (const key of ['home', 'away']) {
      for (const p of this.teams[key]) {
        p.x = p.homeX;
        p.y = p.homeY;
        p.vx = 0;
        p.vy = 0;
        p.hasBall = false;
        p.stamina = Math.max(p.stamina, 60);
        p.celebrateT = 0;
      }
    }
    const kicker = this.teams[teamKey].find((p) => p.role === 'FW');
    ball.owner = kicker;
    kicker.hasBall = true;
    kicker.x = PITCH.x + PITCH.w / 2 - 14 * TEAMS[teamKey].attackDir;
    kicker.y = PITCH.y + PITCH.h / 2;
    this.kickoffTeam = teamKey;
  }

  // Called every frame while playing: advance the clock, watch the lines.
  update(dt) {
    this.phaseT += dt;
    if (this.phase === PHASE.PLAY) {
      this.elapsed += dt;
      const line = this.ball.crossedLine();
      if (line) this.onGoal(line);
      if (this.elapsed >= MATCH_SECONDS) this.onFullTime();
    } else if (this.phase === PHASE.GOAL) {
      // A short celebration, then kick off again.
      if (this.phaseT > 2.6) {
        this.phase = PHASE.PLAY;
        this.phaseT = 0;
        this.resetKickoff(this.lastGoal.concededBy);
      }
    }
  }

  onGoal(line) {
    // The ball crossed the left line, so the away side scored (they attack left).
    const scoringTeam = line === 'left' ? 'away' : 'home';
    const concededBy = scoringTeam === 'home' ? 'away' : 'home';
    this.score[scoringTeam] += 1;
    const scorer = this.ball.lastTouch === scoringTeam
      ? this.teams[scoringTeam].find((p) => p.hasBall) || this.teams[scoringTeam][4]
      : this.teams[scoringTeam][4];
    this.lastGoal = { team: scoringTeam, concededBy, scorer };
    this.phase = PHASE.GOAL;
    this.phaseT = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    // The whole scoring team celebrates; the crowd erupts.
    for (const p of this.teams[scoringTeam]) p.celebrateT = 2.6;
    this.crowd.celebrate();
    this.crowd.celebrate();
    this.sounds.cheer();
    this.sounds.whistle(1);
  }

  onFullTime() {
    this.phase = PHASE.FULLTIME;
    this.phaseT = 0;
    this.sounds.whistle(3);
    this.crowd.excitement = Math.max(this.crowd.excitement, 0.6);
  }

  get resultText() {
    const h = this.score.home;
    const a = this.score.away;
    if (h > a) return 'Ember Coast United win the Harbour Derby!';
    if (a > h) return 'Tidepool Athletic take the Harbour Derby!';
    return 'Honours even in the Harbour Derby.';
  }

  get scoreText() {
    return `${this.score.home} - ${this.score.away}`;
  }

  // Put the match into a frozen, composed state for a screenshot.
  stageScene(name, ball, teams) {
    this.frozen = true;
    this.phase = PHASE.PLAY;
    this.elapsed = name === 'goal' ? 62 : name === 'shot' ? 47 : name === 'pass' ? 31 : 12;
    if (name === 'cover') {
      this.score = { home: 0, away: 0 };
      this.resetKickoff('home');
      // Nudge the ball clear of the two forwards so it reads at a glance.
      this.ball.x = PITCH.x + PITCH.w / 2 + 38;
      this.ball.y = PITCH.y + PITCH.h / 2 + 14;
    } else if (name === 'pass') {
      this.score = { home: 1, away: 0 };
      this.resetKickoff('home');
      // A midfielder in possession, a winger sprinting into space ahead,
      // and the pass itself travelling between them.
      const carrier = teams.home[3];
      carrier.x = PITCH.x + PITCH.w * 0.42;
      carrier.y = PITCH.y + PITCH.h * 0.5;
      carrier.hasBall = false;
      const runner = teams.home[4];
      runner.x = PITCH.x + PITCH.w * 0.62;
      runner.y = PITCH.y + PITCH.h * 0.24;
      runner.facing = 0;
      ball.owner = null;
      ball.x = PITCH.x + PITCH.w * 0.52;
      ball.y = PITCH.y + PITCH.h * 0.37;
      const dx = runner.x - ball.x;
      const dy = runner.y - ball.y;
      const len = Math.hypot(dx, dy) || 1;
      ball.vx = (dx / len) * 560;
      ball.vy = (dy / len) * 560;
      ball.vz = 0;
      ball.lastTouch = 'home';
    } else if (name === 'shot') {
      this.score = { home: 1, away: 1 };
      this.resetKickoff('home');
      // The striker has just struck it: the ball rises toward the far goal.
      const striker = teams.home[4];
      striker.x = PITCH.x + PITCH.w * 0.74;
      striker.y = PITCH.y + PITCH.h * 0.52;
      striker.facing = 0;
      striker.hasBall = false;
      ball.owner = null;
      ball.x = PITCH.x + PITCH.w * 0.82;
      ball.y = PITCH.y + PITCH.h * 0.44;
      ball.z = 34;
      ball.vx = 620;
      ball.vy = -40;
      ball.vz = 150;
      ball.lastTouch = 'home';
      const keeper = teams.away[0];
      keeper.x = PITCH.x + PITCH.w - 30;
      keeper.y = PITCH.y + PITCH.h * 0.4;
    } else if (name === 'goal') {
      this.score = { home: 2, away: 1 };
      this.lastGoal = { team: 'home', concededBy: 'away' };
      this.phase = PHASE.GOAL;
      this.phaseT = 1.1;
      ball.owner = null;
      ball.x = PITCH.x + PITCH.w + 12;
      ball.y = PITCH.y + PITCH.h / 2 + 8;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      for (const p of teams.home) p.celebrateT = 2.6;
      teams.home[4].x = PITCH.x + PITCH.w * 0.78;
      teams.home[4].y = PITCH.y + PITCH.h * 0.42;
      this.crowd.excitement = 1;
    }
  }
}

// Where a team kicks off from, for the goal text in the banner.
export function goalScorerName(match) {
  const team = TEAMS[match.lastGoal.team];
  return `${team.name} score!`;
}
