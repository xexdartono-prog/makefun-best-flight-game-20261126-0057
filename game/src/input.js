// Keyboard and mouse flight controls. The game reads one plain state object each frame:
// pitch and turn in -1..1, throttle nudges, and one-shot presses for pause/restart/gear.

export function createInput(canvas) {
  const held = new Set();
  const state = {
    pitch: 0,
    turn: 0,
    throttleDelta: 0,
    mouseSteerX: 0,
    mouseSteerY: 0,
    mouseBoost: false,
    pressed: new Set(),
  };

  function onKeyDown(event) {
    const code = event.code;
    if (
      code.startsWith('Arrow') ||
      code === 'Space' ||
      code === 'ShiftLeft' ||
      code === 'ControlLeft'
    ) {
      event.preventDefault();
    }
    if (!event.repeat) state.pressed.add(code);
    held.add(code);
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    state.mouseSteerX = clamp(nx * 1.4, -1, 1);
    state.mouseSteerY = clamp(-ny * 1.4, -1, 1);
  }

  function onPointerDown(event) {
    state.mouseBoost = true;
    state.pressed.add('MouseDown');
    onPointerMove(event);
  }

  function onPointerUp() {
    state.mouseBoost = false;
  }

  function onWheel(event) {
    event.preventDefault();
    state.throttleDelta += event.deltaY < 0 ? 0.08 : -0.08;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  // Fold the raw devices into this frame's control axes, then clear one-shot presses.
  function poll() {
    let pitch = 0;
    let turn = 0;
    if (held.has('ArrowUp') || held.has('KeyW')) pitch += 1;
    if (held.has('ArrowDown') || held.has('KeyS')) pitch -= 1;
    if (held.has('ArrowLeft') || held.has('KeyA')) turn -= 1;
    if (held.has('ArrowRight') || held.has('KeyD')) turn += 1;
    if (pitch === 0) pitch = state.mouseSteerY;
    if (turn === 0) turn = state.mouseSteerX;
    state.pitch = clamp(pitch, -1, 1);
    state.turn = clamp(turn, -1, 1);
    if (held.has('ShiftLeft') || held.has('ShiftRight') || state.mouseBoost) {
      state.throttleDelta += 0.012;
    }
    if (held.has('ControlLeft') || held.has('ControlRight') || held.has('Space')) {
      state.throttleDelta -= 0.012;
    }
    const pressed = new Set(state.pressed);
    state.pressed.clear();
    const throttleDelta = state.throttleDelta;
    state.throttleDelta = 0;
    return { pitch: state.pitch, turn: state.turn, throttleDelta, pressed };
  }

  return { poll };
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
