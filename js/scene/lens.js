// The camera lens: depth of field, tone and vignette, applied to the finished picture.
import * as THREE from 'three';

export function createLens(renderer) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  target.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);

  const uniforms = {
    picture: { value: target.texture },
    depths: { value: target.depthTexture },
    size: { value: size },
    near: { value: 0.1 },
    far: { value: 60 },
    focus: { value: 5 }, // distance that is sharp
    range: { value: 1.5 }, // how far either side of it stays sharp
    aperture: { value: 0 }, // 0 is sharp everywhere
    taps: { value: 72 }, // samples in the blur
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec2 at;
      uniform sampler2D picture, depths;
      uniform vec2 size;
      uniform float near, far, focus, range, aperture, taps;

      float distanceAt(vec2 p) {
        float z = texture2D(depths, p).r;
        return near * far / (far - z * (far - near));
      }
      // Blur radius in pixels
      float blurAt(float d) {
        return min(max(abs(d - focus) - range, 0.0) / d * aperture, 0.03) * size.y;
      }
      // Tames bright flames and leaves ordinary colours alone (after Khronos PBR Neutral)
      vec3 tame(vec3 c) {
        float peak = max(c.r, max(c.g, c.b));
        if (peak < 0.76) return c;
        float squeezed = 1.0 - 0.0576 / (peak - 0.52);
        c *= squeezed / peak;
        return mix(c, vec3(squeezed), 1.0 - 1.0 / (0.15 * (peak - squeezed) + 1.0));
      }

      void main() {
        vec3 colour = texture2D(picture, at).rgb;
        if (aperture > 0.0) {
          float here = distanceAt(at), blurHere = blurAt(here);
          vec3 sum = min(colour, vec3(12.0));
          float weight = 1.0, turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 0.6;
          float reach = 0.03 * size.y;
          for (int i = 0; i < 72; i++) {
            if (float(i) >= taps) break;
            float r = sqrt((float(i) + 0.5) / taps) * reach, a = float(i) * 2.39996323 + turn;
            vec2 p = at + vec2(cos(a), sin(a)) * r / size;
            float d = distanceAt(p), blur = blurAt(d);
            if (d > here) blur = min(blur, blurHere * 2.0); // the background must not smear over sharp things
            float w = smoothstep(r - 1.5, r + 1.5, blur) * step(0.5, blur + blurHere);
            sum += min(texture2D(picture, p).rgb, vec3(12.0)) * w;
            weight += w;
          }
          colour = sum / weight;
        }
        colour = tame(colour);
        vec2 edge = at - 0.5;
        colour *= 1.0 - smoothstep(0.35, 0.95, length(edge * vec2(1.0, 0.95))) * 0.75;
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(41.3, 289.1))) * 9631.7) - 0.5) / 255.0; // hides banding
      }`,
  });
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  screen.frustumCulled = false;
  scene.add(screen);

  return {
    uniforms,
    resize() {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
    },
    render(world, view) {
      uniforms.near.value = view.near;
      uniforms.far.value = view.far;
      renderer.setRenderTarget(target);
      renderer.render(world, view);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
  };
}
