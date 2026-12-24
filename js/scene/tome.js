// The tome: leather boards that open around a spine, stacks of paper, and leaves that bend as they turn.
//
// Units: a page is 2 wide and 2.44 tall. The book lies on the table (y = 0) and, once open, its spine is at x = 0.
import * as THREE from 'three';
import { INK, box, outlined, paint, randomiser, toon, wobblyLine } from './paint.js';

export const PAGE = { width: 2, height: 2.44 };
const BOARD = 0.05, HALF = 0.15, SPINE = 2 * HALF + 2 * BOARD;
const COVER = { width: 2.1, height: 2.62 };
const SEGMENTS = 40, LEAVES = 8;

const { lerp, smootherstep, clamp } = THREE.MathUtils;

// ---- The curve of a page ------------------------------------------------
// A page is a strip of short segments, each with its own angle. At rest it climbs steeply out of the spine
// and flattens onto the stack; `lift` is chosen so that it lands exactly on top of the stack.

const restAngle = (s, lift, droop) => lift * Math.exp(-s / 0.2) - droop;

function liftFor(rise, droop) {
  let low = -1.5, high = 1.5;
  for (let i = 0; i < 18; i++) {
    const middle = (low + high) / 2;
    let y = 0;
    for (let k = 0; k < SEGMENTS; k++) y += Math.sin(restAngle((k + 0.5) / SEGMENTS * PAGE.width, middle, droop)) * PAGE.width / SEGMENTS;
    if (y < rise) low = middle; else high = middle;
  }
  return (low + high) / 2;
}

// ---- Materials ----------------------------------------------------------

function pageMaterial(side, overlay) {
  const material = new THREE.MeshLambertMaterial({ side, alphaTest: 0.5, map: new THREE.Texture() });
  material.alphaToCoverage = true;
  material.userData.circle = { value: 0 };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { circle: material.userData.circle, circleMap: { value: overlay.texture }, circleArea: { value: overlay.area } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float circle; uniform sampler2D circleMap; uniform vec4 circleArea;')
      // A sharper mip level keeps small text crisp, and the living magic circle is drawn into the paper
      .replace('#include <map_fragment>', /* glsl */`
        vec4 printed = texture2D(map, vMapUv, -0.8);
        vec2 spot = (vMapUv - circleArea.xy) / circleArea.zw;
        if (circle > 0.5 && all(greaterThan(spot, vec2(0.0))) && all(lessThan(spot, vec2(1.0)))) {
          vec4 drawn = texture2D(circleMap, spot, -0.6);
          printed.rgb = mix(printed.rgb, drawn.rgb, drawn.a);
        }
        diffuseColor *= printed;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.26;');
  };
  return material;
}

const edgeTexture = () => paint(512, 256, (ctx, w, h) => {
  const random = randomiser(3);
  ctx.fillStyle = '#efcf90';
  ctx.fillRect(0, 0, w, h);
  for (let y = 6; y < h; y += random(9, 20)) {
    ctx.strokeStyle = random() < 0.35 ? INK : '#b98a4a';
    ctx.lineWidth = random(2, 5);
    wobblyLine(ctx, 0, y, w, y, 2, random);
  }
});

const leatherTexture = () => paint(512, 640, (ctx, w, h) => {
  const random = randomiser(9);
  ctx.fillStyle = '#146873';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = random() < 0.5 ? '#105863' : '#1a7681';
    ctx.beginPath();
    ctx.ellipse(random(0, w), random(0, h), random(10, 38), random(8, 26), random(0, 3), 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = '#0b3e48';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 50; i++) {
    const x = random(0, w), y = random(0, h);
    wobblyLine(ctx, x, y, x + random(10, 26), y + random(-5, 5), 2, random);
  }
});

const coverTexture = () => paint(1024, 1264, (ctx, w, h) => {
  const random = randomiser(21), gold = '#ffbe1a';
  ctx.drawImage(leatherTexture().image, 0, 0, w, h);
  const frame = (inset, width, colour) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    for (const [a, b, c, d] of [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]) {
      wobblyLine(ctx, inset + a * (w - 2 * inset), inset + b * (h - 2 * inset), inset + c * (w - 2 * inset), inset + d * (h - 2 * inset), 2, random);
    }
  };
  frame(74, 20, INK); frame(74, 10, gold);
  frame(108, 11, INK); frame(108, 4, gold);

  const stroke = (path, width = 10) => {
    ctx.strokeStyle = INK; ctx.lineWidth = width + 10; path(); ctx.stroke();
    ctx.strokeStyle = gold; ctx.lineWidth = width; path(); ctx.stroke();
  };
  const cx = w / 2, cy = h * 0.56, ring = r => () => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); };
  stroke(ring(270), 12);
  stroke(ring(222), 6);
  for (const turn of [0, Math.PI / 4]) {
    stroke(() => {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) ctx.lineTo(cx + 220 * Math.sin(turn + i * Math.PI / 2), cy - 220 * Math.cos(turn + i * Math.PI / 2));
    }, 6);
  }
  for (let i = 0; i < 24; i++) { // runes around the ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(i / 24 * Math.PI * 2);
    ctx.translate(0, -246);
    stroke(() => {
      ctx.beginPath();
      const shapes = [[-7, 11, -7, -11, 7, 11, 7, -11], [0, 12, 0, -12, 8, -4], [-7, -11, 7, 11, 0, 0, 7, -11, -7, 11], [0, -12, -8, 0, 0, 12, 8, 0, 0, -12]];
      const points = shapes[i % 4];
      for (let k = 0; k < points.length; k += 2) ctx.lineTo(points[k], points[k + 1]);
    }, 4);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.font = '800 176px "Grenze Gotisch"';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 26;
  ctx.strokeText('Ricky Wen', cx, 290);
  ctx.fillStyle = gold;
  ctx.fillText('Ricky Wen', cx, 290);
});

// ---- Bookmark tabs: the gesture guide ------------------------------------

function tabTexture(symbol, label, { fill, ink, text }, left = false) {
  return paint(400, 236, ctx => {
    const middle = left ? 154 : 246;
    ctx.save();
    if (left) ctx.transform(-1, 0, 0, 1, 400, 0); // the same tab, facing the other way
    ctx.beginPath();
    ctx.moveTo(-20, 12);
    ctx.lineTo(346, 12);
    ctx.quadraticCurveTo(388, 14, 386, 56);
    ctx.lineTo(383, 184);
    ctx.quadraticCurveTo(382, 224, 340, 224);
    ctx.lineTo(-20, 224);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.restore();
    symbol(ctx, ink, middle);
    ctx.fillStyle = text;
    ctx.font = '700 50px "Alegreya Sans"';
    ctx.textAlign = 'center';
    ctx.fillText(label, middle, 202);
  });
}

function glyph(id) {
  const path = new Path2D(document.querySelector(`#g-${id} path`).getAttribute('d'));
  return (ctx, ink, middle) => {
    ctx.save();
    ctx.translate(middle - 61, 26);
    ctx.scale(2.55, 2.55);
    ctx.lineWidth = 6;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.stroke(path);
    ctx.restore();
  };
}

const mouse = pressed => (ctx, ink, middle) => {
  ctx.save();
  ctx.translate(middle - 56, 26);
  ctx.scale(2.4, 2.75);
  const body = new Path2D('M24 4C11 4 6 13 6 25V40C6 52 13 60 24 60S42 52 42 40V25C42 13 37 4 24 4Z');
  ctx.fillStyle = '#fff1c4';
  ctx.fill(body);
  ctx.fillStyle = pressed ? '#a11be0' : '#e59bff';
  ctx.fill(new Path2D('M24 5C11 5.500 7 14 7 25V27H24Z'));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke(body);
  ctx.stroke(new Path2D('M6 28H42M24 4V28'));
  ctx.restore();
};

// ---- The book -------------------------------------------------------------

export function createTome(overlay) {
  const group = new THREE.Group();
  const leather = toon({ map: leatherTexture() }), gold = toon({ color: '#ffb31a' });

  // Boards and spine. Each hangs from a pivot so it can swing.
  const lining = toon({ color: '#4b1f63' });
  const back = box(COVER.width, BOARD, COVER.height, [leather, leather, lining, leather, leather, leather]);
  back.position.set(SPINE / 2 + COVER.width / 2, BOARD / 2, 0);
  const spine = new THREE.Group(), spineBoard = box(SPINE, BOARD, COVER.height, [leather, leather, leather, lining, leather, leather]);
  spineBoard.position.set(SPINE / 2, -BOARD / 2, 0);
  spine.position.set(SPINE / 2, 0, 0);
  spine.add(spineBoard);
  for (const z of [-0.85, -0.28, 0.28, 0.85]) {
    const rib = box(SPINE * 0.98, 0.05, 0.1, gold, 0.015);
    rib.position.set(SPINE / 2, 0.012, z);
    spine.add(rib);
  }
  const front = new THREE.Group();
  const frontBoard = box(COVER.width, BOARD, COVER.height, [leather, leather, toon({ map: coverTexture() }), lining, leather, leather]);
  frontBoard.position.set(COVER.width / 2, -BOARD / 2, 0);
  front.add(frontBoard);

  // Gold corners and a glowing gem on the cover
  const corner = new THREE.Shape([[0, 0], [0.42, 0], [0.3, 0.12], [0.12, 0.3], [0, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)));
  const cornerGeometry = new THREE.ExtrudeGeometry(corner, { depth: 0.05, bevelEnabled: false });
  cornerGeometry.rotateX(-Math.PI / 2);
  for (const [x, z, turn] of [[COVER.width + 0.015, COVER.height / 2 + 0.015, Math.PI / 2], [COVER.width + 0.015, -COVER.height / 2 - 0.015, Math.PI], [-0.015, -COVER.height / 2 - 0.015, -Math.PI / 2], [-0.015, COVER.height / 2 + 0.015, 0]]) {
    const guard = outlined(new THREE.Mesh(cornerGeometry, gold), 0.015);
    guard.castShadow = true;
    guard.position.set(x, -0.01, z);
    guard.rotation.y = turn;
    front.add(guard);
  }
  const gemMaterial = toon({ color: '#b54bff', emissive: '#a11be0', emissiveIntensity: 1.2 });
  const setting = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.05, 8), gold), 0.015);
  const gem = outlined(new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), gemMaterial), 0.012);
  gem.scale.y = 0.7;
  setting.position.set(COVER.width / 2, 0.02, COVER.height * 0.06);
  gem.position.set(COVER.width / 2, 0.07, COVER.height * 0.06);
  front.add(setting, gem);
  group.add(back, spine, front);

  // A sheet of paper. `verso` faces are the left-hand pages, printed on the back of a leaf.
  const index = [];
  for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  function sheet(verso, position) {
    const geometry = new THREE.BufferGeometry(), uv = [];
    for (let i = 0; i <= SEGMENTS; i++) {
      const u = verso ? 1 - i / SEGMENTS : i / SEGMENTS;
      uv.push(u, 1, u, 0);
    }
    geometry.setAttribute('position', position);
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, pageMaterial(verso ? THREE.BackSide : THREE.FrontSide, overlay));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  }
  const strip = () => new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3);
  const left = sheet(true, strip()), right = sheet(false, strip());
  const underLeft = sheet(true, strip()), underRight = sheet(false, strip());
  const leaves = Array.from({ length: LEAVES }, () => {
    const position = strip();
    return { position, front: sheet(false, position), back: sheet(true, position), turned: 0, lift: 0, visible: false };
  });

  // The cut edges of the paper stacks
  const edges = toon({ map: edgeTexture(), side: THREE.DoubleSide });
  function stack() {
    const columns = SEGMENTS + 1, uv = [], faces = [];
    for (let side = 0; side < 2; side++) for (let i = 0; i < columns; i++) uv.push(i / SEGMENTS * 2, 1, i / SEGMENTS * 2, 0);
    uv.push(0, 1, 0, 0, 2.4, 1, 2.4, 0);
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < SEGMENTS; i++) {
        const a = (side * columns + i) * 2;
        faces.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
    const end = columns * 4;
    faces.push(end, end + 1, end + 2, end + 2, end + 1, end + 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((end + 4) * 3), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(faces);
    const mesh = new THREE.Mesh(geometry, edges);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  }
  const leftStack = stack(), rightStack = stack();

  // A ribbon that trails out of the bottom of the book
  const ribbonShape = new THREE.Shape([[-0.055, 0], [0.055, 0], [0.055, -0.52], [0, -0.45], [-0.055, -0.52]].map(([x, y]) => new THREE.Vector2(x, y)));
  const ribbonGeometry = new THREE.ExtrudeGeometry(ribbonShape, { depth: 0.008, bevelEnabled: false });
  ribbonGeometry.rotateX(-Math.PI / 2);
  const ribbon = outlined(new THREE.Mesh(ribbonGeometry, toon({ color: '#d6322c' })), 0.012);
  ribbon.position.set(0.3, 0.055, PAGE.height / 2 - 0.05);
  ribbon.rotation.y = 0.12;
  group.add(ribbon);

  // Tabs
  const looks = {
    plain: { fill: '#ecc27a', ink: '#7411a8', text: INK },
    current: { fill: '#7411a8', ink: '#ffbe1a', text: '#fff1c4' },
    turning: { fill: '#fff1c4', ink: '#7411a8', text: INK },
  };
  const tabs = [
    { id: 'mouse', textures: [tabTexture(mouse(true), '', looks.turning), tabTexture(mouse(false), '', looks.turning)] },
    ...[['home', 'Home'], ['projects', 'Projects'], ['experience', 'Experience'], ['toolkit', 'Toolkit'], ['contact', 'Contact']]
      .map(([id, label]) => ({ id, textures: [tabTexture(glyph(id), label, looks.plain), tabTexture(glyph(id), label, looks.current)] })),
    ...[['next', 'Next'], ['previous', 'Back']].map(([id, label]) => ({ id, textures: [tabTexture(glyph(id), label, looks.turning)] })),
  ];
  const tabGeometry = new THREE.PlaneGeometry(0.47, 0.277);
  tabGeometry.rotateX(-Math.PI / 2);
  const tabMesh = map => {
    const mesh = new THREE.Mesh(tabGeometry, new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.22, side: THREE.DoubleSide }));
    mesh.castShadow = true;
    return mesh;
  };
  // The way back to the library slides out on the left once the book lies open
  const leave = { mesh: tabMesh(tabTexture(glyph('library'), 'Library', looks.turning, true)), out: 0 };
  group.add(leave.mesh);
  tabs.forEach((tab, i) => {
    tab.mesh = tabMesh(tab.textures[0]);
    tab.z = -1.03 + i * 0.29 + (i > 5 ? 0.04 : 0);
    tab.out = 0;
    group.add(tab.mesh);
  });

  // ---- Posing ----------------------------------------------------------

  const state = { open: 0, riffled: 0, section: 'home' };
  const xs = new Float32Array(SEGMENTS + 1), ys = new Float32Array(SEGMENTS + 1);
  const rightCurve = { xs: new Float32Array(SEGMENTS + 1), ys: new Float32Array(SEGMENTS + 1) };
  const leftCurve = { xs: new Float32Array(SEGMENTS + 1), ys: new Float32Array(SEGMENTS + 1) };

  function curve(angle, x, y, outX, outY) {
    const step = PAGE.width / SEGMENTS;
    outX[0] = x;
    outY[0] = y;
    for (let i = 1; i <= SEGMENTS; i++) {
      const a = angle((i - 0.5) * step);
      outX[i] = x += Math.cos(a) * step;
      outY[i] = y += Math.sin(a) * step;
    }
  }
  function lay(mesh, fromX, fromY, raise) {
    const { position } = mesh.geometry.attributes, half = PAGE.height / 2;
    for (let i = 0; i <= SEGMENTS; i++) {
      position.setXYZ(i * 2, fromX[i], fromY[i] + raise, -half);
      position.setXYZ(i * 2 + 1, fromX[i], fromY[i] + raise, half);
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }
  function layStack(mesh, { xs, ys }) {
    const { position } = mesh.geometry.attributes, half = PAGE.height / 2 * 0.985, columns = SEGMENTS + 1, end = xs[SEGMENTS] * 0.988;
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < columns; i++) {
        const at = (side * columns + i) * 2, x = xs[0] + (xs[i] - xs[0]) * 0.988, z = side ? -half : half;
        position.setXYZ(at, x, Math.max(ys[i] - 0.008, BOARD), z);
        position.setXYZ(at + 1, x, BOARD, z);
      }
    }
    const at = columns * 4, x = xs[0] + (xs[SEGMENTS] - xs[0]) * 0.988;
    [half, -half].forEach((z, k) => {
      position.setXYZ(at + k * 2, x, Math.max(ys[SEGMENTS] - 0.008, BOARD), z);
      position.setXYZ(at + k * 2 + 1, x, BOARD, z);
    });
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    return end;
  }

  function pose() {
    const { open, riffled } = state, droop = 0.02 * open;
    const angle = Math.PI / 2 * (1 + open);
    spine.rotation.z = angle;
    front.position.set(SPINE / 2 + SPINE * Math.cos(angle), SPINE * Math.sin(angle), 0);
    front.rotation.z = Math.PI * open;

    const gutterX = lerp(SPINE / 2 + BOARD, 0, open), gutterY = lerp(BOARD + 2 * HALF, BOARD + 0.035, open);
    const rightLift = liftFor(BOARD + HALF * (2 - riffled) - gutterY, droop);
    const leftLift = liftFor(BOARD + HALF * riffled + 0.004 - gutterY, droop);
    const rightRest = s => restAngle(s, rightLift, droop), leftRest = s => Math.PI - restAngle(s, leftLift, droop);

    curve(rightRest, gutterX, gutterY, rightCurve.xs, rightCurve.ys);
    curve(leftRest, gutterX, gutterY, leftCurve.xs, leftCurve.ys);
    lay(right, rightCurve.xs, rightCurve.ys, 0);
    lay(left, leftCurve.xs, leftCurve.ys, 0);
    lay(underRight, rightCurve.xs, rightCurve.ys, -0.006);
    lay(underLeft, leftCurve.xs, leftCurve.ys, -0.006);
    layStack(rightStack, rightCurve);
    layStack(leftStack, leftCurve);
    left.visible = underLeft.visible = leftStack.visible = riffled > 0.001;

    for (const leaf of leaves) {
      leaf.front.visible = leaf.back.visible = leaf.visible;
      if (!leaf.visible) continue;
      const lag = 0.6;
      curve(s => {
        const part = smootherstep(clamp(leaf.turned * (1 + lag) - lag * s / PAGE.width, 0, 1), 0, 1);
        return lerp(rightRest(s), leftRest(s), part);
      }, gutterX, gutterY, xs, ys);
      lay(leaf.front, xs, ys, 0.004 + leaf.lift);
      leaf.back.geometry.computeVertexNormals();
    }
    const tabX = rightCurve.xs[SEGMENTS] + 0.15, tabY = BOARD + HALF * (2 - riffled) * 0.75;
    for (const tab of tabs) tab.mesh.position.set(tabX + tab.out, tabY, tab.z);
    leave.mesh.visible = leave.out > 0.01;
    leave.mesh.position.set(leftCurve.xs[SEGMENTS] + 0.2 - leave.out * 0.35, BOARD + HALF * riffled * 0.75, -0.74);
    ribbon.position.x = gutterX + 0.28;
  }

  // ---- What is printed where --------------------------------------------

  const print = (mesh, page) => {
    mesh.material.map = page.texture;
    mesh.material.userData.circle.value = page.circle ? 1 : 0;
  };

  return {
    group, state, leaves, gemMaterial, pose, print, left, right, underLeft, underRight,

    animateTabs(seconds, dt) {
      const ready = state.riffled === 1 ? 1 : 0;
      let moving = Math.abs(ready - leave.out) > 0.001;
      leave.out = moving ? leave.out + (ready - leave.out) * Math.min(1, dt * 9) : ready;
      leave.mesh.visible = leave.out > 0.01;
      leave.mesh.position.x = leftCurve.xs[SEGMENTS] + 0.2 - leave.out * 0.35;
      for (const tab of tabs) {
        const current = tab.id === state.section, goal = current ? 0.055 : 0;
        if (Math.abs(goal - tab.out) > 0.001) moving = true;
        tab.out += (goal - tab.out) * Math.min(1, dt * 10);
        const face = tab.id === 'mouse' ? tab.textures[seconds % 1.6 < 0.9 ? 0 : 1] : tab.textures[current ? 1 : 0];
        if (tab.mesh.material.map !== face) tab.mesh.material.map = tab.mesh.material.emissiveMap = face;
        tab.mesh.position.x = rightCurve.xs[SEGMENTS] + 0.15 + tab.out;
      }
      return moving;
    },

    // Where a spot on an open page is in the scene. u and v run from the page's top left corner.
    spot(side, u, v, out) {
      const { xs, ys } = side === 'verso' ? leftCurve : rightCurve;
      const s = (side === 'verso' ? 1 - u : u) * SEGMENTS, i = Math.min(SEGMENTS - 1, Math.floor(s)), t = s - i;
      return out.set(lerp(xs[i], xs[i + 1], t), lerp(ys[i], ys[i + 1], t), (v - 0.5) * PAGE.height);
    },
  };
}

