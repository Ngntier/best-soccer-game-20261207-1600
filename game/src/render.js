// Ember Coast Soccer — everything drawn on top of the pitch: the scoreboard
// and clock, the title and full-time screens, and the controls the player
// needs. The pitch, players and ball draw themselves.

import { CANVAS_W, CANVAS_H, PITCH, TEAMS } from './config.js';
import { PHASE, goalScorerName } from './match.js';
import { drawGoalBanner } from './crowd.js';

export function drawScoreboard(ctx, match) {
  const w = 460;
  const h = 56;
  const x = (CANVAS_W - w) / 2;
  const y = 18;
  ctx.fillStyle = 'rgba(8, 18, 12, 0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  // Home kit chip, name, score, away name, away kit chip.
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillRect(x + 10, y + 10, 26, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ECU', x + 44, y + 29);

  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(match.scoreText, CANVAS_W / 2, y + 29);

  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('TID', x + w - 44, y + 29);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillRect(x + w - 36, y + 10, 26, 36);

  // The clock, under the score, with the minute big and the real time small.
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(match.clockText, CANVAS_W / 2, y + h + 16);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText(`${match.clockSub} left · Harbour Derby`, CANVAS_W / 2, y + h + 34);
}

export function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(8, 18, 12, 0.8)';
  ctx.fillRect(14, CANVAS_H - 34, 640, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / arrows move · SPACE pass · C or click shoot · SHIFT sprint · Z tackle · M mute',
    24,
    CANVAS_H - 22,
  );
}

export function drawTitleScreen(ctx, match) {
  ctx.fillStyle = 'rgba(6, 16, 10, 0.62)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText('EMBER COAST SOCCER', CANVAS_W / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('Ember Coast United  vs  Tidepool Athletic', CANVAS_W / 2, 268);
  ctx.font = '20px Arial, sans-serif';
  ctx.fillStyle = '#d3f9d8';
  ctx.fillText('The Harbour Derby — 3 minutes, winner takes the town.', CANVAS_W / 2, 306);

  ctx.fillStyle = '#ffffff';
  ctx.font = '18px Arial, sans-serif';
  const lines = [
    'Move: WASD or arrow keys      Pass: SPACE      Shoot: C or mouse click',
    'Sprint: SHIFT (costs stamina)      Tackle: Z      Restart: R      Mute: M',
    'Pass to a teammate in space, then shoot when the keeper is beaten.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 380 + i * 30));

  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', CANVAS_W / 2, 500);
}

export function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6, 16, 10, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(`ECU ${match.score.home}  —  ${match.score.away} TID`, CANVAS_W / 2, 300);
  ctx.font = '26px Arial, sans-serif';
  ctx.fillStyle = '#d3f9d8';
  ctx.fillText(match.resultText, CANVAS_W / 2, 356);

  ctx.fillStyle = '#ffffff';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('Passing, pressing and stamina decided it — shape the move, don\'t chase the ball.', CANVAS_W / 2, 420);
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('Press R to play again', CANVAS_W / 2, 490);
}

export function drawOverlays(ctx, match) {
  if (match.phase === PHASE.GOAL && match.lastGoal) {
    const alpha = Math.min(1, match.phaseT * 2) * Math.min(1, (2.6 - match.phaseT) * 2 + 0.4);
    drawGoalBanner(
      ctx,
      'GOAL!',
      `${goalScorerName(match)}  ${match.scoreText}`,
      Math.max(0, Math.min(1, alpha)),
    );
  }
  if (match.phase === PHASE.TITLE) drawTitleScreen(ctx, match);
  if (match.phase === PHASE.FULLTIME) drawFullTime(ctx, match);
}
