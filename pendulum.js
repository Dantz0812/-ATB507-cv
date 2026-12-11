(() => {
  const arm = document.querySelector('.pendulum');
  const card = arm.querySelector('.pass');
  const stage = arm.parentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let angle = reduced.matches ? 0 : -0.09;
  let speed = 0;
  let frame;
  let lastTime;
  let drag;
  let suppressClick = false;

  function paint() {
    arm.style.setProperty('--angle', angle + 'rad');
  }

  function swing(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.032);
    lastTime = now;
    speed += (-13 * Math.sin(angle) - 1.15 * speed) * dt;
    angle += speed * dt;
    if (reduced.matches || Math.abs(angle) + Math.abs(speed) < 0.002) {
      angle = speed = 0;
      paint();
      return;
    }
    paint();
    frame = requestAnimationFrame(swing);
  }

  function bearing(event) {
    const rect = stage.getBoundingClientRect();
    return Math.atan2(rect.left + rect.width / 2 - event.clientX,
      Math.max(1, event.clientY - rect.top - arm.offsetTop));
  }

  card.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    cancelAnimationFrame(frame);
    suppressClick = false;
    speed = 0;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
      offset: angle - bearing(event), time: event.timeStamp };
    card.setPointerCapture(event.pointerId);
  });

  card.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!suppressClick && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    suppressClick = true;
    const next = Math.max(-1.1, Math.min(1.1, bearing(event) + drag.offset));
    const dt = Math.max(0.008, (event.timeStamp - drag.time) / 1000);
    speed = Math.max(-3, Math.min(3, (next - angle) / dt));
    angle = next;
    drag.time = event.timeStamp;
    paint();
  });

  function release(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.timeStamp - drag.time > 90) speed = 0;
    drag = undefined;
    if (card.hasPointerCapture(event.pointerId)) card.releasePointerCapture(event.pointerId);
    lastTime = performance.now();
    frame = requestAnimationFrame(swing);
  }

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    card.addEventListener(type, release);
  }
  card.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) event.preventDefault();
    suppressClick = false;
  });
  lastTime = performance.now();
  frame = requestAnimationFrame(swing);
})();
