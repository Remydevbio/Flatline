// Films the game frame by frame, 30 pictures a second, for judging the animation. CHROME=<browser> node tools/dev/film.mjs <out folder> [seconds] [plan]
//   plan "Hang Five,Whiplash,..."  the computer rider does these moves (name or button; FALL, FALLBACK, FALLSIDE and FALLRIGHT let it lose balance); empty: it chooses
// ZOOM=0.6 comes closer, HOLD=2 holds each position longer
//   plan "=hang5,steam,..."        each position is held for <seconds>
// ->  0001.jpg ... and captions.json with what is going on in each picture
import { chromium } from 'playwright-core'; import { writeFileSync } from 'node:fs';
const [out, sec = 24, plan = ''] = process.argv.slice(2), b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--disable-vulkan-surface', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 854, height: 480 } });
p.on('pageerror', (e) => console.log('PAGE', e.message)); await p.goto(`http://localhost:${process.env.PORT ?? 5287}/?q=high`); await p.waitForFunction(() => window.game?.frames > 5, null, { timeout: 30000 });
await p.evaluate(async ([plan, hold, zoom]) => {
  const g = game; g.start('session'); g.hud.root.hidden = true; g.stopped = true; g.cam.zoom = zoom; g.r.assist = 1; const { Bot } = await import('/src/sim/bot.js'), { STANCES } = await import('/src/data/tricks.js'), held = plan[0] === '=' ? plan.slice(1).split(',') : null, B = new Bot({ skill: 0.97, hold, seed: 5, ...(plan && !held ? { plan: plan.split(',') } : {}) });
  const put = (id) => { const r = g.r, s = STANCES[id]; r.reset(0, -3, 0.6); r.id = id; r.assist = 1; r.sup = s.sup === 'F' ? 'F' : 'R'; r.one = s.diff ? 1 : 0; r.speed = s.v[1]; r.v = r.speed * s.roll; r.combo = { points: 0, count: 0, names: [], uses: {}, mult: 1, t: 0, clean: 0 }; g.world.fresh(); g.cam.cut(); B.wait = 1e9; for (let i = 0; i < 60; i++) { step(); g._draw(1 / 60, null); } };
  const step = () => { const f = { FALL: ['ad', 7], FALLBACK: ['ad', -7], FALLSIDE: ['bd', 7], FALLRIGHT: ['bd', -7] }[B.plan?.[B.done]]; if (!held && f && !g.r.link && B.wait < 0.4) { B.done++; g.r[f[0]] = f[1]; } for (let i = 0; i < 2; i++) { g.r.step(B.step(g.r, 1 / 120), 1 / 120); g.world.tick(g.r); } g.r.events.length = 0; };
  window.put = put; window.next = () => { for (let i = 0; i < 2; i++) { step(); g._draw(1 / 60, null); } g.engine.render(1 / 30); const r = g.r; return [document.getElementById('view').toDataURL('image/jpeg', 0.88), r.down ? 'FALL and getting up' : r.link ? `MOVE ${STANCES[r.link.from].name} > ${r.link.name}` : `${r.stance.diff ? 'HOLD' : 'RIDE'} ${r.stance.name}${r.off?.some((x) => x > 0.3) ? ' (style: lets go with one hand on purpose)' : ''}`]; };
}, [plan, +(process.env.HOLD ?? 1.1), +(process.env.ZOOM ?? 1)]);
const caps = []; let k = 0; const run = async (n) => { for (let i = 0; i < n; i++) { const [url, cap] = await p.evaluate(() => next()); caps.push(cap); writeFileSync(`${out}/${String(++k).padStart(4, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64')); } };
if (plan[0] === '=') for (const id of plan.slice(1).split(',')) { await p.evaluate((id) => put(id), id); await run(sec * 30); } else await run(sec * 30);
writeFileSync(`${out}/captions.json`, JSON.stringify(caps)); console.log([...new Set(caps)].join(' | ')); await b.close();
