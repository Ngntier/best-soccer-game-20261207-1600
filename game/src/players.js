// Ember Coast Soccer — the players. One human-controlled player per team
// (the home side is yours), AI teammates who move into space, opponents who
// press the ball, and keepers who guard their line. Sprinting costs stamina;
// a gassed player is slow, so shaping a move beats chasing the ball.

import { PITCH, SPEEDS, STAMINA, FORMATION, TEAMS, GOAL } from './config.js';
import { clampToPitch, goalCenter } from './pitch.js';

const PLAYER_R = 13;
const TACKLE_RANGE = 26;
const PASS_LEAD = 0.45; // seconds of a receiver's motion a pass leads by

export class Player {
  constructor(team, role, homeX, homeY) {
    this.team = team;
    this.role = role;
    this.homeX = homeX;
    this.homeY = homeY;
    this.x = homeX;
    this.y = homeY;
    this.vx = 0;
    this.vy = 0;
    this.facing = team.attackDir > 0 ? 0 : Math.PI;
    this.stamina = STAMINA.max;
    this.tired = false;
    this.controlled = false;
    this.hasBall = false;
    this.tackleCooldown = 0;
    this.celebrateT = 0;
    this.number = 0;
  }

  get speed() {
    if (this.tired) return SPEEDS.tired;
    return SPEEDS.walk;
  }

  moveToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    const s = Math.min(speed, len / dt);
    this.vx = (dx / len) * s;
    this.vy = (dy / len) * s;
    this.facing = Math.atan2(dy, dx);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    clampToPitch(this, PLAYER_R);
  }

  // Sprinting drains stamina; standing off the sprint lets it come back.
  spendStamina(sprinting, dt) {
    if (sprinting && (Math.abs(this.vx) > 10 || Math.abs(this.vy) > 10)) {
      this.stamina = Math.max(0, this.stamina - STAMINA.sprintDrain * dt);
    } else {
      this.stamina = Math.min(STAMINA.max, this.stamina + STAMINA.regen * dt);
    }
    this.tired = this.stamina < STAMINA.tiredBelow;
  }

  draw(ctx) {
    const t = this.team;
    const jumping = this.celebrateT > 0 ? Math.abs(Math.sin(this.celebrateT * 10)) * -9 : 0;
    const y = this.y + jumping;
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 10, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs and boots.
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const runPhase = (this.vx !== 0 || this.vy !== 0) ? (this.x + this.y) * 0.12 : 0;
    ctx.beginPath();
    ctx.moveTo(this.x - 4, y + 2);
    ctx.lineTo(this.x - 6 + Math.sin(runPhase) * 4, this.y + 12);
    ctx.moveTo(this.x + 4, y + 2);
    ctx.lineTo(this.x + 6 - Math.sin(runPhase) * 4, this.y + 12);
    ctx.stroke();
    // Shirt.
    ctx.fillStyle = t.shirt;
    ctx.beginPath();
    ctx.arc(this.x, y - 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Head.
    ctx.fillStyle = t.skin;
    ctx.beginPath();
    ctx.arc(this.x, y - 14, 7, 0, Math.PI * 2);
    ctx.fill();
    // Number on the shirt.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), this.x, y - 2);
    // Direction tick: which way this player faces.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.x + Math.cos(this.facing) * 11, y - 2 + Math.sin(this.facing) * 11);
    ctx.lineTo(this.x + Math.cos(this.facing) * 17, y - 2 + Math.sin(this.facing) * 17);
    ctx.stroke();
    // Ring under the human-controlled player; stamina bar above a tired one.
    if (this.controlled) {
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 12, 17, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.stamina < 55) {
      const w = 26;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(this.x - w / 2, y - 30, w, 5);
      ctx.fillStyle = this.tired ? '#ff6b6b' : '#ffd43b';
      ctx.fillRect(this.x - w / 2, y - 30, w * (this.stamina / STAMINA.max), 5);
    }
  }
}

// Build both teams from the formation: keepers at home, outfielders spread.
export function buildTeams() {
  const teams = { home: [], away: [] };
  for (const [key, team] of Object.entries(TEAMS)) {
    FORMATION.forEach((slot, i) => {
      // Mirror the formation for the away side so both attack outward.
      const hx = team.attackDir > 0 ? slot.hx : 1 - slot.hx;
      const px = PITCH.x + PITCH.w * hx;
      const py = PITCH.y + PITCH.h * slot.hy;
      const p = new Player(team, slot.role, px, py);
      p.number = key === 'home' ? [1, 4, 5, 8, 9][i] : [1, 2, 3, 6, 10][i];
      teams[key].push(p);
    });
  }
  return teams;
}

// Where a player should stand when their team does not have the ball.
export function defensiveHome(player, ball) {
  const team = player.team;
  const goalSide = team.attackDir > 0 ? 'left' : 'right';
  const goal = goalCenter(goalSide);
  // Fall back between the ball and your own goal, anchored to your home spot.
  const t = 0.45;
  return {
    x: player.homeX * (1 - t) + (goal.x + (ball.x - goal.x) * 0.35) * t,
    y: player.homeY * (1 - t) + ball.y * t,
  };
}

// Where a teammate should run when their team has the ball: push into space
// ahead of the ball, spread across the width, never crowding the carrier.
export function attackingRun(player, ball, carrier) {
  const dir = player.team.attackDir;
  const ahead = ball.x + dir * 130;
  const lane = player.homeY + (player.homeY - (PITCH.y + PITCH.h / 2)) * 0.35;
  let x = Math.max(PITCH.x + 30, Math.min(PITCH.x + PITCH.w - 30, ahead));
  let y = Math.max(PITCH.y + 24, Math.min(PITCH.y + PITCH.h - 24, lane));
  if (player === carrier) return { x: player.x, y: player.y };
  // Keep a little distance from the carrier so a pass has somewhere to go.
  const dx = x - carrier.x;
  const dy = y - carrier.y;
  const d = Math.hypot(dx, dy);
  if (d < 70 && d > 0.1) {
    x = carrier.x + (dx / d) * 70;
    y = carrier.y + (dy / d) * 70;
  }
  return { x, y };
}

// Pick the best pass target: a teammate ahead of the carrier, in space,
// preferring the one the carrier is facing or moving toward.
export function bestPassTarget(carrier, teammates, moveDir) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'GK') continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    const ahead = (dx * carrier.team.attackDir) / dist; // 1 = straight upfield
    const facing = moveDir.x !== 0 || moveDir.y !== 0
      ? (dx * moveDir.x + dy * moveDir.y) / dist
      : ahead;
    const score = ahead * 1.2 + facing * 1.4 - dist / 620;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// One AI brain step for a single player.
export function aiStep(player, ball, all, dt) {
  const team = player.team;
  const mates = all[team.key];
  const foes = all[team.key === 'home' ? 'away' : 'home'];
  const carrier = ball.owner;
  const weHaveIt = carrier && carrier.team === team;

  if (player.role === 'GK') {
    // The keeper shuffles along the goal line, tracking the ball.
    const goalSide = team.attackDir > 0 ? 'left' : 'right';
    const goal = goalCenter(goalSide);
    const offLine = team.attackDir > 0 ? 26 : -26;
    const tx = goal.x + offLine;
    const ty = goal.y + (ball.y - goal.y) * 0.32;
    player.moveToward(tx, ty, SPEEDS.walk, dt);
    // A keeper smothers a slow ball that rolls into the box.
    if (!carrier && Math.hypot(ball.x - player.x, ball.y - player.y) < 24 && ball.z < 8) {
      ball.owner = player;
      player.hasBall = true;
    }
    return;
  }

  if (weHaveIt) {
    if (carrier === player) {
      // AI carriers dribble upfield, then lay it off: pass when pressed or
      // when a teammate is clearly free ahead.
      const nearestFoe = nearestPlayer(player, foes);
      const foeDist = nearestFoe ? Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) : 999;
      const dir = team.attackDir;
      const goal = goalCenter(dir > 0 ? 'right' : 'left');
      const distGoal = Math.hypot(goal.x - player.x, goal.y - player.y);
      if (distGoal < 260 && Math.random() < dt * 1.1) {
        shootBall(player, ball, goal);
        return;
      }
      if ((foeDist < 55 || Math.random() < dt * 0.35) && distGoal > 200) {
        const target = bestPassTarget(player, mates, { x: dir, y: 0 });
        if (target) {
          passBall(player, ball, target);
          return;
        }
      }
      const tx = player.x + dir * 120;
      const ty = player.y + (Math.random() < 0.5 ? -40 : 40) * dt * 8;
      player.moveToward(tx, Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.h - 20, ty)), SPEEDS.walk, dt);
    } else {
      const run = attackingRun(player, ball, carrier);
      player.moveToward(run.x, run.y, SPEEDS.walk * 0.95, dt);
    }
    return;
  }

  // Defending: the closest outfielder presses the ball; the rest hold shape.
  const nearestFoe = carrier ? carrier : null;
  const closest = nearestPlayer(ball, mates.filter((m) => m.role !== 'GK'));
  if (closest === player && nearestFoe) {
    // Press! Sprint at the carrier and tackle when close.
    player.moveToward(nearestFoe.x, nearestFoe.y, SPEEDS.sprint * 0.92, dt);
    player.spendStamina(true, dt);
    if (Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) < TACKLE_RANGE && player.tackleCooldown <= 0) {
      tackle(player, nearestFoe, ball);
    }
  } else if (!carrier) {
    // Loose ball: the closest player chases it, the rest hold shape.
    const chaser = nearestPlayer(ball, mates.filter((m) => m.role !== 'GK'));
    if (chaser === player) {
      player.moveToward(ball.x, ball.y, SPEEDS.sprint * 0.9, dt);
    } else {
      const home = defensiveHome(player, ball);
      player.moveToward(home.x, home.y, SPEEDS.walk, dt);
    }
  } else {
    const home = defensiveHome(player, ball);
    player.moveToward(home.x, home.y, SPEEDS.walk, dt);
  }
}

export function nearestPlayer(from, list) {
  let best = null;
  let bestD = Infinity;
  for (const p of list) {
    const d = Math.hypot(p.x - from.x, p.y - from.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function passBall(from, ball, target) {
  const leadX = target.x + (target.vx || 0) * PASS_LEAD;
  const leadY = target.y + (target.vy || 0) * PASS_LEAD;
  ball.lastTouch = from.team.key;
  ball.kickTo(leadX, leadY, SPEEDS.ballPass, 0);
  from.hasBall = false;
  return target;
}

export function shootBall(from, ball, goal) {
  // Aim at a corner of the goal, with a little error, and lift the ball:
  // a shot rises, then drops.
  const spread = (Math.random() - 0.5) * 46;
  const ty = goal.y + (Math.random() < 0.5 ? -1 : 1) * (GOAL.halfHeight - 16) * 0.6 + spread * 0.3;
  ball.lastTouch = from.team.key;
  ball.kickTo(goal.x, ty, SPEEDS.ballShot, 235 + Math.random() * 60);
  from.hasBall = false;
}

export function tackle(tackler, carrier, ball) {
  tackler.tackleCooldown = 1.1;
  // A tackle wins the ball cleanly about two times in three; otherwise the
  // ball spills loose and either side can chase it.
  if (Math.random() < 0.66) {
    carrier.hasBall = false;
    ball.owner = tackler;
    tackler.hasBall = true;
    ball.lastTouch = tackler.team.key;
  } else {
    carrier.hasBall = false;
    ball.owner = null;
    ball.kickTo(
      carrier.x + (Math.random() - 0.5) * 260,
      carrier.y + (Math.random() - 0.5) * 200,
      240,
      0,
    );
    ball.lastTouch = tackler.team.key;
  }
}
