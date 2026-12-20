// Keyboard, mouse-drag and touch controls, normalised into one intent
// object the flight model reads: roll, pitch, rudder, throttle, brake.
export function createControls() {
  return { roll: 0, pitch: 0, rudder: 0, throttleUp: false, throttleDown: false, brake: false };
}
export function attachInput(canvas, controls, actions) {
  const keys = new Set();
  let pointer = null;
  const refresh = () => {
    const left = keys.has('ArrowLeft') ? 1 : 0;
    const right = keys.has('ArrowRight') ? 1 : 0;
    const up = keys.has('ArrowUp') ? 1 : 0;
    const down = keys.has('ArrowDown') ? 1 : 0;
    controls.roll = right - left + (pointer ? pointer.dx : 0);
    controls.pitch = up - down + (pointer ? -pointer.dy : 0);
    controls.rudder = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    controls.throttleUp = keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight');
    controls.throttleDown = keys.has('KeyS') || keys.has('ControlLeft');
    controls.brake = keys.has('Space');
    controls.roll = Math.max(-1, Math.min(1, controls.roll));
    controls.pitch = Math.max(-1, Math.min(1, controls.pitch));
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    refresh();
    actions.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => { keys.delete(event.code); refresh(); });
  window.addEventListener('blur', () => { keys.clear(); pointer = null; refresh(); });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: false };
    canvas.setPointerCapture(event.pointerId);
    actions.onPointerDown(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = (event.clientX - pointer.x) / 130;
    const dy = (event.clientY - pointer.y) / 110;
    if (Math.abs(dx) + Math.abs(dy) > 0.06) pointer.moved = true;
    pointer.dx = Math.max(-1, Math.min(1, dx));
    pointer.dy = Math.max(-1, Math.min(1, dy));
    refresh();
  });
  const release = (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const wasTap = !pointer.moved;
    pointer = null;
    refresh();
    if (wasTap) actions.onTap(event);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    actions.onWheel(event.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  return { refresh };
}
export function drawTouchButtons(ctx, W, H) {
  const s = H / 480;
  const buttons = [
    [70 * s, H - 210 * s, '◀'], [170 * s, H - 210 * s, '▶'],
    [W - 170 * s, H - 210 * s, '▲'], [W - 70 * s, H - 210 * s, '▼'],
  ];
  for (const [x, y, label] of buttons) {
    ctx.beginPath(); ctx.arc(x, y, 38 * s, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,18,30,0.4)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,224,160,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${26 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 2);
  }
  ctx.textBaseline = 'alphabetic';
}
