// Screenshot staging: each scene plays the real rules forward from a fresh
// match for a fixed, scripted sequence, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
//   ?shot=title   — title screen, both fighters posed in the ring
//   ?shot=fight   — mid-fight: Raka's kick lands on Kirana, spark + number
//   ?shot=special — Raka's jurus wave travelling mid-screen
//   ?shot=ko      — round end: K.O. banner, Kirana down, Raka's win pose
import { PHASE } from './world.js';
import { STATE } from './fighter.js';

function blankInput() {
  return {
    left: false, right: false, up: false, down: false,
    jab: false, kick: false, sweep: false, jurus: false,
    upPressed: false, jabPressed: false, kickPressed: false,
    sweepPressed: false, jurusPressed: false,
  };
}

function towardInput(fighter, foe) {
  const input = blankInput();
  if (foe.x > fighter.x) input.right = true;
  else input.left = true;
  return input;
}

/** Step through the intro (100 frames) with no input. */
function skipIntro(world) {
  const none = blankInput();
  for (let i = 0; i < 100; i += 1) world.step(none, none);
}

/** Step up to `limit` frames; stop early when `done(world)` is true. */
function runUntil(world, limit, done, script) {
  for (let i = 0; i < limit; i += 1) {
    const { p1, p2 } = script(i);
    world.step(p1, p2);
    if (done(world)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the phase to draw. Any other
 * name is the title scene.
 */
export function stageShot(name, world) {
  world.resetMatch();
  if (name !== 'fight' && name !== 'special' && name !== 'ko') {
    world.phase = PHASE.TITLE;
    world.phaseFrame = 0;
    return PHASE.TITLE;
  }

  skipIntro(world);
  if (name === 'fight') {
    // Both walk in; when close, Raka kicks. Freeze two frames into the
    // hitstop so the spark, the damage number and the extended leg show.
    runUntil(world, 600, (w) => w.p2.hp < 100, (i) => {
      const gap = Math.abs(world.p2.x - world.p1.x);
      const p1 = towardInput(world.p1, world.p2);
      const p2 = towardInput(world.p2, world.p1);
      if (gap < 120) {
        p1.left = false;
        p1.right = false;
        if (i % 30 === 0) p1.kickPressed = true;
      }
      return { p1, p2 };
    });
    const none = blankInput();
    world.step(none, none);
    world.step(none, none);
    return PHASE.FIGHT;
  }

  if (name === 'special') {
    // Full meter, then the jurus. Freeze with the wave mid-screen.
    world.p1.meter = 100;
    runUntil(world, 300, (w) => w.projectiles.length > 0 && w.projectiles[0].x >= 470, () => {
      const p1 = blankInput();
      const p2 = blankInput();
      if (world.p1.state !== STATE.ATTACK) p1.jurusPressed = true;
      return { p1, p2 };
    });
    return PHASE.FIGHT;
  }

  // ko: Kirana is one jab from losing; Raka walks in and finishes the round.
  // Freeze 30 frames into the round end so the K.O. banner is up and
  // Kirana is down on the dirt.
  world.p2.hp = 6;
  runUntil(world, 600, (w) => w.phase === PHASE.ROUND_END && w.phaseFrame >= 30, (i) => {
    const gap = Math.abs(world.p2.x - world.p1.x);
    const p1 = towardInput(world.p1, world.p2);
    const p2 = blankInput();
    if (gap < 90) {
      p1.left = false;
      p1.right = false;
      if (i % 24 === 0) p1.jabPressed = true;
    }
    return { p1, p2 };
  });
  return world.phase;
}
