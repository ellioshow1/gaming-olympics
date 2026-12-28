/* Draft and scoring rules, kept free of page code so they can be tested on their own.
   g is the game's place in a player's ratings, D is one game's draft. */
(function (root) {
  const TEAM = 4, WIN = 3, DRAW = 1, other = t => 1 - t;
  const fresh = events => ({ v: 2, r: 0, t: 0, d: Object.fromEntries(events.filter(e => e.caps).map(e => [e.k, { c: [...e.caps], f: null, p: [], cap: e.cap }])), g: {}, rl: [0, 0, 0, 0, 0, 0], wm: [0, 0, 0, 0, 0, 0], b: {}, w: 0, x: 0, s: 0, q: 0 });
  const turn = (D, i = D.p.length) => (D.f === null || i >= 6 ? null : i % 2 ? other(D.f) : D.f);
  const team = (D, t) => [D.c[t], ...D.p.filter((_, i) => turn(D, i) === t)];
  const pool = (P, D) => P.map(p => p.id).filter(id => !D.c.includes(id) && !D.p.includes(id));
  const cost = (P, ids, g) => ids.reduce((a, id) => a + P[id].r[g], 0);
  function combos(a, k) { if (!k) return [[]]; if (a.length < k) return []; const [h, ...t] = a; return [...combos(t, k - 1).map(c => [h, ...c]), ...combos(t, k)]; }
  /* Can both teams still be filled within the budget from here? */
  function finishable(P, A, B, left, cap, g) {
    const total = cost(P, left, g), a = cost(P, A, g), b = cost(P, B, g);
    return combos(left, TEAM - A.length).some(c => { const x = cost(P, c, g); return a + x <= cap && b + total - x <= cap; });
  }
  /* '' if the pick is allowed, otherwise the reason it is not. */
  function whyNot(P, D, g, t, id) {
    const me = team(D, t), them = team(D, other(t)), left = pool(P, D);
    if (!left.includes(id)) return 'Already signed';
    const spent = cost(P, me, g) + P[id].r[g];
    if (spent > D.cap) return 'Too expensive';
    const rest = left.filter(x => x !== id);
    if (finishable(P, [...me, id], them, rest, D.cap, g)) return '';
    const cheapest = rest.map(x => P[x].r[g]).sort((a, b) => a - b).slice(0, TEAM - me.length - 1).reduce((a, b) => a + b, 0);
    return spent + cheapest > D.cap ? 'You could not afford the rest of your team' : 'The other team could not fill up on budget';
  }
  const possible = (P, D, g) => finishable(P, [D.c[0]], [D.c[1]], P.map(p => p.id).filter(i => !D.c.includes(i)), D.cap, g);
  const done = D => D.f !== null && D.p.length === 6;
  /* Three rounds of 2v2: everyone partners each teammate once, with the closest match-ups. */
  function rounds(P, A, B, g) {
    const sp = ([a, b, c, d]) => [[[a, b], [c, d]], [[a, c], [b, d]], [[a, d], [b, c]]], v = p => P[p[0]].r[g] + P[p[1]].r[g];
    let best = null;
    for (const o of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) for (let f = 0; f < 8; f++) {
      const m = sp(A).flatMap((sa, i) => { const sb = sp(B)[o[i]], q = (f >> i) & 1 ? [sb[1], sb[0]] : sb; return [[sa[0], q[0]], [sa[1], q[1]]]; });
      const gaps = m.map(([x, y]) => Math.abs(v(x) - v(y))), score = Math.max(...gaps) * 100 + gaps.reduce((a, b) => a + b, 0);
      if (!best || score < best.score) best = { score, m, max: Math.max(...gaps) };
    }
    return best.m;
  }
  /* Points are personal. Results: 1 = first team, 2 = second team, 3 = draw, 0 = not played. */
  function points(P, S, duos) {
    const out = P.map(p => ({ id: p.id, cs: 0, va: 0, rl: 0, re: 0, bo: 0, tot: 0 }));
    const give = (ids, k, n) => ids.forEach(id => { out[id][k] += n; out[id].tot += n; });
    const full = (k, res) => { const D = S.d[k]; if (!res || !done(D)) return; if (res === 3) give([...team(D, 0), ...team(D, 1)], k, DRAW); else give(team(D, res - 1), k, WIN); };
    const pairs = (k, g, res) => { const D = S.d[k]; if (!done(D)) return; rounds(P, team(D, 0), team(D, 1), g).forEach((m, i) => { if (res[i]) give(m[res[i] - 1], k, 1); }); };
    if (S.w) pairs('cs', 0, S.wm); else full('cs', S.g.cs);
    full('va', S.g.va); duos[S.q || 0].forEach((m, i) => { if (S.rl[i]) give(m[S.rl[i] - 1], 'rl', 1); }); if (!S.x) full('re', S.g.re);
    Object.values(S.b).forEach(ids => give(ids, 'bo', 1));
    out.sort((a, b) => b.tot - a.tot || a.id - b.id);
    out.forEach((o, i) => { o.rank = i && out[i - 1].tot === o.tot ? out[i - 1].rank : i + 1; });
    return out;
  }
  root.Rules = { fresh, turn, team, pool, cost, whyNot, possible, done, rounds, points, other, combos };
})(typeof window === 'undefined' ? globalThis : window);
