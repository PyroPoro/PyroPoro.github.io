// The library at night: a candlelit table in front of tall shelves and a moonlit window.
import * as THREE from 'three';
import { INK, box, glow, inkMaterial, outlined, paint, planks, randomiser, toon, turned, wobblyLine } from './paint.js';

const FLOOR = -3.1;

export function createLibrary() {
  const group = new THREE.Group(), flames = [];
  const things = props(flames); // each says in userData.toy how it reacts to the mouse (see toys.js)
  group.add(table(), room(), shelves(), moonWindow(), ...things, floatingCandles());
  return { group, flames, things };
}

// ---- Table and what is on it ----------------------------------------------

function table() {
  const group = new THREE.Group();
  const top = toon({ map: planks({ width: 2048, height: 1200, rows: 6, base: '#6e4433', light: '#7f523d', dark: '#5c382d', seed: 4 }) });
  const side = toon({ color: '#54332a' });
  const slab = box(12.5, 0.32, 7.4, [side, side, top, side, side, side], 0.04);
  slab.position.set(0, -0.16, -0.2);
  group.add(slab);
  for (const [x, z] of [[-5.6, 2.9], [5.6, 2.9], [-5.6, -3.3], [5.6, -3.3]]) {
    const leg = box(0.5, 3, 0.5, side, 0.04);
    leg.position.set(x, -1.8, z);
    group.add(leg);
  }
  return group;
}

const teardrop = [[0, 0], [0.045, 0.02], [0.075, 0.07], [0.07, 0.13], [0.04, 0.2], [0.012, 0.27], [0, 0.31]];

// Nudges a flame's bright core towards the camera: enough to show through the flame around it, but nothing else
function showThrough(material) {
  material.polygonOffset = true;
  material.polygonOffsetUnits = -6000;
}

function candle(height, radius, flames) {
  const group = new THREE.Group();
  const wax = turned([[0, 0], [radius * 1.25, 0], [radius * 1.12, height * 0.12], [radius, height * 0.3], [radius, height * 0.96], [radius * 0.85, height], [radius * 0.5, height * 0.96], [0, height * 0.95]], toon({ color: '#fff1c4', emissive: '#ff9a3c', emissiveIntensity: 0.22 }), 0.02);
  const plate = turned([[0, 0], [radius * 2.4, 0], [radius * 2.6, 0.06], [radius * 2.3, 0.06], [radius * 1.8, 0.035], [0, 0.035]], toon({ color: '#e29a1c' }), 0.018);
  group.add(plate, wax);
  for (const [angle, drop] of [[0.4, 0.45], [1.9, 0.3], [3.4, 0.55], [5.1, 0.36]]) { // melted drips
    const drip = outlined(new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.2, height * drop, 3, 8), wax.material), 0.014);
    drip.position.set(Math.cos(angle) * radius * 0.95, height * (0.97 - drop / 2), Math.sin(angle) * radius * 0.95);
    group.add(drip);
  }
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.07), toon({ color: INK }));
  wick.position.y = height;
  const flame = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.LatheGeometry(teardrop.map(([r, y]) => new THREE.Vector2(r, y)), 14), glow('#ff8420', 1.25));
  const inner = new THREE.Mesh(outer.geometry, glow('#ffe27a', 1.15));
  inner.scale.set(0.55, 0.6, 0.55);
  inner.position.set(0, 0.012, 0);
  showThrough(inner.material);
  flame.add(outer, inner);
  flame.position.y = height + 0.03;
  group.add(wick, flame);
  const fire = { flame, phase: height * 37 + radius * 91, heat: 0, lean: 0 };
  flames.push(fire);
  group.userData.toy = { kind: 'candle', flame: fire, top: height + 0.3 };
  return group;
}

function potion(colour, profile, level) {
  const group = new THREE.Group();
  // Where the bottle's side crosses the top of the liquid
  const above = profile.findIndex(([, y]) => y > level), [r1, y1] = profile[above - 1], [r2, y2] = profile[above];
  const brim = [r1 + (r2 - r1) * (level - y1) / (y2 - y1), level];
  const liquid = turned([...profile.slice(0, above), brim], toon({ color: colour, emissive: colour, emissiveIntensity: 0.55 }));
  const glass = turned([brim, ...profile.slice(above)], toon({ color: '#c9d8f5' }));
  const top = profile.at(-1);
  const cork = box(top[0] * 1.6, 0.13, top[0] * 1.6, toon({ color: '#b5702c' }), 0.016);
  cork.position.y = top[1] + 0.03;
  group.add(liquid, glass, cork);
  group.userData.toy = { kind: 'potion', liquid, cork, corkRest: cork.position.y, colour, top: top[1] + 0.12 };
  return group;
}

function closedBook(width, height, depth, colour) {
  const group = new THREE.Group(), cover = toon({ color: colour });
  const paper = box(width - 0.05, height - 0.05, depth - 0.08, toon({ color: '#f0d59a' }), 0);
  const top = box(width, 0.035, depth, cover, 0.016), bottom = box(width, 0.035, depth, cover, 0.016), spine = box(0.035, height, depth, cover, 0.016);
  top.position.y = height / 2;
  bottom.position.y = -height / 2;
  spine.position.x = -width / 2;
  for (const z of [-depth * 0.3, depth * 0.3]) {
    const band = box(0.045, height * 1.02, 0.07, toon({ color: '#ffb31a' }), 0);
    band.position.set(-width / 2 - 0.005, 0, z);
    group.add(band);
  }
  group.add(paper, top, bottom, spine);
  group.userData.toy = { kind: 'book' };
  return group;
}

function props(flames) {
  const place = (object, x, y, z, turn = 0) => {
    object.position.set(x, y, z);
    object.rotation.y = turn;
    return object;
  };
  const inkwell = new THREE.Group();
  inkwell.add(turned([[0, 0], [0.2, 0], [0.24, 0.06], [0.22, 0.2], [0.13, 0.26], [0.155, 0.33], [0.12, 0.33], [0.105, 0.26], [0.105, 0.22], [0, 0.22]], toon({ color: '#3a4fb8' })));
  const ink = new THREE.Mesh(new THREE.CircleGeometry(0.106, 20), toon({ color: '#1d1038' }));
  ink.rotation.x = -Math.PI / 2;
  ink.position.y = 0.235;
  inkwell.add(ink);
  const vane = new THREE.Shape();
  vane.moveTo(0, 0);
  vane.bezierCurveTo(-0.16, 0.3, -0.14, 0.75, 0.05, 1.1);
  vane.bezierCurveTo(0.2, 0.75, 0.16, 0.35, 0, 0);
  const quill = new THREE.Group();
  const feather = outlined(new THREE.Mesh(new THREE.ExtrudeGeometry(vane, { depth: 0.015, bevelEnabled: false }), toon({ color: '#a11be0', side: THREE.DoubleSide })), 0.016);
  feather.castShadow = true;
  feather.position.y = 0.14;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 1.2), toon({ color: '#fff1c4' }));
  shaft.position.set(0.01, 0.48, 0.01);
  quill.add(feather, shaft);
  // It pivots where it passes through the neck, so it dips into the ink and leans on the rim
  quill.position.set(0.03, 0.3, -0.03);
  quill.rotation.set(-0.3, -0.35, -0.3);
  inkwell.add(quill);
  inkwell.userData.toy = { kind: 'quill', quill };

  const round = [[0, 0], [0.18, 0], [0.27, 0.08], [0.3, 0.2], [0.25, 0.33], [0.1, 0.42], [0.09, 0.58], [0.12, 0.6]];
  const cone = [[0, 0], [0.26, 0], [0.28, 0.04], [0.1, 0.42], [0.09, 0.56], [0.12, 0.58]];
  const scroll = new THREE.Group();
  const roll = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.3, 14), toon({ color: '#f3d796' })));
  roll.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.117, 0.117, 0.14, 14), toon({ color: '#d6322c' }));
  scroll.add(roll, band);
  scroll.rotation.z = Math.PI / 2;
  const roller = new THREE.Group(), scrollHolder = new THREE.Group();
  roller.add(scroll);
  scrollHolder.add(roller);
  scrollHolder.userData.toy = { kind: 'scroll', roller };

  return [
    place(candle(0.95, 0.15, flames), -2.95, 0, -1.25),
    place(candle(0.55, 0.17, flames), -3.95, 0, -0.62),
    place(candle(0.75, 0.14, flames), 3.3, 0, -1.6),
    place(inkwell, 3.05, 0, 1.15),
    place(closedBook(1.25, 0.24, 1.6, '#8f2438'), -3.7, 0.14, 1.1, 0.25),
    place(closedBook(1.1, 0.2, 1.45, '#c98a1b'), -3.72, 0.38, 1.1, -0.12),
    place(closedBook(0.95, 0.18, 1.25, '#3b3f8f'), -3.66, 0.59, 1.12, 0.4),
    place(potion('#a11be0', round, 0.24), -1.5, 0, -2.35),
    place(potion('#12a594', cone, 0.24), -0.75, 0, -2.6),
    place(potion('#ff6a13', round, 0.2), 2.35, 0, -2.5),
    place(scrollHolder, 0.75, 0.12, -2.3, 0.2),
    place(closedBook(1.5, 0.3, 1.1, '#2f7a56'), 4.5, 0.17, -2.3, 0.5),
    place(closedBook(1.3, 0.24, 1, '#7a3a86'), 4.45, 0.46, -2.3, 0.2),
  ];
}

// ---- The room -------------------------------------------------------------

function room() {
  const group = new THREE.Group();
  const boards = planks({ width: 1024, height: 1024, rows: 10, base: '#4a2a3a', light: '#5a3344', dark: '#3c2131', seed: 12 });
  boards.wrapS = boards.wrapT = THREE.RepeatWrapping;
  boards.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), toon({ map: boards }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  const rug = new THREE.Mesh(new THREE.CircleGeometry(8, 48), toon({ color: '#7c1f3d' }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = FLOOR + 0.02;
  const trim = new THREE.Mesh(new THREE.RingGeometry(7, 7.4, 48), toon({ color: '#d99a2b' }));
  trim.rotation.x = -Math.PI / 2;
  trim.position.y = FLOOR + 0.03;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 18), toon({ color: '#35204f' }));
  wall.position.set(0, 4, -10.6);
  group.add(floor, rug, trim, wall);
  return group;
}

function shelves() {
  const group = new THREE.Group(), random = randomiser(77);
  const wood = [], books = [], bands = [];
  const colours = ['#1f7a80', '#7a2f8f', '#a32a3f', '#d08c22', '#2f7a4c', '#34489e', '#c25a2a', '#5b3a2c', '#e0b765'];
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), tilt = new THREE.Euler();
  const add = (list, base, x, y, z, w, h, d, colour, lean = 0) => {
    turn.setFromEuler(tilt.set(0, 0, lean));
    list.push([matrix.compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(w, h, d)).premultiply(base).clone(), colour]);
  };
  const unit = (x, z, angle, width) => {
    const base = new THREE.Matrix4().makeRotationY(angle).setPosition(x, FLOOR, z);
    const height = 9.6, rows = 7, gap = height / rows;
    for (const side of [-1, 1]) add(wood, base, side * width / 2, height / 2, 0, 0.22, height + 0.3, 1.1, '#6b3a26');
    add(wood, base, 0, height / 2, -0.5, width, height, 0.1, '#3a1d22');
    add(wood, base, 0, height + 0.2, 0, width + 0.6, 0.35, 1.3, '#7d4630');
    for (let row = 0; row < rows; row++) {
      const y = row * gap + 0.12;
      add(wood, base, 0, y, 0, width, 0.14, 1.05, '#7d4630');
      let at = -width / 2 + 0.16;
      while (at < width / 2 - 0.35) {
        if (random() < 0.09) { at += random(0.2, 0.6); continue; }
        const thick = random(0.13, 0.32), tall = random(0.68, 0.95) * (gap - 0.24), lean = random() < 0.08 ? 0.16 : 0;
        const colour = colours[Math.floor(random(0, colours.length))], cx = at + thick / 2 + lean * 0.5, cy = y + 0.07 + tall / 2, cz = random(0, 0.12);
        add(books, base, cx, cy, cz, thick, tall, 0.72, colour, -lean);
        if (random() < 0.6) for (const k of [-0.32, 0.3]) add(bands, base, cx + k * tall * lean, cy + tall * k, cz, thick * 1.03, 0.045, 0.74, '#ffc24a', -lean);
        at += thick + 0.02 + lean;
      }
    }
  };
  for (const x of [-5.1, -10, 5.1, 10]) unit(x, -9.6, 0, 4.6);
  for (const z of [-6.2, -1.4, 3.4]) {
    unit(-12.2, z, Math.PI / 2, 4.5);
    unit(12.2, z, -Math.PI / 2, 4.5);
  }
  const cube = new THREE.BoxGeometry(1, 1, 1), tint = new THREE.Color();
  for (const list of [wood, books, bands]) {
    if (list !== bands) { // ink outlines: slightly fatter copies, seen from the inside
      const ink = new THREE.InstancedMesh(cube, inkMaterial, list.length), at = new THREE.Vector3(), scale = new THREE.Vector3();
      list.forEach(([transform], i) => {
        transform.decompose(at, turn, scale);
        ink.setMatrixAt(i, matrix.compose(at, turn, scale.addScalar(0.045)));
      });
      group.add(ink);
    }
    const mesh = new THREE.InstancedMesh(cube, toon({}), list.length);
    list.forEach(([transform, colour], i) => {
      mesh.setMatrixAt(i, transform);
      mesh.setColorAt(i, tint.set(colour));
    });
    group.add(mesh);
  }

  // A ladder leaning on the shelves
  const ladder = new THREE.Group(), pole = toon({ color: '#b5702c' });
  for (const x of [-0.45, 0.45]) {
    const rail = box(0.12, 8.6, 0.12, pole, 0.03);
    rail.position.x = x;
    ladder.add(rail);
  }
  for (let y = -3.9; y < 4; y += 0.75) {
    const rung = box(0.9, 0.09, 0.09, pole, 0.02);
    rung.position.y = y;
    ladder.add(rung);
  }
  ladder.position.set(-4.4, 1, -8.2);
  ladder.rotation.x = -0.2;
  group.add(ladder);
  return group;
}

function moonWindow() {
  const picture = paint(640, 1100, (ctx, w, h) => {
    const random = randomiser(5);
    ['#1c2a6b', '#27408f', '#3a62b5'].forEach((colour, i) => { // flat bands of night sky
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(w * 0.62, h * 0.3, [2000, 430, 250][i], 0, 7);
      ctx.fill();
    });
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.3, 105, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ecdcae';
    for (const [x, y, r] of [[-30, -20, 22], [30, 30, 28], [35, -45, 13]]) {
      ctx.beginPath();
      ctx.arc(w * 0.62 + x, h * 0.3 + y, r, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 46; i++) {
      const x = random(0, w), y = random(0, h * 0.75), r = random(2, 5);
      ctx.fillRect(x, y, r, r);
    }
    ctx.fillStyle = '#121a45'; // rooftops
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (const [x, y] of [[0, 0.8], [0.1, 0.72], [0.2, 0.8], [0.32, 0.8], [0.32, 0.66], [0.37, 0.58], [0.42, 0.66], [0.42, 0.82], [0.6, 0.76], [0.72, 0.84], [0.86, 0.74], [1, 0.82], [1, 1]]) ctx.lineTo(x * w, y * h);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 16;
    for (const x of [w / 3, 2 * w / 3]) wobblyLine(ctx, x, 0, x, h, 1, random);
    for (const y of [0.25, 0.5, 0.75]) wobblyLine(ctx, 0, y * h, w, y * h, 1, random);
  });
  const width = 3.6, height = 6.2, arch = new THREE.Shape();
  arch.moveTo(-width / 2, 0);
  arch.lineTo(width / 2, 0);
  arch.lineTo(width / 2, height - width / 2);
  arch.absarc(0, height - width / 2, width / 2, 0, Math.PI);
  const geometry = new THREE.ShapeGeometry(arch, 24), { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height);
  const pane = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: picture, color: new THREE.Color(1.5, 1.5, 1.7) }));
  const frame = new THREE.Mesh(new THREE.ShapeGeometry(arch, 24), toon({ color: '#7d4630' }));
  frame.scale.set(1.14, 1.06, 1);
  frame.position.set(0, -0.2, -0.05);
  const group = new THREE.Group();
  group.add(frame, pane);
  group.position.set(0.2, -1.6, -10.3);
  return group;
}

// Enchanted candles hanging in the air. Far out of focus, their flames become soft discs of light.
function floatingCandles() {
  const random = randomiser(31), group = new THREE.Group(), count = 34;
  const wax = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), toon({ color: '#fff1c4', emissive: '#ff9a3c', emissiveIntensity: 0.4 }), count);
  const drop = teardrop.map(([r, y]) => new THREE.Vector2(r * 1.15, y * 1.15));
  const fire = new THREE.InstancedMesh(new THREE.LatheGeometry(drop, 10), glow('#ffa53a', 7), count); // bright enough to glow through the blur
  const heart = new THREE.InstancedMesh(new THREE.LatheGeometry(drop.map(p => p.clone().multiplyScalar(0.6)), 10), glow('#ffe27a', 7), count);
  showThrough(heart.material);
  const edge = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.082, 0.082, 0.464, 8), inkMaterial, count);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const x = random(-9, 9), y = random(1.1, 5), z = random(-8.6, -5.6);
    wax.setMatrixAt(i, matrix.makeTranslation(x, y, z));
    edge.setMatrixAt(i, matrix);
    fire.setMatrixAt(i, matrix.makeTranslation(x, y + 0.21, z));
    heart.setMatrixAt(i, matrix);
  }
  group.add(wax, edge, fire, heart);
  return group;
}
