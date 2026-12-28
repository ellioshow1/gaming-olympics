/* Draft and scoring rules, kept free of page code so they can be tested on their own. */
(function (root) {
  const TEAM = 4;
  const fresh = () => ({ r: 0, t: 0, cap: 50, c: [0, 1], f: null, p: [], n: ['', ''], g: {}, rl: [0, 0, 0, 0, 0, 0], wm: [0, 0, 0, 0, 0, 0], b: {}, w: 0, x: 0, s: 0 });
  const other = t => 1 - t;
  const turn = (s, i = s.p.length) => (s.f === null || i >= 6 ? null : i % 2 ? other(s.f) : s.f);
  const team = (s, t) => [s.c[t], ...s.p.filter((_, i) => turn(s, i) === t)];
  const pool = (P, s) => P.map(p => p.id).filter(id => !s.c.includes(id) && !s.p.includes(id));
  const cost = (P, ids) => ids.reduce((a, id) => a + P[id].cost, 0);
  function combos(a, k) { if (!k) return [[]]; if (a.length < k) return []; const [h, ...t] = a; return [...combos(t, k - 1).map(c => [h, ...c]), ...combos(t, k)]; }
  /* Can both teams still be filled within the cap from here? */
  function finishable(P, A, B, left, cap) {
    const total = cost(P, left), a = cost(P, A), b = cost(P, B);
    return combos(left, TEAM - A.length).some(c => { const x = cost(P, c); return a + x <= cap && b + total - x <= cap; });
  }
  /* '' if the pick is allowed, otherwise the reason it is not. */
  function whyNot(P, s, t, id) {
    const me = team(s, t), them = team(s, other(t)), left = pool(P, s);
    if (!left.includes(id)) return 'Already signed';
    if (cost(P, me) + P[id].cost > s.cap) return 'Too expensive';
    const rest = left.filter(x => x !== id);
    if (finishable(P, [...me, id], them, rest, s.cap)) return '';
    const cheapest = rest.map(x => P[x].cost).sort((a, b) => a - b).slice(0, TEAM - me.length - 1).reduce((a, b) => a + b, 0);
    return cost(P, me) + P[id].cost + cheapest > s.cap ? 'You could not afford the rest of your team' : 'The other team could not fill up within budget';
  }
  const possible = (P, s) => finishable(P, [s.c[0]], [s.c[1]], P.map(p => p.id).filter(i => !s.c.includes(i)), s.cap);
  const done = s => s.f !== null && s.p.length === 6;
  /* Three rounds of 2v2: every player partners each teammate once, with the closest match-ups for game g. */
  function rounds(P, A, B, g) {
    const sp = ([a, b, c, d]) => [[[a, b], [c, d]], [[a, c], [b, d]], [[a, d], [b, c]]], v = p => P[p[0]].r[g] + P[p[1]].r[g];
    let best = null;
    for (const o of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) for (let f = 0; f < 8; f++) {
      const m = sp(A).flatMap((sa, i) => { const sb = sp(B)[o[i]], q = (f >> i) & 1 ? [sb[1], sb[0]] : sb; return [[sa[0], q[0]], [sa[1], q[1]]]; });
      const gaps = m.map(([x, y]) => Math.abs(v(x) - v(y))), score = Math.max(...gaps) * 100 + gaps.reduce((a, b) => a + b, 0);
      if (!best || score < best.score) best = { score, m, max: Math.max(...gaps) };
    }
    return best;
  }
  /* Results: 1 = first team, 2 = second team, 3 = draw, 0 = not played. */
  function points(s) {
    const out = [0, 0], add = (res, pts) => { if (res === 1) out[0] += pts; else if (res === 2) out[1] += pts; else if (res === 3) { out[0] += pts / 2; out[1] += pts / 2; } };
    if (s.w) s.wm.forEach(r => add(r, 1)); else add(s.g.cs, 6);
    add(s.g.va, 6); s.rl.forEach(r => add(r, 1)); if (!s.x) add(s.g.re, 6);
    Object.values(s.b).forEach(r => add(r, 2));
    return out;
  }
  root.Rules = { fresh, turn, team, pool, cost, whyNot, possible, done, rounds, points, other, combos };
})(typeof window === 'undefined' ? globalThis : window);
