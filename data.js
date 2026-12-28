/* Players, events and timetable. A player's price in a game is their rating in that game, $1 to $5. */
const PLAYERS = [
  { n: 'Elliot',  r: [5, 4, 4, 3] }, { n: 'Flopper', r: [4, 5, 3, 3] }, { n: 'Dom',  r: [4, 3, 4, 3] }, { n: 'Spoony',  r: [2, 2, 5, 4] },
  { n: 'Ben',     r: [3, 3, 3, 3] }, { n: 'Fudge',   r: [3, 3, 1, 2] }, { n: 'Tom',  r: [3, 2, 2, 2] }, { n: 'Mitchell', r: [1, 1, 3, 3] }
].map((p, id) => ({ ...p, id }));
const START = Date.parse('2026-12-29T18:00:00+11:00'), END_AT = 240;

/* Official store artwork, loaded straight from the stores. */
const ST = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/', MS = 'https://store-images.s-microsoft.com/image/apps.';
const steam = id => ({ poster: ST + id + '/library_600x900_2x.jpg', small: ST + id + '/library_600x900.jpg', hero: ST + id + '/library_hero.jpg' });
const msArt = (p, h) => ({ poster: MS + p + '?w=600&h=900', small: MS + p + '?w=300&h=450', hero: MS + h + '?w=1600&h=900' });

/* i = place in the ratings, caps = the two captains, cap = team budget. Events without captains have no draft. */
const EVENTS = [
  { k: 'cs', i: 0, n: 'CS2', caps: [4, 5], cap: 14, ...steam(730), time: '6:25', fmt: 'One full 4v4', pts: '3 points each for the winning team', acc: '20 Fortress accounts', body: `
    <h3>Getting all 8 into one match</h3>
    <ol><li>Everyone turns on the developer console in Settings, Game.</li>
      <li>The host opens a map in Play, Practice with Open Party on.</li>
      <li>The host opens the console, types <code>status_json</code> and reads out the server <code>steamid</code>.</li>
      <li>Everyone else types <code>connect</code> then that ID, brackets included, like <code>connect [A:1:1112223334:12345]</code>.</li>
      <li>If it says LAN servers are restricted, the host types <code>sv_lan 0</code> and you try again.</li></ol>
    <h3>Then the host pastes</h3>
    <pre>bot_quota 0
bot_kick
mp_autoteambalance 0
mp_limitteams 0
mp_restartgame 1</pre>
    <p><b>Backup:</b> if you are not all in by 6:35, play a Wingman tournament instead. Three rounds of 2v2, new partner each round, 1 point per win.</p>` },
  { k: 'rl', i: 2, n: 'Rocket League', ...steam(252950), time: '7:35', fmt: 'Swapping duos, then finals', pts: '3 each for the winners, then 2, 1 and 0', acc: 'Your own Epic login', body: `
    <p>There is no draft. You get a new partner each round, and two matches run at once so all 8 play every time.</p>
    <p>After three rounds, everyone is ranked on wins. 1st pairs with 8th, 2nd with 7th, 3rd with 6th and 4th with 5th for the semi-finals. Winners meet in the final, losers play for third. Ties in the ranking go to the higher rating, which keeps the duos even.</p>
    <p>One person makes a private match, sets Joinable By to Name/Password and shares it with the other three.</p>` },
  { k: 'va', i: 1, n: 'Valorant', caps: [3, 6], cap: 13, ...msArt('43432.13898029070941789.b9070612-bb75-4081-8f05-4acaf8e47425.19aed1bf-e497-497c-8140-1e0c100cba49', '1314.13898029070941789.b9070612-bb75-4081-8f05-4acaf8e47425.ab63f426-7ad3-49f1-9eb8-f77b215a3e8e'), time: '8:05', fmt: 'One full 4v4', pts: '3 points each for the winning team', acc: 'Your own Riot login', body: `
    <p>Played as a custom game. Check your Riot login works before the night. The PCs do not save logins, so bring your phone for codes.</p>` },
  { k: 're', i: 3, n: 'Rematch', caps: [1, 7], cap: 13, ...steam(2138720), time: '8:55', fmt: '4v4, best of 3', pts: '3 points each for the winning team', acc: '4 Fortress accounts', body: `
    <p>Played as a custom match. The host shares a code and everyone joins with it.</p>
    <p>Fortress has 4 accounts, so 4 more people need their own. If you have Game Pass, sign in at xbox.com/play in a browser and stream it. Bring a controller. This has not been tested yet.</p>
    <p>Put two streamers on each team so the lag is even.</p>` }
];
const MC = ST + '4704690/ac3c3c6d61e772101de5f95ac08b425e1b878ca8/library_capsule';
const BONUS = [
  { k: 'fg', n: 'Fall Guys', ...steam(1097150), acc: '30 Fortress accounts', win: 'Last one standing', body: '<p>Private lobby. Pick a show with a low minimum, such as Duos.</p>' },
  { k: 'gf', n: 'Golf With Your Friends', poster: ST + '431240/library_600x900_2x.jpg', small: ST + '431240/library_600x900.jpg', hero: ST + '431240/library_hero.jpg', acc: '12 Fortress accounts', win: 'Lowest score', body: '<p>All 8 of you putt at the same time in one private lobby. Play one course of 18 holes, or 9 if time is short.</p>' },
  { k: 'sb', n: 'Super Battle Golf', poster: ST + '4069520/cda4e25c290ff101edea87acb2fb817c3e0b3ba7/library_capsule_2x.jpg', small: ST + '4069520/cda4e25c290ff101edea87acb2fb817c3e0b3ba7/library_capsule.jpg', hero: ST + '4069520/5fed84a0a8d78fab938af159e68feee0fd9fb594/library_hero.jpg', acc: '8 Fortress accounts', win: 'Most points', body: '<p>All 8 of you race to the hole at once, with weapons. Make a private lobby and share it.</p><p>Fortress has exactly 8 accounts, so check that nobody else in the venue is using one.</p>' },
  { k: 'mc', n: 'Meccha Chameleon', poster: MC + '_2x.jpg', small: MC + '.jpg', hero: ST + '4704690/c0b4f82fd1f14a359b9f4503f885264c6fd3f28e/library_hero.jpg', acc: '10 Fortress accounts', win: 'Team with the most survivors', body: '<p>Private room with a password. One team hides while the other seeks, then swap.</p>' },
  { k: 'au', n: 'Among Us', ...steam(945360), acc: '70 Fortress accounts', win: 'Winning side', body: '<p>Private lobby by code with one impostor. Good while eating.</p>' },
  { k: 'cg', n: 'Crab Game', ...steam(1782210), acc: '15 Fortress accounts', win: 'Last one alive', body: '<p>Quick elimination rounds in a private lobby.</p>' },
  { k: 'oc', n: 'Overcooked! 2', ...steam(728880), acc: '10 Fortress accounts', win: 'Winning pairs', body: '<p>Versus mode, 2v2, up to 4 people per lobby. Run two lobbies at once.</p>' },
  { k: 'st', n: 'STRAFTAT', poster: ST + '2386720/library_600x900_2x.jpg', small: ST + '2386720/library_600x900.jpg', hero: ST + '2386720/568e1d71b228c538969df6d37f8f85c2dd29423d/library_hero.jpg', acc: 'Your own Steam login (free game)', win: 'Winner of each lobby', body: '<p>Very fast shooter for up to 4 players, as 2v2 or free-for-all. Run two lobbies of 4 at once.</p><p>Everyone needs to sign in to their own Steam account, so bring your phone for Steam Guard.</p>' },
  { k: 'r6', n: 'Rainbow Six', ...steam(359550), acc: 'Your own Ubisoft login', win: 'Winning team', body: '<p>4v4 custom game. Free players only get some of the operators.</p>' },
  { k: 'hg', n: 'Minecraft hunger games', ...msArt('53095.13850085746326678.06e2dc5c-7997-46e9-a8e6-0e48b57cb13b.419e3c9d-9dd3-4a28-a9f3-a12350215871', '58378.13850085746326678.826cc014-d610-46af-bdb3-c5c96be4d22c.64287a91-c69e-4723-bb61-03fecd348c2a'), acc: '28 Fortress accounts', win: 'Last one alive', body: '<p>There is no built-in mode, so this needs a server or a hardcore LAN world set up first.</p>' }
];

/* Rocket League duos, two matches per round for three rounds. Every match is within 1 rating point, nobody
   repeats a partner, and Elliot, Dom and Spoony are never paired together. The host can switch between sets. */
const APART = [0, 2, 3];
const DUOS = [
  [[[0,1],[3,4]],[[2,5],[6,7]],[[0,5],[1,7]],[[2,4],[3,6]],[[0,6],[3,5]],[[1,4],[2,7]]],
  [[[0,1],[3,6]],[[2,5],[4,7]],[[0,4],[1,7]],[[2,6],[3,5]],[[0,5],[4,6]],[[1,3],[2,7]]],
  [[[0,1],[3,6]],[[2,5],[4,7]],[[0,5],[6,7]],[[1,3],[2,4]],[[0,7],[1,4]],[[2,6],[3,5]]],
  [[[0,4],[1,3]],[[2,5],[6,7]],[[0,5],[4,7]],[[1,2],[3,6]],[[0,6],[3,5]],[[1,4],[2,7]]],
  [[[0,4],[3,6]],[[1,7],[2,5]],[[0,5],[6,7]],[[1,2],[3,4]],[[0,7],[1,4]],[[2,6],[3,5]]],
  [[[0,5],[4,7]],[[1,2],[3,6]],[[0,6],[3,5]],[[1,7],[2,4]],[[0,7],[1,3]],[[2,5],[4,6]]]
];

/* at = minutes after 6:00pm */
const SCHEDULE = [
  { at: 0, t: 'Opening ceremony', d: 'Log in to everything, order food, run the drafts.' },
  { at: 25, k: 'cs', d: 'One full 4v4.' },
  { at: 75, t: 'Food', d: 'Eat and check the medal table.' },
  { at: 90, k: 'rl', d: 'Three group rounds of swapping duos, then semi-finals and the final.' },
  { at: 135, k: 'va', d: 'One full 4v4.' },
  { at: 185, k: 're', d: '4v4, best of 3. If it will not run, play bonus events.' },
  { at: 210, t: 'Bonus events', d: 'Whatever is easiest to get running. The group decides.' },
  { at: 225, t: 'Medal ceremony', d: 'Crown the champion and sign out of everything. Fortress closes at 10.' }
];
const BRING = ['Riot account, tested', 'Epic account, tested', 'Phone for login codes', 'Controller, if you want one', 'Game Pass login, if you have one'];
/* Photos and quotes, encrypted. Only the group link or passcode opens them. */
const VAULT_FILE = 'vault.bin';
