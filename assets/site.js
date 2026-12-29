/* Hologram, live checks and the scroll rail. The page works without this file. */
(() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const net = document.querySelector('.net'), links = [...net.querySelectorAll('ol a')], wires = [...net.querySelectorAll('.wire')];

  /* ---- hologram: shapes.bin holds a server rack, then one shape per link, in the same order ---- */
  const N = 6000, box = net.querySelector('.holo'), cv = box.querySelector('canvas'), cap = box.querySelector('p'), c = cv.getContext('2d');
  const touch = matchMedia('(hover:none)').matches, hint = touch ? 'Drag to turn, tap for the next one' : 'Drag to turn, or point at a project';
  let data, from = new Float32Array(N * 3), pos = new Float32Array(N * 3), to = 0, t = 1, yaw = .6, spin = .0035, tilt = .36, grab = null, seen = true, raf = 0, W = 0, H = 0, last = 0;
  const at = (s, i) => data[s * N * 3 + i] / 32000;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = box.clientWidth; H = box.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); kick(); };
  const draw = now => {
    raf = 0;
    const dt = Math.min(3, (now - last) / 16.7 || 1); last = now;
    if (t < 1) {
      t = calm ? 1 : Math.min(1, t + dt / 55);
      for (let i = 0; i < N; i++) { const k = Math.min(1, Math.max(0, t * 1.5 - (i % 97) / 194)), e = k * k * (3 - 2 * k); for (let j = i * 3; j < i * 3 + 3; j++) pos[j] = from[j] + (at(to, j) - from[j]) * e; }
    }
    if (!grab) { if (!calm) yaw += spin * dt; spin += (.0035 - spin) * .04 * dt; }
    c.clearRect(0, 0, W, H);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), R = Math.min(W * .47, H * .6), X = W / 2, Y = H * .47;
    /* three passes, far to near, so only three fill colours are needed */
    for (let pass = 0; pass < 3; pass++) {
      c.fillStyle = ['#3f6f9c', '#7fb2dd', '#e3f2ff'][pass]; const s = [1.1, 1.4, 1.7][pass];
      for (let i = 0; i < N * 3; i += 3) {
        const x = pos[i] * cy + pos[i + 2] * sy, z0 = pos[i + 2] * cy - pos[i] * sy, y = pos[i + 1] * ct - z0 * st, z = z0 * ct + pos[i + 1] * st;
        if ((z < -.2 ? 0 : z < .3 ? 1 : 2) !== pass) continue;
        const p = 3.4 / (3.4 - z); c.fillRect(X + x * R * p, Y - y * R * p, s, s);
      }
    }
    if (seen && (!calm || t < 1)) kick();
  };
  const kick = () => { if (data && !raf) raf = requestAnimationFrame(draw); };
  const show = s => {
    links.forEach((a, i) => { a.classList.toggle('on', i === s - 1); wires[i].classList.toggle('on', i === s - 1); });
    cap.textContent = s ? links[s - 1].firstChild.data : hint;
    if (!data || s === to) return;
    from.set(pos); to = s; t = 0; kick();
  };
  let back; const rest = () => { clearTimeout(back); back = setTimeout(show, 1500, 0); };
  links.forEach((a, i) => { const go = () => { clearTimeout(back); show(i + 1); }; if (!touch) { a.addEventListener('pointerenter', go); a.addEventListener('pointerleave', rest); } a.addEventListener('focus', go); a.addEventListener('blur', rest); });
  cv.addEventListener('pointerdown', e => { grab = { x: e.clientX, y: e.clientY, moved: 0 }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!grab) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.x = e.clientX; grab.y = e.clientY; grab.moved += Math.abs(dx) + Math.abs(dy); yaw += dx * .01; spin = dx * .006; tilt = Math.max(-.1, Math.min(1.3, tilt + dy * .006)); kick(); });
  cv.addEventListener('pointerup', () => { if (grab && grab.moved < 6) show((to + 1) % (links.length + 1)); grab = null; });
  cv.addEventListener('pointercancel', () => { grab = null; });
  cap.textContent = hint;
  fetch('/assets/shapes.bin?v=3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => {
    data = new Int16Array(b);
    for (let i = 0; i < N * 3; i++) from[i] = pos[i] = (Math.random() - .5) * 2.4;
    t = 0; box.classList.add('ready'); new ResizeObserver(size).observe(box);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) kick(); }).observe(box);
  }).catch(() => box.classList.add('off'));

  /* ---- live checks: the visitor's own browser asks each project for a reply and times it ---- */
  const check = async a => {
    const out = a.querySelector('small'), own = new URL(a.href).origin === location.origin, t0 = performance.now();
    try {
      const r = await fetch(a.href, { method: 'HEAD', mode: own ? 'same-origin' : 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(9000) });
      if (own && !r.ok) throw 0;
      out.textContent = Math.round(performance.now() - t0) + ' ms'; a.classList.add('up'); a.title = 'Replied to your browser just now';
    } catch { out.textContent = 'no reply'; }
  };
  (async () => { for (const a of links) await check(a); })();

  /* ---- rail: the cable down the page lights up as you scroll ---- */
  const main = document.querySelector('main'), bar = document.querySelector('.rail i'), secs = [...document.querySelectorAll('main section')]; let tick = 0;
  const rail = () => { tick = 0; const r = main.getBoundingClientRect(), y = innerHeight * .6; bar.style.transform = `scaleY(${Math.max(0, Math.min(1, (y - r.top) / r.height))})`; secs.forEach(s => s.classList.toggle('on', s.firstElementChild.getBoundingClientRect().top + 16 < y)); };
  const ask = () => { tick ||= requestAnimationFrame(rail); }; addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); rail();
})();
