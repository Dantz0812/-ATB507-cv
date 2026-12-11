(() => {
  const canvas = document.querySelector('.stage-dots');
  const stage = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const light = stage.querySelector('.model-page');
  const studio = Boolean(stage.querySelector('.studio-header'));
  const pointerSurface = studio ? window : stage;
  const isBackground = target => !target.closest('a, button, input, select, textarea, iframe, .pendulum, .dice-game');
  const pitch = 15;
  let traces = [];
  let rings = [];
  let press;
  let frame;
  let width;
  let height;

  function animate() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    ctx.clearRect(0, 0, width, height);
    traces = traces.filter(p => now - p.time < (studio ? 500 : 300));
    rings = rings.filter(p => now - p.time < 850);
    // Visit only grid cells within each stroke or wave, leaving the static grid to CSS.
    for (const point of [...traces, ...rings]) {
      const age = Math.max(0, now - point.time);
      const radius = point.wave ? age * 0.36 : 0;
      const spread = point.wave ? 19 : (studio ? 62 : 42);
      const reach = radius + spread;
      ctx.fillStyle = light ? '#796249' : (point.wave ? '#ffedd9' : '#cfcec9');
      for (let x = Math.max(pitch / 2, Math.ceil((point.x - reach) / pitch - .5) * pitch + pitch / 2); x <= Math.min(width, point.x + reach); x += pitch) {
        for (let y = Math.max(pitch / 2, Math.ceil((point.y - reach) / pitch - .5) * pitch + pitch / 2); y <= Math.min(height, point.y + reach); y += pitch) {
          const distance = Math.hypot(x - point.x, y - point.y);
          const strength = (1 - Math.abs(distance - radius) / spread) * (1 - age / (point.wave ? 850 : (studio ? 500 : 300)));
          if (strength <= 0) continue;
          ctx.globalAlpha = strength * (point.wave || studio ? .9 : .48);
          ctx.beginPath();
          ctx.arc(x, y, .7 + strength * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
    if (traces.length || rings.length) animate();
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    animate();
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, time: performance.now() };
  }

  pointerSurface.addEventListener('pointermove', event => {
    if (press && event.pointerId === press.id && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9) press = null;
    if ((motion.matches && !studio) || (!studio && !isBackground(event.target)) || event.pointerType === 'touch' || event.buttons) return;
    if (motion.matches) traces.length = 0;
    traces.push(point(event));
    if (traces.length > 24) traces.shift();
    animate();
  });
  pointerSurface.addEventListener('pointerdown', event => {
    press = !motion.matches && event.isPrimary && event.button === 0 && isBackground(event.target)
      ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
  });
  pointerSurface.addEventListener('pointerup', event => {
    if (press?.id !== event.pointerId) return;
    if (isBackground(event.target) && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 9) {
      rings.push({ ...point(event), wave: true });
      if (rings.length > 4) rings.shift();
      animate();
    }
    press = null;
  });
  pointerSurface.addEventListener('pointercancel', () => { press = null; });
  new ResizeObserver(resize).observe(canvas);
  resize();
})();
