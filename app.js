(async function () {
  if (!(window.crypto && crypto.subtle && window.WebSocket)) { document.getElementById('main').textContent = 'This browser is too old for the live page. Try Chrome, Edge or Safari.'; return; }
  history.scrollRestoration = 'manual';
  const $ = id => document.getElementById(id), R = Rules, P = PLAYERS;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const room = (new URLSearchParams(location.search).get('room') || '').replace(/[^\w-]/g, '').slice(0, 20);
  const topic = CONFIG.topic + (room ? '/' + room : ''), KEEP = 'golym:' + (room || 'main') + ':';
  const store = { get: k => { try { return localStorage.getItem(KEEP + k); } catch (e) { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(KEEP + k) : localStorage.setItem(KEEP + k, v); } catch (e) {} } };

  /* ---------- who is holding this device ---------- */
  let role = null, secret = null, signKey = null;
  const hit = location.hash.match(/^#(host|cap1|cap2)=([\w-]{40,50})$/);
  if (hit) { store.set('role', hit[1]); store.set('key', hit[2]); history.replaceState(null, '', location.pathname + location.search); }
  if (store.get('key')) {
    try { signKey = await Keys.priv(CONFIG.key, store.get('key')); role = store.get('role'); secret = store.get('key'); }
    catch (e) { store.set('key', null); store.set('role', null); if (hit) setTimeout(() => toast('That control link is not valid.'), 300); }
  }
  const pubKey = await Keys.pub(CONFIG.key);
  const isHost = () => role === 'host', capOf = () => (role === 'cap1' ? 0 : role === 'cap2' ? 1 : null);
  const canPick = t => isHost() || capOf() === t;

  /* ---------- shared state ---------- */
  let S = R.fresh(), msg = null, synced = false, tab = 'draft', brokers = [], started = false;
  const okState = s => s && Array.isArray(s.c) && s.c.length === 2 && s.c[0] !== s.c[1] && [...s.c, ...(s.p || [])].every(i => Number.isInteger(i) && P[i]) && Array.isArray(s.p) && s.p.length <= 6 && Number.isInteger(s.r) && Array.isArray(s.rl) && Array.isArray(s.wm) && s.g && s.b && Array.isArray(s.n);
  async function accept(text, broker) {
    let m, s; try { m = JSON.parse(text); if (!m || !m.d || !m.g) return; s = JSON.parse(m.d); } catch (e) { return; }
    if (!okState(s) || !(await Keys.verify(pubKey, m.d, m.g))) return;
    if (broker) { broker.best = Math.max(broker.best ?? -1, s.r); synced = true; }
    if (s.r > S.r || (s.r === S.r && s.t > S.t)) { S = s; msg = text; store.set('state', text); if (started) render(); }
  }
  let busy = Promise.resolve();
  function commit(change) {
    busy = busy.catch(() => {}).then(async () => {
      if (!signKey) return;
      if (!synced) { toast('Connecting, one moment.'); while (!synced && Date.now() - born < 9000) await new Promise(r => setTimeout(r, 150)); }
      const s = structuredClone(S); if (change(s) === false) return;
      s.r = S.r + 1; s.t = Math.floor(Date.now() / 1000);
      const d = JSON.stringify(s), text = JSON.stringify({ d, g: await Keys.sign(signKey, d) });
      S = s; msg = text; store.set('state', text);
      if (!brokers.filter(b => b.publish(text)).length) toast('No connection. Saved here and will send when you are back online.');
      render();
    });
    return busy;
  }
  const born = Date.now();
  if (store.get('state')) await accept(store.get('state'));
  if (!room) fetch('state.json?' + born).then(r => (r.ok ? r.text() : '')).then(t => accept(t)).catch(() => {});
  brokers = CONFIG.brokers.map(u => new Broker(u, topic, {
    change: liveBadge, message: accept,
    ready: b => { b.best = -1; setTimeout(() => { synced = true; if (msg && b.best < S.r) b.publish(msg); }, 2500); }
  }));
  const wake = () => { if (document.visibilityState === 'visible') { brokers.forEach(b => b.wake()); tick(); } };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake);

  /* ---------- small helpers ---------- */
  const name = id => esc(P[id].n), money = m => '$' + m + 'M', tname = t => esc(S.n[t] || 'Team ' + P[S.c[t]].n), tcls = t => (t ? 'b' : 'a');
  function liveBadge() { const up = brokers.some(b => b.up), el = $('live'); el.textContent = (room ? 'Practice room. ' : '') + (up ? 'Live' : Date.now() - born < 9000 ? 'Connecting' : 'Offline, showing last saved'); el.className = 'live ' + (up ? 'on' : ''); }
  let toastT; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 3800); }
  function ask(title, body, yes, input) {
    return new Promise(done => {
      const d = $('ask'); $('askT').textContent = title; $('askB').innerHTML = esc(body) + (input === undefined ? '' : `<input id="askI" maxlength="24" autocomplete="off" value="${esc(input)}" aria-label="${esc(title)}">`); $('askY').textContent = yes;
      const end = v => { $('askY').onclick = $('askN').onclick = d.oncancel = null; if (d.open) d.close(); done(v); }, yesVal = () => (input === undefined ? true : $('askI').value.trim());
      $('askY').onclick = () => end(yesVal()); $('askN').onclick = () => end(null); d.oncancel = e => { e.preventDefault(); end(null); };
      d.showModal();
      if (input !== undefined) { $('askI').select(); $('askI').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); end(yesVal()); } }; } else $('askY').focus();
    });
  }
  const clockAt = min => { const h = 18 * 60 + min; return (Math.floor(h / 60) % 12 || 12) + ':' + String(h % 60).padStart(2, '0'); };
  const nowMin = () => (Date.now() - START) / 60000;
  const plan = () => SCHEDULE.map((x, i) => ({ ...x, i, from: i ? x.at + S.s : x.at })).filter(x => !(x.rem && S.x));
  const current = () => { const m = nowMin(); if (m < 0 || m >= END_AT + 30) return null; return [...plan()].reverse().find(x => x.from <= m) || null; };

  /* ---------- draft ---------- */
  const pips = (v, l) => `<span class="stat"><b>${l}</b><i class="pips" aria-hidden="true">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= v ? 'on' : ''}"></i>`).join('')}</i><span class="num">${v}</span></span>`;
  function teamPanel(t) {
    const ids = R.team(S, t), spent = R.cost(P, ids), left = S.cap - spent, clock = R.turn(S) === t;
    return `<section class="team ${tcls(t)} ${clock ? 'turn' : ''}" aria-label="${tname(t)}">
      <h2>${tname(t)}</h2>${canPick(t) ? `<button class="link" data-do="rename" data-t="${t}">Rename</button>` : ''}
      <p class="left"><strong>${money(left)}</strong> left of ${money(S.cap)}</p>
      <div class="purse" role="img" aria-label="${money(spent)} spent">${ids.map(id => `<span style="flex:${P[id].cost}" title="${name(id)} ${money(P[id].cost)}"></span>`).join('')}<span class="free" style="flex:${Math.max(left, 0)}"></span></div>
      <ol class="slots">${[0, 1, 2, 3].map(i => ids[i] === undefined ? `<li class="open">Open spot</li>` : `<li><span>${name(ids[i])}${i ? '' : ' <em>captain</em>'}</span><span class="num">${money(P[ids[i]].cost)}</span></li>`).join('')}</ol>
    </section>`;
  }
  function setupPanel() {
    const opt = (sel, not) => P.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''} ${p.id === not ? 'disabled' : ''}>${esc(p.n)} ${money(p.cost)}</option>`).join('');
    const ok = R.possible(P, S);
    return `<section class="setup"><h2>Set up the draft</h2>
      <div class="fields"><label>Captain 1<select data-ch="cap" data-t="0">${opt(S.c[0], S.c[1])}</select></label><label>Captain 2<select data-ch="cap" data-t="1">${opt(S.c[1], S.c[0])}</select></label>
      <div class="lab">Team budget<div class="step"><button class="btn ghost" data-do="budget" data-v="-1" aria-label="Lower budget">-</button><output>${money(S.cap)}</output><button class="btn ghost" data-do="budget" data-v="1" aria-label="Raise budget">+</button></div></div></div>
      ${ok ? '' : `<p class="warn">Nobody could fill both teams on ${money(S.cap)}. Raise the budget.</p>`}
      <div class="row"><button class="btn" data-do="toss" ${ok ? '' : 'disabled'}>Toss a coin and start</button><button class="btn ghost" data-do="first" data-t="0" ${ok ? '' : 'disabled'}>${name(S.c[0])} picks first</button><button class="btn ghost" data-do="first" data-t="1" ${ok ? '' : 'disabled'}>${name(S.c[1])} picks first</button></div></section>`;
  }
  function vDraft() {
    const t = R.turn(S), on = t !== null, fin = R.done(S), list = R.pool(P, S).sort((a, b) => P[b].cost - P[a].cost || a - b);
    const banner = fin ? '<p class="banner done">Draft complete. Teams are locked in.</p>' : on ? `<p class="banner ${tcls(t)}" role="status">On the clock: ${name(S.c[t])}<span>Pick ${S.p.length + 1} of 6</span></p>` : `<p class="banner idle">The draft has not started yet<span>${name(S.c[0])} v ${name(S.c[1])}</span></p>`;
    const rows = list.map(id => {
      const p = P[id], no = on ? R.whyNot(P, S, t, id) : '';
      return `<li class="player ${no ? 'no' : ''}"><span class="price">${money(p.cost)}</span><div class="who"><h3>${esc(p.n)}</h3><div class="stats">${p.r.map((v, i) => pips(v, GAMES4[i])).join('')}</div>${no ? `<p class="why">${no}</p>` : ''}</div>${on && canPick(t) ? `<button class="btn sign" data-do="sign" data-id="${id}" ${no ? 'disabled' : ''}>Sign</button>` : ''}</li>`;
    }).join('');
    const log = S.p.map((id, i) => `<li><b class="${tcls(R.turn(S, i))}">${name(S.c[R.turn(S, i)])}</b> signed ${name(id)} for ${money(P[id].cost)}</li>`).join('');
    const cmp = fin ? `<section class="cmp"><h2>How the teams stack up</h2>${GAMES4_FULL.map((g, i) => { const v = [0, 1].map(k => R.team(S, k).reduce((a, id) => a + P[id].r[i], 0)); return `<div class="cmp-row"><span class="num a">${v[0]}</span><div><span>${g}</span><div class="bar"><i class="a" style="flex:${v[0]}"></i><i class="b" style="flex:${v[1]}"></i></div></div><span class="num b">${v[1]}</span></div>`; }).join('')}<p class="note">Skill ratings added up. The Rocket League pairings are on the Scores tab.</p></section>` : '';
    return `${isHost() && !on && !fin ? setupPanel() : ''}${banner}<div class="board">${teamPanel(0)}<section class="market"><h2>${fin ? 'Picks' : 'Players for sale'}</h2>${fin ? '' : `<ul class="list">${rows}</ul>`}${log ? `${fin ? '' : '<h2>Picks so far</h2>'}<ol class="log">${log}</ol>` : ''}</section>${teamPanel(1)}</div>${cmp}
      ${isHost() && (on || fin) ? `<div class="row host"><button class="btn ghost" data-do="undo" ${S.p.length ? '' : 'disabled'}>Undo last pick</button><button class="btn ghost" data-do="reset">Restart draft</button></div>` : ''}
      <section class="how"><h2>How the draft works</h2><ul><li>A player's price is their four skill ratings added together, in millions.</li><li>Both teams get the same ${money(S.cap)} budget. The captain's own price comes out of it first, so a stronger captain has less to spend.</li><li>Captains take turns signing one player until both teams have four.</li><li>You cannot make a pick that leaves either team unable to afford a full side.</li></ul></section>`;
  }

  /* ---------- scores ---------- */
  function resultRow(label, pts, val, act, k) {
    const btn = (r, txt, c) => isHost() ? `<button class="res ${c} ${val === r ? 'on' : ''}" aria-pressed="${val === r}" data-do="${act}" data-k="${k}" data-r="${r}">${txt}</button>` : '';
    const say = val === 1 ? `<span class="won a">${tname(0)}</span>` : val === 2 ? `<span class="won b">${tname(1)}</span>` : val === 3 ? '<span class="won">Draw</span>' : '<span class="won tbd">Not played</span>';
    return `<div class="game"><div><h3>${label}</h3><p>${pts}</p></div>${isHost() ? `<div class="seg">${btn(1, tname(0), 'a')}${btn(3, 'Draw', '')}${btn(2, tname(1), 'b')}</div>` : say}</div>`;
  }
  function pairs(key, g) {
    if (!R.done(S)) return '<p class="note">Pairings appear here once the draft is done.</p>';
    const m = R.rounds(P, R.team(S, 0), R.team(S, 1), g).m, two = p => name(p[0]) + ' + ' + name(p[1]);
    return [0, 1, 2].map(r => `<div class="round"><h4>Round ${r + 1}</h4>${[0, 1].map(k => { const i = r * 2 + k, v = S[key][i], side = (q, c) => isHost() ? `<button class="pair ${c} ${v === q ? 'on' : ''}" aria-pressed="${v === q}" data-do="match" data-m="${key}" data-k="${i}" data-r="${q}">${two(m[i][q - 1])}</button>` : `<span class="pair ${c} ${v === q ? 'on' : ''}">${two(m[i][q - 1])}${v === q ? '<em> won</em>' : ''}</span>`; return `<div class="match">${side(1, 'a')}<span class="v">v</span>${side(2, 'b')}</div>`; }).join('')}</div>`).join('');
  }
  function vScores() {
    const pt = R.points(S), lead = pt[0] === pt[1] ? (pt[0] ? 'All square' : 'Nothing played yet') : `${tname(pt[0] > pt[1] ? 0 : 1)} by ${Math.abs(pt[0] - pt[1])}`;
    const flip = (k, on, a, b) => isHost() ? `<button class="link" data-do="flip" data-k="${k}">${on ? b : a}</button>` : '';
    return `<section class="total"><div class="a"><h2>${tname(0)}</h2><strong>${pt[0]}</strong></div><p>${lead}</p><div class="b"><h2>${tname(1)}</h2><strong>${pt[1]}</strong></div></section>
      <section class="block"><h2>Core games</h2>
      ${S.w ? `<div class="game head"><div><h3>CS2 Wingman tournament</h3><p>1 point per match</p></div></div>${pairs('wm', 0)}` : resultRow('CS2', '6 points, full 4v4', S.g.cs, 'game', 'cs')}${flip('w', S.w, 'Switch CS2 to the Wingman backup', 'Switch CS2 back to a full 4v4')}
      <div class="game head"><div><h3>Rocket League</h3><p>1 point per match, 2v2, new partner each round</p></div></div>${pairs('rl', 2)}
      ${resultRow('Valorant', '6 points, full 4v4', S.g.va, 'game', 'va')}
      ${S.x ? '<div class="game"><div><h3>Rematch</h3><p>Not being played</p></div></div>' : resultRow('Rematch', '6 points, 4v4 best of 3', S.g.re, 'game', 're')}${flip('x', S.x, 'Drop Rematch', 'Bring Rematch back')}</section>
      <section class="block"><h2>Bonus games</h2>${BONUS.map(b => resultRow(b.n, '2 points', S.b[b.k] || 0, 'bonus', b.k)).join('')}</section>
      <p class="note">If it is tied at the end, play one golden-goal Rocket League 2v2. Each team picks its pair.</p>`;
  }

  /* ---------- schedule and games ---------- */
  function vSchedule() {
    const cur = current(), m = nowMin();
    return `<section class="block"><h2>Tuesday 29 December, Fortress Sydney</h2>${isHost() ? `<div class="row host"><button class="btn ghost" data-do="shift" data-v="-5">5 min earlier</button><button class="btn ghost" data-do="shift" data-v="5">5 min later</button></div>` : ''}${S.s ? `<p class="warn">Running ${Math.abs(S.s)} minutes ${S.s > 0 ? 'late' : 'early'}. Times below are adjusted.</p>` : ''}
      <ol class="plan">${plan().map(x => `<li class="${cur && cur.i === x.i ? 'now' : x.from < m ? 'past' : ''} ${x.core ? 'core' : ''}"><time>${clockAt(x.from)}</time><div><h3>${x.t}${cur && cur.i === x.i ? '<em>Now</em>' : ''}</h3><p>${x.d}</p></div></li>`).join('')}</ol><p class="note">Times are estimates.</p></section>`;
  }
  const vGames = () => `<section class="block"><h2>Sort these before you come</h2><ul class="bring">${BRING.map(b => `<li>${b}</li>`).join('')}</ul></section><section class="block"><h2>How each game works</h2>${GUIDES.map(g => `<details data-g="${esc(g.n)}"><summary><span>${g.n}</span><small>${g.tag}</small></summary><div class="guide"><p class="acc">${g.acc}</p>${g.body}</div></details>`).join('')}</section>`;

  /* ---------- drawing ---------- */
  const TABS = { draft: ['Draft', vDraft], scores: ['Scores', vScores], schedule: ['Schedule', vSchedule], games: ['Games', vGames] };
  function render() {
    const want = location.hash.slice(1); if (TABS[want]) tab = want;
    const open = [...document.querySelectorAll('details[open]')].map(d => d.dataset.g), y = scrollY, f = document.activeElement, fk = f && f.dataset && f.dataset.do ? JSON.stringify(f.dataset) : null;
    $('tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${v[0]}</a>`).join('');
    $('ctl').innerHTML = role ? `<div class="wrap"><b>${isHost() ? 'Host controls are on' : 'You are picking for ' + tname(capOf())}</b>${isHost() ? `<button class="link" data-do="copy" data-t="0">Copy ${name(S.c[0])}'s captain link</button><button class="link" data-do="copy" data-t="1">Copy ${name(S.c[1])}'s captain link</button>` : ''}<button class="link" data-do="off">Turn off</button></div>` : '';
    $('main').innerHTML = TABS[tab][1]();
    document.querySelectorAll('details').forEach(d => { if (open.includes(d.dataset.g)) d.open = true; });
    if (fk) { const b = [...document.querySelectorAll('[data-do]')].find(e => JSON.stringify(e.dataset) === fk); if (b) b.focus({ preventScroll: true }); }
    scrollTo(0, y); tick(); liveBadge();
  }
  function tick() {
    const m = -nowMin(), c = current(); let t;
    if (m > 0) { const d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), k = Math.floor(m % 60); t = `Starts in ${d ? d + 'd ' : ''}${d || h ? h + 'h ' : ''}${k}m`; }
    else if (c) { const n = plan().find(x => x.from > c.from); t = `Now: ${c.t}${n ? `. Next: ${n.t} at ${clockAt(n.from)}` : ''}`; } else t = 'That is a wrap';
    $('clock').textContent = t;
  }
  addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
  let lastNow = null; setInterval(() => { tick(); liveBadge(); const k = current()?.i; if (k !== lastNow) { lastNow = k; if (tab === 'schedule') render(); } }, 10000);

  /* ---------- actions ---------- */
  document.addEventListener('change', e => { const d = e.target.dataset; if (d.ch === 'cap' && isHost()) commit(s => { s.c[+d.t] = +e.target.value; s.p = []; s.f = null; }); });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
    const d = b.dataset, t = +d.t, r = +d.r;
    switch (d.do) {
      case 'budget': return commit(s => { s.cap = Math.min(80, Math.max(40, s.cap + +d.v)); });
      case 'first': return commit(s => { s.f = t; s.p = []; });
      case 'toss': { const w = crypto.getRandomValues(new Uint8Array(1))[0] & 1; await commit(s => { s.f = w; s.p = []; }); return toast(`${P[S.c[w]].n} won the toss and picks first.`); }
      case 'sign': {
        const id = +d.id, at = S.p.length, who = R.turn(S); if (who === null || !canPick(who)) return;
        const yes = await ask(`Sign ${P[id].n} for ${money(P[id].cost)}?`, `${S.n[who] || 'Team ' + P[S.c[who]].n} will have ${money(S.cap - R.cost(P, R.team(S, who)) - P[id].cost)} left.`, 'Sign');
        if (yes) commit(s => { if (s.p.length !== at || R.whyNot(P, s, R.turn(s), id)) { toast('The draft moved on. Check whose turn it is.'); return false; } s.p.push(id); });
        return;
      }
      case 'undo': return commit(s => { if (!s.p.length) return false; s.p.pop(); s.rl.fill(0); s.wm.fill(0); });
      case 'reset': if (await ask('Restart the draft?', 'This clears every pick and any 2v2 results.', 'Restart')) commit(s => { s.p = []; s.f = null; s.rl.fill(0); s.wm.fill(0); }); return;
      case 'rename': { const v = await ask('Team name', '', 'Save', S.n[t] || 'Team ' + P[S.c[t]].n); if (v !== null) commit(s => { s.n[t] = v === 'Team ' + P[s.c[t]].n ? '' : v; }); return; }
      case 'game': return commit(s => { s.g[d.k] = s.g[d.k] === r ? 0 : r; });
      case 'bonus': return commit(s => { s.b[d.k] = s.b[d.k] === r ? 0 : r; });
      case 'match': return commit(s => { s[d.m][+d.k] = s[d.m][+d.k] === r ? 0 : r; });
      case 'flip': return commit(s => { s[d.k] = s[d.k] ? 0 : 1; });
      case 'shift': return commit(s => { s.s = Math.max(-30, Math.min(60, s.s + +d.v)); });
      case 'copy': { const u = location.origin + location.pathname + location.search + `#cap${t + 1}=` + secret; try { await navigator.clipboard.writeText(u); toast(`Copied. Send it only to ${P[S.c[t]].n}.`); } catch (x) { ask('Captain link', '', 'Done', u); } return; }
      case 'off': if (await ask('Turn off controls here?', 'You will need your control link to get back in.', 'Turn off')) { store.set('key', null); store.set('role', null); role = secret = signKey = null; render(); } return;
    }
  });
  started = true; render();
})();
