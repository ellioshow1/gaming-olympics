(async function () {
  history.scrollRestoration = 'manual';
  const $ = id => document.getElementById(id), R = Rules, P = PLAYERS;
  if (!(window.crypto && crypto.subtle && window.WebSocket)) { $('main').textContent = 'This browser is too old for the live page. Try Chrome, Edge or Safari.'; return; }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const query = new URLSearchParams(location.search), room = (query.get('room') || '').replace(/[^\w-]/g, '').slice(0, 20);
  const topic = CONFIG.topic + (room ? '/' + room : ''), KEEP = 'golym2:' + (room || 'main') + ':';
  const store = { get: k => { try { return localStorage.getItem(KEEP + k); } catch (e) { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(KEEP + k) : localStorage.setItem(KEEP + k, v); } catch (e) {} } };
  const EV = Object.fromEntries(EVENTS.map(e => [e.k, e])), BO = Object.fromEntries(BONUS.map(e => [e.k, e])), DRAFTS = EVENTS.filter(e => e.caps);

  /* ---------- who is holding this device ---------- */
  let role = null, secret = null, signKey = null;
  const hit = location.hash.match(/^#(host|p[0-7])=([\w-]{40,50})$/);
  if (hit) { store.set('role', hit[1]); store.set('key', hit[2]); history.replaceState(null, '', location.pathname + location.search); }
  const code = location.hash.match(/^#code=([a-z-]{8,80})$/);
  if (code) { store.set('code', code[1]); history.replaceState(null, '', location.pathname + location.search); }
  if (store.get('key')) {
    try { signKey = await Keys.priv(CONFIG.key, store.get('key')); role = store.get('role'); secret = store.get('key'); }
    catch (e) { store.set('key', null); store.set('role', null); if (hit) setTimeout(() => toast('That control link is not valid.'), 300); }
  }
  const pubKey = await Keys.pub(CONFIG.key);
  const isHost = () => role === 'host', me = () => (role && role[0] === 'p' ? +role[1] : null), canPick = (D, t) => isHost() || (me() !== null && D.c[t] === me());

  /* ---------- shared state ---------- */
  let S = R.fresh(EVENTS), msg = null, synced = false, brokers = [], started = false, vault = null, page = '';
  const ids = a => Array.isArray(a) && a.every(i => Number.isInteger(i) && P[i]) && new Set(a).size === a.length;
  const okState = s => s && s.v === 2 && Number.isInteger(s.r) && s.d && (s.q === undefined || DUOS[s.q]) && DRAFTS.every(e => { const D = s.d[e.k]; return D && ids(D.c) && D.c.length === 2 && ids(D.p) && D.p.length <= 6 && !D.p.some(i => D.c.includes(i)); }) && Array.isArray(s.rl) && (s.ko === undefined || (Array.isArray(s.ko) && s.ko.length === 4)) && Array.isArray(s.wm) && s.g && s.b && Object.values(s.b).every(ids);
  async function accept(text, broker) {
    let m, s; try { m = JSON.parse(text); if (!m || !m.d || !m.g) return; s = JSON.parse(m.d); } catch (e) { return; }
    if (!okState(s) || !(await Keys.verify(pubKey, m.d, m.g))) return;
    if (broker) { broker.best = Math.max(broker.best ?? -1, s.r); synced = true; }
    if (s.r > S.r || (s.r === S.r && s.t > S.t)) { S = s; msg = text; store.set('state', text); if (started) render(); }
  }
  let busy = Promise.resolve(); const born = Date.now();
  function commit(change) {
    return busy = busy.catch(() => {}).then(async () => {
      if (!signKey) return;
      if (!synced) { toast('Connecting, one moment.'); while (!synced && Date.now() - born < 9000) await new Promise(r => setTimeout(r, 150)); }
      const s = structuredClone(S); if (change(s) === false) return;
      s.r = S.r + 1; s.t = Math.floor(Date.now() / 1000);
      const d = JSON.stringify(s), text = JSON.stringify({ d, g: await Keys.sign(signKey, d) });
      S = s; msg = text; store.set('state', text);
      if (!brokers.filter(b => b.publish(text)).length) toast('No connection. Saved here and will send when you are back online.');
      render();
    });
  }
  if (store.get('state')) await accept(store.get('state'));
  if (!room) fetch('state.json?' + born).then(r => (r.ok ? r.text() : '')).then(t => accept(t)).catch(() => {});
  brokers = CONFIG.brokers.map(u => new Broker(u, topic, { change: liveBadge, message: accept, ready: b => { b.best = -1; setTimeout(() => { synced = true; if (msg && b.best < S.r) b.publish(msg); }, 2500); } }));
  const wake = () => { if (document.visibilityState === 'visible') { brokers.forEach(b => b.wake()); tick(); } };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake);

  /* ---------- small helpers ---------- */
  const name = id => esc(P[id].n), usd = m => '$' + m, D = k => S.d[k], side = (k, t) => 'Team ' + name(D(k).c[t]), T = t => 't' + (t + 1);
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), unit = n => (vault && vault.unit ? n + ' ' + esc(vault.unit[n === 1 ? 0 : 1]) : plural(n, 'point'));
  function liveBadge() { const up = brokers.some(b => b.up), el = $('live'); el.textContent = (room ? 'Practice, ' : '') + (up ? 'Live' : Date.now() - born < 9000 ? 'Connecting' : 'Offline'); el.className = 'live ' + (up ? 'on' : ''); }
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
  const nowMin = () => (Date.now() - START) / 60000, title = x => (x.k ? EV[x.k].n : x.t);
  const plan = () => SCHEDULE.map((x, i) => ({ ...x, i, from: i ? x.at + S.s : x.at })).filter(x => !(x.k === 're' && S.x));
  const current = () => { const m = nowMin(); if (m < 0 || m >= END_AT + 30) return null; return [...plan()].reverse().find(x => x.from <= m) || null; };
  const face = (id, c = '') => (vault && vault.faces && vault.faces[id] ? `<img class="face ${c}" src="${esc(vault.faces[id])}" alt="">` : `<span class="face mono ${c}" aria-hidden="true">${id + 1}</span>`);
  const winner = k => { const v = S.g[k]; return v === 3 ? 'Draw' : v ? side(k, v - 1) + ' won' : ''; };
  const bracket = () => R.knockout(P, S, DUOS, EV.rl.i, APART), duo = d => name(d[0]) + ' + ' + name(d[1]);
  function status(k) {
    if (k === 'rl') { const n = S.rl.filter(Boolean).length, q = bracket(); return q.order[0] ? ['Won by ' + q.order[0].map(name).join(' and '), 'done'] : q.final ? ['Final is set', 'live'] : q.ready ? ['Semi-finals are set', 'live'] : n ? [`Group stage, ${n} of 6 played`, 'live'] : ['Duos are set', 'set']; }
    const d = D(k); if (k === 're' && S.x) return ['Not being played', ''];
    if (!R.done(d)) return d.f === null ? ['Draft not started', ''] : [`Drafting, pick ${d.p.length + 1} of 6`, 'live'];
    if (k === 'cs' && S.w) { const n = S.wm.filter(Boolean).length; return n ? [n === 6 ? 'Finished' : `${n} of 6 matches played`, n === 6 ? 'done' : 'live'] : ['Teams set', 'set']; }
    return winner(k) ? [winner(k), 'done'] : ['Teams set', 'set'];
  }

  /* ---------- home ---------- */
  const arcs = [...Array(9)].map((_, i) => `<circle cx="1290" cy="640" r="${190 + i * 56}"/>`).join('');
  const nums = [...Array(8)].map((_, i) => { const r = 218 + i * 56, a = (-121 - i * .8) * Math.PI / 180; return `<text x="${(1290 + r * Math.cos(a)).toFixed(0)}" y="${(640 + r * Math.sin(a)).toFixed(0)}">${i + 1}</text>`; }).join('');
  function vHome() {
    const c = current(), m = nowMin(), pt = R.points(P, S, DUOS, APART), top = pt.filter(o => o.tot && o.rank === 1), nx = plan().find(x => x.from > m);
    const line = c ? `<b>Now</b> ${title(c)}${nx ? `, then ${title(nx)} at ${clockAt(nx.from)}` : ''}` : m < 0 ? `<b>First up</b> Opening ceremony at 6:00, then ${title(plan()[1])} at ${clockAt(plan()[1].from)}` : '<b>Finished</b> See the medal table';
    const tile = (e, core) => { const st = core ? status(e.k) : S.b[e.k] && S.b[e.k].length ? ['Won by ' + S.b[e.k].map(name).join(', '), 'done'] : ['1 point per winner', '']; return `<a class="tile" href="#${e.k}"><span class="art"><img src="${core ? e.poster : e.small}" alt="" loading="lazy"></span><span class="cap"><b>${e.n}</b>${core ? `<span>${e.caps ? `${name(D(e.k).c[0])} v ${name(D(e.k).c[1])}` : 'New partner every round'}</span>` : ''}<small class="${st[1]}">${st[0]}</small></span></a>`; };
    return `<section class="hero"><svg viewBox="0 0 1200 460" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><g class="lanes">${arcs}</g><g class="nums">${nums}</g></svg><div class="wrap"><h1>Gaming Olympics</h1><p>Eight players, eight lanes, one champion.</p><dl><div><dt>When</dt><dd>Tue 29 Dec, 6 to 10pm</dd></div><div><dt>Where</dt><dd>Fortress Sydney</dd></div><div><dt id="cdL">Starts in</dt><dd id="cd"></dd></div></dl></div></section>
      <div class="wrap"><p class="strip"><span>${line}</span>${top.length ? `<a href="#medals">${top.map(o => name(o.id)).join(' and ')} ${top.length > 1 ? 'lead' : 'leads'} on ${unit(top[0].tot)}</a>` : ''}</p>
      <section><div class="head"><h2>Core events</h2><p>CS2, Valorant and Rematch each have their own draft. Rocket League swaps duos.</p></div><div class="tiles core">${EVENTS.map(e => tile(e, 1)).join('')}</div></section>
      <section><div class="head"><h2>Bonus events</h2><p>Played after the core events. The group picks on the night.</p></div><div class="tiles bonus">${BONUS.map(e => tile(e, 0)).join('')}</div></section></div>`;
  }

  /* ---------- one event ---------- */
  const banner = (e, facts) => `<section class="banner"><img src="${e.hero}" alt=""><div class="wrap"><div class="plate"><a class="back" href="#">All events</a><h1>${e.n}</h1><dl>${facts.map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('')}</dl></div></div></section>`;
  function coins(d, g, t) { const on = R.team(d, t), left = d.cap - R.cost(P, on, g); return `<div class="coins" role="img" aria-label="${usd(left)} left of ${usd(d.cap)}">${on.map(id => `<span class="grp">${'<i></i>'.repeat(P[id].r[g])}</span>`).join('')}${left > 0 ? `<span class="grp free">${'<i></i>'.repeat(left)}</span>` : ''}</div>`; }
  function teamPanel(e, t) {
    const d = D(e.k), on = R.team(d, t), left = d.cap - R.cost(P, on, e.i);
    return `<section class="team ${T(t)} ${R.turn(d) === t ? 'turn' : ''}"><h3>${side(e.k, t)}</h3><p class="left"><strong>${usd(left)}</strong> left of ${usd(d.cap)}</p>${coins(d, e.i, t)}<ol>${[0, 1, 2, 3].map(i => on[i] === undefined ? '<li class="open"><span class="face mono" aria-hidden="true"></span>Open spot</li>' : `<li>${face(on[i])}<span>${name(on[i])}${i ? '' : '<small>Captain</small>'}</span><b>${usd(P[on[i]].r[e.i])}</b></li>`).join('')}</ol></section>`;
  }
  function draft(e) {
    const d = D(e.k), g = e.i, t = R.turn(d), on = t !== null, fin = R.done(d), k = e.k, can = R.possible(P, d, g);
    const list = R.pool(P, d).sort((a, b) => P[b].r[g] - P[a].r[g] || a - b);
    const opt = (sel, not) => P.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''} ${p.id === not ? 'disabled' : ''}>${esc(p.n)}, ${usd(p.r[g])}</option>`).join('');
    const say = fin ? '' : on ? `<p class="clock ${T(t)}" role="status"><b>${name(d.c[t])} to pick</b><span>Pick ${d.p.length + 1} of 6. ${usd(d.cap - R.cost(P, R.team(d, t), g))} to spend.</span></p>` : `<p class="clock"><b>Draft not started</b><span>${name(d.c[0])} and ${name(d.c[1])} are the captains.</span></p>`;
    const setup = isHost() && !on && !fin ? `<div class="panel setup"><h3>Set up this draft</h3><div class="fields"><label>Captain 1<select data-ch="cap" data-k="${k}" data-t="0">${opt(d.c[0], d.c[1])}</select></label><label>Captain 2<select data-ch="cap" data-k="${k}" data-t="1">${opt(d.c[1], d.c[0])}</select></label><div class="lab">Budget per team<div class="step"><button class="btn ghost" data-do="budget" data-k="${k}" data-v="-1" aria-label="Lower budget">-</button><output>${usd(d.cap)}</output><button class="btn ghost" data-do="budget" data-k="${k}" data-v="1" aria-label="Raise budget">+</button></div></div></div>${can ? '' : '<p class="warn">Both teams cannot be filled on that budget. Raise it.</p>'}<div class="row"><button class="btn" data-do="toss" data-k="${k}" ${can ? '' : 'disabled'}>Toss a coin and start</button><button class="btn ghost" data-do="first" data-k="${k}" data-t="0" ${can ? '' : 'disabled'}>${name(d.c[0])} picks first</button><button class="btn ghost" data-do="first" data-k="${k}" data-t="1" ${can ? '' : 'disabled'}>${name(d.c[1])} picks first</button></div></div>` : '';
    const rows = list.map(id => { const no = on ? R.whyNot(P, d, g, t, id) : ''; return `<li class="${no ? 'no' : ''}">${face(id)}<span class="nm">${name(id)}${no ? `<small>${no}</small>` : ''}</span><b class="price">${usd(P[id].r[g])}</b>${on && canPick(d, t) ? `<button class="btn" data-do="sign" data-k="${k}" data-id="${id}" ${no ? 'disabled' : ''}>Sign</button>` : ''}</li>`; }).join('');
    const links = isHost() ? `<div class="row host"><button class="link" data-do="copy" data-p="${d.c[0]}">Copy ${name(d.c[0])}'s captain link</button><button class="link" data-do="copy" data-p="${d.c[1]}">Copy ${name(d.c[1])}'s captain link</button>${on || fin ? `<button class="link" data-do="undo" data-k="${k}" ${d.p.length ? '' : 'disabled'}>Undo last pick</button><button class="link" data-do="reset" data-k="${k}">Restart draft</button>` : ''}</div>` : '';
    return `<section><div class="head"><h2>${fin ? 'Teams' : 'Draft'}</h2><p>${fin ? '' : `Take turns signing players. Prices are $1 to $5 and both teams get ${usd(d.cap)}, captain included.`}</p></div>${setup}${say}<div class="board ${fin ? 'fin' : ''}">${teamPanel(e, 0)}${fin ? '' : `<ul class="market" aria-label="Players available">${rows}</ul>`}${teamPanel(e, 1)}</div>${links}</section>`;
  }
  /* one match: two sides, tap the winner */
  function match(key, i, m) {
    const v = (S[key] || [])[i] || 0, b = w => isHost() ? `<button class="pair ${T(w - 1)} ${v === w ? 'on' : ''}" aria-pressed="${v === w}" data-do="match" data-m="${key}" data-i="${i}" data-r="${w}">${duo(m[w - 1])}</button>` : `<span class="pair ${T(w - 1)} ${v === w ? 'on' : ''}">${duo(m[w - 1])}${v === w ? '<em>Won</em>' : ''}</span>`;
    return `<div class="match">${b(1)}${b(2)}</div>`;
  }
  const roundsOf = (key, m) => `<div class="rounds">${[0, 1, 2].map(r => `<div class="panel"><h3>Round ${r + 1}</h3>${match(key, r * 2, m[r * 2])}${match(key, r * 2 + 1, m[r * 2 + 1])}</div>`).join('')}</div>`;
  function vRocket() {
    const q = bracket(), any = S.rl.some(Boolean), wait = t => `<p class="note">${t}</p>`;
    const places = ['Champions', 'Runners-up', 'Third', 'Fourth'];
    return `<section><div class="head"><h2>Group stage</h2><p>Three rounds, two matches at once, new partner each round. Wins here decide the semi-finals.</p></div>${roundsOf('rl', DUOS[S.q || 0])}${isHost() ? '<div class="row host"><button class="link" data-do="shuffle">Switch to a different set of duos</button></div>' : ''}
      ${any ? `<ol class="panel standing">${q.table.map((o, i) => `<li><span class="pos">${i + 1}</span>${face(o.id)}${name(o.id)}<b>${plural(o.w, 'win')}</b></li>`).join('')}</ol>` : ''}</section>
      <section><div class="head"><h2>Finals</h2><p>1st pairs with 8th, 2nd with 7th, and so on. The final is played last, with everyone watching.</p></div>
      <div class="finals"><div class="panel"><h3>Semi-finals</h3>${q.semis ? match('ko', 0, q.semis[0]) + match('ko', 1, q.semis[1]) : wait('Set once all six group matches are in.')}</div>
      <div class="panel"><h3>Third place</h3>${q.third ? match('ko', 3, q.third) : wait('The two losing semi-finalists.')}</div>
      <div class="panel grand"><h3>The final</h3>${q.final ? match('ko', 2, q.final) : wait('The two winning semi-finalists.')}</div></div>
      ${q.order.length ? `<ol class="panel places">${q.order.map((d, i) => d ? `<li><span class="medal m${i + 1}">${places[i]}</span><span class="ath">${face(d[0])}${face(d[1])}${duo(d)}</span><b>${3 - i ? plural(3 - i, 'point') + ' each' : 'No points'}</b></li>` : '').join('')}</ol>` : ''}</section>`;
  }
  function result(e) {
    const k = e.k, v = S.g[k], flip = (f, on, a, b) => isHost() ? `<div class="row host"><button class="link" data-do="flip" data-f="${f}">${on ? b : a}</button></div>` : '';
    if (k === 'rl') return vRocket();
    if (k === 'cs' && S.w) return `<section><div class="head"><h2>Wingman tournament</h2><p>1 point each for the winning pair.</p></div>${R.done(D(k)) ? roundsOf('wm', R.rounds(P, R.team(D(k), 0), R.team(D(k), 1), e.i)) : '<p class="note">Match-ups appear here once the draft is done.</p>'}${flip('w', 1, '', 'Switch back to the full 4v4')}</section>`;
    if (k === 're' && S.x) return `<section><div class="head"><h2>Result</h2><p>Rematch is not being played.</p></div>${flip('x', 1, '', 'Bring Rematch back')}</section>`;
    const b = (r, t, c) => `<button class="res ${c} ${v === r ? 'on' : ''}" aria-pressed="${v === r}" data-do="game" data-k="${k}" data-r="${r}">${t}</button>`;
    const body = !R.done(D(k)) ? '<p class="note">The result goes here after the draft and the match.</p>' : isHost() ? `<div class="seg">${b(1, side(k, 0), 't1')}${b(3, 'Draw', '')}${b(2, side(k, 1), 't2')}</div>` : `<p class="outcome ${v === 1 || v === 2 ? T(v - 1) : ''}">${winner(k) || 'Not played yet'}</p>`;
    return `<section><div class="head"><h2>Result</h2><p>3 points each for the winners, 1 each for a draw.</p></div>${body}${k === 'cs' ? flip('w', 0, 'Switch to the Wingman backup', '') : k === 're' ? flip('x', 0, 'Drop Rematch from tonight', '') : ''}</section>`;
  }
  const vEvent = e => banner(e, [['Format', e.fmt], ['Time', clockAt((SCHEDULE.find(x => x.k === e.k) || { at: 0 }).at + S.s)], ['Scoring', e.pts], ['Access', e.acc]]) + `<div class="wrap">${e.caps ? draft(e) : ''}${result(e)}<section><div class="head"><h2>How to set it up</h2></div><div class="guide">${e.body}</div></section></div>`;
  function vBonus(e) {
    const w = S.b[e.k] || [];
    return banner(e, [['Winner', e.win], ['Scoring', '1 point per winner'], ['Access', e.acc]]) + `<div class="wrap"><section><div class="head"><h2>Winners</h2><p>${isHost() ? 'Tap everyone who won.' : ''}</p></div>${isHost() ? `<div class="chips">${P.map(p => `<button class="chip ${w.includes(p.id) ? 'on' : ''}" aria-pressed="${w.includes(p.id)}" data-do="bonus" data-k="${e.k}" data-p="${p.id}">${face(p.id)}${esc(p.n)}</button>`).join('')}</div>` : `<p class="outcome">${w.length ? w.map(name).join(', ') : 'Not played yet'}</p>`}</section><section><div class="head"><h2>How to set it up</h2></div><div class="guide">${e.body}</div></section></div>`;
  }

  /* ---------- medals, athletes, schedule, hall ---------- */
  const medal = o => (o.tot && o.rank <= 3 ? `<span class="medal m${o.rank}">${['Gold', 'Silver', 'Bronze'][o.rank - 1]}</span>` : '');
  function vMedals() {
    const pt = R.points(P, S, DUOS, APART), by = Object.fromEntries(pt.map(o => [o.id, o])), far = Math.max(12, pt[0].tot);
    return `<section class="race"><div class="wrap"><h1>Medal table</h1><p>Points are personal, because teams change every event.</p><ol class="track">${P.map(p => { const o = by[p.id]; return `<li><span class="ln">${p.id + 1}</span><span class="run" style="--x:${(o.tot / far).toFixed(3)}">${face(p.id)}<b>${esc(p.n)}</b><i>${o.tot}</i></span></li>`; }).join('')}</ol></div></section>
      <div class="wrap"><section class="scroll"><table><thead><tr><th>Rank</th><th>Athlete</th>${EVENTS.map(e => `<th>${{ cs: 'CS2', rl: 'RL', va: 'VAL', re: 'REM' }[e.k]}</th>`).join('')}<th>Bonus</th><th>Total</th></tr></thead><tbody>${pt.map(o => `<tr><td>${o.rank}</td><th scope="row"><span class="ath">${face(o.id)}${name(o.id)}${medal(o)}</span></th>${EVENTS.map(e => `<td>${o[e.k]}</td>`).join('')}<td>${o.bo}</td><td class="tot">${o.tot}</td></tr>`).join('')}</tbody></table></section>
      <section><div class="head"><h2>How points work</h2></div><ul class="ticks"><li>Win CS2, Valorant or Rematch: 3 points each. A draw is 1 each.</li><li>Rocket League goes by finishing order: 3 points each for the champions, 2 for the runners-up, 1 for third.</li><li>Win a bonus event: 1 point.</li><li>If first place is tied at the end, settle it with a golden-goal Rocket League 1v1.</li></ul></section></div>`;
  }
  const gate = () => vault || !vaultFile ? '' : `<form class="panel gate" id="gate"><h2>Photos and quotes</h2><p>These are for the group only. Open the group link, or enter the passcode here.</p><div class="row"><input id="code" type="password" autocomplete="off" aria-label="Group passcode"><button class="btn">Unlock</button></div></form>`;
  function vAthletes() {
    return `<div class="wrap"><div class="head big"><h1>Athletes</h1><p>What each player costs in the drafts, and who the captains are.</p></div>${gate()}<div class="aths">${P.map(p => { const q = vault && vault.quotes && vault.quotes[p.id]; return `<article class="panel ath-card"><header>${face(p.id, 'lg')}<div><h2>${esc(p.n)}</h2><p>Lane ${p.id + 1}. ${(c => c.length ? `Captain in ${c.join(' and ')}.` : 'Up for sale in every draft.')(DRAFTS.filter(e => D(e.k).c.includes(p.id)).map(e => e.n))}</p></div></header><dl class="costs">${DRAFTS.map(e => `<div><dt>${e.n}</dt><dd>${usd(p.r[e.i])}</dd></div>`).join('')}</dl>${q ? q.map(x => `<blockquote><p>${esc(x[0])}</p><cite>${esc(x[1])}</cite></blockquote>`).join('') : ''}</article>`; }).join('')}</div></div>`;
  }
  const vHall = () => `<div class="wrap"><div class="head big"><h1>Hall of fame</h1><p>The moments that got us here.</p></div>${gate()}${vault ? `${vault.table ? `<section class="panel last"><h2>${esc(vault.table.t)}</h2><ol>${vault.table.r.map((x, i) => `<li><span class="${i < 3 ? 'medal m' + (i + 1) : 'medal'}">${i + 1}</span>${esc(x[0])}<b>${esc(x[1])}</b></li>`).join('')}</ol></section>` : ''}<div class="hall">${(vault.hall || []).map(h => `<figure class="${h.w || ''}"><img src="${esc(h.i)}" alt="${esc(h.c)}"><figcaption><b>${esc(h.c)}</b><span>${esc(h.d)}</span></figcaption></figure>`).join('')}</div>` : ''}</div>`;
  function vSchedule() {
    const c = current(), m = nowMin();
    return `<div class="wrap"><div class="head big"><h1>Schedule</h1><p>Tuesday 29 December at Fortress Sydney. Times are estimates.</p></div>${isHost() ? '<div class="row host"><button class="btn ghost" data-do="shift" data-v="-5">5 min earlier</button><button class="btn ghost" data-do="shift" data-v="5">5 min later</button></div>' : ''}${S.s ? `<p class="warn">Running ${Math.abs(S.s)} minutes ${S.s > 0 ? 'late' : 'early'}. The times below are adjusted.</p>` : ''}
      <ol class="plan">${plan().map(x => { const e = x.k && EV[x.k], in_ = `<time>${clockAt(x.from)}</time>${e ? `<img src="${e.small}" alt="" loading="lazy">` : '<span class="ph"></span>'}<div><h2>${title(x)}${c && c.i === x.i ? '<em>Now</em>' : ''}</h2><p>${x.d}</p></div>`; return `<li class="${c && c.i === x.i ? 'now' : x.from < m ? 'past' : ''}">${e ? `<a href="#${x.k}">${in_}</a>` : `<div class="rowx">${in_}</div>`}</li>`; }).join('')}</ol>
      <section><div class="head"><h2>Sort these before you come</h2></div><ul class="ticks">${BRING.map(b => `<li>${b}</li>`).join('')}</ul></section></div>`;
  }

  /* ---------- locked photos and quotes ---------- */
  const vaultFile = VAULT_FILE || (['127.0.0.1', 'localhost'].includes(location.hostname) && query.has('vault') ? 'private/vault.bin' : null);
  async function unlock(code, quiet) {
    let b; try { const r = await fetch(vaultFile + '?v=6'); if (!r.ok) throw 0; b = new Uint8Array(await r.arrayBuffer()); } catch (e) { return toast('Could not load the photos. Check your connection and reload.'); }
    try {
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code.trim().toLowerCase()), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b.slice(0, 16), iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      vault = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, key, b.slice(28)))); store.set('code', code); render();
    } catch (e) { store.set('code', null); if (!quiet) toast('That passcode did not work.'); }
  }
  document.addEventListener('submit', e => { if (e.target.id === 'gate') { e.preventDefault(); unlock($('code').value); } });

  /* ---------- drawing ---------- */
  const NAV = [['', 'Events'], ['medals', 'Medals'], ['athletes', 'Athletes'], ['schedule', 'Schedule'], ...(vaultFile ? [['hall', 'Hall of fame']] : [])];
  const VIEW = { '': vHome, medals: vMedals, athletes: vAthletes, schedule: vSchedule, ...(vaultFile ? { hall: vHall } : {}) };
  function render() {
    page = location.hash.slice(1); if (!(page in VIEW) && !EV[page] && !BO[page]) page = '';
    const y = scrollY, f = document.activeElement, fk = f && f.dataset && f.dataset.do ? JSON.stringify(f.dataset) : null, tab = page in VIEW ? page : '';
    $('nav').innerHTML = NAV.map(([k, v]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${v}</a>`).join('');
    $('ctl').innerHTML = role ? `<div class="wrap"><b>${isHost() ? 'Host controls are on' : `Signed in as ${name(me())}. You can pick in ${DRAFTS.filter(e => D(e.k).c.includes(me())).map(e => e.n).join(' and ') || 'no drafts right now'}.`}</b><button class="link" data-do="off">Turn off</button></div>` : '';
    $('main').innerHTML = EV[page] ? vEvent(EV[page]) : BO[page] ? vBonus(BO[page]) : VIEW[page]();
    document.querySelectorAll('main img').forEach(i => { i.onerror = () => i.classList.add('bad'); });
    if (fk) { const b = [...document.querySelectorAll('[data-do]')].find(e => JSON.stringify(e.dataset) === fk); if (b) b.focus({ preventScroll: true }); }
    scrollTo(0, y); tick(); liveBadge();
  }
  function tick() {
    const el = $('cd'); if (!el) return; const m = -nowMin();
    if (m > 0) { const d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), k = Math.floor(m % 60); el.textContent = `${d ? d + 'd ' : ''}${d || h ? h + 'h ' : ''}${k}m`; } else { $('cdL').textContent = 'Status'; el.textContent = -m < END_AT ? 'Under way' : 'Finished'; }
  }
  addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
  let lastNow; setInterval(() => { tick(); liveBadge(); const k = current()?.i; if (k !== lastNow) { lastNow = k; if (page === 'schedule' || page === '') render(); } }, 10000);

  /* ---------- actions ---------- */
  document.addEventListener('change', e => { const x = e.target.dataset; if (x.ch === 'cap' && isHost()) commit(s => { const d = s.d[x.k]; d.c[+x.t] = +e.target.value; d.p = []; d.f = null; }); });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
    const x = b.dataset, k = x.k, t = +x.t, r = +x.r, wipe = s => { if (k === 'cs') s.wm.fill(0); s.g[k] = 0; };
    if (x.do === 'sign') {
      const id = +x.id, d = D(k), g = EV[k].i, at = d.p.length, who = R.turn(d); if (who === null || !canPick(d, who)) return;
      const left = d.cap - R.cost(P, R.team(d, who), g);
      if (await ask(`Sign ${P[id].n} for ${usd(P[id].r[g])}?`, `${usd(left)} minus ${usd(P[id].r[g])} leaves ${usd(left - P[id].r[g])}.`, 'Sign')) commit(s => { const n = s.d[k]; if (n.p.length !== at || R.whyNot(P, n, g, R.turn(n), id)) { toast('The draft moved on. Check whose turn it is.'); return false; } n.p.push(id); });
      return;
    }
    if (x.do === 'off') { if (await ask('Turn off controls here?', 'You will need your control link to get back in.', 'Turn off')) { store.set('key', null); store.set('role', null); role = secret = signKey = null; render(); } return; }
    if (!isHost()) return;
    switch (x.do) {
      case 'budget': return commit(s => { s.d[k].cap = Math.min(20, Math.max(10, s.d[k].cap + +x.v)); });
      case 'first': return commit(s => { s.d[k].f = t; s.d[k].p = []; });
      case 'toss': { const w = crypto.getRandomValues(new Uint8Array(1))[0] & 1; await commit(s => { s.d[k].f = w; s.d[k].p = []; }); return toast(`${P[D(k).c[w]].n} won the toss and picks first.`); }
      case 'undo': return commit(s => { if (!s.d[k].p.length) return false; s.d[k].p.pop(); wipe(s); });
      case 'reset': if (await ask('Restart this draft?', `This clears every ${EV[k].n} pick and result.`, 'Restart')) commit(s => { s.d[k].p = []; s.d[k].f = null; wipe(s); }); return;
      case 'game': return commit(s => { s.g[k] = s.g[k] === r ? 0 : r; });
      case 'bonus': return commit(s => { const a = s.b[k] || [], p = +x.p; s.b[k] = a.includes(p) ? a.filter(i => i !== p) : [...a, p]; });
      case 'match': {
        const i = +x.i, late = x.m === 'rl' ? [0, 1, 2, 3] : x.m === 'ko' && i < 2 ? [2, 3] : [], ko = S.ko || [];
        if (late.some(n => ko[n]) && !(await ask('Change this result?', 'This clears the Rocket League results that come after it.', 'Change'))) return;
        return commit(s => { s.ko = s.ko || [0, 0, 0, 0]; s[x.m][i] = s[x.m][i] === r ? 0 : r; late.forEach(n => { s.ko[n] = 0; }); });
      }
      case 'flip': return commit(s => { s[x.f] = s[x.f] ? 0 : 1; });
      case 'shuffle': if (!S.rl.some(Boolean) || await ask('Switch the duos?', 'This clears the Rocket League results.', 'Switch')) commit(s => { s.q = ((s.q || 0) + 1) % DUOS.length; s.rl.fill(0); s.ko = [0, 0, 0, 0]; }); return;
      case 'shift': return commit(s => { s.s = Math.max(-30, Math.min(60, s.s + +x.v)); });
      case 'copy': { const u = location.origin + location.pathname + location.search + `#p${x.p}=` + secret; try { await navigator.clipboard.writeText(u); toast(`Copied. Send it only to ${P[+x.p].n}.`); } catch (q) { ask('Captain link', '', 'Done', u); } }
    }
  });
  started = true; render();
  if (vaultFile && store.get('code')) unlock(store.get('code'), !code);
})();
