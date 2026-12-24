// Things on the table that react when the mouse passes over them: flames flare, flasks rock and fizz,
// the quill sways, and books and the scroll get a nudge.
import * as THREE from 'three';

const random = (min, max) => min + Math.random() * (max - min);

// A springy value: push it and it swings back to rest
class Spring {
  value = 0;
  speed = 0;
  constructor(stiffness, damping) {
    Object.assign(this, { stiffness, damping });
  }
  step(dt) {
    this.speed += (-this.stiffness * this.value - this.damping * this.speed) * dt;
    this.value += this.speed * dt;
  }
  get resting() {
    return Math.abs(this.value) < 0.0005 && Math.abs(this.speed) < 0.005;
  }
}

// How each kind of thing behaves. `lively` goes from 0 to 1 while the mouse is on it.
const kinds = {
  candle: {
    spring: [150, 6],
    push: 2.6,
    move(toy) {
      toy.flame.heat = toy.lively;
      toy.flame.lean = toy.swing.value;
    },
    fizz: { rate: 7, from: [0, 1.28, 0], spread: 0.03, rise: [0.35, 0.8], size: [0.022, 0.045], life: [0.5, 1.1], colours: ['#ffc83a', '#ff8420'] },
  },
  potion: {
    spring: [170, 4.2],
    push: 2.3,
    move(toy, seconds) {
      const simmer = toy.lively * 0.014 * Math.sin(seconds * 24);
      toy.object.rotation.z = toy.swing.value + simmer;
      toy.object.position.y = Math.abs(toy.swing.value) * 0.17; // it rocks on the rim of its base
      toy.hop.step(toy.dt);
      toy.cork.position.y = toy.corkRest + Math.max(0, toy.hop.value);
      toy.cork.rotation.z = toy.hop.value * 1.6;
      toy.liquid.material.emissiveIntensity = 0.55 + toy.lively * (0.6 + 0.2 * Math.sin(seconds * 9));
    },
    poke(toy) {
      toy.hop.speed = 1.9;
    },
    fizz: { rate: 9, from: [0, 0.68, 0], spread: 0.05, rise: [0.25, 0.5], size: [0.03, 0.075], life: [0.9, 1.7], bubble: true },
  },
  quill: {
    spring: [90, 3.4],
    push: 2.4,
    move(toy, seconds) {
      toy.quill.rotation.z = toy.rest.z + toy.swing.value + toy.lively * 0.03 * Math.sin(seconds * 6);
      toy.quill.rotation.x = toy.rest.x + toy.swing.value * 0.35;
      toy.object.rotation.z = toy.swing.value * 0.1;
    },
    fizz: { rate: 4, from: [0.1, 0.9, 0.1], spread: 0.16, rise: [0.05, 0.25], size: [0.03, 0.06], life: [0.7, 1.4], colours: ['#c04bff', '#e9a6ff'] },
  },
  scroll: {
    spring: [60, 4],
    push: 0.75,
    move(toy) {
      toy.roller.position.z = toy.swing.value;
      toy.roller.rotation.x = toy.swing.value / 0.11; // rolls without slipping
    },
  },
  book: {
    spring: [160, 9],
    push: 1.3,
    move(toy) {
      toy.object.rotation.y = toy.rest.y + toy.swing.value;
      toy.object.position.y = toy.at.y + Math.abs(toy.swing.value) * 0.16;
    },
  },
};

export function createToys(objects, sparkles) {
  const toys = objects.map(object => {
    object.updateWorldMatrix(true, true);
    const { kind, ...parts } = object.userData.toy, behaviour = kinds[kind];
    return {
      object, behaviour, ...parts,
      box: new THREE.Box3().setFromObject(object).expandByScalar(0.04),
      swing: new Spring(...behaviour.spring),
      hop: new Spring(220, 9),
      rest: (parts.quill ?? object).rotation.clone(),
      at: object.position.clone(),
      lively: 0,
      owed: 0,
    };
  });
  const hit = new THREE.Vector3(), spot = new THREE.Vector3();
  let held = null;

  return {
    // Call with a ray under the mouse and how far the mouse just moved sideways, or with null
    reach(ray, sideways = 0) {
      let nearest = null, distance = Infinity;
      if (ray) {
        for (const toy of toys) {
          if (!ray.intersectBox(toy.box, hit)) continue;
          const away = hit.distanceTo(ray.origin);
          if (away < distance) [nearest, distance] = [toy, away];
        }
      }
      if (nearest && nearest !== held) {
        // Swings the way the mouse was going: rightwards is a negative turn about z
        const way = sideways ? -Math.sign(sideways) : Math.random() < 0.5 ? -1 : 1;
        nearest.swing.speed += way * nearest.behaviour.push * Math.min(1.3, 0.75 + Math.abs(sideways) / 60);
        nearest.behaviour.poke?.(nearest);
        nearest.owed = nearest.behaviour.fizz ? 4 : 0;
      }
      held = nearest;
    },

    // Returns true while anything is moving
    update(dt, seconds) {
      let moving = false;
      for (const toy of toys) {
        const { behaviour } = toy, goal = toy === held ? 1 : 0;
        if (!goal && toy.lively === 0 && toy.swing.resting && toy.hop.resting) continue;
        moving = true;
        toy.lively += (goal - toy.lively) * Math.min(1, dt * 7);
        if (!goal && toy.lively < 0.004) toy.lively = 0;
        for (let i = 0; i < 2; i++) toy.swing.step(dt / 2);
        if (toy.swing.resting && !goal) toy.swing.value = toy.swing.speed = 0;
        toy.dt = dt;
        behaviour.move(toy, seconds);

        const { fizz } = behaviour;
        if (fizz && goal) {
          for (toy.owed += dt * fizz.rate; toy.owed >= 1; toy.owed--) {
            spot.set(...fizz.from);
            if (toy.top) spot.y = toy.top;
            toy.object.localToWorld(spot);
            spot.x += random(-fizz.spread, fizz.spread);
            spot.y += random(-fizz.spread, fizz.spread);
            const colours = fizz.colours ?? [toy.colour];
            sparkles.emit(spot, {
              colour: colours[Math.floor(random(0, colours.length))], bubble: fizz.bubble,
              velocity: [random(-0.09, 0.09), random(...fizz.rise), random(-0.06, 0.06)], size: random(...fizz.size), life: random(...fizz.life),
            });
          }
        }
      }
      return moving;
    },
  };
}
