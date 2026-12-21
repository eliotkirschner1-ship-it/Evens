'use strict';
// Builds and sends the push notifications. The message text is always built here from what is in the database,
// never from anything the caller sends, so nobody can use this to push their own words onto someone's phone.

const FRESH_MS = 2 * 60 * 1000;      // a slate must have changed this recently to notify about it
const PAY_FRESH_MS = 10 * 60 * 1000; // payments carry the phone's clock, so allow for some drift
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function money(c) { const d = (c || 0) / 100; return '$' + (Number.isInteger(d) ? d : d.toFixed(2)); }
function clean(n) { return String(n || 'Someone').slice(0, 24); }
function ts(row) { return Math.max(Date.parse(row.updated_at) || 0, Date.parse(row.created_at) || 0); }

// Decide who gets what. Returns null when there is nothing to send.
function plan(type, caller, row, name, now) {
  if (type === 'test') return { to: caller, title: 'Notifications are on', body: 'You will get a banner like this when something needs you.', url: '/', tag: 'test' };

  if (type === 'paid') {
    if (!row || row.from_id !== caller || now - Date.parse(row.at) > PAY_FRESH_MS) return null;
    return { to: row.to_id, title: name + ' marked ' + money(row.c) + ' paid', body: 'Open Balances to see where things stand.', url: '/?tab=bal', tag: 'pay-' + row.id };
  }

  if (!row || (row.creator !== caller && row.opp !== caller)) return null;
  if (now - ts(row) > FRESH_MS) return null;
  const other = caller === row.creator ? row.opp : row.creator;
  const doc = row.doc || {}, legs = doc.legs || [], picks = doc.picks || [], stake = money(doc.stakeC);
  const tag = 'slate-' + row.id, url = '/?tab=pos';

  if (type === 'taken') {
    if (caller !== row.opp || !doc.fromBoard) return null;
    return { to: row.creator, title: 'Your bet was taken', body: name + ' took your bet for ' + stake + '.', url, tag };
  }
  if (type === 'confirm') {
    const hit = legs.some(l => l.result && l.result.by === caller && !l.result.confirmed);
    if (!hit) return null;
    return { to: other, title: 'Confirm a final score', body: name + ' posted a final score. Tap to confirm it.', url, tag };
  }
  if (type === 'pick') {
    if (!picks.length) {
      if (caller !== row.creator) return null;
      return { to: row.opp, title: 'New challenge', body: name + ' challenged you: ' + legs.length + (legs.length === 1 ? ' game' : ' games') + ', ' + stake + ' each. You pick first.', url, tag };
    }
    if (picks[picks.length - 1].by !== caller) return null;
    if (picks.length < legs.length) {
      const turn = picks.length % 2 === 0 ? row.opp : row.creator;
      if (turn === caller) return null;
      return { to: turn, title: 'Your pick', body: name + ' made a pick. It is your turn (' + (picks.length + 1) + ' of ' + legs.length + ').', url, tag };
    }
    return { to: other, title: 'Picks are in', body: name + ' made the last pick. You are locked in for ' + stake + '.', url, tag };
  }
  return null;
}

function makeHandler(deps) {
  const env = deps.env, f = deps.fetch, wp = deps.webpush, now = deps.now || Date.now;
  const base = () => String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = () => env.SUPABASE_SERVICE_ROLE_KEY;
  const hdr = () => ({ apikey: key(), Authorization: 'Bearer ' + key(), 'Content-Type': 'application/json' });

  async function get(path) {
    const r = await f(base() + '/rest/v1/' + path, { headers: hdr() });
    if (!r.ok) throw new Error('db ' + r.status);
    return r.json();
  }
  async function del(path) { await f(base() + '/rest/v1/' + path, { method: 'DELETE', headers: hdr() }); }

  return async function handler(req, res) {
    const send = (code, obj) => { res.status(code).json(obj); };
    try {
      if (req.method !== 'POST') return send(405, { error: 'POST only' });
      if (!env.SUPABASE_URL || !key() || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return send(503, { error: 'not configured' });

      const token = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '').replace(/^Bearer\s+/i, '');
      if (!token) return send(401, { error: 'sign in first' });
      const who = await f(base() + '/auth/v1/user', { headers: { apikey: key(), Authorization: 'Bearer ' + token } });
      if (!who.ok) return send(401, { error: 'bad session' });
      const caller = (await who.json()).id;
      if (!caller) return send(401, { error: 'bad session' });

      let body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
      body = body || {};
      const type = String(body.type || ''), id = String(body.id || '');
      if (!['pick', 'confirm', 'taken', 'paid', 'test'].includes(type)) return send(400, { error: 'unknown type' });

      let row = null;
      if (type !== 'test') {
        if (!ID_RE.test(id)) return send(400, { error: 'bad id' });
        const q = type === 'paid' ? 'payments?id=eq.' + id + '&select=id,from_id,to_id,c,at' : 'slates?id=eq.' + id + '&select=id,creator,opp,doc,created_at,updated_at';
        row = (await get(q))[0] || null;
      }
      const me = (await get('profiles?id=eq.' + caller + '&select=name'))[0];
      const msg = plan(type, caller, row, clean(me && me.name), now());
      if (!msg) return send(200, { sent: 0, devices: 0 });

      wp.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
      const subs = await get('push_subs?user_id=eq.' + msg.to + '&select=endpoint,sub');
      const payload = JSON.stringify({ title: msg.title, body: msg.body, url: msg.url, tag: msg.tag });
      let sent = 0; const errs = [];
      await Promise.all(subs.map(async (s) => {
        try { await wp.sendNotification(s.sub, payload, { TTL: 3600, urgency: 'high' }); sent++; }
        catch (e) {
          errs.push(String((e && e.statusCode) || '') + ' ' + String((e && (e.body || e.message)) || e).slice(0, 140));
          if (e && (e.statusCode === 404 || e.statusCode === 410)) await del('push_subs?endpoint=eq.' + encodeURIComponent(s.endpoint));
        }
      }));
      return send(200, { sent, devices: subs.length, failed: errs.length, detail: errs[0] });
    } catch (e) {
      return send(500, { error: String(e && e.message || e) });
    }
  };
}

module.exports = { plan, makeHandler, money };
