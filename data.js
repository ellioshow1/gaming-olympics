/* Players, games and timetable. Price = the four skill ratings added together, in $M. */
const GAMES4 = ['CS2', 'VAL', 'RL', 'REM'];
const GAMES4_FULL = ['CS2', 'Valorant', 'Rocket League', 'Rematch'];
const PLAYERS = [
  { n: 'Elliot',  r: [5, 4, 4, 3] },
  { n: 'Flopper', r: [4, 5, 3, 3] },
  { n: 'Dom',     r: [4, 3, 4, 3] },
  { n: 'Spoony',  r: [2, 2, 5, 4] },
  { n: 'Ben',     r: [3, 3, 3, 3] },
  { n: 'Fudge',   r: [3, 3, 1, 2] },
  { n: 'Tom',     r: [3, 2, 2, 2] },
  { n: 'Mitchel', r: [1, 1, 3, 3] }
].map((p, id) => ({ ...p, id, cost: p.r.reduce((a, b) => a + b, 0) }));

const START = Date.parse('2026-12-29T18:00:00+11:00');

/* at = minutes after 6:00pm */
const SCHEDULE = [
  { at: 0,   t: 'Log in and warm up', d: 'Sign in to everything, order food, team intros.' },
  { at: 25,  t: 'CS2', core: 1, d: 'One full 4v4. If all 8 are not connected by 6:35, switch to the Wingman backup.' },
  { at: 75,  t: 'Food', d: 'Eat, check the scores, talk trash.' },
  { at: 95,  t: 'Rocket League', core: 1, d: 'Three rounds of 2v2, two matches at once, new partner each round.' },
  { at: 125, t: 'Valorant', core: 1, d: 'One full 4v4.' },
  { at: 175, t: 'Rematch', core: 1, rem: 1, d: '4v4, best of 3. If it will not run, play bonus games instead.' },
  { at: 205, t: 'Bonus games', d: 'Whatever is easiest to get running. The group decides.' },
  { at: 225, t: 'Medals', d: 'Crown the winners and sign out of everything. Fortress closes at 10.' }
];
const END_AT = 240;

const BONUS = [
  { k: 'fg', n: 'Fall Guys' }, { k: 'mc', n: 'Meccha Chameleon' }, { k: 'au', n: 'Among Us' }, { k: 'cg', n: 'Crab Game' },
  { k: 'oc', n: 'Overcooked! 2' }, { k: 'r6', n: 'Rainbow Six' }, { k: 'hg', n: 'Minecraft hunger games' }
];

const GUIDES = [
  { n: 'CS2', tag: '6 points', acc: '20 Fortress accounts', body: `
    <p>One full 4v4, winner takes 6 points. A draw is 3 each.</p>
    <h4>Getting all 8 into one match</h4>
    <ol>
      <li>Everyone turns on the developer console in Settings, Game.</li>
      <li>The host opens a map in Play, Practice with Open Party on.</li>
      <li>The host opens the console, types <code>status_json</code> and reads out the server <code>steamid</code>.</li>
      <li>Everyone else types <code>connect</code> then that ID, brackets included, like <code>connect [A:1:1112223334:12345]</code>.</li>
      <li>If it says LAN servers are restricted, the host types <code>sv_lan 0</code> and you try again.</li>
    </ol>
    <h4>Then the host pastes</h4>
    <pre>bot_quota 0
bot_kick
mp_autoteambalance 0
mp_limitteams 0
mp_restartgame 1</pre>
    <p><b>Backup:</b> a Wingman tournament. Three rounds of 2v2 with new partners each round, 1 point per match.</p>` },
  { n: 'Valorant', tag: '6 points', acc: 'Your own Riot login', body: `
    <p>One full 4v4 in a custom game, winner takes 6 points. A draw is 3 each.</p>
    <p>Make or check your Riot account before the night. The PCs do not save logins, so bring your phone for codes.</p>` },
  { n: 'Rocket League', tag: '1 point per match', acc: 'Your own Epic login', body: `
    <p>2v2 private matches. Two run at once, so all 8 play every round. You partner each teammate once, and there are 6 points up for grabs.</p>
    <p>One person makes a private match, sets Joinable By to Name/Password and shares it. The pairings appear on the Scores tab once the draft is done.</p>` },
  { n: 'Rematch', tag: '6 points', acc: '4 Fortress accounts', body: `
    <p>4v4 custom match by code, best of 3.</p>
    <p>Fortress has 4 accounts, so 4 more people need to join with their own. If you have Game Pass, sign in at xbox.com/play in a browser and stream it. Bring a controller. This has not been tested yet.</p>
    <p>Put two streamers on each team so the lag is even.</p>` },
  { n: 'Fall Guys', tag: 'Bonus, 2 points', acc: '30 Fortress accounts', body: `<p>Private lobby. Pick a show with a low minimum, such as Duos. Last player standing wins it for their team.</p>` },
  { n: 'Meccha Chameleon', tag: 'Bonus, 2 points', acc: '10 Fortress accounts', body: `<p>Private room with a password. One team hides, the other seeks, then swap. Most survivors wins.</p>` },
  { n: 'Among Us', tag: 'Bonus, 2 points', acc: '70 Fortress accounts', body: `<p>Private lobby by code, one impostor. Good while eating. Agree how to score it before you start.</p>` },
  { n: 'Crab Game', tag: 'Bonus, 2 points', acc: '15 Fortress accounts', body: `<p>Quick elimination rounds. Last player alive wins it for their team.</p>` },
  { n: 'Overcooked! 2', tag: 'Bonus, 2 points', acc: '10 Fortress accounts', body: `<p>Versus mode, 2v2, up to 4 people per lobby. Run two lobbies at once.</p>` },
  { n: 'Rainbow Six', tag: 'Bonus, 2 points', acc: 'Your own Ubisoft login', body: `<p>4v4 custom game. Free players only get some of the operators.</p>` },
  { n: 'Minecraft hunger games', tag: 'Bonus, 2 points', acc: '28 Fortress accounts', body: `<p>There is no built-in mode, so this needs a server or a hardcore LAN world set up first. Last player alive wins.</p>` }
];

const BRING = ['Riot account, tested', 'Epic account, tested', 'Phone for login codes', 'Controller, if you like one for Rocket League or are streaming Rematch', 'Game Pass login, if you have one'];
