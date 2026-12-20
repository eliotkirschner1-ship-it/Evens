'use strict';
const { allGames } = require('../lib/espn');

module.exports = async (req, res) => {
  try {
    const only = String((req.query && req.query.lg) || '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const out = await allGames(new Date(), fetch, only);
    // Cached at the edge so a crowd of users makes one upstream call every ~15 seconds.
    res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=45');
    res.setHeader('Content-Type', 'application/json');
    res.status(200).send(JSON.stringify(out));
  } catch (e) {
    res.status(502).json({ error: String(e && e.message || e) });
  }
};
