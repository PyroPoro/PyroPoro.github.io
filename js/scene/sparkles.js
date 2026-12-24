// Little stars that pour out of the tome as it opens, then drift up around its edges, clear of the text.
// Also the bubbles, embers and glints that things on the table give off.
import * as THREE from 'three';

const BUBBLE = 100;

export function createSparkles(count = 150) {
  const position = new Float32Array(count * 3), look = new Float32Array(count * 3), tint = new Float32Array(count * 3);
  const parts = Array.from({ length: count }, () => ({ age: 1, life: 1, velocity: new THREE.Vector3() }));
  const colours = ['#ffc83a', '#c04bff', '#e9a6ff'].map(colour => new THREE.Color(colour));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('look', new THREE.BufferAttribute(look, 3)); // size, opacity, spin (or BUBBLE)
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, // they still write depth, so that the lens keeps them in focus
    vertexShader: /* glsl */`
      attribute vec3 look, tint;
      varying vec3 vLook, vTint;
      void main() {
        vLook = look;
        vTint = tint;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = look.x * projectionMatrix[1][1] * 900.0 / -seen.z;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vLook, vTint;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        if (vLook.z > 50.0) { // a bubble: an inked ring with a highlight
          float d = length(p);
          if (d > 1.0) discard;
          vec3 skin = mix(vTint * 1.5, vec3(0.024, 0.006, 0.06), smoothstep(0.7, 0.78, d));
          skin = mix(vec3(1.6), skin, smoothstep(0.16, 0.26, length(p - vec2(-0.3, -0.32))));
          gl_FragColor = vec4(skin, vLook.y);
          return;
        }
        p = mat2(cos(vLook.z), -sin(vLook.z), sin(vLook.z), cos(vLook.z)) * p;
        float star = pow(abs(p.x), 0.6) + pow(abs(p.y), 0.6); // a four-pointed star
        if (star > 0.95) discard;
        gl_FragColor = vec4(vTint * 2.2, vLook.y);
      }`,
  }));
  points.frustumCulled = false;

  const mixer = new THREE.Color();
  let owed = 0; // stars waiting to be born
  const random = (min, max) => min + Math.random() * (max - min);
  function spawn(i, energy) {
    const part = parts[i], burst = energy > 0.15;
    if (burst) {
      position.set([random(-0.25, 0.25), 0.25, random(-1.1, 1.1)], i * 3);
      part.velocity.set(random(-1, 1), random(0.8, 2.4), random(-0.7, 0.7)).multiplyScalar(0.5 + energy * 0.6);
    } else {
      const [x, spread] = [[-2.15, 0.14], [2.2, 0.1], [0, 0.05]][Math.floor(random(0, 3))];
      position.set([x + random(-spread, spread), 0.15, random(-1.3, 1.3)], i * 3);
      part.velocity.set(random(-0.03, 0.03), random(0.05, 0.12), random(-0.08, 0));
    }
    part.age = 0;
    part.life = burst ? random(0.7, 1.6) : random(2, 4);
    part.size = burst ? random(0.05, 0.13) : random(0.035, 0.07);
    colours[Math.floor(random(0, 3))].toArray(tint, i * 3);
    look[i * 3 + 2] = random(-0.4, 0.4);
  }

  return {
    points,
    emit(from, { colour, velocity, size, life, bubble }) {
      const i = parts.findIndex(part => part.age >= part.life);
      if (i < 0) return;
      from.toArray(position, i * 3);
      Object.assign(parts[i], { age: 0, life, size });
      parts[i].velocity.set(...velocity);
      mixer.set(colour).toArray(tint, i * 3);
      look[i * 3 + 2] = bubble ? BUBBLE : random(-0.4, 0.4);
    },
    // `energy` is how strongly stars pour out; `resting` lets a few drift up around the open book
    update(dt, seconds, energy, resting) {
      owed = Math.min(8, owed + dt * (energy > 0.15 ? 20 + energy * 45 : resting ? 5 : 0));
      if (energy <= 0.15 && !resting) owed = 0;
      for (let i = 0; i < count; i++) {
        const part = parts[i];
        part.age += dt;
        if (part.age >= part.life) {
          look[i * 3] = look[i * 3 + 1] = 0;
          if (owed >= 1) { owed--; spawn(i, energy); }
          continue;
        }
        part.velocity.multiplyScalar(1 - dt * 0.6);
        position[i * 3] += (part.velocity.x + Math.sin(seconds * 2 + i) * 0.03) * dt;
        position[i * 3 + 1] += part.velocity.y * dt;
        position[i * 3 + 2] += part.velocity.z * dt;
        const t = part.age / part.life;
        // They grow in and shrink away. Fading out would show the unblurred room behind them.
        look[i * 3] = part.size * Math.min(1, t * 6, (1 - t) * 3);
        look[i * 3 + 1] = 1;
      }
      for (const name of ['position', 'look', 'tint']) geometry.attributes[name].needsUpdate = true;
    },
  };
}
