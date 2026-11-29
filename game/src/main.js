// Boot + loop. Without ?shot= this is the live game: a fixed-step loop
// (60 Hz) reading the keyboard, playing sound events and drawing every
// frame. With ?shot=title|fight|special|ko the world is staged once from
// the real rules and the frozen frame is repainted, so a headless browser
// screenshot catches exactly that frame.
import { STEP } from './config.js';
import { EVENT, PHASE, World } from './world.js';
import { Keyboard } from './input.js';
import { Sound } from './audio.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam !== 0 ? seedParam : (Date.now() % 2147483647) || 1;
const world = new World(seed);
const keyboard = new Keyboard();
keyboard.attach();
const sound = new Sound();
let paused = false;

function playEvents(events) {
  if (events.has(EVENT.KO)) sound.ko();
  else if (events.has(EVENT.HIT)) sound.punch();
  if (events.has(EVENT.KNOCKDOWN)) sound.heavyPunch();
  if (events.has(EVENT.BLOCK)) sound.block();
  if (events.has(EVENT.JURUS)) sound.jurus();
  if (events.has(EVENT.BELL) || events.has(EVENT.TIME)) sound.bell();
}

if (shotName) {
  stageShot(shotName, world);
  draw(ctx, world);
  const repaint = () => {
    draw(ctx, world);
    requestAnimationFrame(repaint);
  };
  requestAnimationFrame(repaint);
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const { p1, p2, start, pause } = keyboard.read();
    if (pause && world.phase !== PHASE.TITLE) paused = !paused;
    if (start) {
      sound.ensure();
      if (world.phase === PHASE.TITLE || world.phase === PHASE.MATCH_END) {
        world.startMatch();
        paused = false;
      }
    }
    if (!paused) {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 5) {
        acc -= STEP;
        guard += 1;
        playEvents(world.step(p1, p2));
      }
      if (guard >= 5) acc = 0;
    }
    draw(ctx, world);
    if (paused) {
      ctx.fillStyle = 'rgba(10,6,16,0.6)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#f5e9c8';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
      ctx.font = '16px sans-serif';
      ctx.fillText('press P to resume', canvas.width / 2, canvas.height / 2 + 34);
      ctx.textAlign = 'left';
    }
  };
  requestAnimationFrame(frame);
}
