// One fighter: position, facing, health, meter and the state machine that
// turns held keys into walks, jumps, blocks and attacks. Hit resolution
// lives in world.js; this file only owns how a fighter moves and what its
// current hurtbox and hitbox are.
import {
  ARENA, GROUND_Y, GRAVITY, JURUS_COST, MAX_HP, MAX_METER, MOVES, STEP,
} from './config.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  BLOCKSTUN: 'blockstun',
  KNOCKDOWN: 'knockdown',
  DOWN: 'down',
  KO: 'ko',
  WIN: 'win',
};

const BUSY = new Set([STATE.ATTACK, STATE.HIT, STATE.BLOCKSTUN, STATE.KNOCKDOWN, STATE.DOWN, STATE.KO, STATE.WIN]);

export class Fighter {
  constructor(cfg, x, facing) {
    this.cfg = cfg;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = MAX_HP;
    this.meter = 0;
    this.roundsWon = 0;
    this.state = STATE.IDLE;
    this.frame = 0;
    this.move = null;
    this.onGround = true;
    this.walkPhase = 0;
    this.hitDone = false;
    this.airKickDone = false;
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = MAX_HP;
    this.meter = 0;
    this.state = STATE.IDLE;
    this.frame = 0;
    this.move = null;
    this.onGround = true;
    this.walkPhase = 0;
    this.hitDone = false;
    this.airKickDone = false;
  }

  get busy() {
    return BUSY.has(this.state);
  }

  get width() {
    return this.cfg.width;
  }

  get height() {
    if (this.state === STATE.CROUCH || this.state === STATE.BLOCK) return this.cfg.height * 0.72;
    if (this.state === STATE.DOWN || this.state === STATE.KNOCKDOWN) return this.cfg.height * 0.42;
    return this.cfg.height;
  }

  /** Hurtbox in world coordinates, anchored at the fighter's feet. */
  hurtbox() {
    const h = this.height;
    return { x: this.x - this.width / 2, y: this.y - h, w: this.width, h };
  }

  /** Active attack hitbox, or null when no move is in its active frames. */
  hitbox() {
    if (this.state !== STATE.ATTACK || !this.move) return null;
    const spec = MOVES[this.move];
    if (this.frame < spec.startup || this.frame >= spec.startup + spec.active) return null;
    const reach = spec.reach;
    const front = this.x + (this.facing * this.width) / 2;
    const x = this.facing === 1 ? front : front - reach;
    const y = this.move === 'sweep' ? this.y - 26 : this.y - spec.height - 18;
    return { x, y, w: reach, h: spec.height, move: this.move };
  }

  /** True while the fighter is holding away from the foe on the ground. */
  isBlocking(input, foe) {
    if (!this.onGround || this.busy) return false;
    const away = foe.x > this.x ? input.left : input.right;
    return away || input.down;
  }

  startAttack(name) {
    this.state = STATE.ATTACK;
    this.move = name;
    this.frame = 0;
    this.hitDone = false;
    if (name === 'jurus') this.meter -= JURUS_COST;
  }

  takeHit(spec, damage, foe) {
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0) {
      this.state = STATE.KO;
      this.frame = 0;
      this.move = null;
      this.vx = foe.facing * 260;
      this.vy = -260;
      this.onGround = false;
      return 'ko';
    }
    if (spec.knockdown) {
      this.state = STATE.KNOCKDOWN;
      this.frame = 0;
      this.move = null;
      this.vx = foe.facing * 320;
      this.vy = -300;
      this.onGround = false;
      return 'knockdown';
    }
    this.state = STATE.HIT;
    this.frame = 0;
    this.stunFrames = spec.hitstun;
    this.move = null;
    this.vx = foe.facing * spec.push;
    return 'hit';
  }

  takeBlock(spec, foe) {
    this.hp = Math.max(0, this.hp - 1);
    this.state = STATE.BLOCKSTUN;
    this.frame = 0;
    this.stunFrames = spec.blockstun;
    this.move = null;
    this.vx = foe.facing * spec.push * 0.6;
    return this.hp <= 0 ? 'ko' : 'block';
  }

  gainMeter(amount) {
    this.meter = Math.min(MAX_METER, this.meter + amount);
  }

  /** One fixed step. `input` carries held keys plus edge-triggered presses. */
  update(input, foe) {
    // Face the opponent whenever free to act.
    if (!this.busy) this.facing = foe.x >= this.x ? 1 : -1;

    switch (this.state) {
      case STATE.HIT:
        this.frame += 1;
        if (this.frame >= (this.stunFrames ?? 11)) {
          this.state = STATE.IDLE;
          this.frame = 0;
        }
        break;
      case STATE.BLOCKSTUN: {
        this.frame += 1;
        if (this.frame >= (this.stunFrames ?? 7)) {
          this.state = STATE.IDLE;
          this.frame = 0;
        }
        break;
      }
      case STATE.KNOCKDOWN:
        this.frame += 1;
        if (this.onGround && this.frame >= 26) {
          this.state = STATE.DOWN;
          this.frame = 0;
        }
        break;
      case STATE.DOWN:
        this.frame += 1;
        if (this.frame >= 30) {
          this.state = STATE.IDLE;
          this.frame = 0;
        }
        break;
      case STATE.ATTACK: {
        this.frame += 1;
        const spec = MOVES[this.move];
        if (this.frame >= spec.startup + spec.active + spec.recovery) {
          this.state = this.onGround ? STATE.IDLE : STATE.JUMP;
          this.frame = 0;
          this.move = null;
        }
        break;
      }
      case STATE.KO:
      case STATE.WIN:
        this.frame += 1;
        break;
      default: {
        // Free to act: walk, jump, crouch, guard, attack. Holding away
        // guards and steps back slowly; a block only counts when a hit
        // lands while the guard is held (world.js checks isBlocking).
        const away = foe.x > this.x ? input.left : input.right;
        const toward = foe.x > this.x ? input.right : input.left;
        if (input.down && this.onGround) {
          this.state = away ? STATE.BLOCK : STATE.CROUCH;
          this.vx = 0;
        } else {
          this.state = STATE.IDLE;
          this.vx = 0;
          if (toward) {
            this.vx = this.facing * this.cfg.walk;
            this.state = STATE.WALK;
            this.walkPhase += STEP * 9;
          } else if (away) {
            this.vx = -this.facing * this.cfg.walk * 0.7;
            this.state = STATE.BLOCK;
          }
        }
        if (input.upPressed && this.onGround) {
          this.vy = -this.cfg.jump;
          this.onGround = false;
          this.state = STATE.JUMP;
        }
        if (this.onGround) {
          if (input.jabPressed) this.startAttack('jab');
          else if (input.kickPressed) this.startAttack('kick');
          else if (input.sweepPressed) this.startAttack('sweep');
          else if (input.jurusPressed && this.meter >= JURUS_COST) this.startAttack('jurus');
        } else if (input.kickPressed && !this.airKickDone) {
          this.airKickDone = true;
          this.startAttack('airKick');
        }
        break;
      }
    }

    // Physics: gravity, ground, arena walls. Knockback decays on the ground.
    if (!this.onGround) this.vy += GRAVITY * STEP;
    this.x += this.vx * STEP;
    this.y += this.vy * STEP;
    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      this.vy = 0;
      this.onGround = true;
      if (this.state === STATE.JUMP) this.state = STATE.IDLE;
      if (this.state === STATE.KNOCKDOWN) this.vx = 0;
      this.airKickDone = false;
    }
    if (this.onGround && (this.state === STATE.HIT || this.state === STATE.BLOCKSTUN)) {
      this.vx *= 0.82;
      if (Math.abs(this.vx) < 8) this.vx = 0;
    }
    const half = this.width / 2;
    this.x = Math.max(ARENA.left + half, Math.min(ARENA.right - half, this.x));
  }
}
