// Ember Coast Soccer — the pitch itself: mowing stripes, marked areas,
// goals, and the stands that ring the ground.

import { PITCH, GOAL, CANVAS_W, CANVAS_H } from './config.js';

// Where the two goals sit: left mouth and right mouth, as pitch coordinates.
export function goalMouth(side) {
  const cy = PITCH.y + PITCH.h / 2;
  if (side === 'left') {
    return { x: PITCH.x, y: cy - GOAL.halfHeight, w: GOAL.depth, h: GOAL.halfHeight * 2 };
  }
  return { x: PITCH.x + PITCH.w, y: cy - GOAL.halfHeight, w: GOAL.depth, h: GOAL.halfHeight * 2 };
}

export function goalCenter(side) {
  const cy = PITCH.y + PITCH.h / 2;
  return side === 'left'
    ? { x: PITCH.x, y: cy }
    : { x: PITCH.x + PITCH.w, y: cy };
}

export function drawStands(ctx, crowd) {
  // The ground around the pitch: dark green apron, then the stands.
  ctx.fillStyle = '#1d5c2e';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  crowd.draw(ctx);
}

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;

  // Mowing stripes, ten across.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? PITCH.stripeA : PITCH.stripeB;
    ctx.fillRect(x + (w / 10) * i, y, w / 10 + 1, h);
  }

  ctx.strokeStyle = PITCH.line;
  ctx.fillStyle = PITCH.line;
  ctx.lineWidth = 3;

  // Boundary, halfway line, centre circle and spot.
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? x : x + w;
    const dir = left ? 1 : -1;
    ctx.strokeRect(
      left ? x : x + w - 150,
      y + h / 2 - 130,
      150,
      260,
    );
    ctx.strokeRect(
      left ? x : x + w - 58,
      y + h / 2 - 72,
      58,
      144,
    );
    const spotX = bx + dir * 108;
    ctx.beginPath();
    ctx.arc(spotX, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // The arc outside the box.
    ctx.beginPath();
    ctx.arc(spotX, y + h / 2, 78, left ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, left ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(left ? x : x + w, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    // Net: a pale mesh block behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(gx, cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL.depth / 5) * i, cy - GOAL.halfHeight);
      ctx.lineTo(gx + (GOAL.depth / 5) * i, cy + GOAL.halfHeight);
      ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL.halfHeight + (GOAL.halfHeight * 2 / 7) * i);
      ctx.lineTo(gx + GOAL.depth, cy - GOAL.halfHeight + (GOAL.halfHeight * 2 / 7) * i);
      ctx.stroke();
    }
    // Posts and crossbar, bright white so the goal reads at a glance.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side === 'left' ? PITCH.x : PITCH.x + PITCH.w, cy - GOAL.halfHeight);
    ctx.lineTo(side === 'left' ? PITCH.x : PITCH.x + PITCH.w, cy + GOAL.halfHeight);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(side === 'left' ? PITCH.x : PITCH.x + PITCH.w, cy - GOAL.halfHeight, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side === 'left' ? PITCH.x : PITCH.x + PITCH.w, cy + GOAL.halfHeight, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A small helper the ball and players share: keep a point inside the pitch,
// except inside a goal mouth where the ball may cross the line.
export function clampToPitch(p, margin) {
  const m = margin || 0;
  p.x = Math.max(PITCH.x + m, Math.min(PITCH.x + PITCH.w - m, p.x));
  p.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, p.y));
  return p;
}
