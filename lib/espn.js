'use strict';
// Turns ESPN's public scoreboard JSON into the compact game shape the app uses.
const LEAGUES = {
  NFL:   { path: 'football/nfl',            ahead: 14, weekly: true },
  NCAAF: { path: 'football/college-football', ahead: 14, groups: '80', weekly: true },
  NBA:   { path: 'basketball/nba',          ahead: 5 },
  NHL:   { path: 'hockey/nhl',              ahead: 5 },
  MLB:   { path: 'baseball/mlb',            ahead: 5 },
  UFC:   { path: 'mma/ufc',                 ahead: 21 }
};

function ymd(d) { return d.toISOString().slice(0, 10).replace(/-/g, ''); }
function range(lg, now) {
  const a = new Date(now.getTime() - 86400000), b = new Date(now.getTime() + LEAGUES[lg].ahead * 86400000);
  return ymd(a) + '-' + ymd(b);
}
function hex(c) { return c && /^[0-9a-f]{6}$/i.test(c) ? '#' + c : null; }
function num(x) { const n = parseFloat(x); return Number.isFinite(n) ? n : null; }

function parseOdds(o, homeAbbr) {
  if (!o) return {};
  const out = {};
  const tot = num(o.overUnder);
  if (tot != null) out.tot = tot;
  // details looks like "KC -10.5" or "EVEN" or "PK"
  const d = String(o.details || '').trim();
  const m = d.match(/^([A-Z0-9]{1,5})\s+([+-]?\d+(?:\.\d+)?)$/);
  if (m && num(m[2]) != null) {
    const n = Math.abs(num(m[2]));
    out.spr = m[1] === homeAbbr ? -n : n; // spread is stored as the HOME team's line
  } else if (/^(EVEN|PK|PICK)/i.test(d)) out.spr = 0;
  else if (num(o.spread) != null) out.spr = num(o.spread);
  const ha = o.homeTeamOdds && num(o.homeTeamOdds.moneyLine), aa = o.awayTeamOdds && num(o.awayTeamOdds.moneyLine);
  if (ha != null && aa != null) out.ml = [aa, ha];
  return out;
}

function short(s) { return String(s || '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || '???'; }

function normalize(lg, json) {
  const games = [];
  const events = (json && json.events) || [];
  for (const ev of events) {
    for (const comp of (ev.competitions || [])) {
      const cs = comp.competitors || [];
      if (cs.length < 2) continue;
      let home = cs.find(c => c.homeAway === 'home'), away = cs.find(c => c.homeAway === 'away');
      if (!home || !away) { away = cs[0]; home = cs[1]; } // fights have no home or away
      const nm = c => c.team ? { ab: c.team.abbreviation, name: c.team.shortDisplayName || c.team.displayName || c.team.name, c: hex(c.team.color), c2: hex(c.team.alternateColor), logo: typeof c.team.logo === 'string' && /^https:\/\/a\.espncdn\.com\//.test(c.team.logo) ? c.team.logo : null }
                             : { ab: short(c.athlete && c.athlete.lastName ? c.athlete.lastName : (c.athlete && c.athlete.displayName)), name: c.athlete && (c.athlete.displayName || c.athlete.fullName), c: null, c2: null, logo: null };
      const A = nm(away), H = nm(home);
      const rk = c => { const r = c.curatedRank && num(c.curatedRank.current); return r != null && r >= 1 && r <= 25 ? r : null; };
      const ra = rk(away), rh = rk(home);
      if (!A.ab || !H.ab) continue;
      const st = (comp.status || ev.status || {}).type || {};
      const state = st.state; // pre | in | post
      if (/POSTPONED|CANCELED|CANCELLED|SUSPENDED/.test(st.name || '')) continue;
      const t = comp.date || ev.date;
      if (!t) continue;
      const g = {
        k: lg + ':' + A.ab + '@' + H.ab + ':' + ymd(new Date(t)),
        lg, a: A.ab, h: H.ab, an: A.name, hn: H.name,
        t: new Date(t).toISOString(),
        st: state === 'in' ? 'live' : state === 'post' ? 'final' : 'up'
      };
      if (A.logo) g.al = A.logo; if (H.logo) g.hl = H.logo;
      if (ra) g.ra = ra; if (rh) g.rh = rh;
      const bn = []; (comp.broadcasts || []).forEach(b => (b.names || []).forEach(n => { if (bn.indexOf(n) < 0) bn.push(n); }));
      if (bn.length) g.bc = bn.slice(0, 2).join(', ');
      if (A.c) g.ac = [A.c, A.c2 || '#d4d4d4']; if (H.c) g.hc = [H.c, H.c2 || '#d4d4d4'];
      if (comp.timeValid === false || /TBD/i.test(st.detail || '')) g.ap = 1;
      if (g.st !== 'up') {
        const as = num(away.score), hs = num(home.score);
        if (as != null && hs != null) { g.as = as; g.hs = hs; }
        g.p = g.st === 'final' ? 'Final' : (st.shortDetail || st.detail || 'Live');
      }
      if (lg !== 'UFC' && g.st === 'up') Object.assign(g, parseOdds((comp.odds || [])[0], H.ab));
      else if (lg !== 'UFC' && g.st === 'live') Object.assign(g, parseOdds((comp.odds || [])[0], H.ab));
      const note = (comp.notes && comp.notes[0] && comp.notes[0].headline) || (ev.name && lg === 'UFC' ? ev.name : '');
      if (note) g.ttl = String(note).slice(0, 40);
      games.push(g);
    }
  }
  return games;
}

const UA = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; evens/1.0)', accept: 'application/json' } };

// One request. Returns parsed JSON, or throws with ESPN's own message so we can see what it disliked.
async function getJson(url, base, fetchImpl) {
  const r = await fetchImpl(url, UA);
  if (r.ok) return r.json();
  let body = ''; try { body = (await r.text()).replace(/\s+/g, ' ').slice(0, 140); } catch (e) {}
  throw new Error(r.status + ' ' + body + ' [' + url.replace(base, '') + ']');
}

// Football is scheduled by week, and ESPN's plain scoreboard only shows the current one.
// So ask for the next two weeks by number as well, rolling from the regular season into the playoffs.
function nextWeeks(lg, json) {
  const wk = json && json.week && num(json.week.number), ty = json && json.season && num(json.season.type);
  if (wk == null || ty == null) return [];
  const lastReg = lg === 'NFL' ? 18 : 15, out = [];
  for (let i = 1; i <= 2; i++) {
    if (ty === 2 && wk + i > lastReg) out.push([3, wk + i - lastReg]);
    else if (ty === 3) { if (wk + i <= 5) out.push([3, wk + i]); }
    else out.push([ty, wk + i]);
  }
  return out;
}

async function fetchLeague(lg, now, fetchImpl) {
  const L = LEAGUES[lg];
  const base = 'https://site.api.espn.com/apis/site/v2/sports/' + L.path + '/scoreboard';
  const grp = L.groups ? '&groups=' + L.groups : '';
  // Try the widest request first, then simpler ones, so one picky parameter cannot take a league down.
  const tries = [
    ['range+limit', base + '?dates=' + range(lg, now) + '&limit=300' + grp],
    ['range', base + '?dates=' + range(lg, now) + grp],
    ['plain', base + (L.groups ? '?groups=' + L.groups : '')]
  ];
  let lastErr = '', json = null, via = '';
  for (const [name, url] of tries) {
    try { json = await getJson(url, base, fetchImpl); via = name; break; }
    catch (e) { lastErr = String(e && e.message || e); }
  }
  if (!json) throw new Error(lg + ' ' + lastErr);
  let games = normalize(lg, json);
  if (L.weekly) {
    const weeks = await Promise.allSettled(nextWeeks(lg, json).map(([ty, wk]) =>
      getJson(base + '?seasontype=' + ty + '&week=' + wk + grp, base, fetchImpl)));
    const seen = new Set(games.map(g => g.k));
    weeks.forEach(w => { if (w.status === 'fulfilled') normalize(lg, w.value).forEach(g => { if (!seen.has(g.k)) { seen.add(g.k); games.push(g); } }); });
  }
  return { games, via };
}

async function allGames(now, fetchImpl, only) {
  const list = (only && only.length ? only : Object.keys(LEAGUES)).filter(l => LEAGUES[l]);
  const res = await Promise.allSettled(list.map(l => fetchLeague(l, now, fetchImpl)));
  const games = [], errors = [], meta = {};
  res.forEach((r, i) => {
    if (r.status === 'fulfilled') { games.push(...r.value.games); meta[list[i]] = { via: r.value.via, n: r.value.games.length }; }
    else errors.push(String(r.reason && r.reason.message || r.reason));
  });
  return { asOf: now.toISOString(), games, errors, meta };
}

module.exports = { normalize, parseOdds, allGames, LEAGUES };
