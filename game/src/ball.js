// Ember Coast Soccer — the ball. It rolls, it is passed, and a shot makes it
// rise: a shadow stays on the grass while the ball itself climbs and shrinks
// with height, so a rising shot reads even in a still screenshot.

import { BALL_R, PITCH, GOAL } from './config.js';

const GRAVITY = 620; // px/s^2 pulling a airborne ball back down
const ROLL_FRICTION = 0.55; // per second, ground drag
const AIR_FRICTION = 0.12;

export class Ball {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = PITCH.x + PITCH.w / 2;
    this.y = PITCH.y + PITCH.h / 2;
    this.z = 0; // height above the grass
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // the player dribbling it, if any
    this.lastTouch = null;
    this.spin = 0;
  }

  get moving() {
    return Math.hypot(this.vx, this.vy) > 12 || this.z > 1;
  }

  // Send the ball toward a point at a given speed, optionally with lift.
  kickTo(tx, ty, speed, lift) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.hypot(dx, dy) || 1;
    this.vx = (dx / len) * speed;
    this.vy = (dy / len) * speed;
    this.vz = lift || 0;
    this.owner = null;
  }

  update(dt) {
    if (this.owner) {
      // Glued to the carrier's feet, just ahead of them.
      this.x = this.owner.x + Math.cos(this.owner.facing) * 16;
      this.y = this.owner.y + Math.sin(this.owner.facing) * 16;
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      return;
    }
    const friction = this.z > 1 ? AIR_FRICTION : ROLL_FRICTION;
    const decay = Math.exp(-friction * dt);
    this.vx *= decay;
    this.vy *= decay;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz * dt;
      this.vz -= GRAVITY * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
      }
    }
    this.spin += Math.hypot(this.vx, this.vy) * dt * 0.02;

    // The ball may cross a goal line only through the mouth; otherwise it
    // bounces off the touchlines and the goal-line walls.
    const cy = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(this.y - cy) < GOAL.halfHeight - 2;
    if (this.x < PITCH.x + BALL_R) {
      if (inMouth && this.z < 26) {
        // It is inside the goal; let it run into the net.
        if (this.x < PITCH.x - GOAL.depth + BALL_R) {
          this.x = PITCH.x - GOAL.depth + BALL_R;
          this.vx = Math.abs(this.vx) * 0.25;
        }
      } else {
        this.x = PITCH.x + BALL_R;
        this.vx = Math.abs(this.vx) * 0.55;
      }
    }
    if (this.x > PITCH.x + PITCH.w - BALL_R) {
      if (inMouth && this.z < 26) {
        if (this.x > PITCH.x + PITCH.w + GOAL.depth - BALL_R) {
          this.x = PITCH.x + PITCH.w + GOAL.depth - BALL_R;
          this.vx = -Math.abs(this.vx) * 0.25;
        }
      } else {
        this.x = PITCH.x + PITCH.w - BALL_R;
        this.vx = -Math.abs(this.vx) * 0.55;
      }
    }
    if (this.y < PITCH.y + BALL_R) {
      this.y = PITCH.y + BALL_R;
      this.vy = Math.abs(this.vy) * 0.55;
    }
    if (this.y > PITCH.y + PITCH.h - BALL_R) {
      this.y = PITCH.y + PITCH.h - BALL_R;
      this.vy = -Math.abs(this.vy) * 0.55;
    }
  }

  // Has the ball fully crossed a goal line, below the bar?
  crossedLine() {
    const cy = PITCH.y + PITCH.h / 2;
    if (Math.abs(this.y - cy) >= GOAL.halfHeight || this.z >= 26) return null;
    if (this.x < PITCH.x - 2) return 'left';
    if (this.x > PITCH.x + PITCH.w + 2) return 'right';
    return null;
  }

  draw(ctx) {
    const screenY = this.y - this.z;
    // The shadow stays on the grass and shrinks as the ball climbs.
    const shadowScale = Math.max(0.35, 1 - this.z / 160);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, BALL_R * shadowScale, BALL_R * 0.45 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // The ball: white with black patches that spin, so it reads at speed.
    const r = BALL_R * (1 + this.z / 320);
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.arc(this.x, screenY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#212529';
    ctx.beginPath();
    ctx.arc(this.x + Math.cos(this.spin) * r * 0.45, screenY + Math.sin(this.spin) * r * 0.45, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.x - Math.cos(this.spin * 1.3) * r * 0.5, screenY - Math.sin(this.spin * 1.3) * r * 0.5, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
