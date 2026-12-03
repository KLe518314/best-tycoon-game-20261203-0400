// Keyboard + mouse input, mapped to the game's 1280x720 logical field. Actions are edge
// triggered: takeActions() returns what was pressed since the last call, then clears it.

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_MUTE = 1 << 2;
export const ACTION_STAFF = 1 << 3;
export const ACTION_CLOSE = 1 << 4;
export const ACTION_SPEED = 1 << 5;

export function createInput(canvas, fieldWidth, fieldHeight) {
  let actions = 0;
  let click = null;
  let mouse = { x: 0, y: 0, inside: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * fieldWidth,
      y: ((event.clientY - rect.top) / rect.height) * fieldHeight,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    switch (event.key) {
      case 'Enter':
      case ' ':
        actions |= ACTION_CONFIRM;
        event.preventDefault();
        break;
      case 'p':
      case 'P':
      case 'Escape':
        actions |= ACTION_PAUSE;
        break;
      case 'm':
      case 'M':
        actions |= ACTION_MUTE;
        break;
      case 'h':
      case 'H':
        actions |= ACTION_STAFF;
        break;
      case 'Tab':
        actions |= ACTION_SPEED;
        event.preventDefault();
        break;
      default:
        break;
    }
  });

  canvas.addEventListener('click', (event) => {
    click = toLogical(event);
  });
  canvas.addEventListener('mousemove', (event) => {
    mouse = { ...toLogical(event), inside: true };
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    mouse() {
      return mouse;
    },
  };
}
