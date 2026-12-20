const assert = require('assert');
const { normalizeProps, matchEvent } = require('../lib/props');
const ev = { bookmakers: [
  { key: 'fanduel', title: 'FanDuel', markets: [{ key: 'player_reception_yds', outcomes: [
    { name: 'Over', description: 'Jaxon Smith-Njigba', price: -110, point: 80.5 }, { name: 'Under', description: 'Jaxon Smith-Njigba', price: -110, point: 80.5 }] }] },
  { key: 'draftkings', title: 'DraftKings', markets: [
    { key: 'player_reception_yds', outcomes: [
      { name: 'Over', description: 'Jaxon Smith-Njigba', price: -115, point: 79.5 }, { name: 'Under', description: 'Jaxon Smith-Njigba', price: -105, point: 79.5 },
      { name: 'Over', description: 'A.J. Brown', price: -120, point: 70.5 }, { name: 'Under', description: 'A.J. Brown', price: 100, point: 70.5 }] },
    { key: 'player_anytime_td', outcomes: [{ name: 'Yes', description: 'Jaxon Smith-Njigba', price: 135 }] }] }] };
const p = normalizeProps(ev, 'NFL');
assert.equal(p.length, 2);
const j = p.find(x => x.name.startsWith('Jaxon'));
assert.equal(j.lines.length, 2);
const rec = j.lines.find(l => l.m === 'Receiving yards');
assert.equal(rec.pt, 79.5); assert.equal(rec.book, 'DraftKings'); assert.equal(rec.o, -115);   // DraftKings preferred over FanDuel
assert.equal(j.lines.find(l => l.m === 'Anytime TD').y, 135);
const events = [{ id: 'x', home_team: 'Philadelphia Eagles', away_team: 'Seattle Seahawks', commence_time: '2026-12-20T01:00:00Z' }];
assert.equal(matchEvent(events, 'Seahawks', 'Eagles', '2026-12-19T22:00:00Z').id, 'x');
assert.equal(matchEvent(events, 'Seahawks', 'Eagles', '2026-12-25T22:00:00Z'), null);
console.log('props: all passed');
