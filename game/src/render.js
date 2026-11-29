// Everything the eye sees: the dusk village stage, the two fighters drawn
// as vector figures (distinct silhouettes and colours, no borrowed art),
// the HUD, the effects and the banners. Nothing here changes the rules.
import { GROUND_Y, MOVES, VIEW } from './config.js';
import { PHASE } from './world.js';
import { STATE } from './fighter.js';

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function rrect(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** The village arena at dusk: sky, sun, volcano, terraces, fence, torches. */
export function drawStage(ctx, time, rngSeed) {
  const { width: W, height: H } = VIEW;
  const sky = ctx.createLinearGradient(0, 0, 0, 340);
  sky.addColorStop(0, '#241536');
  sky.addColorStop(0.55, '#6b2d5c');
  sky.addColorStop(0.85, '#e2603a');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 340);

  // Low sun and its haze.
  circle(ctx, 700, 218, 46, '#ffd98a');
  circle(ctx, 700, 218, 30, '#ffedb0');

  // Volcano on the horizon, terraces stepping down to the village.
  ctx.fillStyle = '#3a2140';
  ctx.beginPath();
  ctx.moveTo(60, 340);
  ctx.lineTo(230, 168);
  ctx.lineTo(400, 340);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a2f52';
  ctx.beginPath();
  ctx.moveTo(230, 168);
  ctx.lineTo(262, 200);
  ctx.lineTo(198, 200);
  ctx.closePath();
  ctx.fill();
  const terraceColors = ['#2e5d33', '#356b38', '#3e7a3e', '#4a8a44'];
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = terraceColors[i];
    ctx.beginPath();
    ctx.moveTo(0, 300 + i * 14);
    for (let x = 0; x <= W; x += 60) ctx.lineTo(x, 296 + i * 14 + Math.sin((x + i * 130) * 0.011) * 5);
    ctx.lineTo(W, 340);
    ctx.lineTo(0, 340);
    ctx.closePath();
    ctx.fill();
  }

  // Banana-leaf silhouettes framing the arena.
  ctx.fillStyle = '#1d3a24';
  for (const [bx, flip] of [[18, 1], [942, -1]]) {
    ctx.save();
    ctx.translate(bx, 330);
    ctx.scale(flip, 1);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(52 + i * 14, -52 - i * 10, 96 + i * 8, -26 - i * 16);
      ctx.quadraticCurveTo(52 + i * 10, -8 - i * 6, 0, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  // Dirt arena with a chalk ring.
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(0, 340, W, H - 340);
  ctx.fillStyle = '#8a6a44';
  ctx.beginPath();
  ctx.ellipse(480, 452, 420, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(480, 452, 396, 52, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Fence posts and torches, flames flickering with the clock.
  ctx.fillStyle = '#4a3220';
  for (let x = 70; x <= 890; x += 82) ctx.fillRect(x, 318, 10, 34);
  ctx.fillStyle = '#5d4028';
  ctx.fillRect(56, 322, 848, 7);
  for (const tx of [120, 840]) {
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(tx - 3, 296, 6, 46);
    const flick = Math.sin(time * 9 + tx) * 3;
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(tx, 272 + flick);
    ctx.quadraticCurveTo(tx + 9, 284, tx, 296);
    ctx.quadraticCurveTo(tx - 9, 284, tx, 272 + flick);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.moveTo(tx, 280 + flick);
    ctx.quadraticCurveTo(tx + 5, 288, tx, 294);
    ctx.quadraticCurveTo(tx - 5, 288, tx, 280 + flick);
    ctx.fill();
  }
}

/** How far a move's limb is extended, 0..1, from its frame counter. */
function extendAmount(fighter, spec) {
  if (!spec) return 0;
  const f = fighter.frame;
  if (f < spec.startup) return (f / spec.startup) * 0.55;
  if (f < spec.startup + spec.active) return 1;
  const total = spec.startup + spec.active + spec.recovery;
  return Math.max(0, 1 - (f - spec.startup - spec.active) / spec.recovery);
}

/** Draw one fighter at its feet position, facing right after the flip. */
export function drawFighter(ctx, fighter, time) {
  const cfg = fighter.cfg;
  const isRaka = cfg.key === 'raka';
  const flash = fighter.state === STATE.HIT && fighter.frame < 6;
  const down = fighter.state === STATE.DOWN || fighter.state === STATE.KO || fighter.state === STATE.KNOCKDOWN;
  const crouch = fighter.state === STATE.CROUCH || fighter.state === STATE.BLOCK;
  const h = fighter.height;
  const legLen = h * 0.42;
  const torsoLen = h * 0.4;
  const hipY = -legLen;
  const shoulderY = hipY - torsoLen;

  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  ctx.scale(fighter.facing, 1);
  if (down) {
    // Lying on the dirt, head pointing away from the foe.
    ctx.translate(0, -16);
    ctx.rotate(-Math.PI / 2);
  }

  const body = flash ? '#ffffff' : cfg.body;
  const dark = flash ? '#dddddd' : cfg.dark;
  const trim = flash ? '#ffffff' : cfg.trim;
  const skin = flash ? '#ffffff' : cfg.skin;

  // Legs: walk cycle, crouch tuck, attack extension.
  const walkSwing = fighter.state === STATE.WALK ? Math.sin(fighter.walkPhase) * 10 : 0;
  const crouchDrop = crouch ? legLen * 0.32 : 0;
  const hip = hipY + crouchDrop;
  const shoulder = shoulderY + crouchDrop * 0.7;
  limb(ctx, 0, hip, -9 + walkSwing, 0, 9, dark);
  limb(ctx, 0, hip, 9 - walkSwing, 0, 9, dark);
  // Feet.
  circle(ctx, -9 + walkSwing, -3, 5, skin);
  circle(ctx, 9 - walkSwing, -3, 5, skin);

  // Torso: Raka broad and belted, Kirana slim with a sash.
  ctx.save();
  ctx.translate(0, shoulder);
  ctx.rotate(down ? 0 : (fighter.state === STATE.ATTACK && fighter.move === 'kick' ? -0.12 : 0));
  rrect(ctx, isRaka ? -17 : -13, 0, isRaka ? 34 : 26, -shoulder + hip + 4, 7, body);
  // Belt / sash.
  ctx.fillStyle = trim;
  ctx.fillRect(isRaka ? -17 : -13, -shoulder + hip - 4, isRaka ? 34 : 26, 5);
  ctx.restore();

  // Head with hair: Raka's headband tails, Kirana's bun and scarf.
  const headY = shoulder - 13;
  circle(ctx, 2, headY, 12, skin);
  if (isRaka) {
    ctx.fillStyle = trim;
    ctx.fillRect(-10, headY - 12, 24, 5);
    const wave = Math.sin(time * 6) * 3;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 10);
    ctx.lineTo(-30, headY - 4 + wave);
    ctx.lineTo(-26, headY + 2 + wave);
    ctx.lineTo(-8, headY - 6);
    ctx.closePath();
    ctx.fill();
  } else {
    circle(ctx, -6, headY - 10, 6, '#101418');
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.arc(2, headY - 4, 12, Math.PI * 0.7, Math.PI * 1.9);
    ctx.fill();
    // Scarf flowing behind.
    const wave = Math.sin(time * 5 + 1) * 4;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, headY + 8);
    ctx.quadraticCurveTo(-26, headY + 10 + wave, -38, headY + 2 + wave);
    ctx.stroke();
  }

  // Arms: guard up when blocking, extended on attacks, raised on win.
  const guard = fighter.state === STATE.BLOCK || fighter.state === STATE.BLOCKSTUN;
  const win = fighter.state === STATE.WIN;
  const move = fighter.move;
  const ext = move ? extendAmount(fighter, MOVES[move]) : 0;

  if (win) {
    limb(ctx, 10, shoulder + 6, 26, shoulder - 34, 8, skin);
    limb(ctx, -8, shoulder + 6, -20, shoulder - 12, 8, skin);
  } else if (move === 'jab' || move === 'jurus') {
    // Front arm punches straight out; jurus holds both palms forward.
    const reach = move === 'jab' ? 26 + ext * 34 : 20 + ext * 22;
    limb(ctx, 8, shoulder + 8, reach, shoulder + 2, 8, skin);
    limb(ctx, -6, shoulder + 10, move === 'jurus' ? reach - 4 : -2, shoulder + 16, 8, skin);
    if (move === 'jurus' && ext > 0.6) {
      circle(ctx, reach + 6, shoulder + 2, 10 + ext * 6, cfg.accent);
      circle(ctx, reach + 6, shoulder + 2, 5 + ext * 3, '#ffffff');
    }
  } else if (move === 'kick' || move === 'airKick') {
    limb(ctx, 8, shoulder + 8, 20, shoulder + 2, 8, skin);
    const legReach = 22 + ext * 58;
    limb(ctx, 0, hip, legReach, hip - 26 - ext * 8, 10, dark);
    circle(ctx, legReach + 4, hip - 26 - ext * 8, 6, skin);
    limb(ctx, 0, hip, -10, 0, 9, dark);
  } else if (move === 'sweep') {
    limb(ctx, 8, shoulder + 8, 18, shoulder + 18, 8, skin);
    const legReach = 18 + ext * 56;
    limb(ctx, 0, hip, legReach, -4, 10, dark);
    circle(ctx, legReach + 4, -4, 6, skin);
    limb(ctx, 0, hip, -12, 0, 9, dark);
  } else if (guard) {
    limb(ctx, 8, shoulder + 8, 22, shoulder - 8, 8, skin);
    limb(ctx, -6, shoulder + 10, 14, shoulder - 2, 8, skin);
  } else {
    const swing = fighter.state === STATE.WALK ? Math.sin(fighter.walkPhase) * 6 : Math.sin(time * 2 + fighter.x) * 2;
    limb(ctx, 8, shoulder + 8, 14 + swing, shoulder + 26, 8, skin);
    limb(ctx, -8, shoulder + 10, -12 - swing, shoulder + 26, 8, skin);
  }
  ctx.restore();
}

function drawProjectiles(ctx, world) {
  for (const proj of world.projectiles) {
    const glow = ctx.createRadialGradient(proj.x, proj.y, 2, proj.x, proj.y, 34);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, proj.owner.cfg.accent);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, 34, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, proj.x, proj.y, 12, '#ffffff');
    circle(ctx, proj.x, proj.y, 7, proj.owner.cfg.accent);
    // Trailing embers.
    for (let i = 1; i <= 3; i += 1) {
      circle(ctx, proj.x - proj.vx * 0.012 * i, proj.y + Math.sin(world.time * 20 - i) * 3, 4 - i, proj.owner.cfg.accent);
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    circle(ctx, p.x, p.y, p.size, p.color);
  }
  ctx.globalAlpha = 1;
  for (const n of world.numbers) {
    ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
    ctx.fillStyle = n.color;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, hp, maxHp, flip, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 22, 5);
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ffe27a');
  grad.addColorStop(0.5, color);
  grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  if (flip) {
    ctx.roundRect(x + w * (1 - frac), y + 2, w * frac - 0, 18, 4);
  } else {
    ctx.roundRect(x + 2, y + 2, Math.max(0, w * frac - 4), 18, 4);
  }
  ctx.fill();
  ctx.strokeStyle = '#f5e9c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 22, 5);
  ctx.stroke();
}

function meterBar(ctx, x, y, w, meter, maxMeter, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 12, 4);
  ctx.fill();
  const frac = Math.max(0, meter / maxMeter);
  ctx.fillStyle = frac >= 0.5 ? color : '#7a8a99';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, w * frac - 4), 8, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,233,200,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 12, 4);
  ctx.stroke();
  if (frac >= 0.5) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JURUS READY', x + w / 2, y + 10);
  }
}

function roundPips(ctx, x, y, won, color) {
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < won ? color : 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(x + i * 18, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5e9c8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  const W = VIEW.width;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5e9c8';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(world.p1.cfg.name, 56, 46);
  ctx.textAlign = 'right';
  ctx.fillText(world.p2.cfg.name, W - 56, 46);
  ctx.textAlign = 'left';
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(world.p1.cfg.title, 56, 64);
  ctx.textAlign = 'right';
  ctx.fillText(world.p2.cfg.title, W - 56, 64);
  ctx.textAlign = 'left';

  healthBar(ctx, 56, 70, 340, world.p1.hp, 100, false, '#ff6b35');
  healthBar(ctx, W - 56 - 340, 70, 340, world.p2.hp, 100, true, '#2fd4c4');
  // Round pips under the timer, clear of the health and meter bars.
  roundPips(ctx, W / 2 - 46, 124, world.p1.roundsWon, '#ff6b35');
  roundPips(ctx, W / 2 + 28, 124, world.p2.roundsWon, '#2fd4c4');

  // Timer in a ring.
  const cx = W / 2;
  const cy = 82;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5e9c8';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = world.timer <= 10 && world.phase === PHASE.FIGHT ? '#ff5a3c' : '#f5e9c8';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(world.timer)), cx, cy + 9);

  // Meter bars under each health bar.
  meterBar(ctx, 56, 100, 200, world.p1.meter, 100, '#ffb347');
  ctx.textAlign = 'right';
  meterBar(ctx, W - 56 - 200, 100, 200, world.p2.meter, 100, '#7fe7dc');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5e9c8';
  ctx.font = '11px sans-serif';
  ctx.fillText('METER', 56, 126);
  ctx.textAlign = 'right';
  ctx.fillText('METER', W - 56, 126);
  ctx.textAlign = 'left';
}

function banner(ctx, text, sub, color) {
  const W = VIEW.width;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,6,16,0.45)';
  ctx.fillRect(0, 190, W, 110);
  ctx.fillStyle = color;
  ctx.font = 'bold 64px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(text, W / 2, 252);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = '#f5e9c8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(sub, W / 2, 286);
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  const W = VIEW.width;
  ctx.fillStyle = 'rgba(12,7,20,0.45)';
  ctx.fillRect(0, 0, W, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('DUEL DUA PETARUNG  •  SATU LAYAR', W / 2, 92);
  ctx.fillStyle = '#f5e9c8';
  ctx.font = 'bold 76px sans-serif';
  ctx.shadowColor = 'rgba(255,107,53,0.7)';
  ctx.shadowBlur = 26;
  ctx.fillText('SAWAH DUEL', W / 2, 172);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ff6b35';
  ctx.fillText('RAKA', W / 2 - 130, 212);
  ctx.fillStyle = '#f5e9c8';
  ctx.fillText('VS', W / 2, 212);
  ctx.fillStyle = '#2fd4c4';
  ctx.fillText('KIRANA', W / 2 + 130, 212);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '15px sans-serif';
  ctx.fillText('Best of 3 rounds  •  60 seconds a round  •  first to 2 rounds wins', W / 2, 242);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  if (Math.sin(world.time * 4) > -0.2) ctx.fillText('PRESS SPACE TO FIGHT', W / 2, 282);

  // Controls in two columns at the sides, clear of the fighters' feet.
  const columns = [
    { x: 64, align: 'left', who: 'P1 — RAKA', lines: ['A / D move  •  W jump  •  S block', 'F jab  •  G kick  •  H sweep  •  J jurus'] },
    { x: W - 64, align: 'right', who: 'P2 — KIRANA', lines: ['← / → move  •  ↑ jump  •  ↓ block', "K jab  •  L kick  •  ; sweep  •  ' jurus"] },
  ];
  for (const col of columns) {
    ctx.textAlign = col.align;
    ctx.fillStyle = '#f5e9c8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(col.who, col.x, 348);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '14px sans-serif';
    ctx.fillText(col.lines[0], col.x, 370);
    ctx.fillText(col.lines[1], col.x, 392);
  }
  ctx.textAlign = 'left';
}

function drawMatchEnd(ctx, world) {
  const winner = world.matchWinner;
  if (!winner) return;
  banner(ctx, `${winner.cfg.name} WINS`, 'the Sawah Duel champion  •  press SPACE for a rematch', winner.cfg.accent);
}

/** Draw the whole frame: stage, fighters, effects, HUD, banners. */
export function draw(ctx, world) {
  ctx.save();
  if (world.shake > 0.5) {
    // Deterministic shake from the clock, so a staged frame is stable.
    ctx.translate(Math.sin(world.time * 91.7) * world.shake * 0.5, Math.cos(world.time * 113.3) * world.shake * 0.5);
  }
  drawStage(ctx, world.time, 7);
  // Ground shadows under the fighters.
  for (const fighter of [world.p1, world.p2]) {
    const squash = fighter.onGround ? 1 : 0.6;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(fighter.x, GROUND_Y + 6, 34 * squash, 7 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawFighter(ctx, world.p1, world.time);
  drawFighter(ctx, world.p2, world.time);
  drawProjectiles(ctx, world);
  drawParticles(ctx, world);
  ctx.restore();

  if (world.phase !== PHASE.TITLE) drawHud(ctx, world);
  if (world.phase === PHASE.TITLE) drawTitle(ctx, world);
  if (world.phase === PHASE.INTRO) {
    const text = world.phaseFrame < 60 ? `ROUND ${world.round}` : 'FIGHT!';
    banner(ctx, text, world.phaseFrame < 60 ? `${world.p1.cfg.name} vs ${world.p2.cfg.name}` : '', '#f5e9c8');
  }
  if (world.phase === PHASE.ROUND_END) {
    const loser = world.winner === world.p1 ? world.p2 : world.p1;
    const byKo = loser.hp <= 0;
    banner(ctx, byKo ? 'K.O.!' : 'TIME!', `${world.winner.cfg.name} takes round ${world.round}`, world.winner.cfg.accent);
  }
  if (world.phase === PHASE.MATCH_END) drawMatchEnd(ctx, world);
}
