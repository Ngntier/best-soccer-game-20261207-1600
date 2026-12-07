// Ember Coast Soccer — the crowd in the stands. Thousands of tiny supporters
// who murmur all match, then leap and wave when the ball crosses the line.

import { CANVAS_W, CANVAS_H, PITCH } from './config.js';

const CROWD_COLOURS = [
  '#f8d56b', '#e8590c', '#74c0fc', '#ff8787', '#b2f2bb',
  '#e599f7', '#ffffff', '#ffd43b', '#99e9f2', '#ffa8a8',
];

// Deterministic crowd: the same seed every load, so screenshots are stable.
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Crowd {
  constructor() {
    this.excitement = 0; // 0 calm .. 1 roaring
    this.time = 0;
    this.people = [];
    const rand = seededRandom(20261207);
    // Four stands: top, bottom, left, right of the pitch.
    const stands = [
      { x: 8, y: 8, w: CANVAS_W - 16, h: PITCH.y - 20 },
      { x: 8, y: PITCH.y + PITCH.h + 12, w: CANVAS_W - 16, h: CANVAS_H - PITCH.y - PITCH.h - 20 },
      { x: 8, y: PITCH.y, w: PITCH.x - 16, h: PITCH.h },
      { x: PITCH.x + PITCH.w + 8, y: PITCH.y, w: CANVAS_W - PITCH.x - PITCH.w - 16, h: PITCH.h },
    ];
    for (const stand of stands) {
      const cols = Math.floor(stand.w / 9);
      const rows = Math.floor(stand.h / 11);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rand() < 0.12) continue; // a few empty seats
          this.people.push({
            x: stand.x + c * 9 + 4 + rand() * 2,
            y: stand.y + r * 11 + 5 + rand() * 2,
            colour: CROWD_COLOURS[Math.floor(rand() * CROWD_COLOURS.length)],
            phase: rand() * Math.PI * 2,
            speed: 2 + rand() * 3,
          });
        }
      }
    }
  }

  // A goal sets the crowd alight; it settles back over a few seconds.
  celebrate() {
    this.excitement = 1;
  }

  update(dt) {
    this.time += dt;
    this.excitement = Math.max(0, this.excitement - dt * 0.22);
    // The crowd also perks up when play gets close to a goal.
    return this.excitement;
  }

  draw(ctx) {
    const ex = this.excitement;
    for (const p of this.people) {
      // A Mexican wave rolls along the stands; a celebrating crowd jumps.
      const wave = Math.sin(this.time * 1.6 + p.x * 0.02 + p.y * 0.01) * 1.5;
      const jump = ex > 0.05
        ? Math.abs(Math.sin(this.time * p.speed * 2.4 + p.phase)) * -7 * ex
        : 0;
      const r = 2.4 + ex * 0.9;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y + wave * 0.4 + jump, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// The big "GOAL!" banner that flashes over the pitch after a goal.
export function drawGoalBanner(ctx, text, subtext, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10, 20, 12, 0.72)';
  const bw = 560;
  const bh = 150;
  const bx = (CANVAS_W - bw) / 2;
  const by = (CANVAS_H - bh) / 2 - 40;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 4;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS_W / 2, by + 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(subtext, CANVAS_W / 2, by + 118);
  ctx.restore();
}
