import * as THREE from "three";
import { noise, texture, oak, stone } from "./surface-textures";

const fissures = texture((x, y) => {
  const crack = noise(x * 4, y, 8) + .26 * noise(x, y, 64);
  return Math.exp(-22 * Math.abs(crack - .59));
});
export const masonry = new THREE.MeshStandardMaterial({ vertexColors: true, map: stone, bumpMap: stone, bumpScale: .02, roughness: .93 });
export const timber = new THREE.MeshStandardMaterial({ vertexColors: true, map: oak, bumpMap: oak, bumpScale: .012, roughness: .64 });
export const charcoal = new THREE.MeshStandardMaterial({ vertexColors: true, map: stone, bumpMap: fissures, bumpScale: -.035, emissive: 0xff4105, emissiveMap: fissures, emissiveIntensity: 2.4 });
export const embers = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xff3903, emissiveMap: stone, emissiveIntensity: 1.6 });

export const fire = new THREE.ShaderMaterial({
  uniforms: { seconds: { value: 0 }, turbulence: { value: texture((x, y) => noise(x, y, 8) * .56 + noise(x, y, 16) * .28 + noise(x, y, 32) * .16) } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `
    attribute float plume;
    varying float offset;
    varying vec2 coords;
    void main() {
      offset = plume;
      coords = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
  fragmentShader: `
    uniform float seconds;
    uniform sampler2D turbulence;
    varying float offset;
    varying vec2 coords;
    void main() {
      float y = coords.y;
      vec2 flow = coords * vec2(.62, .37) + vec2(offset, -seconds * .31);
      float curl = texture2D(turbulence, flow * .65).r - .5;
      float x = coords.x - .5 + curl * y * .58;
      float heat = texture2D(turbulence, flow + vec2(curl * .12, 0.)).r;
      float fuel = 1.18 - abs(x) * 1.75 - y * 1.26 + (heat - .5) * (1.1 + y);
      float edge = smoothstep(0., .13, min(coords.x, 1. - coords.x)) * smoothstep(0., .1, y) * (1. - smoothstep(.75, 1., y));
      vec3 color = mix(vec3(1., .045, .002), vec3(1., .51, .035), smoothstep(.08, .65, fuel));
      color = mix(color, vec3(1., .96, .62), smoothstep(.62, 1.05, fuel));
      gl_FragColor = vec4(color, edge * smoothstep(-.09, .31, fuel));
      #include <colorspace_fragment>
    }`,
});
