// Ember Coast Soccer — the game loop. It owns the frame: input, the human
// player's actions, the AI, the ball, the match clock, and drawing, in order.

import { CANVAS_W, CANVAS_H, PITCH, SPEEDS, TEAMS, SCENES } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Crowd } from './crowd.js';
import { Ball } from './ball.js';
import { Player, buildTeams, aiStep, nearestPlayer, bestPassTarget, passBall, shootBall, tackle } from './players.js';
import { Match, PHASE } from './match.js';
import { drawStands, drawPitch, drawGoals } from './pitch.js';
import { drawScoreboard, drawControlsHint, drawOverlays } from './render.js';
import { goalCenter } from './pitch.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const sounds = new SoundBank();
const input = new Input(canvas);
const crowd = new Crowd();
const ball = new Ball();
const teams = buildTeams();
const match = new Match(ball, teams, crowd, sounds);

// Which home player the human controls: the one nearest the ball, re-picked
// whenever possession changes or the ball goes loose.
let controlled = teams.home[3];
controlled.controlled = true;

function switchControl() {
  const carrier = ball.owner;
  let next = null;
  if (carrier && carrier.team.key === 'home') {
    next = carrier;
  } else {
    next = nearestPlayer(ball, teams.home.filter((p) => p.role !== 'GK'));
  }
  if (next && next !== controlled) {
    controlled.controlled = false;
    controlled = next;
    controlled.controlled = true;
  }
}

// A staged scene (?scene=...) freezes a composed moment for a screenshot.
const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');
if (scene && SCENES.includes(scene)) {
  match.stageScene(scene, ball, teams);
  // The ring follows the player the moment is about: the receiver on a pass,
  // the striker on a shot or a goal, the midfielder at kickoff.
  const focus = scene === 'cover' ? teams.home[3] : teams.home[4];
  controlled.controlled = false;
  controlled = focus;
  controlled.controlled = true;
}

function humanStep(dt) {
  const mv = input.moveVector();
  const sprinting = input.sprinting && !controlled.tired;
  const speed = sprinting ? SPEEDS.sprint : controlled.speed;
  if (mv.x !== 0 || mv.y !== 0) {
    controlled.facing = Math.atan2(mv.y, mv.x);
    controlled.x += mv.x * speed * dt;
    controlled.y += mv.y * speed * dt;
    controlled.vx = mv.x * speed;
    controlled.vy = mv.y * speed;
    const m = 13;
    controlled.x = Math.max(PITCH.x + m, Math.min(PITCH.x + PITCH.w - m, controlled.x));
    controlled.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, controlled.y));
  } else {
    controlled.vx = 0;
    controlled.vy = 0;
  }
  controlled.spendStamina(sprinting, dt);

  if (controlled.hasBall) {
    // Pass to the best teammate in space.
    if (input.pressed(' ', 'x')) {
      const target = bestPassTarget(controlled, teams.home, mv);
      if (target) {
        passBall(controlled, ball, target);
        sounds.kick(0.6);
      }
    }
    // Shoot: toward the mouse when the player clicked, else at the goal.
    if (input.pressed('c') || input.mouse.clicked) {
      const goal = goalCenter(controlled.team.attackDir > 0 ? 'right' : 'left');
      const tx = input.mouse.clicked ? input.mouse.x : goal.x;
      const ty = input.mouse.clicked ? input.mouse.y : goal.y;
      shootBall(controlled, ball, { x: tx, y: ty });
      sounds.kick(1);
    }
  } else if (ball.owner && ball.owner.team.key === 'away') {
    // Defending: tackle when close to the carrier.
    if (input.pressed('z') && controlled.tackleCooldown <= 0) {
      const carrier = ball.owner;
      if (Math.hypot(carrier.x - controlled.x, carrier.y - controlled.y) < 30) {
        tackle(controlled, carrier, ball);
        sounds.kick(0.4);
      }
    }
  }
  controlled.tackleCooldown = Math.max(0, controlled.tackleCooldown - dt);
}

function pickUpLooseBall() {
  if (ball.owner) return;
  if (ball.z > 14) return; // too high to trap
  const all = [...teams.home, ...teams.away];
  for (const p of all) {
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < 20 && Math.hypot(ball.vx, ball.vy) < 420) {
      ball.owner = p;
      p.hasBall = true;
      ball.lastTouch = p.team.key;
      return;
    }
  }
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (match.frozen) {
    // A staged scene: draw once, with the crowd mid-cheer where it applies.
    crowd.time += dt;
    draw();
    requestAnimationFrame(frame);
    return;
  }

  // Global keys, in any phase.
  if (input.pressed('m')) sounds.toggleMute();
  if (input.pressed('r') && (match.phase === PHASE.FULLTIME || match.phase === PHASE.PLAY)) {
    match.score = { home: 0, away: 0 };
    match.elapsed = 0;
    match.phase = PHASE.TITLE;
    match.phaseT = 0;
    match.resetKickoff('home');
  }

  if (match.phase === PHASE.TITLE) {
    if (input.pressed('enter') || input.mouse.clicked) {
      match.startMatch();
    }
    // Idle players drift back to their spots behind the title screen.
    for (const key of ['home', 'away']) {
      for (const p of teams[key]) {
        p.x += (p.homeX - p.x) * dt * 2;
        p.y += (p.homeY - p.y) * dt * 2;
      }
    }
    ball.reset();
  } else if (match.phase === PHASE.PLAY || match.phase === PHASE.GOAL) {
    if (match.phase === PHASE.PLAY) {
      sounds.ensure();
      humanStep(dt);
      // The away side is fully AI; home teammates run their brains too.
      for (const p of teams.away) aiStep(p, ball, teams, dt);
      for (const p of teams.home) {
        if (p !== controlled) aiStep(p, ball, teams, dt);
        p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
        if (p.celebrateT > 0) p.celebrateT -= dt;
      }
      switchControl();
      pickUpLooseBall();
      ball.update(dt);
      // The crowd leans in when the ball is near a goal.
      const nearGoal = Math.min(
        Math.abs(ball.x - PITCH.x),
        Math.abs(ball.x - (PITCH.x + PITCH.w)),
      );
      sounds.setCrowdLevel(nearGoal < 220 ? 0.5 : 0.1);
    } else {
      // During a goal celebration the ball is dead; players keep celebrating.
      for (const key of ['home', 'away']) {
        for (const p of teams[key]) {
          if (p.celebrateT > 0) p.celebrateT -= dt;
        }
      }
      sounds.setCrowdLevel(1);
    }
    match.update(dt);
  }

  crowd.update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}

function draw() {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  drawStands(ctx, crowd);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted by y so nearer players draw over farther ones.
  const all = [...teams.home, ...teams.away].sort((a, b) => a.y - b.y);
  for (const p of all) p.draw(ctx);
  ball.draw(ctx);
  drawScoreboard(ctx, match);
  drawControlsHint(ctx);
  drawOverlays(ctx, match);
}

// Expose a little state for play-testing from the console.
window.emberCoast = { match, ball, teams, sounds };
requestAnimationFrame(frame);
