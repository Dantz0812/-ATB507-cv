(() => {
  const canvas = document.getElementById('burn-intro');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');



  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const duration = 3200;
  const ignition = 450;
  const segments = 144;
  const sparks = [];
  let width;
  let height;
  let frame;
  let deadline;
  let start;

  function resize() {
    width = innerWidth;
    height = innerHeight;
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#090807';
    ctx.fillRect(0, 0, width, height);
  }

  function finish() {
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    canvas.hidden = true;
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointerdown', finish);
    window.removeEventListener('keydown', skipOnKey);
    window.removeEventListener('pagehide', finish);
    motion.removeEventListener('change', finish);
  }

  function skipOnKey(event) {
    if (event.key === 'Escape' || event.key === 'Tab') finish();
  }

  function edge(angle, radius, time) {
    const irregularity = Math.sin(5 * angle + time * 1.8) * .062 +
      Math.sin(9 * angle - time * 2.1) * .031 +
      Math.sin(23 * angle + time * 5.2) * .018 +
      Math.sin(49 * angle - time * 8) * .007;
    return radius * (1 + irregularity);
  }

  function draw(now) {
    start ??= now;
    const elapsed = now - start;
    if (elapsed >= duration) {
      finish();
      return;
    }

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#090807';
    ctx.fillRect(0, 0, width, height);

    if (elapsed >= ignition) {
      const progress = (elapsed - ignition) / (duration - ignition);
      const time = elapsed / 1000;
      const radius = 2 + Math.hypot(width, height) * .66 * progress ** 1.34;
      const x = width / 2;
      const y = height / 2;
      const outline = new Path2D();

      for (let i = 0; i <= segments; i++) {
        const angle = i / segments * Math.PI * 2;
        const distance = edge(angle, radius, time);
        const px = x + Math.cos(angle) * distance;
        const py = y + Math.sin(angle) * distance;
        if (i === 0) outline.moveTo(px, py);
        else outline.lineTo(px, py);
      }
      outline.closePath();

      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill(outline);
      ctx.globalCompositeOperation = 'source-over';

      const heat = Math.min(1, progress * 17, (1 - progress) * 9);
      ctx.save();
      ctx.globalAlpha = heat;
      ctx.lineJoin = 'round';
      ctx.shadowBlur = 24;
      ctx.shadowColor = '#ff511b';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#b83216b3';
      ctx.stroke(outline);
      ctx.shadowBlur = 9;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ff762f';
      ctx.stroke(outline);
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = '#ffd99b';
      ctx.stroke(outline);
      ctx.restore();

      for (let i = 0; i < 3; i++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = edge(angle, radius, time);
        sparks.push({
          x: x + Math.cos(angle) * distance,
          y: y + Math.sin(angle) * distance,
          vx: Math.cos(angle) * (16 + Math.random() * 65),
          vy: Math.sin(angle) * 32 - 24 - Math.random() * 85,
          birth: elapsed,
          life: 180 + Math.random() * 380,
          size: .6 + Math.random() * 1.5,
        });
      }

      while (sparks.length && elapsed - sparks[0].birth > 560) sparks.shift();
      for (const spark of sparks) {
        const age = elapsed - spark.birth;
        if (age >= spark.life) continue;
        ctx.globalAlpha = heat * (1 - age / spark.life);
        ctx.fillStyle = '#ffad55';
        ctx.beginPath();
        ctx.arc(spark.x + spark.vx * age / 1000, spark.y + spark.vy * age / 1000, spark.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    frame = requestAnimationFrame(draw);
  }

  function play() {
    finish();
    start = undefined;
    sparks.length = 0;
    resize();
    canvas.hidden = false;
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', skipOnKey);
    window.addEventListener('pagehide', finish);
    motion.addEventListener('change', finish);
    deadline = setTimeout(finish, duration + 900);
    frame = requestAnimationFrame(draw);
  }

  document.getElementById('replay').addEventListener('click', play);
  if (!motion.matches && (!location.hash || location.hash === '#top')) {
    resize();
    canvas.hidden = false;
    const whenVisible = () => {
      if (document.hidden) {
        document.addEventListener('visibilitychange', whenVisible, { once: true });
      } else {
        play();
      }
    };
    window.addEventListener('load', whenVisible, { once: true });
  }
})();
