// Keyboard and mouse, reduced to what the game asks about each frame:
// which way the player is thrusting, whether they fired the pulse, and the
// edge-triggered keys (start, restart, pause, mute) the loop consumes once.

export function makeInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let mouseClicked = false;

  function keyName(event) {
    const key = event.key;
    if (key === ' ') return 'Space';
    return key.length === 1 ? key.toLowerCase() : key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(key);
    held.add(key);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    held.clear();
  });
  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    mouseClicked = true;
  });

  const radialKey = (up, down) => (held.has(up) ? 1 : 0) - (held.has(down) ? 1 : 0);

  return {
    /** -1 inward, 0 none, +1 outward, from Up/W (out) and Down/S (in). */
    radial() {
      return radialKey('ArrowUp', 'ArrowDown') || radialKey('w', 's');
    },
    /** -1 slow down, 0 none, +1 speed up, from Left/A and Right/D. */
    tangential() {
      return radialKey('ArrowRight', 'ArrowLeft') || radialKey('d', 'a');
    },
    /** True once per Space press or mouse click. */
    pulseFired() {
      const fired = pressed.has('Space') || mouseClicked;
      pressed.delete('Space');
      mouseClicked = false;
      return fired;
    },
    /** True once per press of any of the named keys; the press is consumed. */
    consume(...keys) {
      for (const key of keys) {
        if (pressed.has(key)) {
          pressed.delete(key);
          return true;
        }
      }
      return false;
    },
    /** Drop every queued press (used when the screen changes). */
    clearPressed() {
      pressed.clear();
      mouseClicked = false;
    },
  };
}
