import * as THREE from 'three/webgpu';
import { Fn, Loop, dot, float, fract, int, length, luminance, max, mix, mrt, normalView, output, pass, perspectiveDepthToViewZ, renderOutput, screenCoordinate, sin, smoothstep, time, uniform, uv, vec2, vec3, vec4, velocity } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { Steady, every, steps } from './tune.js';
import { running } from './gpu.js';

export const isTouch = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
/** Quality levels. `auto` goes by what the device managed in the test (`tune.js`) and gets less sharp, then steps down, when pictures come late. mirror: floors inside reflect what stands on them. */
export const QUALITY = {
  low: { ratio: 1, near: 1024, far: 1024, post: false, samples: 0, blur: 0, ao: false, lite: true, tex: 1024, life: 0.5 },
  medium: { ratio: 1.4, near: 1024, far: 2048, post: true, samples: 0, blur: 0, ao: false, lite: true, tex: 1024, life: 0.75 },
  high: { ratio: 1.75, near: 2048, far: 4096, post: true, samples: 4, blur: 8, ao: true, aoSize: 0.5, mirror: true, lite: false, tex: 2048, life: 1 },
  ultra: { ratio: 3, near: 2048, far: 4096, post: true, samples: 4, blur: 12, ao: true, aoSize: 1, mirror: true, lite: false, tex: 2048, life: 1 },
};
/** Light models: on a phone that decides by itself (unless the test found plenty of room, `full`), they are a third of the download and look nearly the same on a small screen. */
export const isLite = (name) => (name === 'auto' ? isTouch : (QUALITY[name] ?? QUALITY.high).lite);
/** Seconds of movement that a picture smears, like a camera's shutter. A fixed time, not a share of the time between pictures: that made slow devices smear the most. */
const EXPOSURE = 1 / 500;
/** More pixels than this with four samples each need too much memory on a phone. */
const SAMPLED = 3.2e6;
/**
 * Motion blur along the way each point moves. What is nearer than that point only counts as far as it moves itself: without that, the background beside
 * a rider whom the camera follows picks up pieces of rider and bike, and both get ghosts of themselves.
 */
const smear = (tex, speed, depth, shutter, camera, n) => Fn(() => {
  const at = uv(), far = (d) => perspectiveDepthToViewZ(d, camera.near, camera.far).negate(), way = (p) => speed.sample(p).xy.mul(shutter), short = (v) => v.mul(float(0.008).div(length(v).max(1e-5)).min(1)), d0 = depth.sample(at).r.toVar(), v = short(way(at)).mul(d0.lessThan(1).toFloat()).toVar(), z = far(d0).toVar(), l = length(v).max(1e-5).toVar(), sum = vec4(tex.sample(at).rgb, 1).toVar();
  Loop({ start: int(0), end: int(n), type: 'int', condition: '<' }, ({ i }) => { const p = at.add(v.mul(float(i).add(0.5).div(n).sub(0.5))).toVar(), near = smoothstep(0.96, 0.9, far(depth.sample(p).r).div(z)), w = mix(float(1), length(short(way(p))).div(l).min(1), near); sum.addAssign(vec4(tex.sample(p).rgb, 1).mul(w)); });
  return vec4(sum.rgb.div(sum.a), 1);
})();
export class Engine {
  /** step: where `auto` starts, see STEPS. sharp: share of the screen's pixels, 0 leaves it to the level. blur: motion blur, where the level has it. */
  async init(canvas, quality, gl, { step, sharp = 0, blur = false } = {}) {
    this.blur = blur; this.step = step ?? (isTouch ? 1 : 2); this.sharp = sharp; this.tick = 1000 / 60; this.fast = true; this.rough = 0; this.full = false; this.steady = new Steady();
    // a browser that has just started may answer the first question with "no graphics card": ask twice before settling for WebGL 2
    if (!gl && navigator.gpu) { const ask = () => navigator.gpu.requestAdapter({ powerPreference: 'high-performance', featureLevel: 'compatibility' }).catch(() => null); if (!(await ask())) { await new Promise((r) => setTimeout(r, 150)); await ask(); } }
    const r = (this.renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: gl })), lost = r.onDeviceLost.bind(r); r.onDeviceLost = (info) => { lost(info); this.onlost?.(this.backend); }; await r.init();
    this.backend = r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'; this.gpu = running(r); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.u = { shutter: uniform(0.5), fade: uniform(1), bloom: uniform(0.11), sat: uniform(1.14), contrast: uniform(1.1), grain: uniform(0.018), slow: uniform(0) }; this.setQuality(quality); new ResizeObserver(() => this.resize()).observe(canvas); addEventListener('resize', () => this.resize()); return this;
  }
  setQuality(name) { const was = this.level; this.auto = name === 'auto'; const s = steps(isTouch)[this.step]; this.level = this.auto ? s.level : (QUALITY[name] ? name : 'high'); this.q = this.auto ? { ...QUALITY[s.level], ratio: s.ratio, lite: isTouch && !this.full } : QUALITY[this.level]; this.steady = new Steady(); this.size = ''; this.drop(); this.resize(); if (was && was !== this.level) this.onquality?.(this.level); }
  resize() { const c = this.renderer.domElement, w = (this.w = c.clientWidth || innerWidth), h = (this.h = c.clientHeight || innerHeight), ratio = this.sharp ? devicePixelRatio * this.sharp : Math.min(devicePixelRatio, this.q.ratio) * (this.auto ? this.steady.scale : 1), key = `${w} ${h} ${ratio}`; if (key === this.size) return; this.size = key; this.pixels = [Math.round(w * ratio), Math.round(h * ratio)]; const samples = isTouch && this.pixels[0] * this.pixels[1] > SAMPLED ? 0 : this.q.samples; if (samples !== this.samples) { this.samples = samples; this.drop(); } this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); this.aspect = w / h; if (this.camera) { this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix(); } }
  drop() { this.pipe?.dispose?.(); for (const n of this.parts ?? []) n?.dispose?.(); this.pipe = this.pass = null; this.parts = []; }
  use(scene, camera) { this.scene = scene; this.camera = camera; camera.aspect = this.aspect; camera.updateProjectionMatrix(); this.drop(); }
  /** Gets everything ready to draw this place, so that its first picture does not stall. */
  async warm() { const { scene, camera, renderer } = this; try { if (this.q.post) { if (!this.pipe) this._build(); await this.pass.compileAsync(renderer); } else await renderer.compileAsync(scene, camera); } catch (e) { console.warn(e); } }
  _build() {
    const { u, q, scene, camera, samples } = this, p = pass(scene, camera, { samples }); const blur = this.blur && q.blur; if (blur) p.setMRT(mrt({ output, velocity })); this.pass = p; this.parts = [p];
    const tex = p.getTextureNode('output'), depth = p.getTextureNode('depth'), calm = tex.rgb.min(vec3(4)); let col = tex; if (blur) col = smear(tex, p.getTextureNode('velocity'), depth, u.shutter, camera, q.blur); // nothing drawn there means sky: its speed is not reliable, and it needs no blur
   
    if (q.ao) { const g = ao(depth, null, camera); g.radius.value = 0.28; g.thickness.value = 0.6; g.distanceExponent.value = 1.4; g.resolutionScale = q.aoSize; this.parts.push(g); col = vec4(col.rgb.mul(mix(float(1), g.getTextureNode().r, 0.7)), 1); }
    const glow = bloom(vec4(calm.min(vec3(5)), 1), u.bloom, 0.62, 1.25), c = col.rgb.min(vec3(14)).add(glow.rgb).toVar(), pipe = new THREE.RenderPipeline(this.renderer), r = length(uv().sub(0.5).mul(vec2(1.05, 1))); let g = mix(vec3(luminance(c)), c, u.sat); g = max(g, 0).mul(5.5555).pow(u.contrast).div(5.5555); const grain = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(u.grain), v = smoothstep(1.05, 0.3, r).mul(0.36).add(0.64);
    const out = vec4(g.mul(v).mul(u.fade).mul(grain.add(1)), 1); if (samples) pipe.outputNode = out; else { const f = fxaa(renderOutput(out)); pipe.outputColorTransform = false; pipe.outputNode = f; this.parts.push(f.textureNode, f); } this.parts.push(glow); this.pipe = pipe;
  }
  render(dt) {
    const { scene, camera, renderer, u } = this; if (!scene) return; camera.updateMatrixWorld(); u.shutter.value = dt > 0 && !this.cut ? Math.min(0.5, EXPOSURE / dt) : 0; if (this.q.post) { if (!this.pipe) this._build(); this.pipe.render(); } else renderer.render(scene, camera);
    if (this.auto && !this.testing && dt > 0 && dt < 0.2 && !document.hidden) { const d = this.steady.look(dt, Math.max(1 / 60, (this.tick * every(this.tick, this.fast)) / 1000)); if (d === 'step' && this.step > 0) { this.step--; this.setQuality('auto'); } else if (d && d !== 'step') this.resize(); if (d === 'step' || this.steady.i > 1) this.onhard?.(); }
    if (this.fast && this.easy && dt > 0 && dt < 0.2) { this.rough = dt * 1000 > this.tick * 1.5 ? this.rough + dt : Math.max(0, this.rough - dt * 0.4); if (this.rough > 3) this.fast = false; } // a fast screen that often waits for a picture looks worse than a steady 60
  }
}
export { normalView, every };
