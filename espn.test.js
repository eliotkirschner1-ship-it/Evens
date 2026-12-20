const assert = require('assert');
const { normalize } = require('../lib/espn');
const comp = (over) => Object.assign({
  date: '2026-12-20T18:00:00Z', timeValid: true,
  status: { type: { state: 'pre', name: 'STATUS_SCHEDULED', detail: 'Sun 1:00 PM', shortDetail: '1:00 PM' } },
  competitors: [
    { homeAway: 'home', score: '0', team: { abbreviation: 'KC', shortDisplayName: 'Chiefs', color: 'e31837', alternateColor: 'ffb81c' } },
    { homeAway: 'away', score: '0', team: { abbreviation: 'NE', shortDisplayName: 'Patriots', color: '002244', alternateColor: 'c60c30' } }
  ],
  odds: [{ details: 'KC -10.5', overUnder: 39.5, homeTeamOdds: { moneyLine: -598 }, awayTeamOdds: { moneyLine: 445 } }]
}, over || {});
let g = normalize('NFL', { events: [{ competitions: [comp()] }] });
assert.equal(g.length, 1);
assert.equal(g[0].k, 'NFL:NE@KC:20261220');
assert.equal(g[0].spr, -10.5);          // home favored
assert.equal(g[0].tot, 39.5);
assert.deepEqual(g[0].ml, [445, -598]);
assert.equal(g[0].st, 'up');
assert.deepEqual(g[0].hc, ['#e31837', '#ffb81c']);
// away favorite -> positive home line
g = normalize('NFL', { events: [{ competitions: [comp({ odds: [{ details: 'NE -3', overUnder: 41 }] })] }] });
assert.equal(g[0].spr, 3);
// live
g = normalize('NFL', { events: [{ competitions: [comp({ status: { type: { state: 'in', name: 'STATUS_IN_PROGRESS', shortDetail: '5:12 - 3rd' } }, competitors: [
  { homeAway: 'home', score: '17', team: { abbreviation: 'PHI', shortDisplayName: 'Eagles' } },
  { homeAway: 'away', score: '9', team: { abbreviation: 'SEA', shortDisplayName: 'Seahawks' } }] })] }] });
assert.equal(g[0].st, 'live'); assert.equal(g[0].as, 9); assert.equal(g[0].hs, 17); assert.equal(g[0].p, '5:12 - 3rd');
// final
g = normalize('NFL', { events: [{ competitions: [comp({ status: { type: { state: 'post', name: 'STATUS_FINAL' } } })] }] });
assert.equal(g[0].st, 'final'); assert.equal(g[0].p, 'Final');
// postponed dropped
g = normalize('NFL', { events: [{ competitions: [comp({ status: { type: { state: 'pre', name: 'STATUS_POSTPONED' } } })] }] });
assert.equal(g.length, 0);
// even / pick'em
g = normalize('NBA', { events: [{ competitions: [comp({ odds: [{ details: 'EVEN', overUnder: 224.5 }] })] }] });
assert.equal(g[0].spr, 0);
// UFC bout: no teams
g = normalize('UFC', { events: [{ name: 'UFC Fight Night', competitions: [{ date: '2027-01-17T03:00:00Z', status: { type: { state: 'pre', name: 'STATUS_SCHEDULED' } }, competitors: [{ athlete: { displayName: 'Jon Smith', lastName: 'Smith' } }, { athlete: { displayName: 'Al Jones', lastName: 'Jones' } }] }] }] });
assert.equal(g.length, 1); assert.equal(g[0].a, 'SMI'); assert.equal(g[0].an, 'Jon Smith');
console.log('espn normalize: all passed');
g = normalize('NCAAF', { events: [{ competitions: [comp({ competitors: [
  { homeAway: 'home', score: '0', curatedRank: { current: 5 }, team: { abbreviation: 'MIA', shortDisplayName: 'Miami' } },
  { homeAway: 'away', score: '0', curatedRank: { current: 99 }, team: { abbreviation: 'TTU', shortDisplayName: 'Texas Tech' } }], broadcasts: [{ names: ['ESPN'] }] })] }] });
assert.equal(g[0].rh, 5); assert.equal(g[0].ra, undefined); assert.equal(g[0].bc, 'ESPN');
console.log('rank and broadcast: passed');
g = normalize('NFL', { events: [{ competitions: [comp({ competitors: [
  { homeAway: 'home', score: '0', team: { abbreviation: 'KC', shortDisplayName: 'Chiefs', logo: 'https://a.espncdn.com/i/teamlogos/nfl/500/kc.png' } },
  { homeAway: 'away', score: '0', team: { abbreviation: 'NE', shortDisplayName: 'Patriots', logo: 'https://evil.example/x.png' } }] })] }] });
assert.equal(g[0].hl, 'https://a.espncdn.com/i/teamlogos/nfl/500/kc.png'); assert.equal(g[0].al, undefined); // only ESPN's own image host is accepted
console.log('logos: passed');
