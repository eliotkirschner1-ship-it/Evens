/* Data layer. Real mode talks to Supabase. Add ?mock=1 to the URL to run against an in-memory demo (for trying the UI without a backend). */
(function () {
  'use strict';
  var cfg = window.EVENS_CONFIG || {};
  var mock = /[?&]mock=1/.test(location.search);
  var DB = { mode: mock ? 'mock' : (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY ? 'supabase' : 'unconfigured') };
  function uid(p) { return p + Math.random().toString(36).slice(2, 9); }

  if (DB.mode === 'supabase') {
    var sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    var fail = function (r) { if (r.error) throw new Error(r.error.message || String(r.error)); return r.data; };
    var uidNow = null;
    DB.session = function () { return sb.auth.getSession().then(function (r) { var u = r.data && r.data.session && r.data.session.user; uidNow = u ? u.id : null; return u ? { id: u.id, email: u.email } : null; }); };
    DB.onAuth = function (cb) { sb.auth.onAuthStateChange(function (ev, s) { uidNow = s && s.user ? s.user.id : null; cb(ev, s); }); };
    DB.signUp = function (email, pw, name, invite) {
      var back = location.origin + (invite ? '/?invite=' + invite : '/');
      return sb.auth.signUp({ email: email, password: pw, options: { data: { name: name }, emailRedirectTo: back } }).then(function (r) {
        if (r.error) throw new Error(r.error.message);
        return { needsConfirm: !r.data.session };
      });
    };
    DB.signIn = function (email, pw) { return sb.auth.signInWithPassword({ email: email, password: pw }).then(function (r) { if (r.error) throw new Error(r.error.message); }); };
    DB.signOut = function () { return sb.auth.signOut(); };
    DB.resetPassword = function (email) { return sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin }).then(function (r) { if (r.error) throw new Error(r.error.message); }); };
    DB.loadAll = function () {
      return sb.auth.getSession().then(function (g) {
        var u = g.data && g.data.session && g.data.session.user;
        if (!u) throw new Error('Not signed in');
        uidNow = u.id;
        return loadFor();
      });
    };
    var loadFor = function () {
      return Promise.all([
        sb.from('profiles').select('*').eq('id', uidNow).single(),
        sb.from('friendships').select('b').eq('a', uidNow),
        sb.from('slates').select('*').order('created_at', { ascending: false }).limit(300),
        sb.from('offers').select('*').order('created_at', { ascending: false }).limit(300),
        sb.from('payments').select('*').limit(500)
      ]).then(function (r) {
        var me = fail(r[0]), fr = fail(r[1]).map(function (x) { return x.b; }), sl = fail(r[2]), of = fail(r[3]), pay = fail(r[4]);
        var ids = {}; fr.forEach(function (i) { ids[i] = 1 });
        sl.forEach(function (s) { ids[s.creator] = 1; ids[s.opp] = 1 }); of.forEach(function (o) { ids[o.by_id] = 1; if (o.taken_by) ids[o.taken_by] = 1 });
        pay.forEach(function (p) { ids[p.from_id] = 1; ids[p.to_id] = 1 });
        delete ids[me.id];
        var list = Object.keys(ids);
        var pp = list.length ? sb.from('profiles').select('*').in('id', list).then(fail) : Promise.resolve([]);
        return pp.then(function (profs) {
          return {
            me: me, friends: fr, profiles: profs.concat([me]),
            slates: sl.map(function (s) { return Object.assign({ id: s.id, creator: s.creator, opp: s.opp, rev: s.rev }, s.doc) }),
            offers: of.map(function (o) { return Object.assign({ id: o.id, by: o.by_id, status: o.status, takenBy: o.taken_by, slateId: o.slate_id }, o.doc) }),
            payments: pay.map(function (p) { return { id: p.id, from: p.from_id, to: p.to_id, c: p.amount_c || p.c, at: new Date(p.at).getTime() } })
          };
        });
      });
    };
    var slDoc = function (s) { var d = Object.assign({}, s); ['id', 'creator', 'opp', 'rev'].forEach(function (k) { delete d[k] }); return d; };
    DB.createSlate = function (s) { return sb.from('slates').insert({ id: s.id, creator: s.creator, opp: s.opp, rev: 0, doc: slDoc(s) }).then(fail); };
    DB.saveSlate = function (s) {
      // optimistic: only writes if nobody changed it since we loaded it
      return sb.from('slates').update({ rev: s.rev + 1, doc: slDoc(s), updated_at: new Date().toISOString() }).eq('id', s.id).eq('rev', s.rev).select('id').then(function (r) {
        var d = fail(r); if (!d.length) { var e = new Error('conflict'); e.conflict = true; throw e; } s.rev++;
      });
    };
    DB.deleteSlate = function (id) { return sb.from('slates').delete().eq('id', id).then(fail); };
    DB.createOffer = function (o) { return sb.from('offers').insert({ id: o.id, by_id: o.by, status: 'open', doc: { leg: o.leg, side: o.side, stakeC: o.stakeC, created: o.created } }).then(fail); };
    DB.cancelOffer = function (id) { return sb.from('offers').update({ status: 'cancelled' }).eq('id', id).then(fail); };
    DB.takeOffer = function (offerId, slate) { return sb.rpc('take_offer', { offer_id: offerId, slate: Object.assign({ id: slate.id }, slDoc(slate)) }).then(fail); };
    DB.addPayment = function (p) { return sb.from('payments').insert({ id: p.id, from_id: p.from, to_id: p.to, c: p.c, at: new Date(p.at).toISOString() }).then(fail); };
    DB.delPayment = function (id) { return sb.from('payments').delete().eq('id', id).then(fail); };
    DB.addFriend = function (code) { return sb.rpc('add_friend', { friend_code: code }).then(fail); };
    DB.removeFriend = function (id) { return Promise.all([sb.from('friendships').delete().eq('a', uidNow).eq('b', id), sb.from('friendships').delete().eq('a', id).eq('b', uidNow)]).then(function (r) { r.forEach(fail) }); };
    DB.token = function () { return sb.auth.getSession().then(function (g) { return g.data && g.data.session ? g.data.session.access_token : null; }); };
    DB.savePush = function (sub) { return sb.rpc('save_push_sub', { sub: sub }).then(fail); };
    DB.removePush = function (ep) { return sb.rpc('remove_push_sub', { ep: ep }).then(fail); };
    // fire and forget: tells the server to ping the other person. A failure here never affects the bet itself.
    DB.notify = function (type, id) {
      return DB.token().then(function (t) {
        if (!t) return { error: 'not signed in' };
        return fetch('/api/notify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ type: type, id: id }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok && !j.error) j.error = 'HTTP ' + r.status; return j; }); });
      }).catch(function (e) { return { error: String(e && e.message || e) }; });
    };
    DB.subscribe = function (cb) {
      var t = 0, fire = function () { clearTimeout(t); t = setTimeout(cb, 250); };
      var ch = sb.channel('evens'); ['slates', 'offers', 'payments', 'friendships'].forEach(function (tb) { ch.on('postgres_changes', { event: '*', schema: 'public', table: tb }, fire); });
      ch.subscribe(); return function () { sb.removeChannel(ch); };
    };
  }

  if (DB.mode === 'mock') {
    DB.savePush = DB.removePush = function () { return Promise.resolve(); };
    DB.notify = function () { return Promise.resolve({ sent: 1, devices: 1, failed: 0 }); };
    var T = Date.now(), M = { user: null, profiles: {}, friends: [], slates: [], offers: [], payments: [] };
    var me = { id: 'u_me', name: 'Demo', code: 'DEM-0000' };
    M.profiles = { u_me: me, u_jake: { id: 'u_jake', name: 'Jake', code: 'JKE-8M2P' }, u_randy: { id: 'u_randy', name: 'RandyB', code: 'RDY-1111' }, u_tess: { id: 'u_tess', name: 'tess_k', code: 'TSS-2222' } };
    M.friends = ['u_jake'];
    M.offers = [
      { id: 'o1', by: 'u_randy', status: 'open', created: T - 3600e3, stakeC: 1500, side: 'b', leg: { id: 'l_o1', sport: 'NFL', kind: 'spread', a: 'CHI', h: 'BUF', an: 'Bears', hn: 'Bills', line: -2.5, vegas: -2.5, ref: 'NFL:CHI@BUF:20261220', src: 'x', result: null, live: null } },
      { id: 'o2', by: 'u_tess', status: 'open', created: T - 7200e3, stakeC: 1000, side: 'a', leg: { id: 'l_o2', sport: 'NBA', kind: 'prop', player: 'Anthony Edwards', stat: 'Points', line: 26.5, result: null, live: null } }
    ];
    var fin = function (id, sp, k, a, h, an, hn, kind, line) { return { id: id, sport: sp, kind: kind, a: a, h: h, an: an, hn: hn, line: line, vegas: line, ref: k, src: k + ':' + kind, result: null, live: null }; };
    M.slates = [{ id: 's_old', rev: 0, creator: 'u_jake', opp: 'u_me', stakeC: 1000, created: T - 86400e3, legs: [
      fin('lh1', 'NHL', 'NHL:BOS@NJ:20261219', 'BOS', 'NJ', 'Bruins', 'Devils', 'spread', -1.5),
      fin('lh2', 'NHL', 'NHL:CGY@FLA:20261219', 'CGY', 'FLA', 'Flames', 'Panthers', 'total', 5.5),
      fin('lh3', 'NCAAF', 'NCAAF:IOWA@TENN:20261219', 'IOWA', 'TENN', 'Iowa', 'Tennessee', 'spread', -3)],
      picks: [{ lid: 'lh1', by: 'u_me', side: 'b' }, { lid: 'lh2', by: 'u_jake', side: 'b' }, { lid: 'lh3', by: 'u_me', side: 'b' }] }];
    var subs = [], ping = function () { subs.forEach(function (f) { setTimeout(f, 0) }) }, ok = function (v) { return Promise.resolve(v) };
    DB.session = function () { return ok(M.user); };
    DB.onAuth = function () { };
    DB.signUp = function (email, pw, name) { me.name = name || 'Demo'; M.user = { id: 'u_me', email: email }; return ok({ needsConfirm: false }); };
    DB.signIn = function (email) { M.user = { id: 'u_me', email: email }; return ok(); };
    DB.signOut = function () { M.user = null; return ok(); };
    DB.resetPassword = function () { return ok(); };
    DB.loadAll = function () {
      return ok(JSON.parse(JSON.stringify({ me: me, friends: M.friends, profiles: Object.keys(M.profiles).map(function (k) { return M.profiles[k] }), slates: M.slates, offers: M.offers, payments: M.payments })));
    };
    DB.createSlate = function (s) { s.rev = 0; M.slates.push(JSON.parse(JSON.stringify(s))); ping(); return ok(); };
    DB.saveSlate = function (s) {
      var c = M.slates.find(function (x) { return x.id === s.id });
      if (!c || c.rev !== s.rev) { var e = new Error('conflict'); e.conflict = true; return Promise.reject(e); }
      s.rev++; M.slates[M.slates.indexOf(c)] = JSON.parse(JSON.stringify(s)); ping(); return ok();
    };
    DB.deleteSlate = function (id) { M.slates = M.slates.filter(function (s) { return s.id !== id }); ping(); return ok(); };
    DB.createOffer = function (o) { M.offers.push(JSON.parse(JSON.stringify(o))); ping(); return ok(); };
    DB.cancelOffer = function (id) { var o = M.offers.find(function (x) { return x.id === id }); if (o) o.status = 'cancelled'; ping(); return ok(); };
    DB.takeOffer = function (id, sl) { var o = M.offers.find(function (x) { return x.id === id }); if (!o || o.status !== 'open') return Promise.reject(new Error('That bet was already taken')); o.status = 'taken'; o.takenBy = 'u_me'; o.slateId = sl.id; sl.rev = 0; M.slates.push(JSON.parse(JSON.stringify(sl))); ping(); return ok(); };
    DB.addPayment = function (p) { M.payments.push(p); ping(); return ok(); };
    DB.delPayment = function (id) { M.payments = M.payments.filter(function (p) { return p.id !== id }); ping(); return ok(); };
    DB.addFriend = function (code) {
      var p = Object.keys(M.profiles).map(function (k) { return M.profiles[k] }).find(function (x) { return x.code === code });
      if (!p) return Promise.reject(new Error('No one has that code'));
      if (p.id === 'u_me') return Promise.reject(new Error('That is your own code'));
      if (M.friends.indexOf(p.id) < 0) M.friends.push(p.id); ping(); return ok(p);
    };
    DB.removeFriend = function (id) { M.friends = M.friends.filter(function (f) { return f !== id }); ping(); return ok(); };
    DB.subscribe = function (cb) { subs.push(cb); return function () { subs = subs.filter(function (f) { return f !== cb }) }; };
    DB._M = M;
  }
  window.DB = DB;
})();
