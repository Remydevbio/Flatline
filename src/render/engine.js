import * as THREE from 'three/webgpu';
import { dot, float, fract, length, luminance, max, mix, mrt, normalView, output, pass, renderOutput, screenCoordinate, sin, smoothstep, time, uniform, uv, vec2, vec3, vec4, velocity } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js';

export const isTouch = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
/** Quality levels. `auto` starts from the kind of device and steps down when frames take too long. */
export const QUALITY = {
  low: { ratio: 1, near: 1024, far: 1024, post: false, samples: 0, blur: 0, ao: false, lite: true, tex: 1024, life: 0.5 },
  medium: { ratio: 1.4, near: 1024, far: 2048, post: true, samples: 0, blur: 0, ao: false, lite: true, tex: 1024, life: 0.75 },
  high: { ratio: 1.75, near: 2048, far: 4096, post: true, samples: 4, blur: 8, ao: true, lite: false, tex: 2048, life: 1 },
};
export class Engine {
  async init(canvas, quality, gl) {
    // a browser that has just started may answer the first question with "no graphics card": ask twice before settling for WebGL 2
    if (!gl && navigator.gpu) { const ask = () => navigator.gpu.requestAdapter({ powerPreference: 'high-performance', featureLevel: 'compatibility' }).catch(() => null); if (!(await ask())) { await new Promise((r) => setTimeout(r, 150)); await ask(); } }
    const r = (this.renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: gl })), lost = r.onDeviceLost.bind(r); r.onDeviceLost = (info) => { lost(info); this.onlost?.(this.backend); }; await r.init();
    this.backend = r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.u = { shutter: uniform(0.5), fade: uniform(1), bloom: uniform(0.11), sat: uniform(1.14), contrast: uniform(1.1), grain: uniform(0.018), slow: uniform(0) }; this.setQuality(quality); new ResizeObserver(() => this.resize()).observe(canvas); addEventListener('resize', () => this.resize()); return this;
  }
  setQuality(name) { const was = this.level; this.auto = name === 'auto'; this.level = this.auto ? (isTouch ? 'medium' : 'high') : (QUALITY[name] ? name : 'high'); this.q = QUALITY[this.level]; this.slow = 0; this.drop(); this.resize(); if (was && was !== this.level) this.onquality?.(this.level); }
  resize() { const c = this.renderer.domElement, w = (this.w = c.clientWidth || innerWidth), h = (this.h = c.clientHeight || innerHeight), ratio = Math.min(devicePixelRatio, this.q.ratio), key = `${w} ${h} ${ratio}`; if (key === this.size) return; this.size = key; this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); this.aspect = w / h; if (this.camera) { this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix(); } }
  drop() { this.pipe?.dispose?.(); for (const n of this.parts ?? []) n?.dispose?.(); this.pipe = this.pass = null; this.parts = []; }
  use(scene, camera) { this.scene = scene; this.camera = camera; camera.aspect = this.aspect; camera.updateProjectionMatrix(); this.drop(); }
  /** Gets everything ready to draw this place, so that its first picture does not stall. */
  async warm() { const { scene, camera, renderer } = this; try { if (this.q.post) { if (!this.pipe) this._build(); await this.pass.compileAsync(renderer); } else await renderer.compileAsync(scene, camera); } catch (e) { console.warn(e); } }
  _build() {
    const { u, q, scene, camera } = this, p = pass(scene, camera, { samples: q.samples }); if (q.blur) p.setMRT(mrt({ output, velocity })); this.pass = p; this.parts = [p];
    const tex = p.getTextureNode('output'), depth = p.getTextureNode('depth'), calm = tex.rgb.min(vec3(4)); let col = tex; if (q.blur) col = motionBlur(tex, p.getTextureNode('velocity').mul(u.shutter).mul(depth.r.lessThan(1).toFloat()), q.blur); // nothing drawn there means sky: its speed is not reliable, and it needs no blur
   
    if (q.ao) { const g = ao(depth, null, camera); g.radius.value = 0.28; g.thickness.value = 0.6; g.distanceExponent.value = 1.4; g.resolutionScale = 0.5; this.parts.push(g); col = vec4(col.rgb.mul(mix(float(1), g.getTextureNode().r, 0.7)), 1); }
    const glow = bloom(vec4(calm.min(vec3(5)), 1), u.bloom, 0.62, 1.25), c = col.rgb.min(vec3(14)).add(glow.rgb).toVar(), pipe = new THREE.RenderPipeline(this.renderer), r = length(uv().sub(0.5).mul(vec2(1.05, 1))); let g = mix(vec3(luminance(c)), c, u.sat); g = max(g, 0).mul(5.5555).pow(u.contrast).div(5.5555); const grain = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(u.grain), v = smoothstep(1.05, 0.3, r).mul(0.36).add(0.64);
    const out = vec4(g.mul(v).mul(u.fade).mul(grain.add(1)), 1); if (q.samples) pipe.outputNode = out; else { const f = fxaa(renderOutput(out)); pipe.outputColorTransform = false; pipe.outputNode = f; this.parts.push(f.textureNode, f); } this.parts.push(glow); this.pipe = pipe;
  }
  render(dt) {
    const { scene, camera, renderer, u } = this; if (!scene) return; camera.updateMatrixWorld(); u.shutter.value = dt > 0 && !this.cut ? 0.5 : 0; if (this.q.post) { if (!this.pipe) this._build(); this.pipe.render(); } else renderer.render(scene, camera);
    if (this.auto && dt > 0 && dt < 0.2 && !document.hidden) { this.slow = dt > 1 / 46 ? this.slow + dt : Math.max(0, this.slow - dt * 0.6); if (this.slow > 3 && this.level !== 'low') { const next = this.level === 'high' ? 'medium' : 'low'; this.setQuality(next); this.auto = true; } }
  }
}
export { normalView };
