// The cursor's magic: an orb in place of the arrow, a short trail, a bold line while the left button is held,
// and a page turn when the line makes a known symbol.
(() => {
  const canvas = document.querySelector('.magic');
  const ctx = canvas.getContext('2d');
  const status = document.querySelector('.whisper');
  const drawLayer = document.querySelector('.draw-layer');
  const drawToggle = document.querySelector('.draw-toggle');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const INK = '#a11be0', GLOW = '#d23cff', CORE = '#ffffff';
  const TRAIL_MS = 260, DRAG = 8;

  let trail = [], stroke = null, drawing = false, fading = null, sparks = [];
  let motes = [];
  let frame = 0, last = 0, messageTimer = 0, blockClick = false;

  // ---- Rendering ---------------------------------------------------------

  function fit() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';
  }
  addEventListener('resize', () => {
    fit(); // clears the canvas, so draw again straight away
    wake();
  });
  fit();

  function line(points, color, width, alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }

  function boldLine(points, alpha, color = INK, glow = GLOW) {
    if (points.length < 2) return;
    line(points, glow, 20, alpha * 0.28);
    line(points, color, 10, alpha);
    line(points, CORE, 2.5, alpha * 0.85);
  }

  function addSparks(x, y, count, speed) {
    if (calm.matches) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      sparks.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, size: 2 + Math.random() * 4, life: 1, decay: 1.2 + Math.random() * 1.6, color: Math.random() < 0.5 ? GLOW : INK });
    }
    if (sparks.length > 500) sparks = sparks.slice(-500);
  }

  function render(now) {
    frame = 0;
    const dt = Math.min(0.04, (now - last) / 1000 || 0);
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    trail = trail.filter(p => now - p.t < TRAIL_MS);
    if (!drawing) {
      for (let i = 1; i < trail.length; i++) {
        const fresh = 1 - (now - trail[i].t) / TRAIL_MS;
        line([trail[i - 1], trail[i]], INK, 1 + 4 * fresh, 0.25 + 0.75 * fresh);
      }
    }
    if (fading) {
      fading.life -= dt * (fading.hit ? 1.5 : 3);
      if (fading.life > 0) boldLine(fading.points, fading.life, fading.hit ? INK : '#7d7487', fading.hit ? GLOW : '#7d7487');
      else fading = null;
    }
    if (drawing) boldLine(stroke, 1);
    for (const s of sparks) {
      s.life -= dt * s.decay;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 120 * (s.weight ?? 1) * dt;
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      const r = Math.max(0, s.size * s.life);
      ctx.fillRect(s.x - r / 2, s.y - r / 2, r, r);
    }
    sparks = sparks.filter(s => s.life > 0);
    drawOrb(now / 1000, dt);
    for (const mote of motes) {
      mote.y -= mote.speed * dt;
      mote.x += Math.sin(now / 1400 + mote.phase) * 9 * dt;
      if (mote.y < -10) Object.assign(mote, newMote(), { y: innerHeight + 10 });
      ctx.globalAlpha = 0.35 + 0.45 * Math.sin(now / 700 + mote.phase) ** 2;
      ctx.fillStyle = mote.color;
      star(mote.x, mote.y, mote.size);
    }
    if (drawing || trail.length || fading || motes.length || now - orb.moved < 400) wake();
    else if (orb.shown || sparks.length) setTimeout(wake, 30); // a lying-still orb needs fewer frames
  }

  // ---- The orb: the size of an ordinary cursor, its centre is the point that clicks ----

  const orb = { x: 0, y: 0, shown: false, over: null, moved: 0, speed: 0, gold: 0, press: 0, owed: 0 };
  const page = document.documentElement;

  function glowBall(radius, inner, middle, outer, alpha) {
    const fill = ctx.createRadialGradient(orb.x - radius * 0.3, orb.y - radius * 0.35, 0, orb.x, orb.y, radius);
    fill.addColorStop(0, inner);
    fill.addColorStop(0.5, middle);
    fill.addColorStop(1, outer);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawOrb(seconds, dt) {
    if (!orb.shown) return;
    // Gold means it can be clicked
    const clickable = page.classList.contains('over-tome') || Boolean(orb.over?.closest?.('a, button'));
    const ease = Math.min(1, dt * 14);
    orb.gold += ((clickable && !drawing ? 1 : 0) - orb.gold) * ease;
    orb.press += ((stroke ? 1 : 0) - orb.press) * ease;
    orb.speed *= Math.exp(-dt * 8);
    const { x, y, gold } = orb, r = 6.6 * (1 + 0.22 * gold - 0.14 * orb.press + 0.05 * Math.sin(seconds * 5));

    // Wisps float off it, more of them when it moves
    orb.owed = Math.min(3, orb.owed + dt * (5 + Math.min(orb.speed, 1200) * 0.016));
    for (; orb.owed >= 1; orb.owed--) {
      const angle = Math.random() * Math.PI * 2;
      sparks.push({
        x: x + Math.cos(angle) * r, y: y + Math.sin(angle) * r, vx: Math.cos(angle) * 14, vy: Math.sin(angle) * 14 - 8, weight: -0.2,
        size: 2 + Math.random() * 2.2, life: 1, decay: 1.5 + Math.random(), color: gold > 0.5 || Math.random() < 0.3 ? '#ffbe1a' : GLOW,
      });
    }

    const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.3);
    halo.addColorStop(0, gold > 0.5 ? '#ffc83a' : GLOW);
    halo.addColorStop(1, gold > 0.5 ? 'rgb(255 200 58 / 0)' : 'rgb(210 60 255 / 0)');
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Three little stars circle it, passing behind and in front
    const orbiters = [0, 1, 2].map(i => seconds * 3.2 + i * Math.PI * 2 / 3);
    const orbit = front => orbiters.forEach((angle, i) => {
      if (Math.sin(angle) > 0 !== front) return;
      const wide = Math.cos(angle) * r * 1.95, deep = Math.sin(angle) * r * 0.75, tilt = -0.45;
      ctx.globalAlpha = front ? 1 : 0.7;
      ctx.fillStyle = i ? '#ffbe1a' : '#f3c9ff';
      star(x + wide * Math.cos(tilt) - deep * Math.sin(tilt), y + wide * Math.sin(tilt) + deep * Math.cos(tilt), front ? 3.4 : 2.5);
    });
    orbit(false);

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2b1245';
    ctx.beginPath();
    ctx.arc(x, y, r + 1.7, 0, Math.PI * 2);
    ctx.fill();
    glowBall(r, '#fbe6ff', GLOW, '#6a0fa0', 1);
    if (gold > 0.01) glowBall(r, '#fffbe0', '#ffc83a', '#e0780c', gold);
    ctx.globalAlpha = 0.75; // magic swirling inside
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    for (const [size, turn] of [[0.62, seconds * 3], [0.36, -seconds * 4.4]]) {
      ctx.beginPath();
      ctx.arc(x, y, r * size, turn, turn + 1.9);
      ctx.stroke();
    }
    orbit(true);
  }

  if (!calm.matches) {
    addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      const now = performance.now();
      if (orb.shown) orb.speed += (Math.hypot(event.clientX - orb.x, event.clientY - orb.y) / Math.max(1, now - orb.moved) * 1000 - orb.speed) * 0.3;
      Object.assign(orb, { x: event.clientX, y: event.clientY, shown: true, moved: now });
      page.classList.add('orb'); // hides the real cursor
    });
    // Videos and the game show the ordinary cursor, because the page cannot follow the mouse inside them
    addEventListener('pointerover', event => {
      orb.over = event.target;
      if (event.target.tagName === 'IFRAME') orb.shown = false;
      wake();
    });
    page.addEventListener('pointerleave', () => {
      orb.shown = false;
      wake();
    });
  }

  // Ambient magic: a few small stars drifting up the spine and margins, clear of the text
  const newMote = () => ({
    x: innerWidth * (innerWidth < 1000 ? Math.random() : [0.02, 0.475, 0.94][Math.floor(Math.random() * 3)] + (Math.random() - 0.5) * 0.045), y: Math.random() * innerHeight, size: 3 + Math.random() * 5,
    speed: 8 + Math.random() * 16, phase: Math.random() * 6.28, color: Math.random() < 0.6 ? '#ffbe1a' : GLOW,
  });

  function star(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, reach = i % 2 ? r * 0.35 : r;
      ctx.lineTo(x + Math.sin(angle) * reach, y - Math.cos(angle) * reach);
    }
    ctx.fill();
  }

  const inScene = document.documentElement.classList.contains('three'); // the 3D scene has its own
  if (!calm.matches && !inScene) motes = Array.from({ length: innerWidth < 800 ? 8 : 16 }, newMote);

  function wake() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  // ---- Casting -----------------------------------------------------------

  // A word that floats up from where the symbol was drawn
  function say(text, points) {
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const middle = list => (Math.min(...list) + Math.max(...list)) / 2;
    status.style.left = `${Math.min(innerWidth - 90, Math.max(90, middle(xs)))}px`;
    status.style.top = `${Math.min(innerHeight - 60, Math.max(60, middle(ys)))}px`;
    status.textContent = text;
    if (!calm.matches) status.animate({ opacity: [0, 1, 1, 0], transform: ['translate(-50%, -20%)', 'translate(-50%, -50%)', 'translate(-50%, -70%)', 'translate(-50%, -110%)'] }, 1300);
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => { status.textContent = ''; }, 1280);
  }

  function cast(points) {
    const stage = Book.stage; // only in 3D
    let symbol = Gesture.recognise(points);
    if (symbol === 'library' && !stage) symbol = null;
    fading = { points, life: 1, hit: Boolean(symbol) };
    if (!symbol) return say('Fizzled!', points);
    stage?.pulse();
    Gesture.resample(points, 40).points.forEach(p => addSparks(p.x, p.y, 2, 130));
    setDrawMode(false);

    const later = action => setTimeout(action, calm.matches ? 0 : 220);
    if (symbol === 'library') {
      if (stage.closed) return say('Already here!', points);
      say('Library!', points);
      return later(Book.leave);
    }

    let id = symbol, title = Book.title(symbol);
    const step = { next: 1, previous: -1 }[symbol];
    if (stage?.closed && (step || id === Book.current)) { // open the tome where it was left
      say('Open!', points);
      return later(stage.open);
    }
    if (step) {
      const spread = Book.neighbour(step);
      if (!spread) return say(step > 0 ? 'Last page!' : 'First page!', points);
      id = spread.id;
      title = spread.dataset.title;
    }
    if (id === Book.current) return say('Already here!', points);
    say(`${title}!`, points);
    later(() => Book.go(id));
  }

  // ---- Input -------------------------------------------------------------

  const point = event => ({ x: event.clientX, y: event.clientY, t: performance.now() });
  const onScrollbar = event => event.target.clientWidth > 0 && event.offsetX > event.target.clientWidth && event.target.matches?.('.ink, .spread');

  addEventListener('pointerdown', event => {
    const touch = event.pointerType !== 'mouse';
    if (event.button || !event.isPrimary || onScrollbar(event)) return;
    if (touch && event.target !== drawLayer) return; // touch scrolls unless draw mode is on
    blockClick = false;
    stroke = [point(event)];
    document.documentElement.classList.add('pressing');
  });

  addEventListener('pointermove', event => {
    const p = point(event);
    if (event.pointerType === 'mouse' && !calm.matches) trail.push(p);
    if (stroke) {
      // Browsers merge moves that arrive between frames. Take them all, or a fast circle turns into a polygon.
      const merged = event.getCoalescedEvents?.() ?? [];
      for (const q of merged.length ? merged.map(point) : [p]) {
        const prev = stroke[stroke.length - 1];
        if (Math.hypot(q.x - prev.x, q.y - prev.y) > 3) stroke.push(q);
      }
      if (!drawing && Math.hypot(p.x - stroke[0].x, p.y - stroke[0].y) > DRAG) {
        // Only now is it a drawing rather than a click
        drawing = blockClick = true;
        fading = null;
        getSelection().removeAllRanges();
        document.documentElement.classList.add('drawing');
        document.documentElement.setPointerCapture(event.pointerId); // keep the line going outside the window
      }
      if (drawing && Math.random() < 0.5) addSparks(p.x, p.y, 1, 60);
    }
    wake();
  });

  function release(event) {
    if (!stroke) return;
    const points = stroke, wasDrawing = drawing;
    stroke = null;
    drawing = false;
    trail = [];
    document.documentElement.classList.remove('pressing', 'drawing');
    if (wasDrawing && event.type === 'pointerup') cast(points);
    setTimeout(() => { blockClick = false; });
    wake();
  }
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('blur', () => release({ type: 'blur' }));

  // Drawing replaces drag-select and link-dragging. Double-click still selects text.
  addEventListener('selectstart', event => { if (drawing) event.preventDefault(); });
  addEventListener('dragstart', event => event.preventDefault());
  addEventListener('click', event => {
    if (!blockClick) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  // Touch: a "Draw instead" button puts a drawing surface over the page
  function setDrawMode(on) {
    drawLayer.hidden = !on;
    drawToggle.setAttribute('aria-pressed', on);
  }
  drawToggle.addEventListener('click', () => setDrawMode(drawLayer.hidden));
  // Chrome can drop the click of a tap that follows a quick stroke, so take the touch itself
  drawToggle.addEventListener('touchend', event => {
    event.preventDefault();
    setDrawMode(drawLayer.hidden);
  });

  wake();
})();
