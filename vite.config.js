import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
// Some hosts serve the page from an opaque origin, where crossorigin tags fail to load.
const plainTags = { name: 'plain-tags', enforce: 'post', transformIndexHtml: { order: 'post', handler: (h) => h.replaceAll(' crossorigin', '') } };
const git = (...a) => execFileSync('git', a, { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const version = (dev) => { const n = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version; if (dev) return `${n}, development`; try { return `${n}, ${git('describe', '--always', '--abbrev=7', '--dirty=+', '--exclude=*')}`; } catch { return n; } };
// `npm run dev:phone` serves over HTTPS on the local network: browsers only offer WebGPU on secure origins.
export default defineConfig(({ mode, command }) => ({ base: './', define: { __VERSION__: JSON.stringify(version(command === 'serve')) }, plugins: mode === 'phone' ? [plainTags, basicSsl()] : [plainTags], build: { license: { fileName: 'licenses.md' }, target: 'esnext', chunkSizeWarningLimit: 2500 }, server: { port: 5287 }, preview: { port: 5288 } }));
