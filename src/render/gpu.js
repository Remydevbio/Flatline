/** What the browser says about the graphics chip, in plain words. A page can ask for WebGPU or WebGL 2. What lies underneath (Vulkan, OpenGL ES, ...) and the driver are up to the browser; a page can only look. */
const UNDER = { vulkan: 'Vulkan', opengles: 'OpenGL ES', opengl: 'OpenGL', metal: 'Metal', d3d12: 'Direct3D 12', d3d11: 'Direct3D 11' }, MAKER = { qualcomm: 'Qualcomm', arm: 'ARM', nvidia: 'NVIDIA', amd: 'AMD', intel: 'Intel', apple: 'Apple', 'img-tec': 'Imagination', samsung: 'Samsung' };
const tidy = (s) => s.replace(/\((TM|R)\)/gi, '').replace(/\(0x[0-9a-f]+\)/gi, '').replace(/\s+/g, ' ').trim();
/** From the name that WebGL gives: "ANGLE (maker, chip and what it runs on, driver)", or just the chip. */
export function fromWebGL(text = '', android = false) {
  const m = /^ANGLE \((.*)\)$/s.exec(text.trim()), all = m ? m[1] : text, vk = /Vulkan [\d.]+ \((.+?) \(0x/i.exec(all) ?? /Vulkan [\d.]+ \((.+?)\)(?:,|$)/i.exec(all), under = vk || /vulkan/i.test(all) ? 'Vulkan' : /metal/i.test(all) ? 'Metal' : /d3d11|direct3d ?11/i.test(all) ? 'Direct3D 11' : /d3d9|direct3d ?9/i.test(all) ? 'Direct3D 9' : /opengl es/i.test(all) || android ? 'OpenGL ES' : /opengl/i.test(all) ? 'OpenGL' : null;
  const name = vk ? vk[1] : m ? all.split(/, ?/)[1] ?? all : all; return { under, name: tidy(name.replace(/^ANGLE Metal Renderer: /, '').replace(/ Direct3D.*$/, '').replace(/^(NVIDIA) \1 /, '$1 ')) };
}
/** From a WebGPU device. Chrome only tells what it runs on when its developer switch is on. Without it: on Android the full WebGPU needs Vulkan, and OpenGL ES only carries the reduced one. */
export function fromWebGPU(info = {}, full = true, system = '') {
  const told = UNDER[(info.backend ?? '').toLowerCase()], under = told ?? (/android/i.test(system) ? (full ? 'Vulkan' : 'OpenGL ES') : /windows/i.test(system) ? 'Direct3D 12' : /mac|iphone|ipad/i.test(system) ? 'Metal' : /linux/i.test(system) ? 'Vulkan' : null), kind = (info.architecture ?? '').replace(/^(adreno|mali)-?/i, (s, n) => `${n[0].toUpperCase()}${n.slice(1)} `);
  return { under, sure: !!told, full, name: tidy(info.description || `${MAKER[info.vendor] ?? info.vendor ?? ''} ${kind}`) };
}
const android = () => /android/i.test(navigator.userAgent), nameOf = (gl) => gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) ?? '';
/** What draws right now. */
export function running(renderer) { const { device, gl } = renderer.backend; if (device) return { api: 'WebGPU', ...fromWebGPU(device.adapterInfo, device.features.has('core-features-and-limits'), navigator.userAgent) }; return { api: 'WebGL 2', sure: true, full: true, ...fromWebGL(nameOf(gl), android()) }; }
/** What WebGL 2 would run on, without drawing anything. Also gives the exact name of the chip, which WebGPU keeps vague. */
export function webgl() { try { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return null; const o = fromWebGL(nameOf(gl), android()); gl.getExtension('WEBGL_lose_context')?.loseContext(); return o; } catch { return null; } }
