// Puts the tome in the library, plays the opening shot, turns pages and keeps the real page lined up on top.
import * as THREE from 'three';
import { createLens } from './lens.js';
import { createLibrary } from './library.js';
import { createMagicCircle } from './circle.js';
import { createSparkles } from './sparkles.js';
import { createTome, PAGE } from './tome.js';

const INTRO = 3; // seconds
const LEAF = { width: 820, height: 1000 }; // size of a page in scene.css

const { clamp, lerp, smoothstep, smootherstep } = THREE.MathUtils;
const root = document.documentElement.classList;
const between = (t, from, to) => clamp((t - from) / (to - from), 0, 1);

export async function start() {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'scene', ariaHidden: 'true' });
  document.body.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  await Promise.all(['800 100px "Grenze Gotisch"', '700 40px "Alegreya Sans"'].map(font => document.fonts.load(font)));

  // ---- Printed pages ------------------------------------------------------

  const names = Book.spreads.map(spread => spread.id), pages = {};
  // Decoded in the background as bitmaps, so that loading never makes the scene stutter
  const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
  const fetchPage = name => loader.loadAsync(`assets/pages/${name}.webp`);
  const bindPage = (name, bitmap) => {
    const texture = new THREE.Texture(bitmap);
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.needsUpdate = true;
    renderer.initTexture(texture);
    pages[name] = { texture, circle: name === 'home-right' };
  };
  const load = async name => bindPage(name, await fetchPage(name));
  const page = (index, side) => pages[`${names[index]}-${side}`] ?? pages[`blank-${side}`];

  let shown = names.indexOf(Book.current);
  await Promise.all(['blank-left', 'blank-right', `${names[shown]}-left`, `${names[shown]}-right`].map(load));

  // ---- Scene --------------------------------------------------------------

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#150c26');
  scene.fog = new THREE.FogExp2('#1d1038', 0.03);
  const circle = await createMagicCircle(document.querySelector('#home .recto'), LEAF);
  const tome = createTome(circle), library = createLibrary(), sparkles = createSparkles();
  scene.add(tome.group, library.group, sparkles.points);

  scene.add(new THREE.HemisphereLight('#9d95e0', '#3a2540', 1.0));
  const key = new THREE.SpotLight('#fff1dc', 80, 16, 0.56, 1, 1.6);
  key.position.set(-2.9, 5.2, -2.2);
  key.target.position.set(0.3, 0, 0.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 12;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  const moon = new THREE.DirectionalLight('#7fa0ff', 0.7);
  moon.position.set(1, 5, -10);
  const candles = [[-2.95, 1.5, -1.25, 2.6], [3.3, 1.3, -1.6, 2.6]].map(([x, y, z, power]) => {
    const light = new THREE.PointLight('#ff9d47', power, 9, 1.8);
    light.position.set(x, y, z);
    light.userData.power = power;
    return light;
  });
  const hall = [[-6, 3.6, -6.5], [6, 3.6, -6.5]].map(([x, y, z]) => { // the floating candles light the shelves
    const light = new THREE.PointLight('#ffb066', 75, 14, 1.7);
    light.position.set(x, y, z);
    return light;
  });
  const magic = new THREE.PointLight('#b13cff', 0, 6, 1.6);
  magic.position.set(0, 0.9, 0);
  scene.add(key, key.target, moon, magic, ...candles, ...hall);

  // ---- Camera -------------------------------------------------------------

  const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 60);
  const lens = createLens(renderer);
  const orbit = (target, radius, polar, azimuth) => {
    camera.position.set(Math.sin(polar) * Math.sin(azimuth), Math.cos(polar), Math.sin(polar) * Math.cos(azimuth)).multiplyScalar(radius).add(target);
    camera.up.set(0, 1, 0);
    if (polar < 0.3) camera.up.set(0, 0.2, -1).normalize();
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  const opening = { target: new THREE.Vector3(1.0, 1.0, -0.4), radius: 8.6, polar: 1.33, azimuth: -0.42 };
  const reading = { target: new THREE.Vector3(0.08, 0.1, 0), radius: 5, polar: 0.12, azimuth: 0 };
  const outline = [-2.1, 2.44].flatMap(x => [-1.27, 1.27].map(z => new THREE.Vector3(x, 0.15, z)));
  const point = new THREE.Vector3();

  // Bring the open book as close as the window allows, centred
  function frameBook() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    reading.target.set(0.08, 0.1, 0);
    reading.radius = 5;
    for (let i = 0; i < 12; i++) {
      orbit(reading.target, reading.radius, reading.polar, 0);
      const box = { left: 9, right: -9, top: -9, bottom: 9 };
      for (const corner of outline) {
        point.copy(corner).project(camera);
        box.left = Math.min(box.left, point.x);
        box.right = Math.max(box.right, point.x);
        box.top = Math.max(box.top, point.y);
        box.bottom = Math.min(box.bottom, point.y);
      }
      const reach = reading.radius * Math.tan(camera.fov * Math.PI / 360);
      reading.target.x += (box.left + box.right) / 2 * reach * camera.aspect;
      reading.target.z -= (box.top + box.bottom) / 2 * reach;
      reading.radius *= Math.max((box.right - box.left) / 1.95, (box.top - box.bottom) / 1.95);
    }
  }

  const target = new THREE.Vector3(), bookCentre = new THREE.Vector3();
  function film(progress) {
    const e = smootherstep(progress, 0, 1);
    target.lerpVectors(opening.target, reading.target, e);
    orbit(target, lerp(opening.radius, reading.radius, e), lerp(opening.polar, reading.polar, e), lerp(opening.azimuth, reading.azimuth, e));
    bookCentre.set(lerp(1.2, 0, e), 0.2, 0);
    lens.uniforms.focus.value = camera.position.distanceTo(bookCentre);
    lens.uniforms.range.value = 1.5;
    lens.uniforms.aperture.value = 0.075 * (1 - smoothstep(progress, 0.82, 1));
  }

  // ---- Lining the real page up with the paper -------------------------------

  const [versos, rectos] = ['verso', 'recto'].map(side => [...document.querySelectorAll(`.leaf.${side}`)]);
  function alignPages() {
    for (const [side, elements] of [['verso', versos], ['recto', rectos]]) {
      const from = [], to = [];
      for (const [u, v] of [[0.12, 0.04], [0.88, 0.04], [0.88, 0.96], [0.12, 0.96]]) {
        tome.spot(side, u, v, point).project(camera);
        from.push([u * LEAF.width, v * LEAF.height]);
        to.push([(point.x + 1) / 2 * innerWidth, (1 - point.y) / 2 * innerHeight]);
      }
      const transform = `matrix3d(${perspectiveMatrix(from, to).join()})`;
      for (const element of elements) element.style.transform = transform;
    }
  }

  // ---- Turning pages --------------------------------------------------------

  let turn = null;
  function settle(index) {
    shown = index;
    turn = null;
    for (const leaf of tome.leaves) leaf.visible = false;
    tome.print(tome.left, page(index, 'left'));
    tome.print(tome.right, page(index, 'right'));
    tome.pose();
    alignPages();
    root.remove('busy');
    refresh();
  }

  // Leaves lift one after another. On each, the front is a right-hand page and the back a left-hand one.
  function beginTurn(from, to, { count, gap, seconds, prints, done }) {
    const forward = to > from;
    root.add('busy');
    tome.leaves.forEach((leaf, k) => {
      leaf.visible = k < count;
      if (!leaf.visible) return;
      const [front, back] = prints(k);
      tome.print(leaf.front, front);
      tome.print(leaf.back, back);
      leaf.turned = forward ? 0 : 1;
      leaf.lift = 0;
    });
    turn = { clock: 0, forward, count, gap, seconds, done };
  }
  function advanceTurn(dt) {
    turn.clock += dt;
    const { forward, count, gap, seconds } = turn;
    let finished = true;
    for (let k = 0; k < count; k++) {
      const leaf = tome.leaves[k], t = between(turn.clock, k * gap, k * gap + seconds);
      const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      leaf.turned = forward ? eased : 1 - eased;
      leaf.lift = 0.0035 * lerp(count - k, k + 1, eased); // keeps resting leaves from sharing the same space
      if (t < 1) finished = false;
    }
    if (finished) turn.done();
  }

  function turnTo(from, to) {
    if (intro) finishIntro();
    if (turn) turn.done();
    tome.state.section = Book.spreads[to].dataset.section;
    return new Promise(resolve => {
      const count = Math.min(Math.abs(to - from), 5);
      const stop = k => Math.round(lerp(from, to, k / count)); // long jumps skip over some pages
      const forward = to > from;
      tome.print(tome.left, page(forward ? from : to, 'left'));
      tome.print(tome.right, page(forward ? to : from, 'right'));
      beginTurn(from, to, {
        count, gap: 0.09, seconds: 0.78,
        prints: k => forward ? [page(stop(k), 'right'), page(stop(k + 1), 'left')] : [page(stop(k + 1), 'right'), page(stop(k), 'left')],
        done: () => { settle(to); resolve(); },
      });
    });
  }

  // ---- Opening shot ---------------------------------------------------------

  let intro = null;
  function beginIntro() {
    intro = { clock: 0, speed: 1 };
    tome.print(tome.left, pages['blank-left']);
    tome.print(tome.right, page(shown, 'right'));
    const count = 8;
    beginTurn(0, 1, {
      count, gap: 0.12, seconds: 0.85,
      prints: k => [pages['blank-right'], k === count - 1 ? page(shown, 'left') : pages['blank-left']],
      done: () => { turn.finished = true; },
    });
    turn.clock = -1.15; // wait for the cover
    const hurry = () => { if (intro) intro.speed = 6; };
    for (const type of ['pointerdown', 'keydown', 'wheel']) addEventListener(type, hurry, { once: true, passive: true });
  }
  function advanceIntro(dt) {
    intro.clock += dt * intro.speed;
    const t = intro.clock;
    tome.state.open = smootherstep(between(t, 0.35, 1.5), 0, 1);
    if (!turn.finished) advanceTurn(dt * intro.speed);
    tome.state.riffled = smoothstep(between(t, 1.3, 2.85), 0, 1);
    tome.pose();
    film(t / INTRO);
    if (t >= INTRO) finishIntro();
  }
  function finishIntro() {
    intro = null;
    tome.state.open = tome.state.riffled = 1;
    film(1);
    settle(shown);
  }

  // ---- Every frame ------------------------------------------------------------

  let pulse = 0, pace = 0.01, still = 0, last = performance.now(), drawn = 0;
  const refresh = () => { still = 0; };

  function frame(now) {
    requestAnimationFrame(frame);
    const moving = intro || turn;
    if (!moving && still > 3 && pulse < 0.01 && now - drawn < 30) return; // half rate while nothing but candles moves
    const dt = clamp((now - last) / 1000, 0, 0.05), seconds = now / 1000;
    last = drawn = now;

    if (intro) {
      advanceIntro(dt);
      pace += (dt - pace) * 0.1;
      if (pace > 0.024) lens.uniforms.taps.value = 26; // a simpler blur for slower graphics cards
    }
    else if (turn) {
      advanceTurn(dt);
      if (turn) tome.pose();
    }
    if (tome.animateTabs(seconds, dt)) refresh();
    still = moving ? 0 : still + 1;
    renderer.shadowMap.autoUpdate = still < 3; // shadows only change when something moves

    for (const { flame, seed } of library.flames) {
      const sway = Math.sin(seconds * 7 + seed) * 0.6 + Math.sin(seconds * 11.3 + seed * 2) * 0.4;
      flame.scale.set(1 - sway * 0.05, 1 + sway * 0.12, 1 - sway * 0.05);
      flame.rotation.z = sway * 0.07;
    }
    const flicker = 1 + 0.05 * Math.sin(seconds * 8.3) + 0.035 * Math.sin(seconds * 13.7);
    for (const light of candles) light.intensity = light.userData.power * flicker;
    key.intensity = 80 * (0.985 + 0.015 * flicker);

    pulse *= Math.exp(-dt * 2.6);
    const burst = intro ? Math.sin(Math.PI * between(intro.clock, 0.6, 2.7)) : 0;
    magic.intensity = 0.25 + burst * 15 + pulse * 12;
    tome.gemMaterial.emissiveIntensity = 1.2 + 0.5 * Math.sin(seconds * 2);
    sparkles.update(dt, seconds, Math.max(burst, pulse));
    if (page(shown, 'right').circle) circle.draw(seconds);

    lens.render(scene, camera);
  }

  // ---- Begin --------------------------------------------------------------------

  frameBook();
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false);
    lens.resize();
    frameBook();
    if (!intro) {
      film(1);
      alignPages();
    }
    refresh();
  });

  tome.state.section = Book.spreads[shown].dataset.section;
  tome.print(tome.underLeft, pages['blank-left']);
  tome.print(tome.underRight, pages['blank-right']);
  const direct = shown !== 0; // links straight to a page skip the opening
  if (direct) finishIntro(); else beginIntro();
  if (!direct) {
    // Rehearse one frame from the middle, with everything on stage, so the real thing does not stutter
    tome.state.open = tome.state.riffled = 0.5;
    tome.pose();
    film(0.5);
    await renderer.compileAsync(scene, camera);
    lens.render(scene, camera);
    tome.state.open = tome.state.riffled = 0;
    tome.pose();
    film(0);
  }
  lens.render(scene, camera);

  Book.stage = { turn: turnTo, pulse() { pulse = 1; refresh(); } };
  const wanted = names.indexOf(Book.current);
  root.remove('loading');
  if (!direct) root.add('busy');
  last = performance.now();
  requestAnimationFrame(frame);
  if (wanted !== shown) turnTo(shown, wanted); // turned while loading

  // Fetch the other pages, then hand them to the graphics card one at a time while the book lies still
  const rest = names.flatMap(name => [`${name}-left`, `${name}-right`]).filter(name => !pages[name]).map(name => [name, fetchPage(name)]);
  for (const [name, job] of rest) {
    try {
      const bitmap = await job;
      while (intro) await new Promise(resolve => setTimeout(resolve, 60));
      bindPage(name, bitmap);
      await new Promise(resolve => setTimeout(resolve, 20));
    } catch (error) {
      console.error(error);
    }
  }
  if (!turn && !intro) settle(shown);
}

// The CSS matrix that takes four points on a flat page to four points on screen
function perspectiveMatrix(from, to) {
  const rows = [];
  from.forEach(([x, y], i) => {
    const [u, v] = to[i];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let i = 0; i < 8; i++) { // Gauss-Jordan elimination
    let pivot = i;
    for (let k = i + 1; k < 8; k++) if (Math.abs(rows[k][i]) > Math.abs(rows[pivot][i])) pivot = k;
    [rows[i], rows[pivot]] = [rows[pivot], rows[i]];
    for (let k = 0; k < 8; k++) {
      if (k === i) continue;
      const factor = rows[k][i] / rows[i][i];
      for (let j = i; j < 9; j++) rows[k][j] -= factor * rows[i][j];
    }
  }
  const [a, b, c, d, e, f, g, h] = rows.map((row, i) => row[8] / row[i]);
  return [a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1];
}
