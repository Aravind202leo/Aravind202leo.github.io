(() => {
  'use strict';
  const scene = document.querySelector('.orbital');
  const stage = scene.querySelector('.orbital-stage');
  const canvas = scene.querySelector('canvas');
  const context = canvas.getContext('2d');
  const toggle = document.querySelector('#motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(pointer: fine)');
  let paused = reduced.matches;
  let visible = true;
  let frame = 0, last = 0, elapsed = 0;
  let width = 0, height = 0;
  let targetX = 0, targetY = 0, lookX = 0, lookY = 0;
  const tau = Math.PI * 2;

  function syncControl() {
    document.documentElement.classList.toggle('motion-paused', paused);
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'Resume animations' : 'Pause animations');
    toggle.innerHTML = paused ? '<span aria-hidden="true">▷</span> Resume motion' : '<span aria-hidden="true">Ⅱ</span> Pause motion';
  }

  function project(x, y, z, rotation = 0) {
    const co = Math.cos(rotation), si = Math.sin(rotation);
    const xx = x * co - z * si, zz = x * si + z * co;
    const pitch = -.22 + lookY * .08;
    const yy = y * Math.cos(pitch) - zz * Math.sin(pitch);
    const depth = y * Math.sin(pitch) + zz * Math.cos(pitch);
    const perspective = 650 / (650 + depth);
    return {x: width / 2 + (xx + lookX * 8) * perspective, y: height * .48 + (yy + lookY * 8) * perspective, z: depth};
  }

  function stroke(points, color, thickness = 1) {
    context.beginPath();
    points.forEach((p, i) => i ? context.lineTo(p.x, p.y) : context.moveTo(p.x, p.y));
    context.strokeStyle = color;
    context.lineWidth = thickness;
    context.stroke();
  }

  function draw() {
    if (!context || !width) return;
    context.clearRect(0, 0, width, height);
    const radius = Math.min(width * .29, height * .245, 122);
    const time = elapsed / 1000;
    const turn = time * .085 + lookX * .1;
    // A rotating latitude/longitude lattice wraps the shaded core.
    for (let longitude = 0; longitude < 12; longitude++) {
      const angle = longitude * tau / 12;
      const points = [];
      for (let step = 0; step <= 72; step++) {
        const latitude = step / 72 * tau;
        points.push(project(radius * Math.cos(latitude) * Math.cos(angle), radius * Math.sin(latitude), radius * Math.cos(latitude) * Math.sin(angle), turn));
      }
      stroke(points, 'rgba(206,244,160,.105)', .65);
    }
    for (let latitude = -3; latitude <= 3; latitude++) {
      const angle = latitude * Math.PI / 8, points = [];
      for (let step = 0; step <= 96; step++) {
        const theta = step / 96 * tau;
        points.push(project(radius * Math.cos(angle) * Math.cos(theta), radius * Math.sin(angle), radius * Math.cos(angle) * Math.sin(theta), turn));
      }
      stroke(points, 'rgba(206,244,160,.11)', .65);
    }
    // Three tilted paths carry luminous nodes, with fading trails and depth shading.
    const reach = Math.min(width * .40, height * .39);
    const paths = [
      {r: reach * .96, tilt: .38, lean: -.36, speed: .23, color: '202,243,154'},
      {r: reach * .92, tilt: 1.18, lean: .72, speed: -.17, color: '153,208,178'},
      {r: reach * 1.04, tilt: .91, lean: -1.02, speed: .115, color: '210,225,176'}
    ];
    paths.forEach((path, index) => {
      const point = theta => {
        const x = Math.cos(theta) * path.r;
        const y = Math.sin(theta) * path.r * Math.sin(path.tilt);
        const z = Math.sin(theta) * path.r * Math.cos(path.tilt);
        return project(x * Math.cos(path.lean) - y * Math.sin(path.lean), x * Math.sin(path.lean) + y * Math.cos(path.lean), z, lookX * .05);
      };
      let previous = point(0);
      for (let segment = 1; segment <= 150; segment++) {
        const next = point(segment / 150 * tau);
        stroke([previous, next], `rgba(${path.color},${next.z > 0 ? .12 : .36})`, .75);
        previous = next;
      }
      const head = time * path.speed + index * 2.2;
      for (let trail = 0; trail < 34; trail++) {
        const theta = head - trail * .014 * Math.sign(path.speed);
        stroke([point(theta), point(theta - .018 * Math.sign(path.speed))], `rgba(${path.color},${.65 * (1 - trail / 34)})`, 1.5);
      }
      const node = point(head);
      const glow = context.createRadialGradient(node.x, node.y, 0, node.x, node.y, 17);
      glow.addColorStop(0, `rgba(${path.color},.45)`);
      glow.addColorStop(1, `rgba(${path.color},0)`);
      context.fillStyle = glow; context.beginPath(); context.arc(node.x, node.y, 17, 0, tau); context.fill();
      context.fillStyle = '#e5ffd0'; context.beginPath(); context.arc(node.x, node.y, 2.4, 0, tau); context.fill();
      for (let knot = 0; knot < 5; knot++) {
        const p = point(head * .3 + knot * tau / 5);
        context.fillStyle = `rgba(${path.color},.5)`; context.beginPath(); context.arc(p.x, p.y, 1.3, 0, tau); context.fill();
      }
    });
    // Sparse drifting points make the scene feel spatial without visual noise.
    for (let i = 0; i < 25; i++) {
      const a = i * 2.39996 + time * .012;
      const r = radius * (1.25 + (i % 7) * .13);
      const p = project(Math.cos(a) * r, Math.sin(a) * r, Math.sin(i * 3) * 90);
      context.fillStyle = `rgba(208,237,173,${.18 + (i % 3) * .08})`;
      context.fillRect(p.x, p.y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
  }

  function tick(now) {
    frame = 0;
    if (paused || !visible || document.hidden) { last = 0; return; }
    elapsed += last ? Math.min(now - last, 50) : 0;
    last = now;
    lookX += (targetX - lookX) * .055;
    lookY += (targetY - lookY) * .055;
    stage.style.setProperty('--look-x', lookX.toFixed(3));
    stage.style.setProperty('--look-y', lookY.toFixed(3));
    draw();
    frame = requestAnimationFrame(tick);
  }
  function start() { if (!frame && !paused && visible && !document.hidden && context) frame = requestAnimationFrame(tick); }
  function stop() { cancelAnimationFrame(frame); frame = 0; last = 0; }
  function resize() {
    const rect = stage.getBoundingClientRect();
    width = rect.width; height = rect.height;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    if (context) context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }
  toggle.addEventListener('click', () => { paused = !paused; syncControl(); paused ? stop() : start(); });
  reduced.addEventListener('change', () => {
    paused = reduced.matches; targetX = targetY = lookX = lookY = 0;
    stage.style.setProperty('--look-x', 0); stage.style.setProperty('--look-y', 0);
    syncControl(); draw(); paused ? stop() : start();
  });
  stage.addEventListener('pointermove', event => {
    if (paused || reduced.matches || !finePointer.matches || event.pointerType === 'touch') return;
    const rect = stage.getBoundingClientRect();
    targetX = (event.clientX - rect.left) / rect.width * 2 - 1;
    targetY = (event.clientY - rect.top) / rect.height * 2 - 1;
  });
  stage.addEventListener('pointerleave', () => { targetX = targetY = 0; });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; visible ? start() : stop(); }, {threshold: .05}).observe(scene);
  new ResizeObserver(resize).observe(stage);
  syncControl(); resize(); start();
})();
