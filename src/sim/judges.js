import { LINKS, STANCES } from '../data/tricks.js';
/** What three people at a table would say about a run: how hard, how varied, how it flowed, how clean. Each looks at it a little differently. */
export const JUDGES = [{ name: 'Difficulty', w: [0.46, 0.18, 0.2, 0.16] }, { name: 'Style and flow', w: [0.2, 0.22, 0.4, 0.18] }, { name: 'Execution', w: [0.22, 0.2, 0.18, 0.4] }];
const HARD = new Map(); for (const s of Object.values(STANCES)) if (s.diff) HARD.set(s.name, s.diff); for (const l of LINKS) if (l.pts) HARD.set(l.name, Math.max(HARD.get(l.name) ?? 0, Math.min(10, l.pts / 32)));
/** A trick on the side one is not used to has "Switch" in front of its name. */
const plain = (name) => name.replace(/^Switch /, '');
export const hardness = (name) => HARD.get(plain(name)) ?? 1;
const c01 = (x) => Math.max(0, Math.min(1, x)), soft = (x) => 1 - Math.exp(-x);
/** run: { banks: [{ names, uses, mult, time, clean, count, points }], touches, seconds } */
export function judge(run) {
  const all = {}, worth = {}; let count = 0, time = 0, clean = 0, longest = 0; const style = run.style ?? 0; // what ended with a foot on the floor counts for less than half
  for (const b of run.banks) { const k = b.fell ? 0.4 : 1; for (const [n, u] of Object.entries(b.uses)) { all[n] = (all[n] ?? 0) + u; worth[n] = Math.max(worth[n] ?? 0, k); } count += b.count; time += b.time * k; clean += b.clean * b.count; longest = Math.max(longest, Object.keys(b.uses).length * k); }
  const names = Object.keys(all), seen = names.reduce((s, n) => s + worth[n] * (plain(n) !== n && all[plain(n)] ? 0.6 : 1), 0), top = names.map((n) => hardness(n) * worth[n]).sort((x, y) => y - x).slice(0, 7), hard = soft(top.reduce((s, x) => s + x, 0) / 34), vary = soft(seen / 9.5), again = names.length ? count / names.length : 1, flow = c01(soft(longest / 4.6) * 0.62 + c01(time / ((run.seconds ?? 100) * 0.72)) * 0.3 + soft(style / 5) * 0.14) * c01(1.25 - again * 0.08), control = count ? c01((clean / count) ** 1.6 * 1.12) * Math.exp(-0.17 * run.touches) * c01(count / 9) : 0, parts = [hard, vary, flow, control];
  const scores = JUDGES.map((j) => Math.round(1000 * j.w.reduce((s, w, i) => s + w * parts[i], 0) * Math.max(0.6, 1 - 0.035 * run.touches)) / 10), total = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10; return { scores, total, parts: { difficulty: hard, variety: vary, flow, control }, tricks: names.length, moves: count, longest };
}
/** The others in the contest (made up), from beginner to very good. */
export const FIELD = [['Ilan Moreau', 88.6], ['Suki Arata', 81.2], ['Tomás Vidal', 72.4], ['Freya Lind', 61.8], ['Dario Costa', 49.5], ['Nell Okoro', 36.7], ['Pim Jansen', 22.3]];
