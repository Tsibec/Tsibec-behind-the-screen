// God rays: stretch the sun's bright core radially toward the sun, leaving dark shafts behind occluding birds
// Quarter-res: threshold bright pixels, then two radial blur passes toward the sun (a long one, then one over two of its steps)
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const PREP_FS = `
uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform vec2 uSun; uniform float uAsp;
varying vec2 vUv;
void main(){
  vec3 c = (texture2D(tDiffuse, vUv + uTexel * vec2(-.75, -.75)).rgb + texture2D(tDiffuse, vUv + uTexel * vec2(.75, -.75)).rgb
    + texture2D(tDiffuse, vUv + uTexel * vec2(-.75, .75)).rgb + texture2D(tDiffuse, vUv + uTexel * vec2(.75, .75)).rgb) * .25;
  float l = dot(c, vec3(.3, .55, .15));
  vec2 d = (vUv - uSun) * vec2(uAsp, 1.);
  // Source = only the hottest core around the sun, so birds crossing it cut sharp dark gaps into the beams
  gl_FragColor = vec4(c * smoothstep(.5, 1.6, l) * exp(-dot(d, d) * 2.5), 1.);
}`;
const BLUR_FS = `
uniform sampler2D tSrc; uniform vec2 uSun; uniform float uLen; uniform float uSide;
varying vec2 vUv;
void main(){
  vec2 dv = (uSun - vUv) * uLen / 32.;
  vec2 uv = vUv + dv * .5;   // no dither: on a clean dark sky it showed as a weave. The second pass is exactly long enough to close the gaps between the first one's steps
  // The second pass also wanders sideways: far from the sun the steps of the first would show as fine combing on a clean sky
  vec2 px = 1. / vec2(textureSize(tSrc, 0)), sd = normalize(vec2(-dv.y / px.y, dv.x / px.x) + 1e-6) * px * uSide;
  vec3 acc = vec3(0.);
  float w = 1., ws = 0.;
  for (int i = 0; i < 32; i++) { acc += texture2D(tSrc, uv + sd * (mod(float(i) * 1.618, 2.) - 1.)).rgb * w; ws += w; w *= .975; uv += dv; }
  gl_FragColor = vec4(acc / ws, 1.);
}`;

export class RaysPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
    this.enabled = false;
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rtA = new THREE.WebGLRenderTarget(1, 1, o);
    this.rtB = new THREE.WebGLRenderTarget(1, 1, o);
    this.sun = new THREE.Vector2(.5, .5);
    this.prep = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() }, uSun: { value: this.sun }, uAsp: { value: 1 } },
      vertexShader: VS, fragmentShader: PREP_FS, depthTest: false, depthWrite: false,
    });
    this.blur = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uSun: { value: this.sun }, uLen: { value: 1 }, uSide: { value: 0 } },
      vertexShader: VS, fragmentShader: BLUR_FS, depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad();
    this.texture = this.rtA.texture;
  }
  setSize(w, h) {
    const qw = Math.max(1, Math.ceil(w / 4)), qh = Math.max(1, Math.ceil(h / 4));
    this.rtA.setSize(qw, qh); this.rtB.setSize(qw, qh);
    this.prep.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.prep.uniforms.uAsp.value = w / h;
  }
  render(renderer, writeBuffer, readBuffer) {
    this.prep.uniforms.tDiffuse.value = readBuffer.texture;
    this.quad.material = this.prep; renderer.setRenderTarget(this.rtA); this.quad.render(renderer);
    this.blur.uniforms.tSrc.value = this.rtA.texture; this.blur.uniforms.uLen.value = 1; this.blur.uniforms.uSide.value = 0;
    this.quad.material = this.blur; renderer.setRenderTarget(this.rtB); this.quad.render(renderer);
    this.blur.uniforms.tSrc.value = this.rtB.texture; this.blur.uniforms.uLen.value = .0625; this.blur.uniforms.uSide.value = 3;
    renderer.setRenderTarget(this.rtA); this.quad.render(renderer);
  }
}
