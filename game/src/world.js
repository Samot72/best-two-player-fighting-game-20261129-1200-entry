// The match: rounds, timer, hit resolution, projectiles, hitstop, shake,
// sparks and damage numbers. Fighters own how they move; this file owns
// what happens when a move lands and when a round ends.
import {
  ARENA, FIGHTERS, GROUND_Y, HITSTOP, JURUS_COST, MAX_HP, MOVES, PROJECTILE,
  ROUND_TIME, ROUNDS_TO_WIN, SHAKE, STEP, VIEW,
} from './config.js';
import { Fighter, STATE } from './fighter.js';
import { mulberry32, range } from './random.js';

export const PHASE = {
  TITLE: 'title',
  INTRO: 'intro',
  FIGHT: 'fight',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
};

export const EVENT = {
  HIT: 1,
  BLOCK: 2,
  KNOCKDOWN: 4,
  KO: 8,
  JURUS: 16,
  BELL: 32,
  ROUND: 64,
  TIME: 128,
};

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class World {
  constructor(seed = 1234) {
    this.rng = mulberry32(seed);
    this.p1 = new Fighter(FIGHTERS.raka, 330, 1);
    this.p2 = new Fighter(FIGHTERS.kirana, 630, -1);
    this.phase = PHASE.TITLE;
    this.phaseFrame = 0;
    this.round = 1;
    this.timer = ROUND_TIME;
    this.winner = null;
    this.matchWinner = null;
    this.projectiles = [];
    this.particles = [];
    this.numbers = [];
    this.hitstop = 0;
    this.shake = 0;
    this.time = 0;
  }

  resetMatch() {
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.matchWinner = null;
    this.winner = null;
    this.resetRound();
  }

  resetRound() {
    this.p1.reset(330, 1);
    this.p2.reset(630, -1);
    this.projectiles = [];
    this.particles = [];
    this.numbers = [];
    this.hitstop = 0;
    this.shake = 0;
    this.timer = ROUND_TIME;
    this.phase = PHASE.INTRO;
    this.phaseFrame = 0;
    this.winner = null;
  }

  startMatch() {
    this.resetMatch();
    return EVENT.BELL;
  }

  spark(x, y, color, count, speed = 260) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const v = range(this.rng, speed * 0.3, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 60,
        life: range(this.rng, 0.18, 0.4),
        maxLife: 0.4,
        color,
        size: range(this.rng, 2, 5),
        gravity: 500,
      });
    }
  }

  dust(x, y, count = 6) {
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: x + range(this.rng, -14, 14),
        y: y - range(this.rng, 0, 6),
        vx: range(this.rng, -50, 50),
        vy: range(this.rng, -70, -10),
        life: range(this.rng, 0.3, 0.6),
        maxLife: 0.6,
        color: '#b99b6b',
        size: range(this.rng, 3, 7),
        gravity: -40,
      });
    }
  }

  damageNumber(x, y, text, color) {
    this.numbers.push({ x, y, text, color, life: 0.8, maxLife: 0.8 });
  }

  /** Resolve one attacker's active hitbox against the defender. */
  resolveHit(attacker, defender, inputDef, events) {
    const box = attacker.hitbox();
    if (!box || attacker.hitDone) return;
    const hurt = defender.hurtbox();
    if (!boxesOverlap(box, hurt)) return;
    const spec = MOVES[box.move];
    const damageKey = { jab: 'jabDamage', kick: 'kickDamage', sweep: 'sweepDamage', airKick: 'airDamage', jurus: 'jurusDamage' }[box.move];
    const damage = attacker.cfg[damageKey];
    attacker.hitDone = true;
    const hx = box.x + box.w / 2;
    const hy = box.y + box.h / 2;
    if (defender.isBlocking(inputDef, attacker) && !spec.unblockable) {
      const result = defender.takeBlock(spec, attacker);
      this.spark(hx, hy, '#7fe7dc', 8, 200);
      this.damageNumber(hx, hy - 30, 'BLOCK', '#7fe7dc');
      this.hitstop = Math.max(this.hitstop, 3);
      events.add(EVENT.BLOCK);
      if (result === 'ko') this.endRound(attacker, defender, events, true);
      return;
    }
    const result = defender.takeHit(spec, damage, attacker);
    attacker.gainMeter(spec.meter);
    defender.gainMeter(5);
    const heavy = damage >= 8 || spec.knockdown;
    this.spark(hx, hy, '#ffd23f', heavy ? 16 : 10, heavy ? 340 : 260);
    this.damageNumber(hx, hy - 34, String(damage), '#ffffff');
    this.hitstop = Math.max(this.hitstop, heavy ? HITSTOP.heavy : HITSTOP.light);
    this.shake = Math.max(this.shake, heavy ? SHAKE.heavy : SHAKE.light);
    if (defender.state === STATE.KNOCKDOWN) this.dust(defender.x, GROUND_Y, 10);
    if (result === 'ko') {
      this.endRound(attacker, defender, events, true);
      events.add(EVENT.KO);
    } else if (result === 'knockdown') {
      events.add(EVENT.KNOCKDOWN);
    } else {
      events.add(EVENT.HIT);
    }
  }

  /** Resolve a projectile against a fighter (same block rules, chip 2). */
  resolveProjectile(proj, defender, inputDef, events) {
    const box = { x: proj.x - PROJECTILE.width / 2, y: proj.y - PROJECTILE.height / 2, w: PROJECTILE.width, h: PROJECTILE.height };
    if (!boxesOverlap(box, defender.hurtbox())) return false;
    const spec = MOVES.jurus;
    if (defender.isBlocking(inputDef, proj.owner)) {
      const result = defender.takeBlock(spec, proj.owner);
      defender.hp = Math.max(0, defender.hp - 1);
      this.spark(proj.x, proj.y, '#7fe7dc', 10, 220);
      this.damageNumber(proj.x, proj.y - 30, 'BLOCK', '#7fe7dc');
      events.add(EVENT.BLOCK);
      if (result === 'ko' || defender.hp <= 0) {
        defender.state = STATE.KO;
        this.endRound(proj.owner, defender, events, true);
        events.add(EVENT.KO);
      }
      return true;
    }
    const result = defender.takeHit(spec, proj.owner.cfg.jurusDamage, proj.owner);
    proj.owner.gainMeter(6);
    this.spark(proj.x, proj.y, proj.owner.cfg.accent, 18, 360);
    this.damageNumber(proj.x, proj.y - 34, String(proj.owner.cfg.jurusDamage), '#ffffff');
    this.hitstop = Math.max(this.hitstop, HITSTOP.medium);
    this.shake = Math.max(this.shake, SHAKE.medium);
    if (result === 'ko') {
      this.endRound(proj.owner, defender, events, true);
      events.add(EVENT.KO);
    } else {
      events.add(EVENT.HIT);
    }
    return true;
  }

  endRound(winner, loser, events, byKo) {
    if (this.phase !== PHASE.FIGHT) return;
    this.winner = winner;
    winner.roundsWon += 1;
    winner.state = STATE.WIN;
    winner.frame = 0;
    winner.move = null;
    winner.vx = 0;
    this.phase = PHASE.ROUND_END;
    this.phaseFrame = 0;
    if (byKo) {
      this.hitstop = Math.max(this.hitstop, HITSTOP.ko);
      this.shake = SHAKE.heavy;
    }
    events.add(EVENT.ROUND);
  }

  endRoundByTime(events) {
    if (this.phase !== PHASE.FIGHT) return;
    const a = this.p1;
    const b = this.p2;
    if (a.hp === b.hp) {
      // A drawn round is replayed: no pip, same round again.
      this.resetRound();
      events.add(EVENT.TIME);
      return;
    }
    const winner = a.hp > b.hp ? a : b;
    const loser = winner === a ? b : a;
    loser.state = STATE.KO;
    loser.frame = 0;
    this.endRound(winner, loser, events, false);
    events.add(EVENT.TIME);
  }

  /** Keep the fighters from walking through each other. */
  separateBodies() {
    const a = this.p1;
    const b = this.p2;
    if (!a.onGround || !b.onGround) return;
    const overlap = (a.width + b.width) / 2 - Math.abs(a.x - b.x);
    if (overlap <= 0) return;
    const push = overlap / 2;
    if (a.x < b.x) {
      a.x = Math.max(ARENA.left + a.width / 2, a.x - push);
      b.x = Math.min(ARENA.right - b.width / 2, b.x + push);
    } else {
      a.x = Math.min(ARENA.right - a.width / 2, a.x + push);
      b.x = Math.max(ARENA.left + b.width / 2, b.x - push);
    }
  }

  step(input1, input2) {
    const events = new Set();
    this.time += STEP;

    if (this.phase === PHASE.INTRO) {
      this.phaseFrame += 1;
      if (this.phaseFrame === 1) events.add(EVENT.BELL);
      if (this.phaseFrame >= 100) {
        this.phase = PHASE.FIGHT;
        this.phaseFrame = 0;
      }
      return events;
    }
    if (this.phase === PHASE.ROUND_END) {
      this.phaseFrame += 1;
      this.updateEffects();
      if (this.phaseFrame >= 150) {
        if (this.winner && this.winner.roundsWon >= ROUNDS_TO_WIN) {
          this.matchWinner = this.winner;
          this.phase = PHASE.MATCH_END;
          this.phaseFrame = 0;
        } else {
          this.round += 1;
          this.resetRound();
        }
      }
      return events;
    }
    if (this.phase !== PHASE.FIGHT) return events;

    // Hitstop freezes the fighters but the clock of effects still runs.
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      this.updateEffects();
      return events;
    }

    // Spawn a jurus wave the moment its startup ends.
    for (const fighter of [this.p1, this.p2]) {
      if (fighter.state === STATE.ATTACK && fighter.move === 'jurus' && fighter.frame === MOVES.jurus.startup && !fighter.jurusSpawned) {
        fighter.jurusSpawned = true;
        const front = fighter.x + (fighter.facing * fighter.width) / 2;
        this.projectiles.push({
          x: front + fighter.facing * 30,
          y: GROUND_Y - 62,
          vx: fighter.facing * PROJECTILE.speed,
          owner: fighter,
          life: PROJECTILE.life,
        });
        events.add(EVENT.JURUS);
      }
      if (fighter.move !== 'jurus') fighter.jurusSpawned = false;
    }

    this.p1.update(input1, this.p2);
    this.p2.update(input2, this.p1);
    this.separateBodies();

    this.resolveHit(this.p1, this.p2, input2, events);
    if (this.phase === PHASE.FIGHT) this.resolveHit(this.p2, this.p1, input1, events);

    // Projectiles travel, clash and expire.
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const proj = this.projectiles[i];
      proj.x += proj.vx * STEP;
      proj.life -= STEP;
      const foe = proj.owner === this.p1 ? this.p2 : this.p1;
      const foeInput = proj.owner === this.p1 ? input2 : input1;
      let dead = proj.life <= 0 || proj.x < ARENA.left - 60 || proj.x > ARENA.right + 60;
      if (!dead && this.phase === PHASE.FIGHT) dead = this.resolveProjectile(proj, foe, foeInput, events);
      if (!dead) {
        for (let j = this.projectiles.length - 1; j >= 0; j -= 1) {
          const other = this.projectiles[j];
          if (other !== proj && other.owner !== proj.owner && Math.abs(other.x - proj.x) < 40) {
            this.spark((proj.x + other.x) / 2, proj.y, '#ffffff', 14, 300);
            this.projectiles.splice(j, 1);
            dead = true;
            break;
          }
        }
      }
      if (dead) this.projectiles.splice(i, 1);
    }

    // Round clock.
    if (this.phase === PHASE.FIGHT) {
      this.timer -= STEP;
      if (this.timer <= 0) {
        this.timer = 0;
        this.endRoundByTime(events);
      }
    }

    this.updateEffects();
    return events;
  }

  updateEffects() {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= STEP;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * STEP;
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
    }
    for (let i = this.numbers.length - 1; i >= 0; i -= 1) {
      const n = this.numbers[i];
      n.life -= STEP;
      n.y -= 42 * STEP;
      if (n.life <= 0) this.numbers.splice(i, 1);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.6);
  }
}
