'use strict';
// Player props from The Odds API (https://the-odds-api.com). Needs a key in the ODDS_API_KEY environment variable.
const SPORT_KEY = { NFL: 'americanfootball_nfl', NCAAF: 'americanfootball_ncaaf', NBA: 'basketball_nba', NHL: 'icehockey_nhl', MLB: 'baseball_mlb' };
const FB = [['player_pass_yds', 'Passing yards'], ['player_pass_tds', 'Passing TDs'], ['player_rush_yds', 'Rushing yards'], ['player_receptions', 'Receptions'], ['player_reception_yds', 'Receiving yards'], ['player_anytime_td', 'Anytime TD']];
const MARKETS = {
  NFL: FB, NCAAF: FB,
  NBA: [['player_points', 'Points'], ['player_rebounds', 'Rebounds'], ['player_assists', 'Assists'], ['player_threes', '3-pointers made'], ['player_points_rebounds_assists', 'Points + rebounds + assists']],
  NHL: [['player_points', 'Points'], ['player_shots_on_goal', 'Shots on goal'], ['player_goal_scorer_anytime', 'Anytime goal'], ['player_total_saves', 'Saves']],
  MLB: [['batter_hits', 'Hits'], ['batter_total_bases', 'Total bases'], ['batter_home_runs', 'Home runs'], ['pitcher_strikeouts', 'Strikeouts'], ['batter_rbis', 'RBIs']]
};
const PREFER = ['draftkings', 'fanduel', 'betmgm', 'caesars'];
const ANYTIME = { player_anytime_td: 1, player_goal_scorer_anytime: 1 };

function matchEvent(events, an, hn, t) {
  const lc = s => String(s || '').toLowerCase();
  const want = new Date(t).getTime();
  const near = (events || []).filter(e => Math.abs(new Date(e.commence_time).getTime() - want) < 5 * 3600e3);
  const both = near.filter(e => lc(e.home_team).includes(lc(hn)) && lc(e.away_team).includes(lc(an)));
  if (both.length) return both[0];
  const one = near.filter(e => lc(e.home_team).includes(lc(hn)) || lc(e.away_team).includes(lc(an)));
  return one[0] || null;
}

function normalizeProps(ev, lg) {
  const labels = {}; (MARKETS[lg] || []).forEach(m => { labels[m[0]] = m[1]; });
  const books = (ev.bookmakers || []).slice().sort((a, b) => {
    const ia = PREFER.indexOf(a.key), ib = PREFER.indexOf(b.key);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const players = {}, seen = {};
  for (const bk of books) {
    for (const m of (bk.markets || [])) {
      const label = labels[m.key]; if (!label) continue;
      const rows = {};
      for (const o of (m.outcomes || [])) {
        const name = o.description; if (!name) continue;
        const r = rows[name] || (rows[name] = {});
        if (ANYTIME[m.key]) { if (o.name === 'Yes') r.y = o.price; continue; }
        if (o.point == null) continue;
        r.pt = o.point;
        if (o.name === 'Over') r.o = o.price; else if (o.name === 'Under') r.u = o.price;
      }
      for (const name of Object.keys(rows)) {
        const key = name + '|' + m.key; if (seen[key]) continue; // first (preferred) book wins
        const r = rows[name];
        if (!(r.y != null || r.pt != null)) continue;
        seen[key] = 1;
        const p = players[name] || (players[name] = { name, lines: [] });
        p.lines.push(ANYTIME[m.key] ? { m: label, pt: 0.5, y: r.y, book: bk.title } : { m: label, pt: r.pt, o: r.o, u: r.u, book: bk.title });
      }
    }
  }
  return Object.values(players).sort((a, b) => b.lines.length - a.lines.length || a.name.localeCompare(b.name));
}

async function getProps({ lg, an, hn, t }, key, fetchImpl) {
  if (!key) return { error: 'not_configured' };
  const sk = SPORT_KEY[lg]; if (!sk) return { error: 'unsupported' };
  const base = 'https://api.the-odds-api.com/v4/sports/' + sk;
  const er = await fetchImpl(base + '/events?apiKey=' + encodeURIComponent(key));
  if (!er.ok) return { error: 'provider', status: er.status };
  const ev = matchEvent(await er.json(), an, hn, t);
  if (!ev) return { error: 'no_event' };
  const mk = (MARKETS[lg] || []).map(m => m[0]).join(',');
  const orr = await fetchImpl(base + '/events/' + ev.id + '/odds?apiKey=' + encodeURIComponent(key) + '&regions=us&markets=' + mk + '&oddsFormat=american');
  if (!orr.ok) return { error: 'provider', status: orr.status };
  const players = normalizeProps(await orr.json(), lg);
  if (!players.length) return { error: 'no_props' };
  return { asOf: new Date().toISOString(), lg, players };
}

module.exports = { getProps, normalizeProps, matchEvent, MARKETS };
