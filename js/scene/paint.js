// Hand-painted looks: canvas textures, toon materials and ink outlines. No image files needed.
import * as THREE from 'three';

export const INK = '#2b1245';

// Repeatable random numbers, so the library is the same on every visit
export function randomiser(seed) {
  return (min = 0, max = 1) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + ((t ^ (t >>> 14)) >>> 0) / 4294967296 * (max - min);
  };
}

export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A line that wavers like it was inked by hand
export function wobblyLine(ctx, x1, y1, x2, y2, amount, random) {
  const steps = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 40));
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    ctx.lineTo(x1 + (x2 - x1) * t + random(-amount, amount), y1 + (y2 - y1) * t + random(-amount, amount));
  }
  ctx.stroke();
}

const steps = new THREE.DataTexture(new Uint8Array([70, 135, 205, 255]), 4, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;

export const toon = options => new THREE.MeshToonMaterial({ gradientMap: steps, ...options });

export const glow = (color, strength) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) });

// Ink outline: a slightly fatter copy, seen from the inside. Corners share normals so it has no gaps.
export const inkMaterial = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
export function outlined(mesh, width = 0.022) {
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const position = source.attributes.position, normals = new Map();
  const key = i => [0, 1, 2].map(axis => Math.round(position.array[i * 3 + axis] * 1e3)).join();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const face = b.cross(c).normalize();
    for (let k = 0; k < 3; k++) {
      const list = normals.get(key(i + k)) ?? normals.set(key(i + k), []).get(key(i + k));
      if (!list.some(normal => normal.dot(face) > 0.99)) list.push(face.clone());
    }
  }
  const array = new Float32Array(position.array.length);
  for (let i = 0; i < position.count; i++) {
    a.set(0, 0, 0);
    normals.get(key(i)).forEach(normal => a.add(normal));
    a.normalize().multiplyScalar(width);
    array[i * 3] = position.array[i * 3] + a.x;
    array[i * 3 + 1] = position.array[i * 3 + 1] + a.y;
    array[i * 3 + 2] = position.array[i * 3 + 2] + a.z;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(array, 3));
  mesh.add(new THREE.Mesh(geometry, inkMaterial));
  return mesh;
}

export function box(width, height, depth, material, line) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return line === 0 ? mesh : outlined(mesh, line);
}

// A turned shape, such as a bottle or candle, from [radius, height] pairs
export function turned(profile, material, line) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return line === 0 ? mesh : outlined(mesh, line);
}

export function planks({ width, height, rows, base, light, dark, seed }) {
  return paint(width, height, ctx => {
    const random = randomiser(seed);
    const rowHeight = height / rows;
    for (let row = 0; row < rows; row++) {
      const y = row * rowHeight;
      ctx.fillStyle = [base, light, base, dark][Math.floor(random(0, 4))];
      ctx.fillRect(0, y, width, rowHeight + 1);
      for (let i = 0; i < 16; i++) { // flat strokes of grain
        ctx.strokeStyle = random() < 0.5 ? light : dark;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = random(3, 10);
        ctx.lineCap = 'round';
        const x = random(-100, width), gy = y + random(10, rowHeight - 10);
        wobblyLine(ctx, x, gy, x + random(120, 520), gy + random(-6, 6), 3, random);
      }
      ctx.globalAlpha = 1;
      if (random() < 0.7) { // a knot
        const x = random(80, width - 80), ky = y + random(0.3, 0.7) * rowHeight;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        for (const r of [20, 11, 4]) {
          ctx.beginPath();
          ctx.ellipse(x, ky, r * 1.7, r, random(-0.1, 0.1), 0, 7);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      wobblyLine(ctx, 0, y, width, y, 2, random);
      const joint = random(0.15, 0.85) * width;
      wobblyLine(ctx, joint, y, joint, y + rowHeight, 1.5, random);
    }
  });
}
