// Keyboard + mouse input for the canvas. The game polls this once per
// frame: clicks are consumed as a list, keys as a pressed-this-frame set.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.clicks = []; // {x, y} in canvas space, consumed each frame
    this.pressed = new Set(); // key codes pressed since last poll
    this.mouse = { x: 0, y: 0 };

    canvas.addEventListener('click', (ev) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
      this.mouse = { x, y };
      this.clicks.push({ x, y });
    });

    canvas.addEventListener('mousemove', (ev) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse = {
        x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
        y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
      };
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.code === 'Tab') ev.preventDefault();
      if (ev.repeat) return;
      this.pressed.add(ev.code);
    });
  }

  // All clicks since the last call; clears the queue.
  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  // True if the key was pressed since the last call; clears the set.
  takeKeys() {
    const out = this.pressed;
    this.pressed = new Set();
    return out;
  }

  static inside(x, y, rect) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }
}
