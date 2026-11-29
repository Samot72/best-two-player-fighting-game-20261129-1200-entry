// Keyboard for two players on one keyboard, plus start/pause. Each step
// the game reads a snapshot: held keys, and the presses that landed since
// the last snapshot (edge-triggered, so a tap is one attack, not a held
// combo). Prevents the page scrolling on arrows and space.
const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  KeyF: 'jab', KeyG: 'kick', KeyH: 'sweep', KeyJ: 'jurus',
};
const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyK: 'jab', KeyL: 'kick', Semicolon: 'sweep', Quote: 'jurus',
};

function blankInput() {
  return {
    left: false, right: false, up: false, down: false,
    jab: false, kick: false, sweep: false, jurus: false,
    upPressed: false, jabPressed: false, kickPressed: false,
    sweepPressed: false, jurusPressed: false,
  };
}

export class Keyboard {
  constructor() {
    this.held1 = new Set();
    this.held2 = new Set();
    this.pressed1 = new Set();
    this.pressed2 = new Set();
    this.startPressed = false;
    this.pausePressed = false;
    this.anyKey = false;
    this.onKeyDown = (event) => {
      if (event.code === 'Space' || event.code === 'Enter') {
        this.startPressed = true;
        this.anyKey = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyP' || event.code === 'Escape') {
        this.pausePressed = true;
        event.preventDefault();
        return;
      }
      const action1 = P1_KEYS[event.code];
      if (action1) {
        if (!event.repeat) this.pressed1.add(action1);
        this.held1.add(action1);
        this.anyKey = true;
        event.preventDefault();
        return;
      }
      const action2 = P2_KEYS[event.code];
      if (action2) {
        if (!event.repeat) this.pressed2.add(action2);
        this.held2.add(action2);
        this.anyKey = true;
        event.preventDefault();
      }
    };
    this.onKeyUp = (event) => {
      const action1 = P1_KEYS[event.code];
      if (action1) this.held1.delete(action1);
      const action2 = P2_KEYS[event.code];
      if (action2) this.held2.delete(action2);
    };
    this.onPointer = () => {
      this.startPressed = true;
      this.anyKey = true;
    };
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointerdown', this.onPointer);
  }

  snapshot(held, pressed) {
    const input = blankInput();
    for (const key of held) input[key] = true;
    for (const key of pressed) {
      if (key === 'up') input.upPressed = true;
      if (key === 'jab') input.jabPressed = true;
      if (key === 'kick') input.kickPressed = true;
      if (key === 'sweep') input.sweepPressed = true;
      if (key === 'jurus') input.jurusPressed = true;
    }
    return input;
  }

  /** Read both players' inputs for one step and clear the edge presses. */
  read() {
    const p1 = this.snapshot(this.held1, this.pressed1);
    const p2 = this.snapshot(this.held2, this.pressed2);
    this.pressed1.clear();
    this.pressed2.clear();
    const start = this.startPressed;
    const pause = this.pausePressed;
    this.startPressed = false;
    this.pausePressed = false;
    return { p1, p2, start, pause };
  }
}
