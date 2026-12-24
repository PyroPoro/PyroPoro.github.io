// The tome: one spread of two facing pages at a time, addressed by the URL hash so links and the back button work.
const Book = (() => {
  const spreads = [...document.querySelectorAll('.spread')];
  const symbols = [...document.querySelectorAll('.guide li')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const facing = matchMedia('(min-width: 1000px) and (min-aspect-ratio: 5/4)'); // keep in step with style.css
  let current = null, turning = [];
  let stage = null; // the 3D scene, once it is ready to turn pages

  function show(id, animate) {
    const next = spreads.find(spread => spread.id === id) || spreads[0], previous = current;
    if (next === previous) return;
    turning.forEach(animation => animation.finish());
    turning = [];
    current = next;

    symbols.forEach(symbol => {
      if (symbol.dataset.section === next.dataset.section) symbol.setAttribute('aria-current', 'page');
      else symbol.removeAttribute('aria-current');
    });
    document.title = next.id === 'home' ? 'Ricky Wen | Gameplay Programmer' : `${next.dataset.title} | Ricky Wen`;
    spreads.forEach(spread => { spread.inert = spread !== next; });
    next.classList.add('open');
    [next, ...next.querySelectorAll('.ink')].forEach(scroller => { scroller.scrollTop = 0; });
    if (!previous) return;

    previous.querySelectorAll('.player').forEach(closePlayer);
    const focus = () => { if (current === next) next.querySelector('[tabindex="-1"]').focus({ preventScroll: true }); };
    if (document.documentElement.classList.contains('three')) {
      previous.classList.remove('open');
      stage?.turn(spreads.indexOf(previous), spreads.indexOf(next)).then(focus);
      return;
    }
    focus();
    if (!animate || calm.matches) previous.classList.remove('open');
    else turnLeaf(previous, next, spreads.indexOf(next) > spreads.indexOf(previous));
  }

  // A leaf has two sides: going forward, the front is the old right page and the back is the new left page.
  function turnLeaf(from, to, forward) {
    const turned = degrees => `perspective(2400px) rotateY(${degrees}deg)`;
    const sides = facing.matches
      ? forward
        ? [[from.querySelector('.recto'), 0, -180], [to.querySelector('.verso'), 180, 0]]
        : [[from.querySelector('.verso'), 0, 180], [to.querySelector('.recto'), -180, 0]]
      : [forward ? [from, 0, -100] : [to, -100, 0]];
    const animations = sides.map(([side, start, end]) => {
      side.classList.add('turning');
      const animation = side.animate(
        { transform: [turned(start), turned(end)], filter: ['brightness(1)', 'brightness(.78)', 'brightness(1)'] },
        { duration: facing.matches ? 780 : 520, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'backwards' },
      );
      animation.onfinish = () => side.classList.remove('turning');
      return animation;
    });
    animations[0].addEventListener('finish', () => { if (current !== from) from.classList.remove('open'); });
    turning = animations;
  }

  const go = id => { location.hash = id; };
  const neighbour = step => spreads[spreads.indexOf(current) + step];
  addEventListener('hashchange', () => show(location.hash.slice(1), true));
  show(location.hash.slice(1), false);

  // Close the tome and step back into the library (3D only)
  function leave() {
    if (!stage || stage.closed) return;
    current.querySelectorAll('.player').forEach(closePlayer);
    stage.leave();
  }

  // Arrow keys leaf through the tome one spread at a time
  addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === 'Escape') leave();
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (stage?.closed) { // the tome is lying shut in the library
      if (step > 0) stage.open();
      return;
    }
    const spread = step && neighbour(step);
    if (spread) go(spread.id);
  });

  // ---- Click-to-play embeds ----------------------------------------------
  // Posters are plain links, swapped for the embed on click. Nothing loads from
  // YouTube or itch.io until someone asks for it, and it stops when the page turns.

  function closePlayer(player) {
    const frame = player.querySelector('iframe');
    if (frame) frame.remove();
    player.classList.remove('playing');
  }

  document.querySelectorAll('.player').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return; // let "open in new tab" work
    event.preventDefault();
    if (link.querySelector('iframe')) return;
    const frame = document.createElement('iframe');
    frame.src = link.dataset.embed;
    frame.title = link.dataset.title;
    frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture; gamepad';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.addEventListener('load', () => frame.focus({ preventScroll: true }), { once: true });
    if (link.dataset.nativeWidth) fitNative(link, frame, Number(link.dataset.nativeWidth));
    link.append(frame);
    link.classList.add('playing');
  }));

  // Biscuit Breakout crops instead of scaling in a small window, so render it full size and shrink the frame.
  function fitNative(box, frame, nativeWidth) {
    frame.style.cssText = `width:${nativeWidth}px;height:${nativeWidth * 9 / 16}px;max-width:none;transform-origin:0 0`;
    const observer = new ResizeObserver(() => {
      if (!frame.isConnected && frame.dataset.shown) return observer.disconnect();
      frame.dataset.shown = 'yes';
      frame.style.transform = `scale(${box.clientWidth / nativeWidth})`;
    });
    observer.observe(box);
  }

  const titles = { home: 'Home', projects: 'Projects', experience: 'Experience', toolkit: 'Toolkit', contact: 'Contact' };
  return {
    go, leave, neighbour, title: id => titles[id],
    get current() { return current.id; },
    get spreads() { return spreads; },
    get stage() { return stage; },
    set stage(scene) { stage = scene; },
  };
})();
